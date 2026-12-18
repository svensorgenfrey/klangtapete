const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const { startTestServer, launchBrowser } = require('./test-server.cjs');

const removedStations = [
  { id: 'seed-afrika-16', name: 'Trace FM Côte d’Ivoire', url: 'http://stream.trace.tv/trace_fm_ci-midfi.aac', type: 'aac' },
  { id: 'seed-afrika-22', name: 'Wadata Radio', url: 'http://stream.zeno.fm/1y2c3qbgbchvv', type: 'mp3' },
  { id: 'seed-afrika-24', name: 'Sierra Network Radio', url: 'http://45.79.181.148:8004/;', type: 'mp3' },
  { id: 'seed-afrika-37', name: 'Southside Stereo', url: 'https://radio.southsidestereo.co.za/listen/southsidestereo/radio.mp3', type: 'mp3' },
  { id: 'seed-afrika-44', name: 'DumaFM', url: 'http://s3.voscast.com:10076/;', type: 'mp3' }
];
const analysisUrls = {
  'seed-afrika-3': 'https://azuracast-canada.myautodj.com/listen/station_957_1796610611/radio.mp3',
  'seed-afrika-25': 'regional-stream.php?station=camerhits'
};

// Die Originaldatei enthält zitierte Felder mit eingebetteten Semikolons.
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
  const rows = fs.readFileSync(path.join(__dirname, '../data/Afrikanische-Radiosender.csv'), 'utf8')
    .replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map(parseLine).filter(row => row[1] !== 'Radio Balafon');
  const server = await startTestServer();
  let browser;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(server.base + '/#afrika');
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
    assert.equal(await page.locator('#category-select').inputValue(), 'afrika');
    const stations = await page.evaluate(() => StationStore.lists.afrika);
    assert(!stations.some(station => station.name === 'Radio Balafon'));
    assert(!stations.some(station => removedStations.some(removed => removed.id === station.id)));
    for (const [id, url] of Object.entries(analysisUrls)) {
      assert.equal(stations.find(station => station.id === id).analysisUrl, url);
    }
    assert.equal(await page.locator('.card__name').filter({ hasText: 'Chillhouse Live' }).count(), 0);
    assert.equal(stations.length, rows.length);
    for (const [i, row] of rows.entries()) {
      const station = stations[i];
      assert.deepEqual([station.region, station.name, station.country, station.language, station.note, station.url], row);
      assert.equal(station.type, row[5].includes('.aac') ? 'aac' : 'mp3');
      const card = page.locator('#panel-afrika .card').nth(i);
      assert.equal(await card.locator('.card__country').textContent(), row[2]);
      assert.equal(await card.locator('.card__note').textContent(), row[4]);
      assert.equal(await card.locator('.card__name').textContent(), row[1]);
    }
    assert.deepEqual(await page.locator('#panel-afrika .region-heading > span:first-child').allTextContents(), ['Westafrika', 'Zentralafrika', 'Ostafrika', 'Südliches Afrika']);
    assert.deepEqual(await page.locator('#panel-afrika .region-count').allTextContents(), ['21 Sender', '6 Sender', '4 Sender', '9 Sender']);

    for (const [query, expected] of [['Ostafrika', 4], ['Bamako', 2], ['Swahili', 2], ['Salsa', 1]]) {
      await page.locator('#station-search').fill(query);
      assert.equal(await page.locator('#search-matches [data-station-category="afrika"] .card').count(), expected, query);
      assert(await page.locator('#panel-afrika').isHidden());
    }
    await page.locator('#station-search').fill('kein-treffer');
    assert.equal(await page.locator('#search-count').textContent(), 'Keine Sender gefunden.');
    await page.locator('#search-clear').click();
    assert.equal(await page.locator('#panel-afrika .card:visible').count(), 40);

    // Region bearbeiten, speichern und nach Reload sowie JSON-Rundlauf erhalten.
    await page.locator('#panel-afrika .card__edit').first().click();
    assert.equal(await page.locator('#station-region').inputValue(), 'Westafrika');
    assert.equal(await page.locator('#station-language').inputValue(), 'Englisch');
    await page.locator('#station-region').selectOption('Ostafrika');
    await page.locator('#station-save').click();
    await page.waitForFunction(() => !document.querySelector('#station-editor').open);
    assert.equal(await page.locator('#panel-afrika .station-region').filter({ hasText: 'Ostafrika' }).locator('.card').count(), 5);
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
    const exported = await page.evaluate(async () => JSON.parse(await StationStore.exportJSON()));
    const edited = exported.genres.afrika.find(station => station.id === 'seed-afrika-0');
    assert.equal(edited.region, 'Ostafrika');
    assert.equal(edited.language, 'Englisch');
    const legacy = structuredClone(exported);
    delete legacy.genres.afrika;
    assert.deepEqual(await page.evaluate(raw => StationStore.parseImport(raw).afrika, JSON.stringify(legacy)), exported.genres.afrika);
    assert.deepEqual(await page.evaluate(raw => StationStore.parseImport(raw).afrika, JSON.stringify(exported)), exported.genres.afrika);

    // Neue Sender ohne Regionsangabe bleiben sichtbar und bearbeitbar.
    await page.evaluate(base => StationStore.save({ name: 'Afrika-Test', country: 'Teststadt, Testland', note: 'Testmusik', type: 'mp3', url: base + '/stream.mp3' }, 'afrika'), server.base);
    assert(await page.locator('#panel-afrika .region-heading').getByText('Weitere Sender', { exact: true }).isVisible());
    await page.locator('#station-search').fill('Afrika-Test');
    await page.locator('#search-matches [data-station-category="afrika"] .btn-play').click();
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => parseFloat(fill.style.getPropertyValue('--level')) > 0.01));
    await page.locator('#category-select').selectOption('klassik');
    assert(await page.locator('#player').isVisible());
    assert.equal(await page.locator('#player-name').textContent(), 'Afrika-Test');
    await page.locator('#stop').click();
    assert.deepEqual(errors, []);

    // Frühere Senderdaten bei unverändertem Store simulieren und danach die neuen Seeds laden.
    const upgradePage = await browser.newPage();
    const seeds = fs.readFileSync(path.join(__dirname, '../stations.js'), 'utf8');
    await upgradePage.route('**/stations.js?*', route => route.fulfill({
      contentType: 'application/javascript',
      body: seeds + '\nwindow.STATIONS_GROUPS.afrika.push(...' + JSON.stringify(removedStations) + ');\n' +
        'window.STATIONS_GROUPS.afrika.forEach(station => delete station.analysisUrl);'
    }));
    await upgradePage.goto(server.base);
    const oldBackup = await upgradePage.evaluate(async () => {
      const lists = await StationStore.ready;
      const sierra = lists.afrika.find(station => station.id === 'seed-afrika-24');
      const southside = lists.afrika.find(station => station.id === 'seed-afrika-37');
      await StationStore.save(sierra, 'jazz', sierra.id);
      await StationStore.save({ ...southside, url: 'https://example.com/own-stream.mp3' }, 'afrika', southside.id);
      await StationStore.setFavorite('seed-afrika-25', true);
      return StationStore.exportJSON();
    });
    await upgradePage.unroute('**/stations.js?*');
    await upgradePage.reload();
    const migrated = await upgradePage.evaluate(async backup => {
      const persisted = await StationStore.ready;
      return [persisted, StationStore.parseImport(backup)];
    }, oldBackup);
    for (const lists of migrated) {
      const all = Object.values(lists).flat();
      for (const removed of removedStations.filter(station => station.id !== 'seed-afrika-37')) {
        assert(!all.some(station => station.id === removed.id), removed.name);
      }
      assert.equal(all.find(station => station.id === 'seed-afrika-37').url, 'https://example.com/own-stream.mp3');
      for (const [id, url] of Object.entries(analysisUrls)) {
        assert.equal(all.find(station => station.id === id).analysisUrl, url);
      }
      assert.equal(all.find(station => station.id === 'seed-afrika-25').favorite, true);
    }
    await upgradePage.close();
    console.log('Africa passed: CSV fidelity, regions, search, editing, persistence, legacy migration, JSON and playback across tabs');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
