const assert = require('assert/strict');
const fs = require('fs');
const { startTestServer, launchBrowser } = require('./test-server.cjs');
const defaultCount = 395;

async function open(page, base) {
  await page.goto(base);
  await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
}
function card(page, name) { return page.locator('.card').filter({ has: page.locator('.card__name', { hasText: name }) }); }
async function confirm(page) { await page.locator('#station-confirm-accept').click(); }
async function upload(page, value) {
  await page.locator('#station-import-file').setInputFiles({ name: 'sender.json', mimeType: 'application/json', buffer: Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)) });
}
async function count(page, total) { await page.waitForFunction(total => document.querySelectorAll('.card').length === total, total); }

async function run() {
  const server = await startTestServer();
  let browser;
  try {
    browser = await launchBrowser();
    const context = await browser.newContext({ reducedMotion: 'reduce', acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await open(page, server.base);
    assert.equal(await page.title(), 'Klangtapete');
    assert.equal(await page.locator('h1').textContent(), 'Klangtapete');
    assert.equal(await page.locator('.card').count(), defaultCount);
    assert.equal(await page.locator('#panel-house .card__name').last().textContent(), 'WFMU');
    assert.equal(await page.locator('#panel-funk .card').count(), 14);
    assert.equal(await page.evaluate(() => StationStore.lists.house.find(station => station.name === 'Extreme Deep House Radio').id), 'seed-house-13');
    assert.equal(await page.evaluate(() => StationStore.lists.house.find(station => station.name === 'Music Radio Deep House').id), 'seed-house-14');
    assert(await page.evaluate(() => StationStore.persistent));
    const records = await page.evaluate(() => new Promise(resolve => {
      const request = indexedDB.open('klangtapete');
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('stationLists');
        const get = tx.objectStore('stationLists').getAll();
        get.onsuccess = () => resolve(get.result);
        tx.oncomplete = () => db.close();
      };
    }));
    assert.equal(records.length, 9);
    assert.equal(records.flatMap(record => record.stations).length, defaultCount);

    await page.evaluate(() => localStorage.setItem('music-equalizer-v1', JSON.stringify({ version: 1, gains: [1, 2, 3, 0, -1, -2, -3] })));
    const eqBefore = await page.evaluate(() => localStorage.getItem('music-equalizer-v1'));
    await page.locator('#category-select').selectOption('house');
    await page.locator('#station-menu-toggle').click();
    await page.locator('#station-add').click();
    await page.setViewportSize({ width: 390, height: 720 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const saveBox = await page.locator('#station-save').boundingBox();
    assert(saveBox.y >= 0 && saveBox.y + saveBox.height <= 720, 'Speichern muss im mobilen Dialog sichtbar bleiben');
    assert.equal(await page.locator('#station-genre').inputValue(), 'house');
    await page.locator('#station-name').fill('Mein Testsender');
    await page.locator('#station-url').fill(server.base + '/stream.mp3');
    await page.locator('#station-country').fill('Deutschland');
    await page.locator('#station-tags').fill('ruhig, Klavier');
    await page.locator('#station-note').fill('Meine Beschreibung');
    if (process.env.STATIONS_SCREENSHOT) await page.screenshot({ path: process.env.STATIONS_SCREENSHOT });
    await page.locator('#station-save').click();
    await count(page, defaultCount + 1);
    await page.waitForFunction(() => !document.querySelector('#station-editor').open);
    await page.setViewportSize({ width: 1280, height: 900 });
    const added = await page.evaluate(() => StationStore.lists.house.find(station => station.name === 'Mein Testsender'));
    assert(added.id);
    assert.deepEqual(added.tags, ['ruhig', 'Klavier']);
    const star = card(page, 'Mein Testsender').locator('.card__favorite');
    assert.equal(await star.getAttribute('aria-pressed'), 'false');
    await star.click();
    await page.waitForFunction(id => StationStore.lists.house.find(station => station.id === id).favorite, added.id);

    // Bearbeiten, Genrewechsel und Wiedergabe mit stabiler Sender-ID.
    await card(page, 'Mein Testsender').locator('.card__edit').click();
    await page.locator('#station-genre').selectOption('jazz');
    await page.locator('#station-save').click();
    await page.waitForFunction(() => document.documentElement.dataset.group === 'jazz' && !document.querySelector('#station-editor').open);
    assert(await card(page, 'Mein Testsender').isVisible());
    assert.equal(await page.evaluate(id => StationStore.lists.house.some(station => station.id === id), added.id), false);
    await card(page, 'Mein Testsender').locator('.btn-play').click();
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => parseFloat(fill.style.getPropertyValue('--level')) > 0.01));
    await card(page, 'Mein Testsender').locator('.card__edit').click();
    await page.locator('#station-name').fill('Umbenannter Testsender');
    await page.locator('#station-save').click();
    await page.waitForFunction(() => document.querySelector('#player-name').textContent === 'Umbenannter Testsender');
    assert(await page.locator('#player').isVisible());
    assert.equal(await card(page, 'Umbenannter Testsender').locator('.btn-play').getAttribute('aria-pressed'), 'true');
    await page.locator('#pause').click();
    await card(page, 'Umbenannter Testsender').locator('.card__edit').click();
    await page.locator('#station-country').fill('Österreich');
    await page.locator('#station-save').click();
    await page.waitForFunction(() => !document.querySelector('#station-editor').open);
    assert(await page.locator('#player').evaluate(element => element.classList.contains('is-paused')));

    // Export ist eine vollständige, wieder importierbare Sicherung.
    const downloading = page.waitForEvent('download');
    await page.locator('#station-menu-toggle').click();
    await page.locator('#station-export').click();
    const download = await downloading;
    assert.equal(download.suggestedFilename(), 'klangtapete-sender.json');
    const exported = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    assert.equal(exported.format, 'klangtapete-stations');
    assert.equal(exported.genres.jazz.find(station => station.id === added.id).country, 'Österreich');
    assert.equal(exported.genres.jazz.find(station => station.id === added.id).favorite, true);
    assert.equal(exported.genres.klassik[0].analysisUrl, 'walm-stream.php');
    const olderBackup = structuredClone(exported);
    delete olderBackup.genres.funk;
    assert.equal(await page.evaluate(raw => StationStore.parseImport(raw).funk.length, JSON.stringify(olderBackup)), 14);
    delete olderBackup.genres.jazz.find(station => station.id === added.id).favorite;
    assert.equal(await page.evaluate(({ backup, id }) =>
      StationStore.parseImport(JSON.stringify(backup)).jazz.find(station => station.id === id).favorite,
    { backup: olderBackup, id: added.id }), false);

    // Löschen mit Abbrechen, dann Bestätigen; aktiver Sender wird gestoppt.
    await card(page, 'Umbenannter Testsender').locator('.card__edit').click();
    await page.locator('#station-delete').click();
    await page.locator('#station-confirm button[value="cancel"]').click();
    assert.equal(await page.locator('.card').count(), defaultCount + 1);
    await page.locator('#station-delete').click();
    await confirm(page);
    await count(page, defaultCount);
    assert(await page.locator('#player').isHidden());
    await open(page, server.base);
    assert.equal(await page.locator('.card').count(), defaultCount);
    assert.equal(await card(page, 'Umbenannter Testsender').count(), 0);

    await upload(page, '{broken');
    await page.waitForFunction(() => document.querySelector('#station-notice').classList.contains('is-error'));
    assert.equal(await page.locator('.card').count(), defaultCount);
    const invalid = structuredClone(exported);
    invalid.genres.jazz[0].url = 'javascript:alert(1)';
    await upload(page, invalid);
    await page.waitForFunction(() => document.querySelector('#station-notice').textContent.includes('HTTP'));
    assert.equal(await page.locator('.card').count(), defaultCount);
    await upload(page, exported);
    await page.locator('#station-confirm button[value="cancel"]').click();
    assert.equal(await page.locator('.card').count(), defaultCount);
    await upload(page, exported);
    await confirm(page);
    await count(page, defaultCount + 1);
    await open(page, server.base);
    await page.locator('#favorites-toggle').click();
    assert.deepEqual(await page.locator('#search-results .card__name').allTextContents(), ['Umbenannter Testsender']);
    assert.equal(await card(page, 'Umbenannter Testsender').locator('.card__favorite').getAttribute('aria-pressed'), 'true');
    await page.locator('#favorites-toggle').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('music-equalizer-v1')), eqBefore);

    // Auch absichtlich leere Listen bleiben nach einem Reload leer.
    const empty = { format: exported.format, version: 1, genres: { klassik: [], house: [], salsa: [], jazz: [], funk: [], afrika: [], lateinamerika: [], indien: [], nahost: [] } };
    await upload(page, empty);
    await confirm(page);
    await count(page, 0);
    await open(page, server.base);
    assert.equal(await page.locator('.card').count(), 0);
    assert(await page.locator('#panel-jazz [data-empty-list]').isVisible());

    // Die gewünschte Wiederherstellung sitzt im Importmenü und ist atomar.
    await page.locator('#station-menu-toggle').click();
    await page.locator('#station-import').click();
    await page.locator('#station-restore-defaults').click();
    await page.locator('#station-confirm button[value="cancel"]').click();
    assert.equal(await page.locator('.card').count(), 0);
    await page.locator('#station-restore-defaults').click();
    await confirm(page);
    await count(page, defaultCount);
    await page.waitForFunction(() => !document.querySelector('#station-import-menu').open);
    assert.equal(await page.evaluate(() => localStorage.getItem('music-equalizer-v1')), eqBefore);
    await open(page, server.base);
    assert.equal(await page.locator('.card').count(), defaultCount);

    // Gleichzeitige Änderungen in zwei Tabs dürfen keine Sender verlieren.
    const other = await context.newPage();
    await open(other, server.base);
    await Promise.all([
      page.evaluate(base => StationStore.save({ name: 'Tab A', country: '', note: '', tags: [], url: base + '/stream.mp3', type: 'mp3' }, 'jazz'), server.base),
      other.evaluate(base => StationStore.save({ name: 'Tab B', country: '', note: '', tags: [], url: base + '/stream.mp3', type: 'mp3' }, 'house'), server.base)
    ]);
    await count(page, defaultCount + 2);
    await count(other, defaultCount + 2);
    await other.close();

    // Fehlgeschlagene Speicherung darf weder UI noch vorherige Daten ersetzen.
    await page.evaluate(() => {
      window.__put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function () { throw new DOMException('Quota test', 'QuotaExceededError'); };
    });
    await page.locator('#station-menu-toggle').click();
    await page.locator('#station-add').click();
    await page.locator('#station-name').fill('Nicht gespeichert');
    await page.locator('#station-url').fill(server.base + '/stream.mp3');
    await page.locator('#station-save').click();
    await page.waitForFunction(() => !document.querySelector('#station-form-error').hidden);
    assert.equal(await page.locator('.card').count(), defaultCount + 2);
    await page.evaluate(() => { IDBObjectStore.prototype.put = window.__put; });
    await page.locator('#station-cancel').click();
    assert.deepEqual(errors, []);
    await context.close();

    const blocked = await browser.newContext();
    await blocked.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { value: { open() { throw new DOMException('Blocked', 'SecurityError'); } } });
    });
    const blockedPage = await blocked.newPage();
    blockedPage.on('pageerror', error => errors.push(error.message));
    await open(blockedPage, server.base);
    assert(await blockedPage.locator('#station-storage-note').isVisible());
    await blockedPage.evaluate(base => StationStore.save({ name: 'Sitzung', url: base + '/stream.mp3', type: 'mp3' }, 'klassik'), server.base);
    await count(blockedPage, defaultCount + 1);
    await open(blockedPage, server.base);
    assert.equal(await blockedPage.locator('.card').count(), defaultCount);
    assert.deepEqual(errors, []);
    await blocked.close();

    // Firefox bietet BroadcastChannel auch bei gesperrtem Website-Speicher an,
    // verweigert aber bereits den Konstruktor mit einem SecurityError.
    for (const storageBlocked of [false, true]) {
      const restricted = await browser.newContext();
      await restricted.addInitScript(storageBlocked => {
        window.BroadcastChannel = class {
          constructor() { throw new DOMException('The operation is insecure.', 'SecurityError'); }
        };
        if (storageBlocked) {
          Object.defineProperty(window, 'indexedDB', { value: { open() { throw new DOMException('Blocked', 'SecurityError'); } } });
          Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } });
        }
      }, storageBlocked);
      const restrictedPage = await restricted.newPage();
      restrictedPage.on('pageerror', error => errors.push(error.message));
      await open(restrictedPage, server.base);
      assert.equal(await restrictedPage.locator('.card').count(), defaultCount);
      assert.equal(await restrictedPage.evaluate(() => StationStore.persistent), !storageBlocked);
      await restrictedPage.evaluate(base => StationStore.save({ name: 'Ohne Tab-Synchronisation', url: base + '/stream.mp3', type: 'mp3' }, 'afrika'), server.base);
      await count(restrictedPage, defaultCount + 1);
      await restricted.close();
    }
    assert.deepEqual(errors, []);

    // Auch Version 2 ohne WFMU muss repariert werden (zeitversetzter Upload).
    for (const version of [1, 2, 3]) for (const existingWFMU of [false, true]) {
      const legacy = await browser.newContext();
      const legacyPage = await legacy.newPage();
      await legacyPage.route('**/tests/no-app', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Migration setup</title>' }));
      await legacyPage.goto(server.base + '/tests/no-app');
      const saved = {
        klassik: [],
        house: [{ id: 'my-house', name: 'Eigener House-Sender', url: server.base + '/stream.mp3', type: 'mp3', note: 'Behalten', tags: [] }],
        salsa: [],
        jazz: [{ id: 'my-jazz', name: 'Eigener Jazz-Sender', url: server.base + '/stream.mp3', type: 'mp3', tags: [] }]
      };
      saved.house.push({ id: 'seed-house-12', name: 'Chillhouse Live', url: 'https://stream.chillhouse-live.com/live', type: 'mp3', tags: [] });
      // Auch ein in einen anderen Tab verschobener, nicht erreichbarer Sender entfällt.
      saved.jazz.push({ id: 'seed-afrika-20', name: 'Radio Balafon', url: 'https://stream.zeno.fm/v3ddfda0cf9uv', type: 'mp3', tags: [] });
      saved.jazz.push({ id: 'seed-nahost-74', name: 'Radio Ava (IRIB)', url: 'https://s1.cdn1.iranseda.ir/liveedge/radio-avaa/playlist.m3u8', type: 'hls', tags: [] });
      if (existingWFMU) saved.house.push({ id: 'my-wfmu', name: 'WFMU', url: 'https://stream0.wfmu.org/freeform-128k', type: 'mp3', note: 'Meine Beschreibung', tags: [] });
      await legacyPage.evaluate(({ groups, version }) => new Promise((resolve, reject) => {
        const request = indexedDB.open('klangtapete', version);
        request.onupgradeneeded = () => {
          const store = request.result.createObjectStore('stationLists', { keyPath: 'genre' });
          if (version === 3) request.result.createObjectStore('defaultUpdates', { keyPath: 'id' }).put({ id: 'remove-unavailable-20261216' });
          for (const [genre, stations] of Object.entries(groups)) store.put({ genre, stations });
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => { request.result.close(); resolve(); };
      }), { groups: saved, version });
      await open(legacyPage, server.base);
      const migrated = await legacyPage.evaluate(() => StationStore.lists);
      assert.equal(migrated.house.length, 2);
      assert.equal(migrated.house[0].note, 'Behalten');
      assert.equal(migrated.house[1].name, 'WFMU');
      assert.deepEqual(migrated.jazz.map(item => item.id), ['my-jazz']);
      assert.deepEqual(migrated.klassik, []);
      assert.deepEqual(migrated.salsa, []);
      assert(!Object.values(migrated).flat().some(station => ['Radio Balafon', 'Chillhouse Live', 'Radio Ava (IRIB)'].includes(station.name)));
      assert.equal(migrated.afrika.length, 40, 'Afrika beim Upgrade ergänzen');
      assert.equal(migrated.lateinamerika.length, 82, 'Lateinamerika beim Upgrade ergänzen');
      assert.equal(migrated.indien.length, 55, 'Indien beim Upgrade ergänzen');
      assert.equal(migrated.nahost.length, 74, 'Nahost beim Upgrade ergänzen');
      await legacyPage.evaluate(() => StationStore.remove('seed-afrika-0'));
      await open(legacyPage, server.base);
      assert.equal(await legacyPage.evaluate(() => StationStore.lists.afrika.length), migrated.afrika.length - 1, 'Gelöschte Afrika-Sender bleiben gelöscht');
      if (existingWFMU) assert.equal(migrated.house[1].note, 'Meine Beschreibung');
      await legacyPage.evaluate(id => StationStore.remove(id), migrated.house[1].id);
      await open(legacyPage, server.base);
      assert.deepEqual(await legacyPage.evaluate(() => StationStore.lists.house.map(item => item.name)), ['Eigener House-Sender']);
      await legacy.close();
    }

    // Neuer Store mit alter stations.js: Änderungen erst bei verfügbaren Daten quittieren.
    const delayed = await browser.newContext();
    const delayedPage = await delayed.newPage();
    const stationSource = fs.readFileSync(require('path').join(__dirname, '../stations.js'), 'utf8');
    await delayedPage.route('**/stations.js?*', route => route.fulfill({ contentType: 'application/javascript',
      body: stationSource + `
        window.STATIONS_GROUPS.house = window.STATIONS_GROUPS.house.filter(station => station.id !== "seed-house-wfmu");
        delete window.STATIONS_GROUPS.klassik[9].analysisUrl;
        window.STATIONS_GROUPS.klassik[10].analysisUrl = "https://example.com/eigene-analyse.aac";
        window.STATIONS_GROUPS.indien.push({ id: "seed-indien-40", name: "FM 101 Mithi", type: "mp3",
          url: window.STATION_STREAM_REVIEW.removed["seed-indien-40"] });
        delete window.STATION_STREAM_REVIEW;
      ` }));
    await open(delayedPage, server.base);
    assert.equal(await delayedPage.locator('.card').count(), defaultCount);
    assert(await delayedPage.evaluate(() => StationStore.persistent));
    await delayedPage.evaluate(async () => {
      const ancient = StationStore.lists.klassik.find(item => item.id === 'seed-klassik-9');
      await StationStore.save({ ...ancient, note: 'Behalten' }, 'klassik', ancient.id);
      await StationStore.setFavorite(ancient.id, true);
    });
    await delayedPage.evaluate(base => StationStore.save({ name: 'Während Upload ergänzt', url: base + '/stream.mp3', type: 'mp3' }, 'house'), server.base);
    const previousBackup = await delayedPage.evaluate(() => StationStore.exportJSON());
    await delayedPage.unroute('**/stations.js?*');
    await open(delayedPage, server.base);
    assert.equal(await delayedPage.locator('.card').count(), defaultCount + 1);
    assert.equal(await delayedPage.locator('#panel-house .card__name').last().textContent(), 'WFMU');
    assert(await delayedPage.evaluate(() => StationStore.lists.house.some(station => station.name === 'Während Upload ergänzt')));
    const imported = await delayedPage.evaluate(raw => StationStore.parseImport(raw), previousBackup);
    const reopened = await delayedPage.evaluate(() => StationStore.lists);
    for (const lists of [reopened, imported]) {
      const ancient = lists.klassik.find(item => item.id === 'seed-klassik-9');
      assert.equal(ancient.analysisUrl, 'regional-stream.php?station=ancient-fm');
      assert.equal(ancient.note, 'Behalten');
      assert.equal(ancient.favorite, true);
      assert.equal(lists.klassik.find(item => item.id === 'seed-klassik-10').analysisUrl, 'https://example.com/eigene-analyse.aac');
      assert(!lists.indien.some(item => item.id === 'seed-indien-40'));
    }
    await delayedPage.evaluate(() => StationStore.remove('seed-house-wfmu'));
    await open(delayedPage, server.base);
    assert.equal(await delayedPage.locator('.card').count(), defaultCount);
    assert.equal(await card(delayedPage, 'WFMU').count(), 0);
    await delayed.close();
    console.log('Station management passed: IndexedDB, CRUD, genre move, playback, JSON, validation, defaults, concurrency and write failures');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
