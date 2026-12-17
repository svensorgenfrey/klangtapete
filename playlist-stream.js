/* M3U-Adressen auflösen und HLS mit nativer Unterstützung oder HLS.js abspielen. */
(function () {
  "use strict";
  var libraryUrl = new URL("vendor/hls-1.7.3.light.min.js", document.currentScript.src).href;
  var library;

  function loadLibrary() {
    if (!library) {
      library = new Promise(function (resolve, reject) {
        var script = document.createElement("script");
        script.src = libraryUrl;
        script.onload = resolve;
        script.onerror = function () { library = null; reject(new Error("HLS-Wiedergabe konnte nicht geladen werden.")); };
        document.head.appendChild(script);
      });
    }
    return library;
  }

  function attach(element, url, type, onError) {
    var controller = new AbortController();
    var hls = null, destroyed = false, rejectPending;
    var timeout = setTimeout(function () { controller.abort(); }, 12000);

    function checkActive() {
      if (destroyed || controller.signal.aborted) throw new DOMException("Wiedergabe beendet", "AbortError");
    }
    function streamUrl(value, base) {
      var parsed = new URL(value, base || location.href);
      if (["https:", "http:"].indexOf(parsed.protocol) === -1 || parsed.username || parsed.password) throw new Error("Ungültige Adresse in der Playlist.");
      if (location.protocol === "https:" && parsed.protocol === "http:" && parsed.hostname.indexOf(":") === -1) parsed.protocol = "https:";
      return parsed.href;
    }
    async function readPlaylist(address) {
      var response = await fetch(address, { signal: controller.signal, credentials: "omit" });
      if (!response.ok || !response.body) throw new Error("Playlist HTTP " + response.status);
      var reader = response.body.getReader(), size = 0, text = "", decoder = new TextDecoder();
      try {
        for (;;) {
          var part = await reader.read();
          if (part.done) break;
          size += part.value.length;
          if (size > 65536) throw new Error("Playlist ist zu groß.");
          text += decoder.decode(part.value, { stream: true });
        }
        return { text: text + decoder.decode(), url: response.url };
      } finally { await reader.cancel().catch(function () {}); reader.releaseLock(); }
    }
    async function prepare() {
      var address = streamUrl(url);
      if (type === "playlist") {
        var playlist = await readPlaylist(address);
        checkActive();
        if (/^#EXT-X-/m.test(playlist.text)) type = "hls";
        else {
          var entry = playlist.text.split(/\r?\n/).map(function (line) { return line.trim(); }).find(function (line) { return line && line.charAt(0) !== "#"; });
          if (!entry) throw new Error("Playlist enthält keinen Stream.");
          address = streamUrl(entry, playlist.url);
          if (/\.m3u8(?:[?#]|$)/i.test(address)) type = "hls";
        }
      }
      checkActive();
      var nativeHls = element.canPlayType("application/vnd.apple.mpegurl");
      var safari = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg\//.test(navigator.userAgent);
      if (type !== "hls" || (safari && nativeHls)) {
        element.src = address;
        return;
      }
      await loadLibrary();
      checkActive();
      if (!window.Hls || !Hls.isSupported()) {
        if (nativeHls) { element.src = address; return; }
        throw new Error("HLS wird von diesem Browser nicht unterstützt.");
      }
      await new Promise(function (resolve, reject) {
        rejectPending = reject;
        hls = new Hls({ enableWorker: false, maxBufferLength: 15, maxMaxBufferLength: 30 });
        hls.on(Hls.Events.MANIFEST_PARSED, function () { rejectPending = null; resolve(); });
        hls.on(Hls.Events.ERROR, function (event, data) {
          if (!data.fatal || destroyed) return;
          var error = new Error("HLS: " + data.details);
          if (rejectPending) { var fail = rejectPending; rejectPending = null; fail(error); }
          else if (onError) onError(error);
        });
        hls.loadSource(address);
        hls.attachMedia(element);
      });
      checkActive();
    }
    return {
      ready: prepare().finally(function () { clearTimeout(timeout); }),
      destroy: function () {
        destroyed = true;
        clearTimeout(timeout);
        controller.abort();
        if (rejectPending) { rejectPending(new DOMException("Wiedergabe beendet", "AbortError")); rejectPending = null; }
        if (hls) { hls.destroy(); hls = null; }
      }
    };
  }
  window.RadioPlaylists = { attach: attach };
})();
