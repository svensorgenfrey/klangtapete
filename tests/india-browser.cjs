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

async function open(page, base) {
  await page.goto(base + '/#indien');
  await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
}

async function run() {
  const rows = fs.readFileSync(path.join(__dirname, '../data/Indien-Pakistan-und-Bangladesch-Radiosender.csv'), 'utf8')
    .replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map(parseLine);
  const server = await startTestServer();
  let browser;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 320, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await open(page, server.base);
    const stations = await page.evaluate(() => StationStore.lists.indien);
    assert.equal(stations.length, 58);
    assert.equal(await page.locator('#category-select').inputValue(), 'indien');
    assert.equal(await page.locator('#panel-indien [data-count]').textContent(), '58 Sender');
    const tab = await page.locator('#category-select').boundingBox();
    assert(tab.x >= 0 && tab.x + tab.width <= 320, 'Der aktive Indien-Tab muss auf schmalen Bildschirmen sichtbar sein');
    for (const [i, row] of rows.entries()) {
      const station = stations[i];
      assert.deepEqual([station.region, station.name, station.country, station.language, station.note, station.url, station.verification, station.source], row);
      const card = page.locator('#panel-indien .card').nth(i);
      assert.equal(await card.locator('.card__name').textContent(), row[1]);
      assert.equal(await card.locator('.card__country').textContent(), row[2]);
      assert.equal(await card.locator('.card__note').textContent(), row[4]);
      if (row[5].includes('.m3u8')) assert.equal(station.type, 'hls');
    }
    assert.deepEqual(await page.locator('#panel-indien .region-heading > span:first-child').allTextContents(), ['Indien', 'Pakistan', 'Bangladesch']);
    assert.deepEqual(await page.locator('#panel-indien .region-count').allTextContents(), ['36 Sender', '9 Sender', '13 Sender']);
    for (const [query, expected] of [['Pakistan', 9], ['Bangladesch', 13], ['Raagam', 1], ['Sangasar', 1]]) {
      await page.locator('#q-indien').fill(query);
      assert.equal(await page.locator('#panel-indien .card:visible').count(), expected, query);
      assert.equal(await page.locator('#panel-indien .station-region:visible').count(), 1);
    }
    await page.locator('#category-select').selectOption('afrika');
    await page.locator('#category-select').selectOption('indien');
    assert.equal(await page.locator('#q-indien').inputValue(), 'Sangasar');
    await page.locator('#q-indien').fill('kein-treffer');
    assert(await page.locator('#panel-indien [data-empty]').isVisible());
    assert.equal(await page.locator('#panel-indien .station-region:visible').count(), 0);
    await page.locator('#panel-indien [data-reset]').click();

    // Mehrere Quellen müssen beim Bearbeiten, Speichern und Export erhalten bleiben.
    const multiIndex = stations.findIndex(station => station.source.includes(' | '));
    const original = stations[multiIndex];
    await page.locator('#panel-indien .card__edit').nth(multiIndex).click();
    assert.deepEqual(await page.locator('#station-region option').allTextContents(), ['Weitere Sender', 'Indien', 'Pakistan', 'Bangladesch']);
    await page.locator('#station-note').fill(original.note + ' Test');
    await page.locator('#station-save').click();
    await page.waitForFunction(() => !document.querySelector('#station-editor').open);
    await open(page, server.base);
    const exported = await page.evaluate(async () => JSON.parse(await StationStore.exportJSON()));
    const edited = exported.genres.indien.find(station => station.id === original.id);
    assert.equal(edited.source, original.source);
    assert.equal(edited.verification, original.verification);
    assert.equal(edited.language, original.language);
    assert.equal(edited.note, original.note + ' Test');
    const legacy = structuredClone(exported);
    delete legacy.genres.indien;
    for (const absent of [null, 'lateinamerika', 'afrika']) {
      if (absent) delete legacy.genres[absent];
      assert.deepEqual(await page.evaluate(raw => StationStore.parseImport(raw).indien, JSON.stringify(legacy)), exported.genres.indien);
    }
    const unsafe = structuredClone(exported);
    unsafe.genres.indien[0].source = 'https://example.com/ | javascript:alert(1)';
    assert(await page.evaluate(raw => {
      try { StationStore.parseImport(raw); return false; } catch { return true; }
    }, JSON.stringify(unsafe)), 'Jede einzelne Quellenadresse muss validiert werden');

    await page.evaluate(base => StationStore.save({ name: 'Indien-Teststream', url: base + '/stream.mp3', type: 'mp3', region: 'Pakistan' }, 'indien'), server.base);
    await page.locator('#q-indien').fill('Indien-Teststream');
    await page.locator('#panel-indien .card:visible .btn-play').click();
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => parseFloat(fill.style.getPropertyValue('--level')) > 0.01));
    await page.locator('#category-select').selectOption('lateinamerika');
    assert.equal(await page.locator('#player-name').textContent(), 'Indien-Teststream');
    await page.locator('#stop').click();
    await page.evaluate(() => StationStore.remove('seed-indien-0'));
    await open(page, server.base);
    assert(!await page.evaluate(() => StationStore.lists.indien.some(station => station.id === 'seed-indien-0')));
    assert.deepEqual(errors, []);
    console.log('India passed: 58 CSV records, regional headings, search, mobile tab, editing, multiple sources, persistence, older imports and playback across tabs');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

