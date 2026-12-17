const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const { startTestServer, launchBrowser } = require('./test-server.cjs');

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
    assert.deepEqual(await page.locator('#panel-afrika .region-count').allTextContents(), ['24 Sender', '6 Sender', '4 Sender', '11 Sender']);

    for (const [query, expected] of [['Ostafrika', 4], ['Bamako', 2], ['Swahili', 2], ['Salsa', 1]]) {
      await page.locator('#q-afrika').fill(query);
      assert.equal(await page.locator('#panel-afrika .card:visible').count(), expected, query);
      assert.equal(await page.locator('#panel-afrika .station-region:visible').count(), 1);
    }
    await page.locator('#q-afrika').fill('kein-treffer');
    assert(await page.locator('#panel-afrika [data-empty]').isVisible());
    assert.equal(await page.locator('#panel-afrika .station-region:visible').count(), 0);
    await page.locator('#panel-afrika [data-reset]').click();
    assert.equal(await page.locator('#panel-afrika .card:visible').count(), 45);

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
    await page.locator('#q-afrika').fill('Afrika-Test');
    assert.equal(await page.locator('#panel-afrika .region-heading:visible > span:first-child').textContent(), 'Weitere Sender');
    await page.locator('#panel-afrika .card:visible .btn-play').click();
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => parseFloat(fill.style.getPropertyValue('--level')) > 0.01));
    await page.locator('#category-select').selectOption('klassik');
    assert(await page.locator('#player').isVisible());
    assert.equal(await page.locator('#player-name').textContent(), 'Afrika-Test');
    await page.locator('#stop').click();
    assert.deepEqual(errors, []);
    console.log('Africa passed: CSV fidelity, regions, search, editing, persistence, legacy import, JSON and playback across tabs');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
