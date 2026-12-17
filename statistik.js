/* Zählt Aufrufe der Player-Seite und Klicks zum Start eines Senders. */
(function () {
  "use strict";

  function count(event) {
    fetch("statistik.php", {
      method: "POST",
      mode: "same-origin",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
      keepalive: true
    }).catch(function () {});
  }

  window.addEventListener("pageshow", function () { count("page_impressions"); });

  // Vor dem Player-Handler lesen, der dieselbe Schaltfläche auf Stop umstellt.
  document.addEventListener("click", function (event) {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    var play = event.target.closest(".btn-play");
    if (play && play.getAttribute("aria-pressed") === "false") count("play_clicks");
  }, true);
})();
