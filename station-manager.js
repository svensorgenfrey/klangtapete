/* Senderformular, Löschbestätigung und JSON-Sicherung der lokalen Listen. */
(async function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var menu = $("station-menu");
  var menuToggle = $("station-menu-toggle");
  function closeMenu(focusToggle) {
    menu.open = false;
    if (focusToggle) menuToggle.focus();
  }
  document.addEventListener("pointerdown", function (event) {
    if (menu.open && !menu.contains(event.target)) closeMenu(false);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && menu.open) {
      event.preventDefault();
      closeMenu(true);
    }
  });
  menu.addEventListener("focusout", function (event) {
    if (!menu.contains(event.relatedTarget)) closeMenu(false);
  });
  menuToggle.addEventListener("keydown", function (event) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    var buttons = menu.querySelectorAll("button:not(:disabled)");
    if (!buttons.length) return;
    event.preventDefault();
    menu.open = true;
    buttons[event.key === "ArrowDown" ? 0 : buttons.length - 1].focus();
  });
  var store = window.StationStore;
  await store.ready;
  var editor = $("station-editor"), form = $("station-form");
  var confirmation = $("station-confirm");
  var selectedId = null, busy = false;
  var fields = ["name", "genre", "url", "type", "country", "region", "language", "site", "tags", "note", "strict"];

  function showRegionField() {
    var meta = window.GROUPS_META[$("station-genre").value];
    var regions = meta && meta.regions;
    var select = $("station-region");
    var previous = select.value;
    select.innerHTML = "";
    select.add(new Option("Weitere Sender", ""));
    (regions || []).forEach(function (region) { select.add(new Option(region, region)); });
    select.value = regions && regions.indexOf(previous) !== -1 ? previous : "";
    $("station-region-field").hidden = !regions;
  }
  $("station-genre").addEventListener("change", showRegionField);

  function notice(message, error) {
    $("station-notice").textContent = message;
    $("station-notice").classList.toggle("is-error", !!error);
  }
  function showStorageStatus() { $("station-storage-note").hidden = store.persistent; }
  function setBusy(value) {
    busy = value;
    $("station-fields").disabled = value;
    ["station-save", "station-delete", "station-cancel"].forEach(function (name) { $(name).disabled = value; });
  }
  function errorMessage(error) {
    if (error && error.name === "QuotaExceededError") return "Der Browserspeicher ist voll. Bitte deine Listen als JSON sichern und Speicher freigeben.";
    return error.message || "Die Änderung konnte nicht gespeichert werden.";
  }
  function showFormError(error) {
    $("station-form-error").textContent = errorMessage(error);
    $("station-form-error").hidden = false;
    $("station-form-error").focus();
  }
  function findStation(stationId) {
    var match;
    Object.keys(store.lists).some(function (genre) {
      var station = store.lists[genre].find(function (entry) { return entry.id === stationId; });
      if (station) match = { station: station, genre: genre };
      return !!match;
    });
    return match;
  }
  function openEditor(stationId) {
    var found = stationId ? findStation(stationId) : null;
    if (stationId && !found) { notice("Dieser Sender ist nicht mehr vorhanden.", true); return; }
    selectedId = stationId || null;
    form.reset();
    $("station-form-error").hidden = true;
    $("station-editor-title").textContent = found ? "Sender bearbeiten" : "Sender hinzufügen";
    $("station-delete").hidden = !found;
    $("station-genre").value = found ? found.genre : document.documentElement.dataset.group;
    showRegionField();
    if (found && found.station.region && !Array.from($("station-region").options).some(function (option) { return option.value === found.station.region; })) {
      $("station-region").add(new Option(found.station.region, found.station.region));
    }
    if (found) {
      fields.forEach(function (field) {
        if (field === "genre") return;
        var value = found.station[field];
        if (field === "strict") $("station-strict").checked = value !== false;
        else $("station-" + field).value = field === "tags" ? (value || []).join(", ") : value || "";
      });
    }
    editor.showModal();
    $("station-name").focus();
  }
  function confirm(title, message, action) {
    $("station-confirm-title").textContent = title;
    $("station-confirm-text").textContent = message;
    $("station-confirm-accept").textContent = action;
    confirmation.returnValue = "";
    confirmation.showModal();
    return new Promise(function (resolve) {
      confirmation.addEventListener("close", function () { resolve(confirmation.returnValue === "confirm"); }, { once: true });
    });
  }

  Object.keys(window.GROUPS_META).forEach(function (genre) {
    $("station-genre").add(new Option(window.GROUPS_META[genre].label, genre));
  });
  $("station-add").addEventListener("click", function () { closeMenu(true); openEditor(); });
  document.addEventListener("editstation", function (event) { openEditor(event.detail); });
  $("station-cancel").addEventListener("click", function () { editor.close(); });
  editor.addEventListener("cancel", function (event) { if (busy) event.preventDefault(); });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (busy) return;
    var value = {};
    fields.forEach(function (field) {
      if (field === "genre") return;
      if (field === "strict") value.strict = $("station-strict").checked;
      else if (field === "tags") value.tags = $("station-tags").value.split(",").map(function (tag) { return tag.trim(); }).filter(Boolean);
      else value[field] = $("station-" + field).value;
    });
    var genre = $("station-genre").value;
    setBusy(true);
    try {
      await store.save(value, genre, selectedId);
      editor.close();
      var search = $("station-search");
      if (selectedId && search.value.trim()) {
        search.focus();
      } else {
        if (search.value) {
          search.value = "";
          search.dispatchEvent(new Event("input", { bubbles: true }));
        }
        $("category-select").value = genre;
        $("category-select").dispatchEvent(new Event("change", { bubbles: true }));
      }
      notice(store.persistent ? "Sender gespeichert." : "Sender für diese Sitzung übernommen.");
    } catch (error) { showFormError(error); }
    finally { setBusy(false); }
  });

  $("station-delete").addEventListener("click", async function () {
    if (busy || !selectedId) return;
    var found = findStation(selectedId);
    if (!found) { editor.close(); notice("Dieser Sender wurde bereits entfernt.", true); return; }
    if (!await confirm("Sender löschen?", "„" + found.station.name + "“ wird aus deiner lokalen Senderliste entfernt.", "Löschen")) return;
    setBusy(true);
    try {
      await store.remove(selectedId);
      editor.close();
      notice("Sender gelöscht.");
    } catch (error) { showFormError(error); }
    finally { setBusy(false); }
  });

  $("station-export").addEventListener("click", async function () {
    closeMenu(true);
    $("station-export").disabled = true;
    try {
      var data = await store.exportJSON();
      var blob = new Blob([data], { type: "application/json;charset=utf-8" });
      var link = document.createElement("a");
      var objectUrl = URL.createObjectURL(blob);
      link.href = objectUrl;
      link.download = "klangtapete-sender.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(objectUrl); }, 1000);
      notice("Senderlisten als JSON exportiert.");
    } catch (error) { notice(error.message || "Export fehlgeschlagen.", true); }
    finally { $("station-export").disabled = false; }
  });

  $("station-import").addEventListener("click", function () { closeMenu(true); $("station-import-menu").showModal(); });
  $("station-import-json").addEventListener("click", function () { $("station-import-file").click(); });
  $("station-import-cancel").addEventListener("click", function () { $("station-import-menu").close(); });
  $("station-restore-defaults").addEventListener("click", async function () {
    if (!await confirm("Voreingestellte Sender wiederherstellen?", "Alle lokalen Senderlisten werden durch die voreingestellten Sender ersetzt. Eigene Änderungen gehen dabei verloren. Deine Equalizereinstellungen bleiben erhalten.", "Wiederherstellen")) return;
    $("station-restore-defaults").disabled = true;
    try {
      await store.restoreDefaults();
      $("station-import-menu").close();
      notice("Voreingestellte Sender wiederhergestellt.");
    } catch (error) { $("station-import-menu").close(); notice(errorMessage(error), true); }
    finally { $("station-restore-defaults").disabled = false; }
  });
  $("station-import-file").addEventListener("change", async function () {
    var file = this.files[0];
    this.value = "";
    if (!file) return;
    $("station-import-menu").close();
    $("station-import").disabled = true;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Die JSON-Datei darf höchstens 5 MB groß sein.");
      var imported = store.parseImport(await file.text());
      var summary = Object.keys(imported).map(function (genre) { return window.GROUPS_META[genre].label + ": " + imported[genre].length; }).join(" · ");
      if (!await confirm("Senderlisten importieren?", summary + ". Der Import ersetzt deine lokalen Senderlisten. Deine Equalizereinstellungen bleiben erhalten.", "Listen ersetzen")) {
        notice("Import abgebrochen.");
        return;
      }
      await store.replace(imported);
      notice("Senderlisten importiert.");
    } catch (error) { notice(error.message || "Import fehlgeschlagen.", true); }
    finally { $("station-import").disabled = false; }
  });

  document.addEventListener("stationschange", showStorageStatus);
  showStorageStatus();
  ["station-add", "station-export", "station-import"].forEach(function (name) { $(name).disabled = false; });
  notice("");
})();
