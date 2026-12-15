/* ICY-Titel getrennt vom Audioweg abrufen: funktioniert auch ohne Stream-CORS. */
(function () {
  "use strict";
  var label = document.getElementById("player-title");
  var url = null;
  var paused = false;
  var generation = 0;
  var timer = 0;
  var controller = null;

  function display(title) {
    label.textContent = title;
    label.title = title;
  }

  function cancel() {
    generation++;
    clearTimeout(timer);
    if (controller) controller.abort();
    controller = null;
  }

  async function poll() {
    if (!url || paused || controller) return;
    var token = generation;
    var request = new AbortController();
    controller = request;
    var timeout = setTimeout(function () { request.abort(); }, 15000);
    var delay = 60000;
    try {
      var endpoint = new URL("stream-metadata.php", document.baseURI);
      endpoint.searchParams.set("url", url);
      var response = await fetch(endpoint.href, { signal: request.signal, cache: "no-store" });
      if (!response.ok) throw new Error("Metadaten nicht verfügbar");
      var data = await response.json();
      if (token !== generation) return;
      var title = typeof data.title === "string" ? data.title.trim() : "";
      display(title || "Keine Titelinformationen verfügbar.");
      if (data.title !== null) delay = 20000;
    } catch (error) {
      if (token === generation) display("Keine Titelinformationen verfügbar.");
    } finally {
      clearTimeout(timeout);
      if (token === generation) {
        controller = null;
        timer = setTimeout(poll, delay);
      }
    }
  }

  function stop() {
    cancel();
    url = null;
    paused = false;
    display("");
  }

  window.RadioMetadata = {
    start: function (streamURL) {
      stop();
      url = streamURL;
      display("Titelinformationen werden geladen …");
      poll();
    },
    stop: stop,
    pause: function () { paused = true; cancel(); },
    resume: function () { paused = false; poll(); }
  };
})();
