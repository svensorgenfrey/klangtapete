const assert = require('assert/strict');
const { startTestServer, launchBrowser } = require('./test-server.cjs');

async function run() {
  const server = await startTestServer();
  let browser;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // Speed up polling only; audio timers and request timeouts stay unchanged.
    await page.addInitScript(() => {
      const native = window.setTimeout;
      window.setTimeout = (fn, delay, ...args) => native(fn, delay === 20000 || delay === 60000 ? 150 : delay, ...args);
    });
    let title = 'Björk – Jóga';
    let requests = 0;
    let hold = false;
    let held = false;
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route('**/stream-metadata.php?*', async route => {
      requests++;
      if (hold) {
        hold = false;
        held = true;
        await pending;
        await route.fulfill({ json: { title: 'Veralteter Titel' } }).catch(() => {});
        return;
      }
      await route.fulfill({ json: { title } });
    });
    await page.goto(server.base);
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === 'true');
    await page.evaluate(base => {
      STATIONS_GROUPS.klassik[1].url = base + '/stream.mp3';
      STATIONS_GROUPS.klassik[2].url = base + '/stream.mp3?other';
    }, server.base);
    const cards = page.locator('#panel-klassik [data-grid] .card');
    await cards.nth(1).locator('.btn-play').click();
    await page.waitForFunction(() => document.querySelector('#player-title').textContent === 'Björk – Jóga');
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => parseFloat(fill.style.getPropertyValue('--level')) > 0.01));
    title = ('<img src=x onerror=alert(1)> – ' + 'Langer Titel '.repeat(30)).trim();
    await page.waitForFunction(expected => document.querySelector('#player-title').textContent === expected, title);
    assert.equal(await page.locator('#player-title img').count(), 0);
    const layout = await page.locator('.eq-toolbar').evaluate(element => ({
      width: element.scrollWidth, visible: element.clientWidth,
      button: document.querySelector('#eq-reset').getBoundingClientRect().right, viewport: innerWidth
    }));
    assert(layout.width <= layout.visible && layout.button <= layout.viewport, 'Long titles must preserve the Neutral button at 320px');
    await page.locator('#pause').click();
    const pausedRequests = requests;
    await new Promise(resolve => setTimeout(resolve, 350));
    assert.equal(requests, pausedRequests, 'Pause must stop polling');
    title = 'Nach Pause';
    await page.locator('#pause').click();
    await page.waitForFunction(() => document.querySelector('#player-title').textContent === 'Nach Pause');
    await page.locator('#category-select').selectOption('house');
    assert.equal(await page.locator('#player-title').textContent(), title);
    title = null;
    await page.waitForFunction(() => document.querySelector('#player-title').textContent === 'Keine Titelinformationen verfügbar.');
    title = 'Neuer Titel';
    await page.waitForFunction(() => document.querySelector('#player-title').textContent === 'Neuer Titel');
    hold = true;
    for (let attempt = 0; !held && attempt < 100; attempt++) await new Promise(resolve => setTimeout(resolve, 30));
    assert(held, 'Polling must continue after a metadata update');
    await page.locator('#category-select').selectOption('klassik');
    title = 'Anderer Sender';
    await cards.nth(2).locator('.btn-play').click();
    await page.waitForFunction(() => document.querySelector('#player-title').textContent === 'Anderer Sender');
    release();
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(await page.locator('#player-title').textContent(), title, 'Old requests must not overwrite the new station');
    await page.locator('#stop').click();
    const stoppedRequests = requests;
    await new Promise(resolve => setTimeout(resolve, 350));
    assert.equal(requests, stoppedRequests);
    assert.equal(await page.locator('#player-title').textContent(), '');
    assert.deepEqual(errors, []);
    await page.close();
    console.log('ICY title UI passed: live updates, safe text, narrow layout, pause/resume, genre/station switches and stale responses');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
