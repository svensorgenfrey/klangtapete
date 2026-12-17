/* Gemeinsamer Audioplayer mit RTA und WebKit-Ersatzwiedergabe. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var announcer = $("announcer");
  var playingCard = null;
  var playToken = 0;
  var paused = false;

  var player = $("player");
  var playerName = $("player-name");
  var stopBtn = $("stop");
  var pauseBtn = $("pause");
  var volumeEl = $("volume");
  var equalizer = window.RadioEqualizer;
  var equalizerInput = null;
  var metadata = window.RadioMetadata;

  var audio = new Audio();
  audio.preload = "none";
  audio.crossOrigin = "anonymous";   // nötig, damit der AnalyserNode echte Daten bekommt

  // Ersatz-Element ohne CORS/Web-Audio für Sender, die keine CORS-Header liefern
  var plainAudio = new Audio();
  plainAudio.preload = "none";
  var plainAudioUnlocked = false;

  function unlockPlainAudio() {
    if (plainAudioUnlocked) return;
    // Safari erlaubt spätere Ersatzwiedergabe nur auf einem bereits im Tap
    // freigegebenen Element. 10 ms echte Stille, keine zweite Streamverbindung.
    var silence = "data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";
    plainAudio.src = silence;
    plainAudioUnlocked = true;
    var p = plainAudio.play();
    if (p && typeof p.then === "function") p.then(function () {
      // Ein inzwischen gestarteter Ersatzstream darf nicht pausiert werden.
      if (plainAudio.getAttribute("src") === silence) plainAudio.pause();
    }, function () { plainAudioUnlocked = false; });
  }

  /* Hosts, die nachweislich kein Access-Control-Allow-Origin senden: dort
     liefe der AnalyserNode nur mit Stille. Sie spielen ohne Analyse, damit
     gar nicht erst ein CORS-Fehler im Log auftaucht. Alle anderen Streams
     werden analysiert; scheitert einer, greift derselbe Ersatzweg. */
  var NO_CORS_HOSTS = {
    "0n-klassik.radionetz.de": 1,
    "icecast.walmradio.com": 1,
    "mediaserv73.live-streams.nl": 1,
    "play10.tikast.com": 1,
    "stream.chillhouse-live.com": 1,
    "stream.integracionvirtual.com": 1
  };

  function hostOf(url) {
    var m = String(url).match(/^[a-z]+:\/\/([^\/:?#]+)/i);
    return m ? m[1].toLowerCase() : "";
  }

  /* ---------- Real-Time-Analysator (7 Bänder, echte Pegel) ---------- */
  var rtaEl = $("rta");
  var bandFills = rtaEl ? Array.prototype.slice.call(rtaEl.querySelectorAll(".rta__fill")) : [];
  var BAND_RANGES = equalizer.bands.map(function (band) { return [band.low, band.high]; });
  var levels = [0, 0, 0, 0, 0, 0, 0];
  var overloads = levels.map(function () { return false; });
  var overloadUntil = levels.map(function () { return 0; });
  var RTA_NOISE_FLOOR = 25.5;        // 10 % von 255
  var RTA_DISPLAY_MAX = 204;         // bisherige Vollaussteuerung bei 80 %
  var OVERLOAD_HOLD_MS = 1000;

  var audioCtx = null;
  var analyser = null;
  var freqData = null;
  var binHz = 0;
  var rtaRaf = 0;

  // Analyse über CORS-Element oder PCM-Stream; Ersatz-Element ohne Analyse.
  var activeAudio = audio;
  var pcmAudio = null;
  var playlistSession = null;
  // iPadOS meldet im Desktopmodus "Macintosh"; auch dort läuft WebKit.
  var ua = navigator.userAgent;
  var usePCMStream = /AppleWebKit/.test(ua) &&
    (!/Chrome|Chromium|Edg\//.test(ua) || /iPad|iPhone|iPod/.test(ua) ||
     (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

  var analyserSrc = null;
  var analysisBroken = false;       // Graph/Element dauerhaft nicht analysierbar
  var analysisFailedStreams = {};   // fehlgeschlagene Analyse-URLs, inklusive Proxys
  var zeroFrames = 0;               // aufeinanderfolgende Frames mit Peak 0
  var rtaFrames = 0;                // Frame-Zähler für periodisches Resume
  var lastAudioTime = 0;            // currentTime-Vergleich für Stillstand

  /* Diagnose ausschließlich in der Konsole, nie in der UI. */

  function rtaLog() {
    if (!window.console || !console.info) return;
    var args = Array.prototype.slice.call(arguments);
    args.unshift("[rta]");
    console.info.apply(console, args);
  }

  var resumePending = null;         // laufendes resume()-Promise (iOS: nicht stapeln)

  /* WebKit/iOS: Der AudioContext startet "suspended" (Safari auch "interrupted").
     resume() muss aus dem Tap-Handler kommen und wird nach 'playing', bei
     visibilitychange/pageshow/focus und nach Unterbrechungen erneut versucht. */
  function resumeAudioContext(fromGesture) {
    if (!audioCtx || typeof audioCtx.resume !== "function") {
      return Promise.resolve(!!(audioCtx && audioCtx.state === "running"));
    }
    if (audioCtx.state === "running") return Promise.resolve(true);
    // Ein außerhalb einer Geste gestartetes resume() kann bei iOS ewig offen
    // bleiben. Ein neuer Tap muss trotzdem erneut resume() aufrufen können.
    if (resumePending && !fromGesture) return resumePending;
    var p;
    try { p = audioCtx.resume(); }
    catch (e) { rtaLog("resume() warf", e && e.name); return Promise.resolve(false); }
    if (!p || typeof p.then !== "function") {
      return Promise.resolve(audioCtx.state === "running");
    }
    var pending = p.then(function () {
      if (resumePending === pending) resumePending = null;
      return !!audioCtx && audioCtx.state === "running";
    }, function (err) {
      if (resumePending === pending) resumePending = null;
      rtaLog("resume() abgelehnt", err && err.name);
      return false;
    });
    resumePending = pending;
    return pending;
  }

  /* Graph genau einmal bauen. Bei direkter PCM-Wiedergabe hängt der Decoder
     am Analyser; nur native Wiedergabe braucht eine MediaElementSource. */
  function buildAudioGraph(directPCM) {
    if (analyser && (directPCM || analyserSrc)) return true;
    if (analysisBroken) return false;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      analysisBroken = true;
      rtaLog("kein AudioContext verfügbar – Wiedergabe ohne Analyse");
      return false;
    }
    try { if (!audioCtx) audioCtx = new Ctx(); }
    catch (e) {
      rtaLog("AudioContext-Erzeugung fehlgeschlagen", e && e.name);
      audioCtx = null; analysisBroken = true;
      return false;
    }
    // Noch im selben Tap anstoßen; das Promise bewusst nicht abwarten, damit
    // play() direkt in der User-Gesture bleibt.
    resumeAudioContext(true);
    try {
      if (!analyser) {
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 4096;
        analyser.smoothingTimeConstant = 0.72;
        analyser.minDecibels = -90;
        analyser.maxDecibels = -10;
        analyser.connect(audioCtx.destination);
        freqData = new Uint8Array(analyser.frequencyBinCount);
        binHz = (audioCtx.sampleRate / 2) / freqData.length;
        equalizerInput = equalizer.connect(audioCtx, analyser);
      }
      if (!directPCM && !analyserSrc) {
        analyserSrc = audioCtx.createMediaElementSource(audio);
        analyserSrc.connect(equalizerInput);
      }
      rtaLog("Graph bereit · state=" + audioCtx.state + " · " + audioCtx.sampleRate + " Hz");
      return true;
    } catch (e) {
      rtaLog("createMediaElementSource fehlgeschlagen", e && e.name);
      // Das Element hängt jetzt evtl. an einem toten Graph → nie wieder analysieren.
      analysisBroken = true;
      try { if (analyserSrc) analyserSrc.disconnect(); } catch (e2) {}
      try { if (analyser) analyser.disconnect(); } catch (e2) {}
      equalizer.disconnect();
      equalizerInput = null;
      try { if (audioCtx) audioCtx.close().catch(function () {}); } catch (e2) {}
      resumePending = null;
      analyserSrc = null; analyser = null; audioCtx = null; freqData = null;
      return false;
    }
  }

  function canAnalyseHost(url) {
    if (analysisBroken) return false;
    if (!window.AudioContext && !window.webkitAudioContext) return false;
    var host = hostOf(url);
    return !NO_CORS_HOSTS[host] && !analysisFailedStreams[url];
  }

  function analysisUrlOf(card) {
    return card.station.analysisUrl || card.station.url;
  }

  function setLevels(next) {
    for (var i = 0; i < bandFills.length; i++) {
      bandFills[i].style.setProperty("--level", next[i].toFixed(3));
      bandFills[i].classList.toggle("is-overloaded", overloads[i]);
    }
  }

  function rtaFrame(now) {
    rtaRaf = requestAnimationFrame(rtaFrame);
    var target = [0, 0, 0, 0, 0, 0, 0];
    var live = analyser && activeAudio !== plainAudio && !player.hidden && !paused && !activeAudio.paused;
    if (live) {
      rtaFrames++;
      if (audioCtx && audioCtx.state !== "running" && (rtaFrames % 30 === 0)) {
        resumeAudioContext();   // iOS: Context kann jederzeit erneut einschlafen
      }
      analyser.getByteFrequencyData(freqData);
      var peak = 0;
      for (var b = 0; b < BAND_RANGES.length; b++) {
        var lo = Math.max(1, Math.floor(BAND_RANGES[b][0] / binHz));
        var hi = Math.min(freqData.length - 1, Math.ceil(BAND_RANGES[b][1] / binHz));
        var sum = 0, n = 0;
        for (var i = lo; i <= hi; i++) { sum += freqData[i]; n++; }
        var avg = n ? sum / n : 0;                       // 0..255
        if (avg > peak) peak = avg;
        var norm = (avg - RTA_NOISE_FLOOR) / (RTA_DISPLAY_MAX - RTA_NOISE_FLOOR);
        // Vor dem Begrenzen prüfen; jede Überschreitung erneuert die Haltezeit.
        if (avg > RTA_DISPLAY_MAX) {
          overloads[b] = true;
          overloadUntil[b] = now + OVERLOAD_HOLD_MS;
          levels[b] = 1;
        } else if (avg < RTA_DISPLAY_MAX && now >= overloadUntil[b]) {
          overloads[b] = false;
        }
        target[b] = Math.max(0, Math.min(1, norm));
      }
      // WebKit/CORS: liefert der Analyser dauerhaft nur Nullen, obwohl der
      // Stream nachweislich fortschreitet, ist die MediaElementSource stumm →
      // Ersatzweg mit Ton. currentTime-Guard verhindert Fehlauslösung bei
      // Puffer-Stillstand (dort ist der Stream selbst gerade stumm).
      if (peak > 0) {
        zeroFrames = 0;
      } else if (activeAudio === audio && audioCtx && audioCtx.state === "running" && audio.currentTime > lastAudioTime) {
        zeroFrames++;
        if (zeroFrames >= 240 && !analysisBroken) {
          rtaLog("Analyser liefert dauerhaft Nullen auf " + hostOf(
            playingCard ? playingCard.station.url : "") + " – wechsle auf Wiedergabe ohne Analyse");
          var card = playingCard;
          zeroFrames = 0;
          if (card) fallbackToPlain(card);
          return;
        }
      }
      lastAudioTime = activeAudio.currentTime;
    } else {
      zeroFrames = 0;
      overloads.forEach(function (value, index) {
        if (now >= overloadUntil[index]) overloads[index] = false;
      });
    }
    for (var k = 0; k < 7; k++) {
      // schneller Ausschlag, weiches Zurückfallen
      var rate = target[k] > levels[k] ? 0.55 : 0.12;
      levels[k] += (target[k] - levels[k]) * rate;
      if (levels[k] < 0.004) levels[k] = 0;
    }
    setLevels(levels);
    if (levels.every(function (v) { return v === 0; }) && !overloads.some(Boolean) && (player.hidden || paused)) {
      cancelAnimationFrame(rtaRaf);
      rtaRaf = 0;
    }
  }

  function startRta() {
    if (!rtaRaf) rtaRaf = requestAnimationFrame(rtaFrame);
  }

  function resetRta() {
    levels = [0, 0, 0, 0, 0, 0, 0];
    overloads = levels.map(function () { return false; });
    overloadUntil = levels.map(function () { return 0; });
    zeroFrames = 0;
    lastAudioTime = 0;
    setLevels(levels);
  }

  /* ---------- Playback (ein gemeinsamer Player) ---------- */
  function setPlayingUI(card, isPlaying) {
    if (!card) return;
    var on = isPlaying;
    card.el.classList.toggle("is-playing", on);
    card.btn.setAttribute("aria-pressed", on ? "true" : "false");
    card.btn.setAttribute("aria-label", (on ? "Stop " : "Abspielen ") + card.station.name);
    card.btn.querySelector(".btn-label").textContent = on ? "Stop" : "Play";
    if (on) {
      card.status.classList.remove("is-error");
      card.status.querySelector(".status-text").textContent = "läuft";
    } else if (!card.status.classList.contains("is-error")) {
      card.status.querySelector(".status-text").textContent = "bereit";
    }
  }

  function syncPauseUI() {
    player.classList.toggle("is-paused", paused);
    pauseBtn.setAttribute("aria-pressed", paused ? "true" : "false");
    pauseBtn.setAttribute("aria-label", paused ? "Wiedergabe fortsetzen" : "Pausieren");
  }

  function stop() {
    playToken++;                       // laufende play()-Promises entwerten
    metadata.stop();
    resetPlayback();
    if (playingCard) setPlayingUI(playingCard, false);
    playingCard = null;
    paused = false;
    player.hidden = true;
    resetRta();
    syncPauseUI();
  }

  /* Wiedergabe ohne Analyse (CORS-sicher): zuerst das analysierte Element
     stummschalten, sonst liefen beide Elemente gleichzeitig hörbar. */
  function fallbackToPlain(card) {
    var token = ++playToken;
    analysisFailedStreams[analysisUrlOf(card)] = 1;
    resetPlayback();
    startOn(plainAudio, card, token);
  }

  function fallbackFrom(el, card) {
    // HLS-Varianten außerhalb des PCM-Pfads bleiben über den HLS-Player abspielbar.
    if (el === pcmAudio && card.station.type === "hls" && buildAudioGraph(false)) {
      var token = ++playToken;
      resetPlayback();
      startOn(audio, card, token);
    } else {
      fallbackToPlain(card);
    }
  }

  function resetPlayback() {
    if (playlistSession) { playlistSession.destroy(); playlistSession = null; }
    if (pcmAudio) { pcmAudio.pause(); pcmAudio = null; }
    [audio, plainAudio].forEach(function (element) {
      element.pause();
      element.removeAttribute("src");
      element.load();
    });
    activeAudio = audio;
  }

  function showPlaybackError(card, name) {
    card.status.classList.add("is-error");
    card.status.querySelector(".status-text").textContent = "nicht erreichbar";
    stop();
    announcer.textContent = card.station.name + ": Stream konnte nicht gestartet werden (" + name + ").";
  }

  function startOn(el, card, token) {
    activeAudio = el;
    equalizer.refresh();
    equalizer.setAvailable(el !== plainAudio && !!equalizerInput);
    syncVolume();
    // Der Originalstream bleibt der Ersatzweg, falls der eigene Proxy ausfällt.
    var url = el === plainAudio ? card.station.url : analysisUrlOf(card);
    var playlist = el !== pcmAudio && (card.station.type === "hls" || card.station.type === "playlist");
    var playPromise;
    if (playlist) {
      playlistSession = window.RadioPlaylists.attach(el, url, card.station.type, function (err) {
        if (token !== playToken) return;
        if (el !== plainAudio) fallbackFrom(el, card);
        else showPlaybackError(card, err.message);
      });
      playPromise = playlistSession.ready.then(function () {
        if (token !== playToken) throw new DOMException("Wiedergabe beendet", "AbortError");
        return el.play();
      });
    } else {
      el.src = url;
      playPromise = el.play();
    }
    var started = false;
    function markStarted() {
      if (started) return;
      started = true;
      card.status.querySelector(".status-text").textContent = "läuft";
      announcer.textContent = "Wiedergabe gestartet: " + card.station.name;
      if (el !== plainAudio) resumeAudioContext();
      startRta();
    }

    if (!playPromise || typeof playPromise.then !== "function") {
      markStarted();
      return;
    }
    // iOS kann bei einem toten Stream das play()-Promise offen lassen.
    // Bereits laufende Wiedergabe erkennen, sonst nach acht Sekunden ausweichen.
    var settle = setTimeout(function () {
      if (token !== playToken || started) return;
      if (!el.paused && el.readyState >= 2) { markStarted(); return; }
      if (el.error || el.readyState === 0) {
        if (el !== plainAudio) fallbackFrom(el, card);
        else showPlaybackError(card, el.error ? (el.error.code || "Stream-Fehler") : "keine Daten");
      }
    }, 8000);
    playPromise.then(function () {
      clearTimeout(settle);
      if (token !== playToken) return;
      markStarted();
    }).catch(function (err) {
      clearTimeout(settle);
      if (token !== playToken || started) return;
      var name = err && err.name ? err.name : "Fehler";
      rtaLog("play() abgelehnt auf " + hostOf(card.station.url), err && err.message || name);
      if (el !== plainAudio) fallbackFrom(el, card);
      else showPlaybackError(card, name);
    });
  }

  function syncVolume() {
    var targetVolume = parseFloat(volumeEl.value);
    var vol = Number.isFinite(targetVolume) ? targetVolume : 0.8;
    audio.volume = vol;
    plainAudio.volume = vol;
    if (pcmAudio) pcmAudio.setVolume(vol);
  }

  function toggle(card) {
    if (playingCard === card) { stop(); return; }
    play(card);
  }

  function playRandom(cards) {
    var others = cards.filter(function (card) { return card !== playingCard; });
    var choices = others.length ? others : cards;
    if (!choices.length) return;
    var card = choices[Math.floor(Math.random() * choices.length)];
    if (card === playingCard) {
      if (paused) pauseToggle();
    } else {
      play(card);
    }
  }

  function play(card) {
    stop();

    var token = ++playToken;
    var url = analysisUrlOf(card);
    playingCard = card;
    setPlayingUI(card, true);
    player.hidden = false;
    playerName.textContent = card.station.name;   // nur der Sendername
    metadata.start(card.station.url);
    card.status.querySelector(".status-text").textContent = "verbindet …";

    if (card.station.type === "hls" || card.station.type === "playlist") unlockPlainAudio();

    var directPCM = usePCMStream && window.RadioPCMStream &&
      RadioPCMStream.isSupported(card.station.type);
    // Context synchron im Tap entsperren; PCM umgeht WebKits native
    // Icecast-Anbindung, die trotz hörbarer Musik nur Null-Samples liefert.
    if (canAnalyseHost(url) && buildAudioGraph(directPCM)) {
      resumeAudioContext(true);
      if (directPCM) {
        unlockPlainAudio();
        pcmAudio = new RadioPCMStream(audioCtx, equalizerInput, {
          type: card.station.type,
          onError: function (err) {
            if (playingCard !== card || activeAudio !== pcmAudio) return;
            rtaLog("PCM-Stream fehlgeschlagen", err && err.message);
            fallbackFrom(pcmAudio, card);
          }
        });
        startOn(pcmAudio, card, token);
      } else {
        startOn(audio, card, token);
      }
    } else {
      startOn(plainAudio, card, token);
    }
  }

  audio.addEventListener("error", function () {
    if (!playingCard || activeAudio !== audio) return;
    fallbackToPlain(playingCard);   // ohne Analyse weiterhören
  });

  plainAudio.addEventListener("error", function () {
    if (!playingCard || activeAudio !== plainAudio) return;
    showPlaybackError(playingCard, plainAudio.error ? plainAudio.error.code : "Stream-Fehler");
  });

  function pauseToggle() {
    if (!playingCard) return;
    if (!paused) {
      playToken++;
      paused = true;
      metadata.pause();
      activeAudio.pause();
      syncPauseUI();
      playingCard.status.querySelector(".status-text").textContent = "pausiert";
      announcer.textContent = "Wiedergabe pausiert.";
      return;
    }
    var token = ++playToken;
    paused = false;
    metadata.resume();
    equalizer.refresh();
    syncPauseUI();
    playingCard.status.querySelector(".status-text").textContent = "läuft";
    if (activeAudio === audio || activeAudio === pcmAudio) resumeAudioContext(true);
    var pr = activeAudio.play();
    if (pr && typeof pr.then === "function") {
      pr.then(function () {
        if (token !== playToken) return;
        announcer.textContent = "Wiedergabe fortgesetzt.";
        if (activeAudio === audio || activeAudio === pcmAudio) resumeAudioContext();
        startRta();
      }).catch(function (err) {
        if (token !== playToken) return;
        paused = true;
        metadata.pause();
        syncPauseUI();
        if (playingCard) playingCard.status.querySelector(".status-text").textContent = "pausiert";
        announcer.textContent = "Stream konnte nicht fortgesetzt werden (" + (err && err.name ? err.name : "Fehler") + ").";
      });
    }
  }

  /* iOS/WebKit unterbricht Audio bei Hintergrund/Unterbrechungen (Telefonat,
     App-Wechsel). Nach Rückkehr Context erneut wecken und die Analyse wieder
     anstoßen, statt dauerhaft flache Bänder zu zeigen. */
  function wakeAudio() {
    if (!analyser) return;
    if (!playingCard || paused || activeAudio === plainAudio) return;
    resumeAudioContext();
    if (!activeAudio.paused) {
      startRta();
      zeroFrames = 0;
    } else if (activeAudio === audio || activeAudio === pcmAudio) {
      // Safari pausiert das Element bei Unterbrechung → im nächsten Kontakt
      // weiterspielen, ohne den Nutzerstatus zu verbiegen.
      var pr = activeAudio.play();
      if (pr && typeof pr.then === "function") {
        pr.then(function () { startRta(); }, function () { /* nächster Tap */ });
      }
    }
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) wakeAudio();
  });
  window.addEventListener("pageshow", wakeAudio);
  window.addEventListener("focus", wakeAudio);

  stopBtn.addEventListener("click", stop);
  pauseBtn.addEventListener("click", pauseToggle);
  volumeEl.addEventListener("input", syncVolume);

  function reconcileStations(groups) {
    if (!playingCard) return;
    var updated;
    Object.keys(groups).some(function (group) {
      updated = groups[group].find(function (station) { return station.id === playingCard.station.id; });
      return !!updated;
    });
    if (!updated || updated.url !== playingCard.station.url || updated.type !== playingCard.station.type ||
        updated.analysisUrl !== playingCard.station.analysisUrl) stop();
  }

  function rebindCard(card) {
    if (!playingCard || playingCard.station.id !== card.station.id) return card;
    // Ausstehende Audio-Callbacks verwenden weiterhin dieselbe Karte.
    var status = playingCard.status.querySelector(".status-text").textContent;
    Object.assign(playingCard, card);
    playerName.textContent = playingCard.station.name;
    setPlayingUI(playingCard, true);
    playingCard.status.querySelector(".status-text").textContent = status;
    return playingCard;
  }

  window.RadioPlayer = { toggle: toggle, playRandom: playRandom, stop: stop, reconcileStations: reconcileStations, rebindCard: rebindCard };
})();
