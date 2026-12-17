/* Direkte PCM-Wiedergabe für WebKit: native Icecast-Quellen liefern dort
 * teilweise keine Samples an MediaElementAudioSourceNode (WebKit #180696).
 * MP3: mpg123-decoder; AAC/ADTS: WebCodecs; HLS: dekodierte Audiosegmente. */
(function () {
  "use strict";
  var decoderScript;
  var scriptUrl = new URL("vendor/mpg123-decoder-1.0.3.min.js", document.currentScript.src).href;

  function loadMpegDecoder() {
    if (!decoderScript) {
      decoderScript = new Promise(function (resolve, reject) {
        var script = document.createElement("script");
        script.src = scriptUrl;
        script.charset = "utf-8";
        script.onload = resolve;
        script.onerror = function () { reject(new Error("MP3-Decoder konnte nicht geladen werden")); };
        document.head.appendChild(script);
      });
    }
    return decoderScript;
  }

  function abortError() { return new DOMException("Wiedergabe beendet", "AbortError"); }

  function RadioPCMStream(ctx, destination, options) {
    this.ctx = ctx;
    this.destination = destination;
    this.options = options;
    this.src = "";
    this.paused = true;
    this.readyState = 0;
    this.volume = 0.8;
    this.session = null;
  }

  RadioPCMStream.isSupported = function (type) {
    return !!(window.fetch && window.ReadableStream && window.AbortController &&
      ((type === "mp3" && window.WebAssembly) ||
       (type === "aac" && window.AudioDecoder && window.EncodedAudioChunk) ||
       (type === "hls" && window.RadioPlaylists)));
  };

  Object.defineProperty(RadioPCMStream.prototype, "currentTime", {
    get: function () {
      var s = this.session;
      return s && s.startTime !== null ? Math.max(0, Math.min(this.ctx.currentTime, s.nextTime) - s.startTime) : 0;
    }
  });

  RadioPCMStream.prototype.pause = function (error) {
    var s = this.session;
    this.session = null;
    this.paused = true;
    this.readyState = 0;
    if (!s) return;
    s.controller.abort();
    clearTimeout(s.timeout);
    s.reject(error || abortError());
    s.nodes.forEach(function (node) {
      try { node.stop(); } catch (err) {}
      node.disconnect();
    });
    s.gain.disconnect();
    // Bei Abbruch während der WASM-Initialisierung räumt run() im finally auf.
  };

  RadioPCMStream.prototype.play = function () {
    if (this.session) return this.session.started;
    var self = this;
    var s = {
      controller: new AbortController(), nodes: new Set(), decoder: null,
      startTime: null, nextTime: 0, gain: this.ctx.createGain(), bytes: 0
    };
    s.gain.connect(this.destination);
    s.started = new Promise(function (resolve, reject) { s.resolve = resolve; s.reject = reject; });
    this.session = s;
    this.paused = false;
    function current() { return self.session === s; }
    function fail(err) {
      if (!current()) return;
      var hadStarted = s.startTime !== null;
      self.pause(err);
      if (hadStarted && self.options.onError) self.options.onError(err);
    }
    // Einladungen/HTML, falsche Codecs und stumme Verbindungen begrenzen.
    s.timeout = setTimeout(function () { fail(new Error("Keine decodierbaren Audiodaten")); }, 12000);

    function schedule(channelData, length, sampleRate) {
      if (!current() || !length) return;
      var buffer = self.ctx.createBuffer(channelData.length, length, sampleRate);
      channelData.forEach(function (data, i) { buffer.copyToChannel(data, i); });
      scheduleBuffer(buffer);
    }

    function scheduleBuffer(buffer) {
      if (!current()) return;
      var node = self.ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(s.gain);
      s.gain.gain.value = self.volume;
      // Anfangspuffer gegen Netzjitter; danach lückenlos auf der Audio-Uhr.
      var when = Math.max(s.nextTime, self.ctx.currentTime + 0.35);
      if (s.startTime === null) s.startTime = when;
      s.nextTime = when + buffer.duration;
      s.nodes.add(node);
      node.onended = function () { s.nodes.delete(node); node.disconnect(); };
      node.start(when);
      self.readyState = 4;
      clearTimeout(s.timeout);
      s.resolve();
    }

    async function waitForBuffer() {
      // Auch bei Pause/Hintergrund keine unbegrenzte PCM-Warteschlange.
      while (current() && s.nextTime > self.ctx.currentTime + 3) {
        await new Promise(function (resolve) { setTimeout(resolve, 100); });
      }
    }

    async function run() {
      var reader;
      try {
        if (self.options.type === "hls") {
          await window.RadioPlaylists.playHlsPcm(self.src, s.controller.signal, function (bytes) {
            return self.ctx.decodeAudioData(bytes);
          }, async function (buffer) {
            await waitForBuffer();
            scheduleBuffer(buffer);
          });
          if (current() && s.startTime === null) throw new Error("HLS enthält kein decodierbares Audio");
          return;
        }
        if (self.options.type === "mp3") {
          await loadMpegDecoder();
          if (!current()) return;
          s.decoder = new window["mpg123-decoder"].MPEGDecoder({ enableGapless: false });
          await s.decoder.ready;
        } else {
          s.decoder = new AudioDecoder({
            output: function (data) {
              try {
                if (!current()) return;
                var channels = [];
                for (var c = 0; c < data.numberOfChannels; c++) {
                  var samples = new Float32Array(data.numberOfFrames);
                  data.copyTo(samples, { planeIndex: c, format: "f32-planar" });
                  channels.push(samples);
                }
                schedule(channels, data.numberOfFrames, data.sampleRate);
              } catch (err) { fail(err); }
              finally { data.close(); }
            },
            error: fail
          });
        }
        if (!current()) return;
        // Keine Icy-MetaData-Anforderung: der Body enthält ausschließlich Audio.
        var response = await fetch(self.src, { mode: "cors", credentials: "omit", signal: s.controller.signal });
        if (!current()) return;
        if (!response.ok || !response.body) throw new Error("Stream HTTP " + response.status);
        var mime = (response.headers.get("Content-Type") || "").toLowerCase();
        if (/html|mpegurl|text\//.test(mime)) throw new Error("Kein direkter Audiostream");
        if (response.headers.get("icy-metaint")) throw new Error("Unerwartete ICY-Metadaten");
        reader = response.body.getReader();
        var pending = new Uint8Array(0), timestamp = 0;
        var rates = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
        while (current()) {
          await waitForBuffer();
          if (!current()) return;
          var part = await reader.read();
          if (!current()) return;
          if (part.done) throw new Error("Livestream beendet");
          s.bytes += part.value.length;
          if (self.options.type === "mp3") {
            var pcm = s.decoder.decode(part.value);
            schedule(pcm.channelData, pcm.samplesDecoded, pcm.sampleRate);
          } else {
            var joined = new Uint8Array(pending.length + part.value.length);
            joined.set(pending); joined.set(part.value, pending.length);
            var offset = 0;
            while (offset + 7 <= joined.length) {
              // ADTS-Frames dürfen über beliebige HTTP-Chunkgrenzen reichen.
              if (joined[offset] !== 255 || (joined[offset + 1] & 246) !== 240) { offset++; continue; }
              var length = ((joined[offset + 3] & 3) << 11) | (joined[offset + 4] << 3) | (joined[offset + 5] >> 5);
              if (length < 7) { offset++; continue; }
              if (offset + length > joined.length) break;
              var rate = rates[(joined[offset + 2] >> 2) & 15];
              if (!rate) throw new Error("Ungültige AAC-Samplerate");
              if (s.decoder.state === "unconfigured") {
                var profile = (joined[offset + 2] >> 6) + 1;
                s.decoder.configure({ codec: "mp4a.40." + profile, sampleRate: rate,
                  numberOfChannels: ((joined[offset + 2] & 1) << 2) | (joined[offset + 3] >> 6) });
              }
              s.decoder.decode(new EncodedAudioChunk({ type: "key", timestamp: Math.round(timestamp),
                data: joined.subarray(offset, offset + length) }));
              timestamp += 1024 * ((joined[offset + 6] & 3) + 1) / rate * 1000000;
              offset += length;
            }
            pending = joined.slice(offset);
            // Ausgabe abwarten, damit auch der Decoder keine Frames anhäuft.
            if (s.decoder.state === "configured") await s.decoder.flush();
          }
          if (s.startTime === null && s.bytes > 512 * 1024) throw new Error("Audiocodec nicht erkannt");
        }
      } catch (err) { fail(err); }
      finally {
        if (reader) {
          try { await reader.cancel(); } catch (err) {}
          reader.releaseLock();
        }
        try {
          if (s.decoder) {
            if (self.options.type === "mp3") s.decoder.free();
            else if (s.decoder.state !== "closed") s.decoder.close();
          }
        } catch (err) { /* Initialisierung kann vor dem Abbruch fehlgeschlagen sein. */ }
      }
    }
    run();
    return s.started;
  };

  RadioPCMStream.prototype.setVolume = function (value) {
    this.volume = value;
    if (this.session) this.session.gain.gain.value = value;
  };
  window.RadioPCMStream = RadioPCMStream;
})();
