/* M3U-Adressen auflösen und HLS mit nativer Unterstützung oder HLS.js abspielen. */
(function () {
  "use strict";
  var libraryUrl = new URL("vendor/hls-1.7.3.light.min.js", document.currentScript.src).href;
  var demuxerUrl = new URL("vendor/mux-7.1.0.min.js", document.currentScript.src).href;
  var library, demuxer;

  function loadScript(url) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = url;
      script.onload = resolve;
      script.onerror = function () { script.remove(); reject(new Error("Wiedergabebibliothek konnte nicht geladen werden.")); };
      document.head.appendChild(script);
    });
  }

  function loadLibrary() {
    if (!library) {
      library = loadScript(libraryUrl).catch(function (err) { library = null; throw err; });
    }
    return library;
  }

  function streamUrl(value, base) {
    var parsed = new URL(value, base || location.href);
    if (["https:", "http:"].indexOf(parsed.protocol) === -1 || parsed.username || parsed.password) throw new Error("Ungültige Adresse in der Playlist.");
    if (location.protocol === "https:" && parsed.protocol === "http:" && parsed.hostname.indexOf(":") === -1) parsed.protocol = "https:";
    return parsed.href;
  }

  async function fetchParts(address, signal, limit) {
    if (signal.aborted) throw signal.reason;
    var request = new AbortController();
    function cancel() { request.abort(); }
    signal.addEventListener("abort", cancel, { once: true });
    var timer = setTimeout(cancel, 12000);
    var reader, size = 0, parts = [];
    try {
      var response = await fetch(address, { signal: request.signal, credentials: "omit" });
      if (!response.ok || !response.body) throw new Error("HLS/Playlist HTTP " + response.status);
      reader = response.body.getReader();
      for (;;) {
        var part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > limit) throw new Error("Playlist oder Segment ist zu groß.");
        parts.push(part.value);
      }
      return { data: join(parts, size), url: response.url };
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      if (reader) { await reader.cancel().catch(function () {}); reader.releaseLock(); }
    }
  }

  function join(parts, size) {
    var result = new Uint8Array(size), offset = 0;
    parts.forEach(function (part) { result.set(part, offset); offset += part.length; });
    return result;
  }

  async function readPlaylist(address, signal) {
    var result = await fetchParts(address, signal, 65536);
    return { text: new TextDecoder().decode(result.data), url: result.url };
  }

  async function segmentAudio(data) {
    // Transportstrom nach Audiopaketen trennen. Packed Audio (AAC/MP3)
    // kann der Browser einschließlich seiner ID3-Metadaten direkt decodieren.
    if (data[0] !== 0x47 || data[188] !== 0x47) return data.buffer;
    if (!demuxer) demuxer = loadScript(demuxerUrl).catch(function (err) { demuxer = null; throw err; });
    await demuxer;
    var ts = window.muxjs.mp2t;
    var packets = new ts.TransportPacketStream();
    var parser = new ts.TransportParseStream();
    var elementary = new ts.ElementaryStream();
    var parts = [], size = 0, audioTrack, mpegPid;
    packets.pipe(parser);
    parser.on("done", function () { elementary.flush(); });
    parser.on("data", function (packet) {
      if (packet.type !== "pes") {
        if (packet.type === "pmt" && packet.programMapTable.audio !== null) mpegPid = undefined;
        elementary.push(packet);
        return;
      }
      var payload = packet.data;
      // mux.js erkennt AAC über die Programmtabelle. MPEG-Audio-PES
      // (stream_id 0xC0–0xDF) haben denselben Paketaufbau.
      if (parser.programMapTable.audio === null && mpegPid === undefined && packet.payloadUnitStartIndicator &&
          payload[0] === 0 && payload[1] === 0 && payload[2] === 1 && (payload[3] & 0xE0) === 0xC0) {
        mpegPid = packet.pid;
      }
      if (packet.pid === mpegPid) packet.streamType = ts.ADTS_STREAM_TYPE;
      if (packet.streamType === ts.ADTS_STREAM_TYPE) elementary.push(packet);
    });
    elementary.on("data", function (packet) {
      if (packet.type !== "audio") return;
      if (audioTrack === undefined) audioTrack = packet.trackId;
      if (packet.trackId !== audioTrack) return;
      parts.push(packet.data);
      size += packet.data.length;
    });
    packets.push(data);
    packets.flush();
    if (!size) throw new Error("Kein unterstütztes Audio im HLS-Segment");
    return join(parts, size).buffer;
  }

  function waitForPlaylist(signal, ms) {
    return new Promise(function (resolve, reject) {
      if (signal.aborted) { reject(signal.reason); return; }
      var timer = setTimeout(function () { signal.removeEventListener("abort", cancel); resolve(); }, ms);
      function cancel() { clearTimeout(timer); reject(signal.reason); }
      signal.addEventListener("abort", cancel, { once: true });
    });
  }

  async function playHlsPcm(url, signal, decode, queue) {
    var address = streamUrl(url), playlist, lines;
    for (var depth = 0; depth < 4; depth++) {
      playlist = await readPlaylist(address, signal);
      lines = playlist.text.split(/\r?\n/).map(function (line) { return line.trim(); });
      var variant = lines.findIndex(function (line) { return line.indexOf("#EXT-X-STREAM-INF:") === 0; });
      if (variant === -1) break;
      if (depth === 3 || !lines[variant + 1] || lines[variant + 1][0] === "#") throw new Error("Ungültige HLS-Variantenliste");
      address = streamUrl(lines[variant + 1], playlist.url);
    }

    var next, progressed = performance.now();
    while (!signal.aborted) {
      if (lines[0] !== "#EXTM3U" || lines.some(function (line) {
        return /^#EXT-X-(?:MAP|BYTERANGE):|^#EXT-X-KEY:(?!METHOD=NONE(?:,|$))/.test(line);
      })) throw new Error("HLS-Playlist erfordert den normalen Player");
      var segments = lines.filter(function (line) { return line && line[0] !== "#"; });
      var sequence = Number((playlist.text.match(/^#EXT-X-MEDIA-SEQUENCE:(\d+)/m) || [])[1] || 0);
      var duration = Number((playlist.text.match(/^#EXT-X-TARGETDURATION:(\d+)/m) || [])[1] || 6);
      var ended = lines.indexOf("#EXT-X-ENDLIST") !== -1;
      // Nahe an der Live-Kante starten und jedes Segment nur einmal einreihen.
      if (next === undefined) next = ended ? sequence : sequence + Math.max(0, segments.length - 2);
      next = Math.max(next, sequence);
      while (next < sequence + segments.length) {
        var segment = await fetchParts(streamUrl(segments[next - sequence], playlist.url), signal, 8 * 1024 * 1024);
        var buffer = await decode(await segmentAudio(segment.data));
        if (signal.aborted) return;
        await queue(buffer);
        next++;
        progressed = performance.now();
        if (signal.aborted) return;
      }
      if (ended) return;
      if (performance.now() - progressed > Math.max(15000, duration * 3000)) throw new Error("Keine neuen HLS-Segmente");
      await waitForPlaylist(signal, Math.min(5000, Math.max(500, duration * 500)));
      playlist = await readPlaylist(address, signal);
      lines = playlist.text.split(/\r?\n/).map(function (line) { return line.trim(); });
    }
  }

  function attach(element, url, type, onError) {
    var controller = new AbortController();
    var hls = null, destroyed = false, rejectPending;
    var timeout = setTimeout(function () { controller.abort(); }, 12000);

    function checkActive() {
      if (destroyed || controller.signal.aborted) throw new DOMException("Wiedergabe beendet", "AbortError");
    }
    async function prepare() {
      var address = streamUrl(url);
      if (type === "playlist") {
        var playlist = await readPlaylist(address, controller.signal);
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
  window.RadioPlaylists = { attach: attach, playHlsPcm: playHlsPcm };
})();
