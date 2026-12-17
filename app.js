/* Senderkarten, regionale Listen, Favoriten, Suche und Tabs. */
(async function () {
  "use strict";

  await window.StationStore.ready;
  var DATA = window.STATIONS_GROUPS;
  var META = window.GROUPS_META;
  var GROUPS = Object.keys(META);
  var radioPlayer = window.RadioPlayer;

  var $ = function (id) { return document.getElementById(id); };
  var rootEl = document.documentElement;
  var announcer = $("announcer");

  var panels = {};
  var favoritesButton = $("favorites-toggle");
  var favoritesOnly = false;
  var randomButton = $("random-play");
  var randomChoices = [];
  var stationNotice = $("station-notice");
  var categorySelect = $("category-select");
  var searchInput = $("station-search");
  var searchLabel = $("search-label");
  var searchClear = $("search-clear");
  var searchPanel = $("search-results");
  var searchHeading = $("heading-search");
  var searchMatches = $("search-matches");
  var searchCount = $("search-count");
  var movedCards = [];

  function svgIcon(kind) {
    if (kind === "stop") {
      return '<svg class="icon-stop" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/></svg>';
    }
    return '<svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
  }

  function searchText(s) {
    return [s.name, s.country, s.region, s.language, s.note, (s.tags || []).join(" ")].join(" ").toLowerCase();
  }

  /* ---------- Render pro Tab ---------- */
  function buildCard(station, regional) {
    var card = document.createElement("article");
    card.className = "card";

    var top = document.createElement("div");
    top.className = "card__top";

    var head = document.createElement("div");
    var h3 = document.createElement(regional ? "h4" : "h3");
    h3.className = "card__name";
    h3.textContent = station.name;
    var country = document.createElement("span");
    country.className = "card__country";
    country.textContent = station.country;
    head.appendChild(h3);
    head.appendChild(country);
    top.appendChild(head);

    var tools = document.createElement("div");
    tools.className = "card__tools";
    var favorite = document.createElement("button");
    favorite.type = "button";
    favorite.className = "card__favorite";
    favorite.dataset.favoriteFor = station.id;
    favorite.setAttribute("aria-label", "Favorit: " + station.name);
    favorite.setAttribute("aria-pressed", String(station.favorite === true));
    favorite.title = station.favorite ? "Aus Favoriten entfernen" : "Zu Favoriten hinzufügen";
    favorite.innerHTML = '<svg class="favorite-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#favorite-star"/></svg>';
    favorite.addEventListener("click", async function () {
      if (favorite.hasAttribute("aria-disabled")) return;
      favorite.setAttribute("aria-disabled", "true");
      try {
        await window.StationStore.setFavorite(station.id, !station.favorite);
      } catch (error) {
        stationNotice.textContent = error.message || "Der Favoritenstatus konnte nicht gespeichert werden.";
        stationNotice.classList.add("is-error");
      } finally {
        favorite.removeAttribute("aria-disabled");
      }
    });

    var edit = document.createElement("button");
    edit.type = "button";
    edit.className = "card__edit";
    edit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
    edit.title = "Sender bearbeiten";
    edit.setAttribute("aria-label", "Sender bearbeiten: " + station.name);
    edit.addEventListener("click", function () {
      document.dispatchEvent(new CustomEvent("editstation", { detail: station.id }));
    });
    tools.appendChild(favorite);
    tools.appendChild(edit);
    top.appendChild(tools);
    card.appendChild(top);

    var note = document.createElement("p");
    note.className = "card__note";
    note.textContent = station.note;
    if (station.site) {
      var siteLink = document.createElement("a");
      siteLink.className = "card__site";
      siteLink.href = station.site;
      siteLink.target = "_blank";
      siteLink.rel = "noopener noreferrer";
      siteLink.textContent = station.site.replace(/^https?:\/\//, "").replace(/\/$/, "");
      note.appendChild(document.createTextNode(" "));
      note.appendChild(siteLink);
    }
    card.appendChild(note);

    var actions = document.createElement("div");
    actions.className = "card__actions";

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-play";
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", station.name + " abspielen");
    btn.innerHTML = svgIcon("play") + svgIcon("stop") + '<span class="btn-label">Play</span>';

    var status = document.createElement("span");
    status.className = "card__status";
    status.innerHTML = '<span class="dot"></span><span class="status-text">bereit</span>';
    if (/^Nicht abspielbar/.test(station.verification || "")) {
      status.classList.add("is-error");
      status.querySelector(".status-text").textContent = "zuletzt nicht abspielbar";
      status.title = station.verification;
    }

    actions.appendChild(btn);
    actions.appendChild(status);
    card.appendChild(actions);

    var c = { el: card, btn: btn, status: status, station: station };
    btn.addEventListener("click", function () { radioPlayer.toggle(c); });
    c = radioPlayer.rebindCard(c);
    return c;
  }

  function counterText(group, strict, secondary) {
    var m = META[group] || {};
    if (m.counter === "split") {
      return strict + (m.strict_suffix || " Sender") +
             (secondary != null ? " · " + secondary + (m.mod_suffix || " weitere mit Moderation") : "");
    }
    var total = strict + (secondary || 0);
    return total + " " + (m.count_label || m.label + "-Sender");
  }

  function renderGroup(group) {
    var panel = panels[group];
    var data = DATA[group] || [];
    var grid = panel.grid, gridSecondary = panel.gridSecondary;
    grid.innerHTML = "";
    if (gridSecondary) gridSecondary.innerHTML = "";
    panel.cards = [];

    var strict = 0, secondary = 0;
    var fragMain = document.createDocumentFragment();
    var fragSec = document.createDocumentFragment();

    var regional = Array.isArray(META[group].regions);
    var regionGrids = Object.create(null);
    if (regional) {
      var sizes = new Map();
      data.forEach(function (station) {
        var region = station.region || "Weitere Sender";
        sizes.set(region, (sizes.get(region) || 0) + 1);
      });
      var names = META[group].regions.concat(Array.from(sizes.keys()));
      names.forEach(function (name, index) {
        if (regionGrids[name] || !sizes.has(name)) return;
        var section = document.createElement("section");
        section.className = "station-region";
        var heading = document.createElement("h3");
        heading.className = "region-heading";
        heading.id = "region-" + group + "-" + index;
        var title = document.createElement("span");
        title.textContent = name;
        var count = document.createElement("span");
        count.className = "region-count";
        count.textContent = sizes.get(name) + " Sender";
        heading.appendChild(title);
        heading.appendChild(count);
        section.setAttribute("aria-labelledby", heading.id);
        section.appendChild(heading);
        var regionGrid = document.createElement("div");
        regionGrid.className = "stations";
        section.appendChild(regionGrid);
        fragMain.appendChild(section);
        regionGrids[name] = regionGrid;
      });
    }

    data.forEach(function (station) {
      var c = buildCard(station, regional);
      c.searchText = searchText(station);
      panel.cards.push(c);
      if (station.strict === false && gridSecondary) {
        fragSec.appendChild(c.el);
        secondary++;
      } else {
        if (regional) regionGrids[station.region || "Weitere Sender"].appendChild(c.el);
        else fragMain.appendChild(c.el);
        strict++;
      }
    });

    grid.appendChild(fragMain);
    if (gridSecondary) gridSecondary.appendChild(fragSec);

    // Zählerwortlaut je Musikrichtung
    if (panel.count) panel.count.textContent = counterText(group, strict, secondary);

    // Klassik: Zweitbereich-Block nur zeigen, wenn es Sender mit Moderation gibt
    if (panel.more) {
      if (secondary > 0) {
        panel.more.hidden = false;
        if (panel.moreCount) panel.moreCount.textContent = secondary + " Sender";
      } else {
        panel.more.hidden = true;
      }
    }

    panel.emptyList.hidden = panel.cards.length > 0;
  }

  function showPanel() {
    var showingResults = favoritesOnly || searchInput.value.trim() !== "";
    var activeGroup = rootEl.dataset.group;
    GROUPS.forEach(function (group) {
      panels[group].el.hidden = showingResults || group !== activeGroup;
    });
    searchPanel.hidden = !showingResults;
  }

  function restoreSearchCards() {
    movedCards.forEach(function (item) {
      item.position.replaceWith(item.card);
    });
    movedCards = [];
    searchMatches.textContent = "";
  }

  function updateStationView() {
    restoreSearchCards();
    var query = searchInput.value.trim().toLowerCase();
    searchClear.hidden = !searchInput.value;
    searchHeading.textContent = favoritesOnly ? "Favoriten" : "Suchergebnisse";
    showPanel();
    if (!favoritesOnly && !query) {
      searchCount.textContent = "";
      return;
    }

    var total = 0;
    GROUPS.forEach(function (group) {
      var matches = panels[group].cards.filter(function (card) {
        return (!favoritesOnly || card.station.favorite) && card.searchText.indexOf(query) !== -1;
      });
      if (!matches.length) return;

      var section = document.createElement("section");
      section.dataset.stationCategory = group;
      var heading = document.createElement("h3");
      heading.className = "region-heading";
      heading.textContent = META[group].label;
      var grid = document.createElement("div");
      grid.className = "stations";
      matches.forEach(function (card) {
        // Dieselbe Karte behält Player-Status und Bedienelemente in beiden Ansichten.
        var position = document.createComment("Senderkarte");
        card.el.replaceWith(position);
        grid.appendChild(card.el);
        movedCards.push({ position: position, card: card.el });
      });
      section.appendChild(heading);
      section.appendChild(grid);
      searchMatches.appendChild(section);
      total += matches.length;
    });
    searchCount.textContent = total ? total + " Sender" :
      favoritesOnly ? (query ? "Keine passenden Favoriten gefunden." : "Noch keine Favoriten gespeichert.") : "Keine Sender gefunden.";
  }

  function clearSearch() {
    searchInput.value = "";
    updateStationView();
    searchInput.focus();
  }

  function renderStations() {
    GROUPS.forEach(renderGroup);
    updateRandomChoices();
  }

  function updateRandomChoices() {
    randomChoices = GROUPS.flatMap(function (group) { return panels[group].cards; }).filter(function (card) {
      return (!favoritesOnly || card.station.favorite) && !/^Nicht abspielbar/.test(card.station.verification || "");
    });
    randomButton.disabled = !randomChoices.length;
  }

  /* ---------- Auswahl der Senderkategorie ---------- */
  function activate(group, opts) {
    opts = opts || {};
    if (GROUPS.indexOf(group) === -1) group = "klassik";

    rootEl.setAttribute("data-group", group);

    categorySelect.value = group;

    // URL-Hash + localStorage
    try {
      if (history && history.replaceState) {
        history.replaceState(null, "", "#" + group);
      } else {
        location.hash = group;
      }
    } catch (e) {}
    try { localStorage.setItem("music-tab", group); } catch (e) {}

    if (opts.focus) categorySelect.focus();
    if (!opts.silent) {
      announcer.textContent = (META[group] && META[group].label ? META[group].label : group) + " ausgewählt.";
    }

    showPanel();
  }

  categorySelect.addEventListener("change", function () {
    activate(categorySelect.value);
  });

  // Deep-Link / Zurück-Vorwärts
  window.addEventListener("hashchange", function () {
    var g = (location.hash || "").replace(/^#/, "");
    if (GROUPS.indexOf(g) !== -1 && rootEl.getAttribute("data-group") !== g) activate(g);
  });

  GROUPS.forEach(function (group) {
    var panel = $("panel-" + group);
    panels[group] = {
      el: panel,
      grid: panel.querySelector("[data-grid]"),
      gridSecondary: panel.querySelector("[data-grid-secondary]"),
      count: panel.querySelector("[data-count]"),
      emptyList: panel.querySelector("[data-empty-list]"),
      more: panel.querySelector("[data-more]"),
      moreCount: panel.querySelector("[data-more-count]")
    };
  });
  favoritesButton.addEventListener("click", function () {
    favoritesOnly = !favoritesOnly;
    favoritesButton.setAttribute("aria-pressed", String(favoritesOnly));
    favoritesButton.title = favoritesOnly ? "Alle Sender anzeigen" : "Favoriten anzeigen";
    rootEl.toggleAttribute("data-favorites-only", favoritesOnly);
    searchLabel.textContent = favoritesOnly ? "Favoriten durchsuchen" : "Alle Sender durchsuchen";
    searchInput.placeholder = searchLabel.textContent + " …";
    updateRandomChoices();
    updateStationView();
  });
  randomButton.addEventListener("click", function () { radioPlayer.playRandom(randomChoices); });
  searchInput.addEventListener("input", updateStationView);
  searchClear.addEventListener("click", clearSearch);
  searchInput.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && searchInput.value) {
      event.preventDefault();
      clearSearch();
    }
  });

  /* ---------- Init ---------- */
  document.addEventListener("stationschange", function () {
    var focusedFavorite = document.activeElement && document.activeElement.dataset.favoriteFor;
    DATA = window.STATIONS_GROUPS;
    radioPlayer.reconcileStations(DATA);
    renderStations();
    updateStationView();
    if (focusedFavorite) {
      var button = document.querySelector('[data-favorite-for="' + CSS.escape(focusedFavorite) + '"]');
      (button && !button.closest("[hidden]") ? button : favoritesButton).focus({ preventScroll: true });
    }
  });
  renderStations();

  var initial = rootEl.getAttribute("data-group") || "klassik";
  if (GROUPS.indexOf(initial) === -1) initial = "klassik";
  activate(initial, { silent: true });
  updateStationView();
  favoritesButton.disabled = false;
  rootEl.dataset.stationsReady = "true";
})();
