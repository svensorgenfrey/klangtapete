const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const { startTestServer, launchBrowser } = require('./test-server.cjs');

const latinAudio = {
  'seed-lateinamerika-8': {
    oldType: 'mp3', type: 'aac', oldUrl: 'https://fogonera.b-cdn.net/stream',
    url: 'https://drmx.streamguys1.com/fogonera'
  },
  'seed-lateinamerika-23': { oldType: 'aac', type: 'aac', proxy: 'girasol' },
  'seed-lateinamerika-27': { oldType: 'aac', type: 'aac', proxy: 'estereo-azul' },
  'seed-lateinamerika-29': { oldType: 'mp3', type: 'aac', proxy: 'salsa-latina' },
  'seed-lateinamerika-30': { oldType: 'mp3', type: 'aac', proxy: 'salsa-dura' },
  'seed-lateinamerika-31': { oldType: 'mp3', type: 'mp3', proxy: 'capital-salsa' },
  'seed-lateinamerika-43': {
    oldType: 'playlist', type: 'mp3', oldUrl: 'http://playerservices.streamtheworld.com/m3u/VIBRAAAC.m3u',
    url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/VIBRA.mp3', proxy: 'vibra'
  },
  'seed-salsa-1': { oldType: 'aac', type: 'aac', proxy: 'salsa-latina' },
  'seed-salsa-14': { oldType: 'mp3', type: 'mp3', proxy: 'capital-salsa' },
  'seed-salsa-15': { oldType: 'aac', type: 'aac', proxy: 'salsa-dura' }
};
const oldUnavailable = [
  { id: 'seed-lateinamerika-16', name: 'Criollisima GT', url: 'https://radio.forensedigital.gt:8060/stream', type: 'mp3' },
  { id: 'seed-lateinamerika-17', name: 'Gaiteros de Guatemala', url: 'https://radio.forensedigital.gt:8030/stream', type: 'mp3' }
];

function assertLatinAudio(stations) {
  for (const [id, expected] of Object.entries(latinAudio)) {
    const station = stations.find(item => item.id === id);
    assert.equal(station.type, expected.type, id);
    if (expected.url) assert.equal(station.url, expected.url, id);
    if (expected.proxy) assert.equal(station.analysisUrl, 'regional-stream.php?station=' + expected.proxy, id);
  }
}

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
    assertLatinAudio(await page.evaluate(() => Object.values(StationStore.lists).flat()));
    assert.equal(stations.length, 82);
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
    assert.deepEqual(await page.locator('#panel-lateinamerika .region-count').allTextContents(), ['16 Sender', '11 Sender', '52 Sender', '3 Sender']);
    for (const [query, expected] of [['Mittelamerika', 11], ['Quechua', 1], ['Brasilien', 13]]) {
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
      body: rebased.replace(newUrl, oldUrl).replace(`      "previousUrl": "${oldUrl}",\n`, '') + `
        const oldLatinAudio = ${JSON.stringify(latinAudio)};
        Object.entries(window.STATIONS_GROUPS).forEach(([group, entries]) => {
          entries.forEach((entry, index) => {
            const old = oldLatinAudio[entry.id || 'seed-' + group + '-' + index];
            if (!old) return;
            entry.type = old.oldType;
            if (old.oldUrl) entry.url = old.oldUrl;
            delete entry.analysisUrl;
          });
        });
        const regional = window.STATIONS_GROUPS.lateinamerika;
        regional.find(entry => entry.id === 'seed-lateinamerika-0').type = 'mp3';
        regional.find(entry => entry.id === 'seed-lateinamerika-69').url = 'https://stream.geracaoradios.com.br/listen/samba/radio';
        for (const id of ['seed-lateinamerika-58', 'seed-lateinamerika-69']) {
          delete regional.find(entry => entry.id === id).analysisUrl;
        }
        regional.push(...${JSON.stringify(oldUnavailable)});
      `
    }));
    await upgradePage.goto(server.base);
    const oldBackup = await upgradePage.evaluate(async oldUrl => {
      const lists = await StationStore.ready;
      const station = lists.lateinamerika.find(item => item.id === 'seed-lateinamerika-39');
      if (station.url !== oldUrl) throw new Error('Legacy stream fixture did not load');
      await StationStore.save({ ...station, note: 'Individuelle Beschreibung' }, 'jazz', station.id);
      await StationStore.save({ ...station, name: 'Eigene Kopie' }, 'jazz');
      await StationStore.setFavorite('seed-lateinamerika-29', true);
      await StationStore.setFavorite('seed-lateinamerika-0', true);
      const moved = lists.lateinamerika.find(item => item.id === 'seed-lateinamerika-16');
      await StationStore.save(moved, 'jazz', moved.id);
      return StationStore.exportJSON();
    }, oldUrl);
    await upgradePage.unroute('**/stations.js?*');
    await upgradePage.reload();
    const migrated = await upgradePage.evaluate(async backup => {
      const persisted = await StationStore.ready;
      const imported = StationStore.parseImport(backup);
      const custom = JSON.parse(backup);
      custom.genres.jazz.find(item => item.id === 'seed-lateinamerika-39').url = 'https://example.com/my-stream.mp3';
      custom.genres.lateinamerika.find(item => item.id === 'seed-lateinamerika-23').url = 'https://example.com/own-girasol.aac';
      custom.genres.lateinamerika.find(item => item.id === 'seed-lateinamerika-69').url = 'https://example.com/own-samba.aac';
      const importedCustom = StationStore.parseImport(JSON.stringify(custom));
      return {
        persisted,
        imported,
        customUrl: importedCustom.jazz.find(item => item.id === 'seed-lateinamerika-39').url,
        customGirasol: importedCustom.lateinamerika.find(item => item.id === 'seed-lateinamerika-23'),
        customSamba: importedCustom.lateinamerika.find(item => item.id === 'seed-lateinamerika-69')
      };
    }, oldBackup);
    for (const lists of [migrated.persisted, migrated.imported]) {
      const station = lists.jazz.find(item => item.id === 'seed-lateinamerika-39');
      assert.equal(station.url, newUrl);
      assert.equal(station.note, 'Individuelle Beschreibung');
      assert.equal(lists.jazz.find(item => item.name === 'Eigene Kopie').url, oldUrl);
      assertLatinAudio(Object.values(lists).flat());
      assert.equal(lists.lateinamerika.find(item => item.id === 'seed-lateinamerika-29').favorite, true);
      assert(!Object.values(lists).flat().some(item => oldUnavailable.some(removed => removed.id === item.id)));
      const retyped = lists.lateinamerika.find(item => item.id === 'seed-lateinamerika-0');
      assert.equal(retyped.type, 'aac');
      assert.equal(retyped.favorite, true);
      const samba = lists.lateinamerika.find(item => item.id === 'seed-lateinamerika-69');
      assert.equal(samba.url, 'https://stream.geracaoradios.com.br/listen/samba/stream');
      assert.equal(samba.analysisUrl, 'regional-stream.php?station=geracao-samba');
    }
    assert.equal(migrated.customUrl, 'https://example.com/my-stream.mp3');
    assert.equal(migrated.customGirasol.url, 'https://example.com/own-girasol.aac');
    assert.equal(migrated.customGirasol.analysisUrl, undefined);
    assert.equal(migrated.customSamba.url, 'https://example.com/own-samba.aac');
    assert.equal(migrated.customSamba.analysisUrl, undefined);
    await upgradePage.close();
    console.log('Latin America passed: all 82 CSV rows, regions, search, mobile tab, editing, provenance, legacy imports, M3U, HLS, pause, tab switches and persistence');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

