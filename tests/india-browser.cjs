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
    assert.equal(stations.length, 55);
    assert.equal(await page.locator('#category-select').inputValue(), 'indien');
    assert.equal(await page.locator('#panel-indien [data-count]').textContent(), '55 Sender');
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
    assert.deepEqual(await page.locator('#panel-indien .region-count').allTextContents(), ['35 Sender', '8 Sender', '12 Sender']);
    for (const [query, expected] of [['Pakistan', 8], ['Bangladesch', 12], ['Raagam', 1], ['Sangasar', 1]]) {
      await page.locator('#station-search').fill(query);
      assert.equal(await page.locator('#search-matches [data-station-category="indien"] .card').count(), expected, query);
      assert(await page.locator('#panel-indien').isHidden());
    }
    await page.locator('#category-select').selectOption('afrika');
    await page.locator('#category-select').selectOption('indien');
    assert.equal(await page.locator('#station-search').inputValue(), 'Sangasar');
    await page.locator('#station-search').fill('kein-treffer');
    assert.equal(await page.locator('#search-count').textContent(), 'Keine Sender gefunden.');
    await page.locator('#search-clear').click();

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

    const previous = structuredClone(exported);
    previous.genres.indien.push({ id: 'seed-indien-29', name: 'Radio Mattoli', type: 'mp3', url: 'https://cast1.my-control-panel.com/proxy/radiomattoli/stream' });
    previous.genres.indien.push({ id: 'seed-indien-50', name: 'Mein Radio Foorti', type: 'mp3', url: server.base + '/stream.mp3' });
    const sandesh = previous.genres.indien.find(item => item.id === 'seed-indien-32');
    sandesh.url = 'https://radio.garden/api/ara/content/listen/Myo7zNpV/channel.mp3?1667634784436';
    sandesh.note = 'Meine Beschreibung';
    delete previous.genres.indien.find(item => item.id === 'seed-indien-45').analysisUrl;
    delete previous.genres.indien.find(item => item.id === 'seed-indien-25').analysisUrl;

    function checkUpdated(stations) {
      assert(!stations.some(item => item.id === 'seed-indien-29'));
      assert.equal(stations.find(item => item.id === 'seed-indien-50').url, server.base + '/stream.mp3');
      assert.equal(stations.find(item => item.id === 'seed-indien-32').url, 'https://sandeshradio2017.radioca.st/stream');
      assert.equal(stations.find(item => item.id === 'seed-indien-32').note, 'Meine Beschreibung');
      assert.equal(stations.find(item => item.id === 'seed-indien-45').analysisUrl, 'regional-stream.php?station=dhaka');
      assert.equal(stations.find(item => item.id === 'seed-indien-25').analysisUrl, 'regional-stream.php?station=bangla-net');
    }
    checkUpdated(await page.evaluate(raw => StationStore.parseImport(raw).indien, JSON.stringify(previous)));
    await page.evaluate(async snapshot => {
      await StationStore.replace(snapshot.genres);
      await new Promise((resolve, reject) => {
        const request = indexedDB.open('klangtapete', 3);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('defaultUpdates', 'readwrite');
          tx.objectStore('defaultUpdates').delete('indien-streams-20261217');
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onabort = () => { db.close(); reject(tx.error); };
        };
      });
    }, previous);
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
    checkUpdated(await page.evaluate(() => StationStore.lists.indien));

    await page.evaluate(base => StationStore.save({ name: 'Indien-Teststream', url: base + '/stream.mp3', type: 'mp3', region: 'Pakistan' }, 'indien'), server.base);
    await page.locator('#station-search').fill('Indien-Teststream');
    await page.locator('#search-matches [data-station-category="indien"] .btn-play').click();
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => parseFloat(fill.style.getPropertyValue('--level')) > 0.01));
    await page.locator('#category-select').selectOption('lateinamerika');
    assert.equal(await page.locator('#player-name').textContent(), 'Indien-Teststream');
    await page.locator('#stop').click();
    await page.evaluate(() => StationStore.remove('seed-indien-0'));
    await open(page, server.base);
    assert(!await page.evaluate(() => StationStore.lists.indien.some(station => station.id === 'seed-indien-0')));
    assert.deepEqual(errors, []);
    await testHlsPcm(browser, server.base);
    console.log('India passed: 55 CSV records, stream migration, regional headings, search, editing, persistence and HLS RTA');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

async function testHlsPcm(browser, base) {
  const page = await browser.newPage({
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
  });
  try {
    await page.addInitScript(() => {
      window.testPcmBuffers = 0;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer) window.testPcmBuffers++;
        return start.apply(this, args);
      };
    });
    await page.route('**/india-master.m3u8', route => route.fulfill({
      contentType: 'application/vnd.apple.mpegurl',
      body: '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=64000\nindia-aac.m3u8\n'
    }));
    await page.route(/\/india-(aac|ts|mpeg)\.m3u8$/, route => {
      const file = route.request().url().match(/india-(aac|ts|mpeg)/)[1];
      const audio = { aac: 'tones.aac', ts: 'tones-aac.ts', mpeg: 'tones-mp3.ts' }[file];
      return route.fulfill({
        contentType: 'application/vnd.apple.mpegurl',
        body: '#EXTM3U\n#EXT-X-TARGETDURATION:2\n' +
          ('#EXTINF:1.04,\ntests/fixtures/' + audio + '\n').repeat(6) + '#EXT-X-ENDLIST\n'
      });
    });
    await open(page, base);
    const hasRta = () => Array.from(document.querySelectorAll('.rta__fill')).some(fill => Number(fill.style.getPropertyValue('--level')) > 0.01);
    for (const suffix of ['master', 'ts', 'mpeg']) {
      const name = 'HLS iPad ' + suffix;
      await page.evaluate(({ name, url }) => StationStore.save({ name, url, type: 'hls' }, 'indien'),
        { name, url: base + '/india-' + suffix + '.m3u8' });
      await page.locator('#station-search').fill(name);
      const initial = await page.evaluate(() => window.testPcmBuffers);
      await page.locator('#search-matches [data-station-category="indien"] .btn-play').click();
      await page.waitForFunction(hasRta);
      assert(await page.evaluate(count => window.testPcmBuffers > count, initial), 'HLS muss dekodierte PCM-Puffer an Web Audio liefern');
      await page.locator('#pause').click();
      await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).every(fill => Number(fill.style.getPropertyValue('--level')) === 0));
      await page.locator('#pause').click();
      await page.waitForFunction(hasRta);
      await page.locator('#stop').click();
    }
  } finally { await page.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });

