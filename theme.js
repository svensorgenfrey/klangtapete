/* Theme und Start-Tab vor dem ersten Paint; Bedienelemente nach DOM-Aufbau. */
(function () {
  "use strict";

  var root = document.documentElement;
  var groups = Object.keys(window.GROUPS_META);
  var scheme = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  var buttons = [];

  function readThemeChoice() {
    var value;
    try { value = localStorage.getItem("theme"); } catch (err) {}
    return value === "light" || value === "dark" ? value : "system";
  }

  function paintTheme(choice, persist) {
    var effective = choice === "system" ? (scheme && scheme.matches ? "dark" : "light") : choice;
    if (choice === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", choice);
    root.setAttribute("data-effective-theme", effective);
    buttons.forEach(function (button) {
      button.setAttribute("aria-pressed", button.dataset.mode === effective ? "true" : "false");
    });
    if (persist) {
      try {
        if (choice === "system") localStorage.removeItem("theme");
        else localStorage.setItem("theme", choice);
      } catch (err) {}
    }
  }

  function initialGroup() {
    var hash = location.hash.replace(/^#/, "");
    if (groups.indexOf(hash) !== -1) return hash;
    try {
      var stored = localStorage.getItem("music-tab");
      if (groups.indexOf(stored) !== -1) return stored;
    } catch (err) {}
    return groups[0];
  }

  paintTheme(readThemeChoice(), false);
  root.setAttribute("data-group", initialGroup());

  document.addEventListener("DOMContentLoaded", function () {
    var switchEl = document.getElementById("theme-switch");
    buttons = Array.prototype.slice.call(switchEl.querySelectorAll("[data-mode]"));

    // Ein Handler für beide Buttons und die freien Flächen des Schalters.
    switchEl.addEventListener("click", function (event) {
      var button = event.target.closest("[data-mode]");
      if (button) {
        paintTheme(button.dataset.mode, true);
      } else {
        var rect = switchEl.getBoundingClientRect();
        if (rect.width) paintTheme(event.clientX - rect.left < rect.width / 2 ? "light" : "dark", true);
      }
    });

    buttons.forEach(function (button, index) {
      button.addEventListener("keydown", function (event) {
        if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].indexOf(event.key) === -1) return;
        event.preventDefault();
        var target = buttons[(index + 1) % buttons.length];
        target.focus();
        paintTheme(target.dataset.mode, true);
      });
    });

    if (scheme) {
      var onSchemeChange = function () {
        if (readThemeChoice() === "system") paintTheme("system", false);
      };
      if (scheme.addEventListener) scheme.addEventListener("change", onSchemeChange);
      else if (scheme.addListener) scheme.addListener(onSchemeChange);
    }
    paintTheme(readThemeChoice(), false);
  });
})();
