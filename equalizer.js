/* Siebenband-Equalizer: Drehregler, gespeicherte Pegel und Web-Audio-Filter. */
(function () {
  "use strict";

  var STORAGE_KEY = "music-equalizer-v1";
  var MAX_GAIN = 10;
  var BANDS = [
    { low: 20, high: 60, label: "20–60", unit: "Hz" },
    { low: 60, high: 250, label: "60–250", unit: "Hz" },
    { low: 250, high: 500, label: "250–500", unit: "Hz" },
    { low: 500, high: 2000, label: "0,5–2", unit: "kHz" },
    { low: 2000, high: 4000, label: "2–4", unit: "kHz" },
    { low: 4000, high: 6000, label: "4–6", unit: "kHz" },
    { low: 6000, high: 16000, label: "6–16", unit: "kHz" }
  ];
  var gains = BANDS.map(function () { return 0; });
  var lastGains = gains.slice();
  var neutral = true;
  var controls = [];
  var filters = [];
  var context = null;
  var storageFailed = false;
  var neutralButton = document.getElementById("eq-reset");
  var note = document.getElementById("eq-note");

  function normalize(value) {
    if (typeof value !== "number" || !Number.isFinite(value)) return 0;
    return Math.round(Math.max(-MAX_GAIN, Math.min(MAX_GAIN, value)) * 10) / 10;
  }

  function readSettings() {
    var raw;
    try { raw = localStorage.getItem(STORAGE_KEY); }
    catch (err) { storageFailed = true; return null; }
    try {
      var saved = JSON.parse(raw);
      if (saved && saved.version === 1 && Array.isArray(saved.gains) && saved.gains.length === BANDS.length) {
        var restored = saved.gains.map(normalize);
        var previous = Array.isArray(saved.lastGains) && saved.lastGains.length === BANDS.length ? saved.lastGains.map(normalize) : restored.slice();
        var flat = typeof saved.neutral === "boolean" ? saved.neutral : restored.every(function (value) { return value === 0; });
        return { gains: flat ? BANDS.map(function () { return 0; }) : restored, lastGains: previous, neutral: flat };
      }
    } catch (err) { /* Ungültige gespeicherte Daten ergeben einen neutralen EQ. */ }
    return { gains: BANDS.map(function () { return 0; }), lastGains: BANDS.map(function () { return 0; }), neutral: true };
  }

  function saveSettings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, gains: gains, lastGains: lastGains, neutral: neutral })); }
    catch (err) { storageFailed = true; /* Regler bleiben für diese Sitzung nutzbar. */ }
  }

  function formatGain(value) {
    return (value > 0 ? "+" : value < 0 ? "−" : "") + Math.abs(value).toFixed(1).replace(".", ",");
  }

  function paintControl(index) {
    var control = controls[index];
    var value = gains[index];
    control.input.value = String(value);
    control.input.setAttribute("aria-valuetext", formatGain(value) + " Dezibel");
    control.knob.style.setProperty("--eq-angle", (value / MAX_GAIN * 135) + "deg");
    control.output.textContent = formatGain(value) + " dB";
  }

  function paintNeutralButton() {
    neutralButton.setAttribute("aria-pressed", neutral ? "true" : "false");
    neutralButton.title = neutral ? "Letzte EQ-Einstellung wiederherstellen" : "Equalizer neutral schalten";
  }

  function paintAll() {
    controls.forEach(function (control, index) { paintControl(index); applyGain(index); });
    paintNeutralButton();
  }

  function applyGain(index) {
    if (!filters[index]) return;
    var parameter = filters[index].gain;
    var now = context.currentTime;
    // Änderungen weich übernehmen, auch während eines laufenden Ziehens.
    if (typeof parameter.cancelAndHoldAtTime === "function") parameter.cancelAndHoldAtTime(now);
    else {
      var current = parameter.value;
      parameter.cancelScheduledValues(now);
      parameter.setValueAtTime(current, now);
    }
    parameter.setTargetAtTime(gains[index], now, 0.015);
  }

  function changeGain(index, value) {
    var next = normalize(value);
    if (gains[index] === next) return;
    gains[index] = next;
    neutral = false;
    lastGains = gains.slice();
    paintControl(index);
    applyGain(index);
    paintNeutralButton();
    saveSettings();
  }

  function refresh() {
    var saved = storageFailed ? null : readSettings();
    if (saved) {
      gains = saved.gains;
      lastGains = saved.lastGains;
      neutral = saved.neutral;
    }
    paintAll();
  }

  var container = document.getElementById("rta");
  var template = document.getElementById("eq-band-template");
  BANDS.forEach(function (band, index) {
    var element = template.content.firstElementChild.cloneNode(true);
    var input = element.querySelector("input");
    var knob = element.querySelector(".eq-knob");
    var output = element.querySelector("output");
    element.querySelector(".eq-band__frequency").textContent = band.label;
    element.querySelector(".eq-band__unit").textContent = band.unit;
    input.id = "eq-gain-" + index;
    input.setAttribute("aria-label", band.low + " bis " + band.high + " Hertz, Verstärkung");
    output.setAttribute("for", input.id);
    controls.push({ element: element, input: input, knob: knob, output: output });
    container.appendChild(element);

    input.addEventListener("input", function () { changeGain(index, Number(input.value)); });
    knob.addEventListener("dblclick", function () { if (!input.disabled) changeGain(index, 0); });

    var drag = null;
    knob.addEventListener("pointerdown", function (event) {
      if (input.disabled || !event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      input.focus({ preventScroll: true });
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, gain: gains[index] };
      knob.setPointerCapture(event.pointerId);
    });
    knob.addEventListener("pointermove", function (event) {
      if (input.disabled) { drag = null; return; }
      if (!drag || drag.id !== event.pointerId) return;
      var delta = (drag.y - event.clientY + event.clientX - drag.x) / 30;
      changeGain(index, drag.gain + delta);
    });
    function finishDrag(event) {
      if (drag && drag.id === event.pointerId) drag = null;
    }
    knob.addEventListener("pointerup", finishDrag);
    knob.addEventListener("pointercancel", finishDrag);
    knob.addEventListener("lostpointercapture", finishDrag);
  });

  neutralButton.addEventListener("click", function () {
    if (neutral) {
      gains = lastGains.slice();
      neutral = false;
    } else {
      lastGains = gains.slice();
      gains = BANDS.map(function () { return 0; });
      neutral = true;
    }
    paintAll();
    saveSettings();
  });

  function disconnect() {
    filters.forEach(function (filter) { filter.disconnect(); });
    filters = [];
    context = null;
  }

  function connect(audioContext, destination) {
    disconnect();
    context = audioContext;
    BANDS.forEach(function (band, index) {
      var filter = context.createBiquadFilter();
      filter.type = "peaking";
      var center = Math.sqrt(band.low * band.high);
      filter.frequency.value = Math.min(center, context.sampleRate / 2 - 1);
      filter.Q.value = center / (band.high - band.low);
      filter.gain.value = gains[index];
      filters.push(filter);
      if (index > 0) filters[index - 1].connect(filter);
    });
    filters[filters.length - 1].connect(destination);
    return filters[0];
  }

  function setAvailable(available) {
    controls.forEach(function (control) {
      control.input.disabled = !available;
      control.element.classList.toggle("is-unavailable", !available);
    });
    neutralButton.disabled = !available;
    note.hidden = available;
  }

  window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY || event.key === null) refresh();
  });
  refresh();
  setAvailable(!!(window.AudioContext || window.webkitAudioContext));
  window.RadioEqualizer = { bands: BANDS, connect: connect, disconnect: disconnect, refresh: refresh, setAvailable: setAvailable };
})();
