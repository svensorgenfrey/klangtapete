/* Senderkarten, regionale Listen, Suche und Tabs. */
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

  // Pro Tab ein Panel mit eigener Suche; ein gemeinsamer Player.
  var panels = {};

  function svgIcon(kind) {
    if (kind === "stop") {
      return '<svg class="icon-stop" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/></svg>';
    }
    return '<svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
  }

  function slug(s) {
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
    var edit = document.createElement("button");
    edit.type = "button";
    edit.className = "card__edit";
    edit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
    edit.title = "Sender bearbeiten";
    edit.setAttribute("aria-label", "Sender bearbeiten: " + station.name);
    edit.addEventListener("click", function () {
      document.dispatchEvent(new CustomEvent("editstation", { detail: station.id }));
    });
    top.appendChild(edit);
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
    radioPlayer.rebindCard(c);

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
    panel.regions = [];

    var strict = 0, secondary = 0;
    var fragMain = document.createDocumentFragment();
    var fragSec = document.createDocumentFragment();

    var regional = Array.isArray(META[group].regions);
    var regionGrids = Object.create(null);
    if (regional) {
      var names = META[group].regions.concat(data.map(function (station) { return station.region || "Weitere Sender"; }));
      names.forEach(function (name) {
        if (regionGrids[name] || !data.some(function (station) { return (station.region || "Weitere Sender") === name; })) return;
        var section = document.createElement("section");
        section.className = "station-region";
        var heading = document.createElement("h3");
        heading.className = "region-heading";
        heading.id = "region-" + group + "-" + panel.regions.length;
        var title = document.createElement("span");
        title.textContent = name;
        var count = document.createElement("span");
        count.className = "region-count";
        heading.appendChild(title);
        heading.appendChild(count);
        section.setAttribute("aria-labelledby", heading.id);
        section.appendChild(heading);
        var regionGrid = document.createElement("div");
        regionGrid.className = "stations";
        section.appendChild(regionGrid);
        fragMain.appendChild(section);
        regionGrids[name] = regionGrid;
        panel.regions.push({ name: name, el: section, count: count });
      });
    }

    data.forEach(function (station) {
      var c = buildCard(station, regional);
      panel.cards.push(c);
      if (station.strict === false && gridSecondary) {
        fragSec.appendChild(c.el);
        c.secondary = true;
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

    applySearch(group);
  }

  function applySearch(group) {
    var panel = panels[group];
    var q = (panel.query || "").trim().toLowerCase();
    var shownStrict = 0, shownSecondary = 0;

    panel.cards.forEach(function (c) {
      var show = !q || slug(c.station).indexOf(q) !== -1;
      c.el.hidden = !show;
      if (show) { if (c.secondary) shownSecondary++; else shownStrict++; }
    });

    panel.regions.forEach(function (region) {
      var shown = panel.cards.filter(function (c) {
        return !c.el.hidden && (c.station.region || "Weitere Sender") === region.name;
      }).length;
      region.el.hidden = shown === 0;
      region.count.textContent = shown + " Sender";
    });

    panel.empty.hidden = !(q !== "" && shownStrict === 0 && shownSecondary === 0);
    panel.emptyList.hidden = panel.cards.length > 0;

    // Treffer nur im Zweitbereich: aufklappen
    if (panel.more && q !== "" && shownSecondary > 0 && shownStrict === 0) {
      panel.more.open = true;
    }
  }

  /* ---------- Auswahl der Senderkategorie ---------- */
  var categorySelect = $("category-select");

  function activate(group, opts) {
    opts = opts || {};
    if (GROUPS.indexOf(group) === -1) group = "klassik";

    rootEl.setAttribute("data-group", group);

    GROUPS.forEach(function (g) {
      var panel = $("panel-" + g);
      var on = g === group;
      panel.hidden = !on;
    });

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

    // Nach dem Wechsel die zuvor aktive Suche des Tabs unangetastet lassen
    applySearch(group);
  }

  categorySelect.addEventListener("change", function () {
    activate(categorySelect.value);
  });

  // Deep-Link / Zurück-Vorwärts
  window.addEventListener("hashchange", function () {
    var g = (location.hash || "").replace(/^#/, "");
    if (GROUPS.indexOf(g) !== -1 && rootEl.getAttribute("data-group") !== g) activate(g);
  });

  /* ---------- Suche pro Tab ---------- */
  GROUPS.forEach(function (group) {
    var panel = $("panel-" + group);
    var entry = {
      grid: panel.querySelector("[data-grid]"),
      gridSecondary: panel.querySelector("[data-grid-secondary]"),
      count: panel.querySelector("[data-count]"),
      empty: panel.querySelector("[data-empty]"),
      emptyList: panel.querySelector("[data-empty-list]"),
      more: panel.querySelector("[data-more]"),
      moreCount: panel.querySelector("[data-more-count]"),
      cards: [],
      query: ""
    };
    panels[group] = entry;

    var qEl = panel.querySelector('input[type="search"]');
    var reset = panel.querySelector("[data-reset]");
    if (qEl) {
      qEl.addEventListener("input", function () {
        entry.query = qEl.value;
        applySearch(group);
      });
    }
    if (reset) {
      reset.addEventListener("click", function () {
        if (qEl) { qEl.value = ""; entry.query = ""; }
        applySearch(group);
        if (qEl) qEl.focus();
      });
    }
  });

  /* ---------- Init ---------- */
  document.addEventListener("stationschange", function () {
    DATA = window.STATIONS_GROUPS;
    radioPlayer.reconcileStations(DATA);
    GROUPS.forEach(renderGroup);
  });
  GROUPS.forEach(renderGroup);

  var initial = rootEl.getAttribute("data-group") || "klassik";
  if (GROUPS.indexOf(initial) === -1) initial = "klassik";
  activate(initial, { silent: true });
  rootEl.dataset.stationsReady = "true";
})();
