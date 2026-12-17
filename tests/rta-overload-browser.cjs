/* Grenzwerte gezielt am Analyser einspeisen; echter Player/AudioContext läuft. */
const assert = require('assert/strict');
const { startTestServer, launchBrowser } = require('./test-server.cjs');

async function frames(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function overloaded(page) {
  return page.locator('.rta__fill').evaluateAll(fills => fills.map(fill => fill.classList.contains('is-overloaded')));
}

async function run() {
  const server = await startTestServer();
  let browser;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      const Native = AudioContext;
      window.__rtaValue = 203;
      window.__rtaBand = null;
      window.AudioContext = class extends Native {
        createAnalyser() {
          const analyser = super.createAnalyser();
          const sampleRate = this.sampleRate;
          analyser.getByteFrequencyData = data => {
            data.fill(window.__rtaBand === null ? window.__rtaValue : 0);
            if (window.__rtaBand !== null) {
              const band = RadioEqualizer.bands[window.__rtaBand];
              const binHz = sampleRate / 2 / data.length;
              const lo = Math.max(1, Math.floor(band.low / binHz));
              const hi = Math.min(data.length - 1, Math.ceil(band.high / binHz));
              data.fill(window.__rtaValue, lo, hi + 1);
            }
          };
          return analyser;
        }
      };
    });
    await page.goto(server.base);
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
    await page.evaluate(base => { STATIONS_GROUPS.klassik[1].url = base + '/stream.mp3'; }, server.base);
    const play = page.locator('#panel-klassik [data-grid] .card').nth(1).locator('.btn-play');
    await play.click();
    await page.waitForFunction(() => parseFloat(document.querySelector('.rta__fill').style.getPropertyValue('--level')) > 0.9);
    assert.deepEqual(await overloaded(page), Array(7).fill(false));

    // Exakt volle Anzeige ist noch kein Überschreiten.
    await page.evaluate(() => { window.__rtaValue = 204; });
    await frames(page);
    assert.deepEqual(await overloaded(page), Array(7).fill(false));
    await page.evaluate(() => { window.__rtaValue = 205; });
    await page.waitForFunction(() => document.querySelectorAll('.rta__fill.is-overloaded').length === 7);
    assert.deepEqual(await page.locator('.rta__fill').evaluateAll(fills => fills.map(fill => fill.style.getPropertyValue('--level'))), Array(7).fill('1.000'));
    const colors = await page.locator('.rta__fill').evaluateAll(fills => fills.map(fill => ({
      color: getComputedStyle(fill).backgroundColor, image: getComputedStyle(fill).backgroundImage
    })));
    colors.forEach(color => {
      assert.equal(color.color, 'rgb(240, 68, 56)');
      assert.equal(color.image, 'none', 'Auch die letzten beiden Bänder müssen vollständig rot sein');
    });

    // Nach Unterschreiten bleibt Rot mindestens eine Sekunde seit dem Peak.
    await page.evaluate(() => { window.__rtaValue = 203; });
    await page.waitForTimeout(800);
    assert.deepEqual(await overloaded(page), Array(7).fill(true));
    await page.waitForFunction(() => document.querySelectorAll('.rta__fill.is-overloaded').length === 0, null, { timeout: 1500 });
    assert.equal(await page.locator('.rta__fill').first().evaluate(fill => getComputedStyle(fill).backgroundColor !== 'rgb(240, 68, 56)'), true);

    // Eine erneute Überschreitung verlängert die Rotphase erneut um eine Sekunde.
    await page.evaluate(() => { window.__rtaValue = 255; });
    await frames(page);
    await page.evaluate(() => { window.__rtaValue = 203; });
    await page.waitForTimeout(650);
    await page.evaluate(() => { window.__rtaValue = 255; });
    await frames(page);
    await page.evaluate(() => { window.__rtaValue = 203; });
    await page.waitForTimeout(650);
    assert.deepEqual(await overloaded(page), Array(7).fill(true));
    await page.waitForFunction(() => document.querySelectorAll('.rta__fill.is-overloaded').length === 0, null, { timeout: 1500 });

    // Jeder Balken entscheidet für sich; Pause darf keine rote Farbe festhalten.
    await page.evaluate(() => { window.__rtaBand = 0; window.__rtaValue = 255; });
    await page.waitForFunction(() => document.querySelector('.rta__fill').classList.contains('is-overloaded'));
    assert.deepEqual(await overloaded(page), [true, false, false, false, false, false, false]);
    await page.locator('#pause').click();
    await page.waitForTimeout(500);
    assert.equal((await overloaded(page))[0], true);
    await page.waitForFunction(() => document.querySelectorAll('.rta__fill.is-overloaded').length === 0, null, { timeout: 1500 });
    await page.locator('#pause').click();
    await page.waitForFunction(() => document.querySelector('.rta__fill').classList.contains('is-overloaded'));
    await page.locator('#stop').click();
    assert.deepEqual(await overloaded(page), Array(7).fill(false));
    assert.deepEqual(errors, []);
    console.log('RTA overload passed: boundary, red color in all bands, 1 s hold, renewed hold, per-band state, pause and stop');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
