/* Senderkarten, Suche, Tabs und Farbwechsel. */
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
    return (s.name + " " + s.country + " " + s.note + " " + (s.tags || []).join(" ")).toLowerCase();
  }

  /* ---------- Render pro Tab ---------- */
  function buildCard(station) {
    var card = document.createElement("article");
    card.className = "card";

    var top = document.createElement("div");
    top.className = "card__top";

    var head = document.createElement("div");
    var h3 = document.createElement("h3");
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
    edit.textContent = "Bearbeiten";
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
    return total + " " + m.label + "-Sender";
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

    data.forEach(function (station) {
      var c = buildCard(station);
      panel.cards.push(c);
      if (station.strict === false && gridSecondary) {
        fragSec.appendChild(c.el);
        c.secondary = true;
        secondary++;
      } else {
        fragMain.appendChild(c.el);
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

    panel.empty.hidden = !(q !== "" && shownStrict === 0 && shownSecondary === 0);
    panel.emptyList.hidden = panel.cards.length > 0;

    // Treffer nur im Zweitbereich: aufklappen
    if (panel.more && q !== "" && shownSecondary > 0 && shownStrict === 0) {
      panel.more.open = true;
    }
  }

  /* ---------- Tabs ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));

  function tabFor(group) { return $("tab-" + group); }

  /* ---------- Tabwechsel: Grundfarben über 1,6 s fließend überblenden ---------- */
  var COLOR_TOKENS = [
    "--paper", "--paper-2", "--group-glow", "--card",
    "--ink", "--ink-soft", "--muted",
    "--line", "--line-soft",
    "--accent", "--accent-ink", "--accent-soft", "--gold", "--live",
    "--player-bg", "--player-ink", "--volume-ink",
    "--playing-ring", "--focus-ring"
  ];
  var prefersLessMotion = !!(window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var measurer = $("color-measurer");

  function parseColor(str) {
    var m = String(str).match(/rgba?\(([^)]+)\)/);
    if (!m) return [0, 0, 0, 1];
    var p = m[1].split(/[,\s/]+/).filter(function (v) { return v !== ""; }).map(parseFloat);
    return [p[0] || 0, p[1] || 0, p[2] || 0, p.length > 3 ? p[3] : 1];
  }

  function readColorTokens() {
    var out = {};
    for (var i = 0; i < COLOR_TOKENS.length; i++) {
      var t = COLOR_TOKENS[i];
      measurer.style.color = "var(" + t + ")";
      out[t] = parseColor(getComputedStyle(measurer).color);
    }
    measurer.style.color = "";
    return out;
  }

  function mixColor(a, b, k) {
    var r = Math.round(a[0] + (b[0] - a[0]) * k);
    var g = Math.round(a[1] + (b[1] - a[1]) * k);
    var bl = Math.round(a[2] + (b[2] - a[2]) * k);
    var al = a[3] + (b[3] - a[3]) * k;
    return "rgba(" + r + ", " + g + ", " + bl + ", " + (Math.round(al * 1000) / 1000) + ")";
  }

  var colorAnim = 0;

  function clearColorOverrides() {
    for (var i = 0; i < COLOR_TOKENS.length; i++) {
      rootEl.style.removeProperty(COLOR_TOKENS[i]);
    }
  }

  function switchGroupColors(group) {
    cancelAnimationFrame(colorAnim);
    colorAnim = 0;

    if (prefersLessMotion) {
      clearColorOverrides();
      rootEl.setAttribute("data-group", group);
      return;
    }

    var from = readColorTokens();          // Ist-Zustand, auch mitten in einer Animation
    clearColorOverrides();
    rootEl.setAttribute("data-group", group);
    var to = readColorTokens();

    var i, t;
    for (i = 0; i < COLOR_TOKENS.length; i++) {
      t = COLOR_TOKENS[i];
      rootEl.style.setProperty(t, mixColor(from[t], to[t], 0));
    }

    var start = performance.now();
    var DURATION = 1600;

    function frame(now) {
      var p = (now - start) / DURATION;
      if (p > 1) p = 1;
      var k = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;   // easeInOutCubic
      for (var j = 0; j < COLOR_TOKENS.length; j++) {
        var key = COLOR_TOKENS[j];
        rootEl.style.setProperty(key, mixColor(from[key], to[key], k));
      }
      if (p < 1) {
        colorAnim = requestAnimationFrame(frame);
      } else {
        clearColorOverrides();
        colorAnim = 0;
      }
    }
    colorAnim = requestAnimationFrame(frame);
  }

  function activate(group, opts) {
    opts = opts || {};
    if (GROUPS.indexOf(group) === -1) group = "klassik";

    if (rootEl.getAttribute("data-group") !== group) switchGroupColors(group);

    GROUPS.forEach(function (g) {
      var tab = tabFor(g);
      var panel = $("panel-" + g);
      var on = g === group;
      tab.setAttribute("aria-selected", on ? "true" : "false");
      tab.tabIndex = on ? 0 : -1;
      panel.hidden = !on;
    });

    // URL-Hash + localStorage
    try {
      if (history && history.replaceState) {
        history.replaceState(null, "", "#" + group);
      } else {
        location.hash = group;
      }
    } catch (e) {}
    try { localStorage.setItem("music-tab", group); } catch (e) {}

    if (opts.focus) tabFor(group).focus();
    if (!opts.silent) {
      announcer.textContent = (META[group] && META[group].label ? META[group].label : group) + "-Tab aktiv.";
    }

    // Nach dem Wechsel die zuvor aktive Suche des Tabs unangetastet lassen
    applySearch(group);
  }

  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      activate(tab.id.replace(/^tab-/, ""));
    });
    tab.addEventListener("keydown", function (e) {
      var i = tabs.indexOf(tab), next = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % tabs.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = tabs.length - 1;
      if (next === -1) return;
      e.preventDefault();
      activate(tabs[next].id.replace(/^tab-/, ""), { focus: true });
    });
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
