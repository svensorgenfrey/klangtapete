const assert = require('assert/strict');
const fs = require('fs');
const { startTestServer, launchBrowser } = require('./test-server.cjs');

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
    assert.equal(await page.locator('.card').count(), 131);
    assert.equal(await page.locator('#panel-house .card__name').last().textContent(), 'WFMU');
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
    assert.equal(records.length, 4);
    assert.equal(records.flatMap(record => record.stations).length, 131);

    await page.evaluate(() => localStorage.setItem('music-equalizer-v1', JSON.stringify({ version: 1, gains: [1, 2, 3, 0, -1, -2, -3] })));
    const eqBefore = await page.evaluate(() => localStorage.getItem('music-equalizer-v1'));
    await page.locator('#tab-house').click();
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
    await count(page, 132);
    await page.waitForFunction(() => !document.querySelector('#station-editor').open);
    await page.setViewportSize({ width: 1280, height: 900 });
    const added = await page.evaluate(() => StationStore.lists.house.find(station => station.name === 'Mein Testsender'));
    assert(added.id);
    assert.deepEqual(added.tags, ['ruhig', 'Klavier']);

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
    assert.equal(exported.genres.klassik[0].analysisUrl, 'walm-stream.php');

    // Löschen mit Abbrechen, dann Bestätigen; aktiver Sender wird gestoppt.
    await card(page, 'Umbenannter Testsender').locator('.card__edit').click();
    await page.locator('#station-delete').click();
    await page.locator('#station-confirm button[value="cancel"]').click();
    assert.equal(await page.locator('.card').count(), 132);
    await page.locator('#station-delete').click();
    await confirm(page);
    await count(page, 131);
    assert(await page.locator('#player').isHidden());
    await open(page, server.base);
    assert.equal(await page.locator('.card').count(), 131);
    assert.equal(await card(page, 'Umbenannter Testsender').count(), 0);

    await upload(page, '{broken');
    await page.waitForFunction(() => document.querySelector('#station-notice').classList.contains('is-error'));
    assert.equal(await page.locator('.card').count(), 131);
    const invalid = structuredClone(exported);
    invalid.genres.jazz[0].url = 'javascript:alert(1)';
    await upload(page, invalid);
    await page.waitForFunction(() => document.querySelector('#station-notice').textContent.includes('HTTP'));
    assert.equal(await page.locator('.card').count(), 131);
    await upload(page, exported);
    await page.locator('#station-confirm button[value="cancel"]').click();
    assert.equal(await page.locator('.card').count(), 131);
    await upload(page, exported);
    await confirm(page);
    await count(page, 132);
    assert.equal(await page.evaluate(() => localStorage.getItem('music-equalizer-v1')), eqBefore);

    // Auch absichtlich leere Listen bleiben nach einem Reload leer.
    const empty = { format: exported.format, version: 1, genres: { klassik: [], house: [], salsa: [], jazz: [] } };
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
    await count(page, 131);
    await page.waitForFunction(() => !document.querySelector('#station-import-menu').open);
    assert.equal(await page.evaluate(() => localStorage.getItem('music-equalizer-v1')), eqBefore);
    await open(page, server.base);
    assert.equal(await page.locator('.card').count(), 131);

    // Gleichzeitige Änderungen in zwei Tabs dürfen keine Sender verlieren.
    const other = await context.newPage();
    await open(other, server.base);
    await Promise.all([
      page.evaluate(base => StationStore.save({ name: 'Tab A', country: '', note: '', tags: [], url: base + '/stream.mp3', type: 'mp3' }, 'jazz'), server.base),
      other.evaluate(base => StationStore.save({ name: 'Tab B', country: '', note: '', tags: [], url: base + '/stream.mp3', type: 'mp3' }, 'house'), server.base)
    ]);
    await count(page, 133);
    await count(other, 133);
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
    assert.equal(await page.locator('.card').count(), 133);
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
    await count(blockedPage, 132);
    await open(blockedPage, server.base);
    assert.equal(await blockedPage.locator('.card').count(), 131);
    assert.deepEqual(errors, []);
    await blocked.close();

    // Auch Version 2 ohne WFMU muss repariert werden (zeitversetzter Upload).
    for (const version of [1, 2]) for (const existingWFMU of [false, true]) {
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
      if (existingWFMU) saved.house.push({ id: 'my-wfmu', name: 'WFMU', url: 'https://stream0.wfmu.org/freeform-128k', type: 'mp3', note: 'Meine Beschreibung', tags: [] });
      await legacyPage.evaluate(({ groups, version }) => new Promise((resolve, reject) => {
        const request = indexedDB.open('klangtapete', version);
        request.onupgradeneeded = () => {
          const store = request.result.createObjectStore('stationLists', { keyPath: 'genre' });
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
      if (existingWFMU) assert.equal(migrated.house[1].note, 'Meine Beschreibung');
      await legacyPage.evaluate(id => StationStore.remove(id), migrated.house[1].id);
      await open(legacyPage, server.base);
      assert.deepEqual(await legacyPage.evaluate(() => StationStore.lists.house.map(item => item.name)), ['Eigener House-Sender']);
      await legacy.close();
    }

    // Neuer Store mit alter stations.js: Ergänzung erst bei verfügbaren Daten quittieren.
    const delayed = await browser.newContext();
    const delayedPage = await delayed.newPage();
    const stationSource = fs.readFileSync(require('path').join(__dirname, '../stations.js'), 'utf8');
    await delayedPage.route('**/stations.js?*', route => route.fulfill({ contentType: 'application/javascript',
      body: stationSource + '\nwindow.STATIONS_GROUPS.house = window.STATIONS_GROUPS.house.filter(station => station.id !== "seed-house-wfmu");' }));
    await open(delayedPage, server.base);
    assert.equal(await delayedPage.locator('.card').count(), 130);
    assert(await delayedPage.evaluate(() => StationStore.persistent));
    await delayedPage.evaluate(base => StationStore.save({ name: 'Während Upload ergänzt', url: base + '/stream.mp3', type: 'mp3' }, 'house'), server.base);
    await delayedPage.unroute('**/stations.js?*');
    await open(delayedPage, server.base);
    assert.equal(await delayedPage.locator('.card').count(), 132);
    assert.equal(await delayedPage.locator('#panel-house .card__name').last().textContent(), 'WFMU');
    assert(await delayedPage.evaluate(() => StationStore.lists.house.some(station => station.name === 'Während Upload ergänzt')));
    await delayedPage.evaluate(() => StationStore.remove('seed-house-wfmu'));
    await open(delayedPage, server.base);
    assert.equal(await delayedPage.locator('.card').count(), 131);
    assert.equal(await card(delayedPage, 'WFMU').count(), 0);
    await delayed.close();
    console.log('Station management passed: IndexedDB, CRUD, genre move, playback, JSON, validation, defaults, concurrency and write failures');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
