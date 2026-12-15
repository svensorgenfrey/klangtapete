/* Lokale Senderlisten: atomare IndexedDB-Schreibvorgänge und JSON-Validierung. */
(function () {
  "use strict";
  var GENRES = Object.keys(window.GROUPS_META);
  var defaults = window.STATIONS_GROUPS;
  var db = null;
  var lists;
  var seededDefaults;
  var channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("klangtapete-stations") : null;

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function id() {
    return typeof crypto.randomUUID === "function" ? crypto.randomUUID() : "station-" + Date.now() + "-" + Math.random().toString(36).slice(2);
  }
  function text(value, field, limit, required) {
    if (value == null && !required) return "";
    if (typeof value !== "string") throw new Error(field + " muss Text enthalten.");
    value = value.trim();
    if ((required && !value) || value.length > limit) throw new Error(field + ": bitte " + (required ? "1 bis " : "höchstens ") + limit + " Zeichen verwenden.");
    return value;
  }
  function url(value, field, optional) {
    value = text(value, field, 2048, !optional);
    if (!value && optional) return "";
    var parsed;
    try { parsed = new URL(value); } catch (err) { throw new Error(field + ": bitte eine vollständige HTTP- oder HTTPS-Adresse angeben."); }
    if (["https:", "http:"].indexOf(parsed.protocol) === -1 || parsed.username || parsed.password) {
      throw new Error(field + ": nur HTTP/HTTPS ohne Zugangsdaten ist erlaubt.");
    }
    return value;
  }
  function station(value, fallbackId) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Ungültiger Sendereintrag.");
    var result = {
      id: text(value.id || fallbackId || id(), "Sender-ID", 100, true),
      name: text(value.name, "Sendername", 150, true),
      country: text(value.country, "Land", 100, false),
      note: text(value.note, "Beschreibung", 2000, false),
      url: url(value.url, "Stream-Adresse", false),
      type: value.type,
      strict: value.strict !== false,
      tags: []
    };
    if (["mp3", "aac"].indexOf(result.type) === -1) throw new Error("Audioformat muss MP3 oder AAC sein.");
    if (value.strict != null && typeof value.strict !== "boolean") throw new Error("Die Moderationsangabe muss true oder false sein.");
    if (value.tags != null) {
      if (!Array.isArray(value.tags) || value.tags.length > 20) throw new Error("Höchstens 20 Stichwörter je Sender verwenden.");
      result.tags = value.tags.map(function (tag) { return text(tag, "Stichwort", 60, true); });
    }
    if (value.site) result.site = url(value.site, "Website", true);
    if (value.analysisUrl) {
      result.analysisUrl = value.analysisUrl === "walm-stream.php" ? value.analysisUrl : url(value.analysisUrl, "Analyse-Adresse", false);
    }
    return result;
  }
  function validate(source, seeded) {
    if (!source || typeof source !== "object" || Array.isArray(source) || Object.keys(source).length !== GENRES.length ||
        GENRES.some(function (genre) { return !Object.prototype.hasOwnProperty.call(source, genre); })) {
      throw new Error("Die Datei muss Listen für Klassik, House, Salsa und Jazz enthalten.");
    }
    var result = {}, ids = new Set(), count = 0;
    GENRES.forEach(function (genre) {
      if (!Array.isArray(source[genre])) throw new Error("Ungültige Senderliste für " + genre + ".");
      count += source[genre].length;
      if (count > 2000) throw new Error("Es sind höchstens 2000 Sender erlaubt.");
      result[genre] = source[genre].map(function (value, index) {
        var item = station(value, seeded ? "seed-" + genre + "-" + index : null);
        if (ids.has(item.id)) throw new Error("Sender-IDs müssen eindeutig sein.");
        ids.add(item.id);
        return item;
      });
    });
    return result;
  }
  function publish(value) {
    lists = value;
    window.STATIONS_GROUPS = lists;
    document.dispatchEvent(new CustomEvent("stationschange"));
  }
  function recordsToLists(records) {
    var result = {};
    GENRES.forEach(function (genre) {
      var record = records.find(function (item) { return item.genre === genre; });
      result[genre] = record ? record.stations : clone(seededDefaults[genre]);
    });
    return result;
  }
  function transaction(change) {
    if (!db) {
      try { return Promise.resolve(change ? validate(change(clone(lists))) : clone(lists)); }
      catch (err) { return Promise.reject(err); }
    }
    return new Promise(function (resolve, reject) {
      var tx = db.transaction("stationLists", change ? "readwrite" : "readonly");
      var store = tx.objectStore("stationLists");
      var request = store.getAll(), result, failure;
      request.onsuccess = function () {
        try {
          result = recordsToLists(request.result);
          if (change) {
            result = validate(change(result));
            GENRES.forEach(function (genre) { store.put({ genre: genre, stations: result[genre] }); });
          }
        } catch (err) { failure = err; tx.abort(); }
      };
      tx.oncomplete = function () { resolve(result); };
      tx.onabort = function () { reject(failure || tx.error || new Error("Senderlisten konnten nicht gespeichert werden.")); };
      tx.onerror = function () { /* onabort liefert den endgültigen Fehler. */ };
    });
  }
  async function mutate(change) {
    var value = await transaction(change);
    publish(value);
    if (channel && db) channel.postMessage("changed");
    return clone(value);
  }
  async function reload() {
    var value = await transaction();
    publish(value);
  }
  function addWFMUOnce() {
    var wfmu = seededDefaults.house.find(function (item) { return item.id === "seed-house-wfmu"; });
    // Ein alter stations.js-Cache darf die Ergänzung nicht als erledigt markieren.
    if (!wfmu) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(["stationLists", "defaultUpdates"], "readwrite");
      var updates = tx.objectStore("defaultUpdates");
      var store = tx.objectStore("stationLists");
      var applied = updates.get(wfmu.id);
      var failure;
      applied.onsuccess = function () {
        if (applied.result) return;
        var records = store.getAll();
        records.onsuccess = function () {
          try {
            var current = recordsToLists(records.result);
            var idExists = GENRES.some(function (genre) {
              return current[genre].some(function (item) { return item.id === wfmu.id; });
            });
            if (!idExists && !current.house.some(function (item) {
              return item.url === wfmu.url || item.name.trim().toLowerCase() === "wfmu";
            })) {
              current.house.push(clone(wfmu));
              store.put({ genre: "house", stations: current.house });
            }
            // Atomar mit dem Sender speichern; spätere Löschungen bleiben erhalten.
            updates.put({ id: wfmu.id });
          } catch (err) { failure = err; tx.abort(); }
        };
      };
      tx.oncomplete = function () { resolve(); };
      tx.onabort = function () { reject(failure || tx.error || new Error("WFMU konnte nicht ergänzt werden.")); };
      tx.onerror = function () { /* onabort liefert den endgültigen Fehler. */ };
    });
  }
  async function initialize() {
    seededDefaults = validate(defaults, true);
    lists = clone(seededDefaults);
    try {
      db = await new Promise(function (resolve, reject) {
        var settled = false;
        var request = indexedDB.open("klangtapete", 3);
        var timeout = setTimeout(function () { settled = true; reject(new Error("IndexedDB antwortet nicht.")); }, 5000);
        request.onupgradeneeded = function () {
          if (!request.result.objectStoreNames.contains("stationLists")) {
            request.result.createObjectStore("stationLists", { keyPath: "genre" });
          }
          if (!request.result.objectStoreNames.contains("defaultUpdates")) {
            request.result.createObjectStore("defaultUpdates", { keyPath: "id" });
          }
        };
        request.onsuccess = function () {
          if (settled) { request.result.close(); return; }
          settled = true; clearTimeout(timeout); resolve(request.result);
        };
        request.onerror = function () { settled = true; clearTimeout(timeout); reject(request.error); };
      });
      db.onversionchange = function () { db.close(); db = null; publish(lists); };
      // Vorhandene (auch leere) Listen erhalten; nur fehlende Genres initialisieren.
      lists = await transaction(function (current) { return current; });
      await addWFMUOnce();
      lists = await transaction();
    } catch (err) {
      if (db) db.close();
      db = null;
    }
    publish(lists);
    return lists;
  }

  window.StationStore = {
    ready: initialize(),
    get persistent() { return !!db; },
    get lists() { return lists; },
    save: function (value, genre, existingId) {
      if (GENRES.indexOf(genre) === -1) return Promise.reject(new Error("Ungültiges Genre."));
      return mutate(function (current) {
        var old, previousIndex = -1;
        GENRES.forEach(function (group) {
          var index = current[group].findIndex(function (item) { return item.id === existingId; });
          if (index !== -1) {
            old = current[group].splice(index, 1)[0];
            if (group === genre) previousIndex = index;
          }
        });
        if (existingId && !old) throw new Error("Dieser Sender wurde inzwischen entfernt. Bitte die Liste neu laden.");
        var next = Object.assign({}, value, { id: existingId || id() });
        delete next.analysisUrl;
        if (old && old.url === next.url && old.analysisUrl) next.analysisUrl = old.analysisUrl;
        var item = station(next);
        // Beim Bearbeiten im selben Genre die bisherige Position beibehalten.
        if (previousIndex >= 0) current[genre].splice(Math.min(previousIndex, current[genre].length), 0, item);
        else current[genre].push(item);
        return current;
      });
    },
    remove: function (stationId) {
      return mutate(function (current) {
        GENRES.forEach(function (genre) { current[genre] = current[genre].filter(function (item) { return item.id !== stationId; }); });
        return current;
      });
    },
    parseImport: function (raw) {
      if (raw.length > 5 * 1024 * 1024) throw new Error("Die JSON-Datei darf höchstens 5 MB groß sein.");
      var value;
      try { value = JSON.parse(raw); } catch (err) { throw new Error("Die Datei enthält kein gültiges JSON."); }
      if (!value || value.format !== "klangtapete-stations" || value.version !== 1) throw new Error("Keine unterstützte Klangtapete-Senderdatei (Version 1).");
      return validate(value.genres);
    },
    replace: function (value) {
      var checked = validate(value);
      return mutate(function () { return checked; });
    },
    restoreDefaults: function () {
      return mutate(function () { return clone(seededDefaults); });
    },
    exportJSON: async function () {
      var current = await transaction();
      return JSON.stringify({ format: "klangtapete-stations", version: 1, genres: current }, null, 2);
    }
  };
  if (channel) channel.onmessage = function () { if (db) reload().catch(function () {}); };
})();
