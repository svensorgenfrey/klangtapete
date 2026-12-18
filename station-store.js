/* Lokale Senderlisten: atomare IndexedDB-Schreibvorgänge und JSON-Validierung. */
(function () {
  "use strict";
  var GENRES = Object.keys(window.GROUPS_META);
  var defaults = window.STATIONS_GROUPS;
  var db = null;
  var lists;
  var seededDefaults;
  var channel = null;
  // Firefox kann die API anbieten und den Zugriff bei gesperrtem Speicher ablehnen.
  // Die optionale Synchronisation darf den Start der Senderlisten nicht verhindern.
  try {
    if (typeof BroadcastChannel === "function") channel = new BroadcastChannel("klangtapete-stations");
  } catch (err) {}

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
      region: text(value.region, "Region", 100, false),
      language: text(value.language, "Sprache", 150, false),
      verification: text(value.verification, "Prüfstatus", 200, false),
      note: text(value.note, "Beschreibung", 2000, false),
      url: url(value.url, "Stream-Adresse", false),
      type: value.type,
      strict: value.strict !== false,
      favorite: value.favorite === true,
      tags: []
    };
    if (["mp3", "aac", "hls", "playlist"].indexOf(result.type) === -1) throw new Error("Audioformat muss MP3, AAC, HLS oder M3U-Playlist sein.");
    if (value.strict != null && typeof value.strict !== "boolean") throw new Error("Die Moderationsangabe muss true oder false sein.");
    if (value.favorite !== undefined && typeof value.favorite !== "boolean") throw new Error("Der Favoritenstatus muss true oder false sein.");
    if (value.tags != null) {
      if (!Array.isArray(value.tags) || value.tags.length > 20) throw new Error("Höchstens 20 Stichwörter je Sender verwenden.");
      result.tags = value.tags.map(function (tag) { return text(tag, "Stichwort", 60, true); });
    }
    if (value.site) result.site = url(value.site, "Website", true);
    if (value.source) {
      result.source = text(value.source, "Quellen", 8192, true).split(/\s*\|\s*/).map(function (source) {
        return url(source, "Quelle", false);
      }).join(" | ");
    }
    if (value.analysisUrl) {
      // Der PHP-Endpunkt löst ausschließlich fest konfigurierte Sendernamen auf.
      result.analysisUrl = /^(?:walm-stream\.php|regional-stream\.php\?station=[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(value.analysisUrl)
        ? value.analysisUrl : url(value.analysisUrl, "Analyse-Adresse", false);
    }
    return result;
  }
  function validate(source, seeded) {
    if (!source || typeof source !== "object" || Array.isArray(source) || Object.keys(source).length !== GENRES.length ||
        GENRES.some(function (genre) { return !Object.prototype.hasOwnProperty.call(source, genre); })) {
      throw new Error("Die Datei muss Listen für " + GENRES.map(function (genre) { return window.GROUPS_META[genre].label; }).join(", ") + " enthalten.");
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
    if (channel && db) {
      try { channel.postMessage("changed"); } catch (err) { /* Lokale Speicherung war bereits erfolgreich. */ }
    }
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
  function updateDefaultsOnce(updateId, transform) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(["stationLists", "defaultUpdates"], "readwrite");
      var updates = tx.objectStore("defaultUpdates");
      var store = tx.objectStore("stationLists");
      var applied = updates.get(updateId), failure;
      applied.onsuccess = function () {
        if (applied.result) return;
        var records = store.getAll();
        records.onsuccess = function () {
          try {
            records.result.forEach(function (record) {
              var updated = record.stations.map(transform).filter(Boolean);
              if (updated.length !== record.stations.length || updated.some(function (item, index) {
                return item !== record.stations[index];
              })) {
                store.put({ genre: record.genre, stations: updated });
              }
            });
            // Nur einmal bereinigen; vom Nutzer reparierte URLs bleiben erhalten.
            updates.put({ id: updateId });
          } catch (err) { failure = err; tx.abort(); }
        };
      };
      tx.oncomplete = function () { resolve(); };
      tx.onabort = function () { reject(failure || tx.error || new Error("Sender-Voreinstellungen konnten nicht aktualisiert werden.")); };
      tx.onerror = function () { /* onabort liefert den endgültigen Fehler. */ };
    });
  }

  function removeUnavailableOnce() {
    var removed = ["https://stream.chillhouse-live.com/live", "https://stream.zeno.fm/v3ddfda0cf9uv", "https://s1.cdn1.iranseda.ir/liveedge/radio-avaa/playlist.m3u8"];
    return updateDefaultsOnce("remove-unavailable-20261216-nahost", function (item) {
      return removed.indexOf(item.url) === -1 ? item : null;
    });
  }

  var indiaChanges = new Map([
    ["seed-indien-25", { oldUrl: "https://playerservices.streamtheworld.com/api/livestream-redirect/SP_R3563475_SC" }],
    ["seed-indien-26", { oldUrl: "https://radio.garden/api/ara/content/listen/wnpDPXNr/channel.mp3" }],
    ["seed-indien-29", { oldUrl: "https://cast1.my-control-panel.com/proxy/radiomattoli/stream", remove: true }],
    ["seed-indien-32", { oldUrl: "https://radio.garden/api/ara/content/listen/Myo7zNpV/channel.mp3?1667634784436" }],
    ["seed-indien-45", { oldUrl: "https://play.dhakafm904.com/;" }],
    ["seed-indien-50", { oldUrl: "https://radiofoorti.fm/api/stream", remove: true }]
  ]);
  var indiaReplacements;
  var directStreamChanges = new Map();
  var africaRemoved = new Map([
    ["seed-afrika-16", "http://stream.trace.tv/trace_fm_ci-midfi.aac"],
    ["seed-afrika-22", "http://stream.zeno.fm/1y2c3qbgbchvv"],
    ["seed-afrika-24", "http://45.79.181.148:8004/;"],
    ["seed-afrika-37", "https://radio.southsidestereo.co.za/listen/southsidestereo/radio.mp3"],
    ["seed-afrika-44", "http://s3.voscast.com:10076/;"]
  ]);
  var africaAnalysis = new Map();
  var latinAudioPreviousUrls = new Map([
    ["seed-lateinamerika-8", "https://fogonera.b-cdn.net/stream"],
    ["seed-lateinamerika-23", "https://stream.playerlive.info:8037/live.aac"],
    ["seed-lateinamerika-27", "https://playerservices.streamtheworld.com/api/livestream-redirect/ESTEREOAZULAAC.aac"],
    ["seed-lateinamerika-29", "https://play10.tikast.com/proxy/zsalsalatina?mp=/stream"],
    ["seed-lateinamerika-30", "https://play10.tikast.com/proxy/colsalsadura?mp=/stream"],
    ["seed-lateinamerika-31", "https://stream.integracionvirtual.com/proxy/capitalsalsa?mp=/stream"],
    ["seed-lateinamerika-43", "http://playerservices.streamtheworld.com/m3u/VIBRAAAC.m3u"],
    ["seed-salsa-1", "https://play10.tikast.com/proxy/zsalsalatina?mp=/stream"],
    ["seed-salsa-14", "https://stream.integracionvirtual.com/proxy/capitalsalsa?mp=/stream"],
    ["seed-salsa-15", "https://play10.tikast.com/proxy/colsalsadura?mp=/stream"]
  ]);
  var latinAudioDefaults = new Map();
  var latinReviewIds = new Set([
    0, 2, 6, 7, 14, 15, 20, 26, 28, 36, 38, 41, 42, 45, 46, 49, 53, 54, 55, 57, 58, 61,
    64, 65, 68, 69, 70, 73, 74, 75, 76, 78, 81
  ].map(function (index) { return "seed-lateinamerika-" + index; }));
  var latinReviewPreviousUrls = new Map([
    ["seed-lateinamerika-14", "https://playerservices.streamtheworld.com/api/livestream-redirect/XEJP_AMAAC.aac"],
    ["seed-lateinamerika-26", "https://5eac7b031d945.streamlock.net/canal3/canal3/playlist.m3u8"],
    ["seed-lateinamerika-68", "http://radioims.out.airtime.pro:8000/radioims_a"],
    ["seed-lateinamerika-69", "https://stream.geracaoradios.com.br/listen/samba/radio"],
    ["seed-lateinamerika-70", "https://stm8.voxhd.com.br:8342/"],
    ["seed-lateinamerika-75", "https://ice.fabricahost.com.br/metropolitanampb"],
    ["seed-lateinamerika-78", "http://stm1.pousadavirtual.com.br:7064/"],
    ["seed-lateinamerika-81", "https://stream.laut.fm/radiocampesinacubana"]
  ]);
  var latinReviewRemoved = new Map([
    ["seed-lateinamerika-16", "https://radio.forensedigital.gt:8060/stream"],
    ["seed-lateinamerika-17", "https://radio.forensedigital.gt:8030/stream"]
  ]);
  var latinReviewDefaults;
  var streamReview = window.STATION_STREAM_REVIEW;
  var reviewedDefaults = new Map();

  function refreshIndiaDefault(item) {
    if (!indiaReplacements) return item;
    var change = indiaChanges.get(item.id);
    if (!change || change.oldUrl !== item.url) return item;
    if (change.remove) return null;
    var replacement = indiaReplacements.get(item.id);
    return Object.assign({}, item, {
      url: replacement.url,
      source: replacement.source,
      verification: replacement.verification
    }, replacement.analysisUrl ? { analysisUrl: replacement.analysisUrl } : {});
  }

  function refreshDirectStream(item) {
    var change = directStreamChanges.get(item.id);
    if (!change || change.previousUrl !== item.url) return item;
    var replacement = change.replacement;
    var updated = Object.assign({}, item, {
      url: replacement.url,
      type: replacement.type,
      source: replacement.source,
      verification: replacement.verification
    });
    if (updated.analysisUrl === change.previousUrl) delete updated.analysisUrl;
    return updated;
  }

  function refreshAfricaDefault(item) {
    // Bei zeitversetztem Upload erst migrieren, sobald beide neuen Analyse-Adressen vorliegen.
    if (africaAnalysis.size !== 2) return item;
    if (africaRemoved.get(item.id) === item.url) return null;
    var replacement = africaAnalysis.get(item.id);
    if (!replacement || replacement.url !== item.url || item.analysisUrl) return item;
    return Object.assign({}, item, { analysisUrl: replacement.analysisUrl });
  }

  function refreshLatinAudioDefault(item) {
    var replacement = latinAudioDefaults.get(item.id);
    if (!replacement || item.url !== latinAudioPreviousUrls.get(item.id) || item.analysisUrl) return item;
    return Object.assign({}, item, { url: replacement.url, type: replacement.type },
      replacement.analysisUrl ? { analysisUrl: replacement.analysisUrl } : {});
  }

  function refreshLatinReviewDefault(item) {
    if (!latinReviewDefaults) return item;
    if (latinReviewRemoved.get(item.id) === item.url) return null;
    var replacement = latinReviewDefaults.get(item.id);
    if (!replacement || item.analysisUrl ||
        item.url !== (latinReviewPreviousUrls.get(item.id) || replacement.url)) return item;
    if (item.url === replacement.url && item.type === replacement.type && !replacement.analysisUrl) return item;
    return Object.assign({}, item, { url: replacement.url, type: replacement.type },
      replacement.analysisUrl ? { analysisUrl: replacement.analysisUrl } : {});
  }

  function refreshReviewedDefault(item) {
    if (!streamReview) return item;
    if (streamReview.removed[item.id] === item.url && !item.analysisUrl) return null;
    var replacement = reviewedDefaults.get(item.id);
    if (!replacement) return item;
    var previous = streamReview.updated[item.id];
    if (item.url !== previous.url || item.analysisUrl !== previous.analysisUrl) return item;
    if (item.url === replacement.url && item.type === replacement.type && item.analysisUrl === replacement.analysisUrl) return item;
    var updated = Object.assign({}, item, { url: replacement.url, type: replacement.type });
    if (replacement.analysisUrl) updated.analysisUrl = replacement.analysisUrl;
    else delete updated.analysisUrl;
    return updated;
  }

  async function initialize() {
    seededDefaults = validate(defaults, true);
    // Bei zeitversetztem Upload erst migrieren, sobald die neuen Seeds geladen sind.
    if (seededDefaults.indien.some(function (item) { return item.id === "seed-indien-25" && item.analysisUrl === "regional-stream.php?station=bangla-net"; })) {
      indiaReplacements = new Map(seededDefaults.indien.map(function (item) { return [item.id, item]; }));
    }
    seededDefaults.afrika.forEach(function (item) {
      if ((item.id === "seed-afrika-3" || item.id === "seed-afrika-25") && item.analysisUrl) {
        africaAnalysis.set(item.id, item);
      }
    });
    if (seededDefaults.lateinamerika.some(function (item) { return item.id === "seed-lateinamerika-58" && item.analysisUrl; }) &&
        seededDefaults.lateinamerika.every(function (item) { return !latinReviewRemoved.has(item.id); })) {
      latinReviewDefaults = new Map(seededDefaults.lateinamerika.filter(function (item) {
        return latinReviewIds.has(item.id);
      }).map(function (item) { return [item.id, item]; }));
    }
    GENRES.forEach(function (genre) {
      defaults[genre].forEach(function (item, index) {
        var replacement = seededDefaults[genre][index];
        if (item.previousUrl && item.previousUrl !== replacement.url) {
          directStreamChanges.set(replacement.id, { previousUrl: item.previousUrl, replacement: replacement });
        }
        var oldLatinUrl = latinAudioPreviousUrls.get(replacement.id);
        if (oldLatinUrl && (replacement.analysisUrl || oldLatinUrl !== replacement.url)) {
          latinAudioDefaults.set(replacement.id, replacement);
        }
        if (streamReview && Object.prototype.hasOwnProperty.call(streamReview.updated, replacement.id)) {
          reviewedDefaults.set(replacement.id, replacement);
        }
      });
    });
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
      await removeUnavailableOnce();
      if (indiaReplacements) await updateDefaultsOnce("indien-streams-20261217", refreshIndiaDefault);
      if (directStreamChanges.size) await updateDefaultsOnce("direktstreams-20261217", refreshDirectStream);
      if (africaAnalysis.size === 2) await updateDefaultsOnce("afrika-streams-20261218", refreshAfricaDefault);
      if (latinAudioDefaults.size === latinAudioPreviousUrls.size) {
        await updateDefaultsOnce("lateinamerika-rta-20261218", refreshLatinAudioDefault);
      }
      if (latinReviewDefaults) await updateDefaultsOnce("lateinamerika-katalog-20261218", refreshLatinReviewDefault);
      if (streamReview) await updateDefaultsOnce("restliche-sender-20261218", refreshReviewedDefault);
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
        if (old) next.favorite = old.favorite === true;
        delete next.analysisUrl;
        if (old && old.url === next.url && old.analysisUrl) next.analysisUrl = old.analysisUrl;
        if (old && old.url === next.url) {
          ["source", "verification"].forEach(function (field) { if (old[field]) next[field] = old[field]; });
        }
        var item = station(next);
        // Beim Bearbeiten im selben Genre die bisherige Position beibehalten.
        if (previousIndex >= 0) current[genre].splice(Math.min(previousIndex, current[genre].length), 0, item);
        else current[genre].push(item);
        return current;
      });
    },
    setFavorite: function (stationId, favorite) {
      return mutate(function (current) {
        var station;
        GENRES.some(function (genre) {
          station = current[genre].find(function (item) { return item.id === stationId; });
          return !!station;
        });
        if (!station) throw new Error("Dieser Sender ist nicht mehr vorhanden.");
        station.favorite = favorite;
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
      // Ältere Sicherungen behalten regionale Listen, die sie noch nicht enthalten.
      var genres = value.genres;
      if (genres && typeof genres === "object" && !Array.isArray(genres) &&
          Object.keys(genres).every(function (genre) { return GENRES.indexOf(genre) !== -1; }) &&
          ["klassik", "house", "salsa", "jazz"].every(function (genre) {
            return Object.prototype.hasOwnProperty.call(genres, genre);
          })) {
        value.genres = Object.assign({}, genres);
        GENRES.forEach(function (genre) {
          if (!Object.prototype.hasOwnProperty.call(genres, genre)) value.genres[genre] = clone(lists[genre]);
        });
      }
      var checked = validate(value.genres);
      GENRES.forEach(function (genre) {
        checked[genre] = checked[genre].map(refreshIndiaDefault).filter(Boolean)
          .map(refreshDirectStream).map(refreshAfricaDefault).filter(Boolean)
          .map(refreshLatinAudioDefault).map(refreshLatinReviewDefault).filter(Boolean)
          .map(refreshReviewedDefault).filter(Boolean);
      });
      return checked;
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
