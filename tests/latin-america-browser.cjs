const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const { startTestServer, launchBrowser } = require('./test-server.cjs');

function parseLine(line) {
  const cells = [];
  let cell = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') {
      if (quoted && line[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (line[i] === ';' && !quoted) { cells.push(cell); cell = ''; }
    else cell += line[i];
  }
  cells.push(cell);
  return cells;
}

async function run() {
  const rows = fs.readFileSync(path.join(__dirname, '../data/Mittel-und-Suedamerika-Radiosender.csv'), 'utf8')
    .replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map(parseLine);
  const server = await startTestServer();
  let browser;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 320, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(server.base + '/#lateinamerika');
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
    const stations = await page.evaluate(() => StationStore.lists.lateinamerika);
    assert.equal(stations.length, 84);
    assert.equal(await page.locator('#category-select').inputValue(), 'lateinamerika');
    const tab = await page.locator('#category-select').boundingBox();
    assert(tab.x >= 0 && tab.x + tab.width <= 320, 'Aktiver Tab muss auch bei direktem Aufruf mobil sichtbar sein');
    for (const [i, row] of rows.entries()) {
      const station = stations[i];
      assert.deepEqual([station.region, station.name, station.country, station.language, station.note, station.url, station.verification, station.source], row);
      const card = page.locator('#panel-lateinamerika .card').nth(i);
      assert.equal(await card.locator('.card__country').textContent(), row[2]);
      assert.equal(await card.locator('.card__note').textContent(), row[4]);
    }
    assert.deepEqual(await page.locator('#panel-lateinamerika .region-count').allTextContents(), ['16 Sender', '13 Sender', '52 Sender', '3 Sender']);
    for (const [query, expected] of [['Mittelamerika', 13], ['Quechua', 1], ['Brasilien', 13]]) {
      await page.locator('#station-search').fill(query);
      assert.equal(await page.locator('#search-matches [data-station-category="lateinamerika"] .card').count(), expected, query);
      assert(await page.locator('#panel-lateinamerika').isHidden());
    }
    await page.locator('#station-search').fill('kein-treffer');
    assert.equal(await page.locator('#search-count').textContent(), 'Keine Sender gefunden.');
    await page.locator('#search-clear').click();
    await page.locator('#panel-lateinamerika .card__edit').first().click();
    assert.deepEqual(await page.locator('#station-region option').allTextContents(), ['Weitere Sender', 'Mexiko', 'Mittelamerika', 'Südamerika', 'Karibik (ergänzend)']);
    assert.equal(await page.locator('#station-region').inputValue(), 'Mexiko');
    await page.locator('#station-region').selectOption('Südamerika');
    await page.locator('#station-save').click();
    await page.waitForFunction(() => !document.querySelector('#station-editor').open);
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
    const exported = await page.evaluate(async () => JSON.parse(await StationStore.exportJSON()));
    assert.equal(exported.genres.lateinamerika[0].region, 'Südamerika');
    assert.equal(exported.genres.lateinamerika[0].source, rows[0][7]);
    assert.equal(exported.genres.lateinamerika[0].verification, rows[0][6]);
    const legacy = structuredClone(exported);
    delete legacy.genres.lateinamerika;
    assert.deepEqual(await page.evaluate(raw => StationStore.parseImport(raw).lateinamerika, JSON.stringify(legacy)), exported.genres.lateinamerika);
    delete legacy.genres.afrika;
    assert.deepEqual(await page.evaluate(raw => StationStore.parseImport(raw).lateinamerika, JSON.stringify(legacy)), exported.genres.lateinamerika);

    // Echte M3U- und HLS-Wiedergabe mit dem eigenen CC0-MP3-Testsignal.
    await page.route('**/fixture.m3u', route => route.fulfill({ contentType: 'audio/x-mpegurl', body: '#EXTM3U\n' + server.base + '/stream.mp3\n' }));
    await page.route('**/fixture.m3u8', route => route.fulfill({ contentType: 'application/vnd.apple.mpegurl',
      body: '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:2\n#EXT-X-MEDIA-SEQUENCE:0\n' + Array(10).fill('#EXTINF:1.04,\n' + server.base + '/tests/fixtures/tones.mp3\n').join('') + '#EXT-X-ENDLIST\n' }));
    for (const [name, type, suffix] of [['M3U-Test', 'playlist', '.m3u'], ['HLS-Test', 'hls', '.m3u8']]) {
      console.log('Playback:', name);
      await page.evaluate(({ base, name, type, suffix }) => StationStore.save({ name, type, url: base + '/fixture' + suffix, region: 'Mexiko' }, 'lateinamerika'), { base: server.base, name, type, suffix });
      await page.locator('#station-search').fill(name);
      await page.locator('#search-matches [data-station-category="lateinamerika"] .btn-play').click();
      await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => parseFloat(fill.style.getPropertyValue('--level')) > 0.01)).catch(async error => {
        console.error('Playback status:', await page.locator('#announcer').textContent());
        throw error;
      });
      await page.locator('#category-select').selectOption('afrika');
      assert.equal(await page.locator('#player-name').textContent(), name);
      await page.locator('#pause').click();
      await page.locator('#pause').click();
      await page.locator('#stop').click();
      await page.locator('#category-select').selectOption('lateinamerika');
    }
    await page.evaluate(() => StationStore.remove('seed-lateinamerika-0'));
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
    assert(!await page.evaluate(() => StationStore.lists.lateinamerika.some(station => station.id === 'seed-lateinamerika-0')));
    assert.deepEqual(errors, []);

    const upgradePage = await browser.newPage();
    const rebased = fs.readFileSync(path.join(__dirname, '../stations.js'), 'utf8');
    const oldUrl = 'https://stream.zeno.fm/cc6vqgx4kv8uv';
    const newUrl = 'https://radiolatina.info/8772/stream';
    await upgradePage.route('**/stations.js?*', route => route.fulfill({
      contentType: 'application/javascript',
      body: rebased.replace(newUrl, oldUrl).replace(`      "previousUrl": "${oldUrl}",\n`, '')
    }));
    await upgradePage.goto(server.base);
    const oldBackup = await upgradePage.evaluate(async oldUrl => {
      const lists = await StationStore.ready;
      const station = lists.lateinamerika.find(item => item.id === 'seed-lateinamerika-39');
      if (station.url !== oldUrl) throw new Error('Legacy stream fixture did not load');
      await StationStore.save({ ...station, note: 'Individuelle Beschreibung' }, 'jazz', station.id);
      await StationStore.save({ ...station, name: 'Eigene Kopie' }, 'jazz');
      return StationStore.exportJSON();
    }, oldUrl);
    await upgradePage.unroute('**/stations.js?*');
    await upgradePage.reload();
    const migrated = await upgradePage.evaluate(async backup => {
      const persisted = await StationStore.ready;
      const imported = StationStore.parseImport(backup);
      const custom = JSON.parse(backup);
      custom.genres.jazz.find(item => item.id === 'seed-lateinamerika-39').url = 'https://example.com/my-stream.mp3';
      return {
        persisted: persisted.jazz,
        imported: imported.jazz,
        customUrl: StationStore.parseImport(JSON.stringify(custom)).jazz.find(item => item.id === 'seed-lateinamerika-39').url
      };
    }, oldBackup);
    for (const list of [migrated.persisted, migrated.imported]) {
      const station = list.find(item => item.id === 'seed-lateinamerika-39');
      assert.equal(station.url, newUrl);
      assert.equal(station.note, 'Individuelle Beschreibung');
      assert.equal(list.find(item => item.name === 'Eigene Kopie').url, oldUrl);
    }
    assert.equal(migrated.customUrl, 'https://example.com/my-stream.mp3');
    await upgradePage.close();
    console.log('Latin America passed: all 84 CSV rows, regions, search, mobile tab, editing, provenance, legacy imports, M3U, HLS, pause, tab switches and persistence');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

