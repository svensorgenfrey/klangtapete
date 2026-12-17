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
  const rows = fs.readFileSync(path.join(__dirname, '../data/Naher-und-Mittlerer-Osten-Radiosender.csv'), 'utf8')
    .replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map(parseLine).filter(row => !row[6].startsWith("Nicht abspielbar"));
  const server = await startTestServer();
  let browser;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 320, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(server.base + '/#nahost');
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
    assert.equal(await page.locator('#category-select').inputValue(), 'nahost');
    assert.equal(await page.locator('#category-select option:checked').textContent(), 'Marokko bis Türkei');
    assert.equal(await page.locator('#heading-nahost').textContent(), 'Marokko bis Türkei');
    const stations = await page.evaluate(() => StationStore.lists.nahost);
    assert.equal(stations.length, 74);
    for (const [i, row] of rows.entries()) {
      assert.deepEqual([stations[i].region, stations[i].name, stations[i].country, stations[i].language, stations[i].note, stations[i].url, stations[i].verification, stations[i].source], row);
      const card = page.locator('#panel-nahost .card').nth(i);
      assert.equal(await card.locator('.card__country').textContent(), row[2]);
      assert.equal(await card.locator('.card__note').textContent(), row[4]);
    }
    assert.deepEqual(await page.locator('#panel-nahost .region-count').allTextContents(), ['20 Sender', '8 Sender', '17 Sender', '4 Sender', '17 Sender', '8 Sender']);
    for (const [query, expected] of [['Maghreb', 20], ['Khaliji', 3], ['Türkei', 8]]) {
      await page.locator('#station-search').fill(query);
      assert.equal(await page.locator('#search-matches [data-station-category="nahost"] .card').count(), expected, query);
    }
    assert.equal(await page.locator('#panel-nahost .card').filter({ hasText: 'Radio Ava' }).count(), 0);
    await page.locator('#station-search').fill('kein-treffer');
    assert.equal(await page.locator('#search-count').textContent(), 'Keine Sender gefunden.');
    await page.locator('#search-clear').click();
    await page.locator('#panel-nahost .card__edit').first().click();
    assert.equal(await page.locator('#station-region option').count(), 8);
    await page.locator('#station-note').fill('Bearbeitete Beschreibung');
    await page.locator('#station-save').click();
    await page.waitForFunction(() => !document.querySelector('#station-editor').open);
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
    const exported = await page.evaluate(async () => JSON.parse(await StationStore.exportJSON()));
    assert.equal(exported.genres.nahost[0].note, 'Bearbeitete Beschreibung');
    assert.equal(exported.genres.nahost[0].source, rows[0][7]);
    delete exported.genres.nahost;
    assert.equal(await page.evaluate(raw => StationStore.parseImport(raw).nahost.length, JSON.stringify(exported)), 74);
    await page.evaluate(base => StationStore.save({ name: 'Nahost-Test', url: base + '/stream.mp3', type: 'mp3', region: 'Maghreb' }, 'nahost'), server.base);
    await page.locator('#station-search').fill('Nahost-Test');
    await page.locator('#search-matches [data-station-category="nahost"] .btn-play').click();
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => parseFloat(fill.style.getPropertyValue('--level')) > 0.01));
    await page.locator('#category-select').selectOption('indien');
    assert.equal(await page.locator('#player-name').textContent(), 'Nahost-Test');
    await page.locator('#stop').click();
    assert.deepEqual(errors, []);
    console.log('Nahost passed: 74 CSV records, regions, search, unavailable station removed, editing, provenance, persistence, older imports and playback');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

