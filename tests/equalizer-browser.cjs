const assert = require('assert/strict');
const { startTestServer, launchBrowser } = require('./test-server.cjs');

const key = 'music-equalizer-v1';
const preset = [-3, -2, -1, 0, 1, 2, 3];

async function prepare(page, base) {
  await page.goto(base);
  await page.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
  await page.evaluate(base => {
    STATIONS_GROUPS.klassik[1].url = base + '/stream.mp3';
    STATIONS_GROUPS.klassik[2].url = base + '/stream.mp3?other';
  }, base);
}

async function signal(page) {
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => parseFloat(fill.style.getPropertyValue('--level')) > 0.01));
}

async function values(page) {
  return page.locator('.eq-knob__input').evaluateAll(inputs => inputs.map(input => Number(input.value)));
}

async function run() {
  const server = await startTestServer();
  let browser;
  try {
    browser = await launchBrowser();
    for (const direct of (process.env.BROWSER === 'webkit' ? [true] : [false, true])) {
      const context = await browser.newContext({
        reducedMotion: 'reduce',
        hasTouch: direct,
        ...(direct ? { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15' } : {})
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        const Native = AudioContext;
        window.__eqFilters = [];
        window.AudioContext = class extends Native {
          createBiquadFilter() {
            const filter = super.createBiquadFilter();
            window.__eqFilters.push(filter);
            return filter;
          }
        };
      });
      await prepare(page, server.base);
      assert.equal(await page.locator('.eq-knob__input').count(), 7);
      assert.deepEqual(await values(page), [0, 0, 0, 0, 0, 0, 0]);
      await page.evaluate(({ key, preset }) => localStorage.setItem(key, JSON.stringify({ version: 1, gains: preset })), { key, preset });
      await prepare(page, server.base);
      assert.deepEqual(await values(page), preset);
      assert.deepEqual(await page.locator('.eq-knob').evaluateAll(knobs => knobs.map(knob => knob.style.getPropertyValue('--eq-angle'))), preset.map(value => value / 10 * 135 + 'deg'));

      const cards = page.locator('#panel-klassik [data-grid] .card');
      await cards.nth(1).locator('.btn-play').click();
      await signal(page);
      assert.equal(await page.locator('#eq-note').isHidden(), true);
      assert.deepEqual(await page.evaluate(() => __eqFilters.map(filter => Math.round(filter.gain.value * 10) / 10)), preset);

      // Tastatur, Grenzen, Anzeige und unmittelbare Anwendung im Audio-Graphen.
      const knob = page.locator('#eq-gain-3');
      await knob.focus();
      await knob.press('ArrowUp');
      assert.equal(await knob.inputValue(), '0.1');
      await knob.press('End');
      assert.equal(await knob.inputValue(), '10');
      await knob.press('ArrowUp');
      assert.equal(await knob.inputValue(), '10');
      await knob.press('Home');
      assert.equal(await knob.inputValue(), '-10');
      await knob.fill('1.5');
      await page.waitForFunction(() => Math.abs(__eqFilters[3].gain.value - 1.5) < 0.02);
      assert.equal(await knob.getAttribute('aria-valuetext'), '+1,5 Dezibel');
      assert.equal(await page.locator('.eq-knob').nth(3).evaluate(element => element.style.getPropertyValue('--eq-angle')), '20.25deg');
      await page.locator('.eq-knob').nth(3).dblclick();
      assert.equal(await knob.inputValue(), '0');
      const box = await knob.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 60, { steps: 6 });
      await page.mouse.up();
      assert.equal(await knob.inputValue(), '2');
      if (direct) {
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        assert.equal(await knob.inputValue(), '2', 'Ein Antippen darf den Drehregler nicht springen lassen');
        if (process.env.BROWSER !== 'webkit') {
          await knob.fill('0');
          const touch = await context.newCDPSession(page);
          const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
          await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] });
          await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x, y: point.y - 45, id: 1 }] });
          await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          assert.equal(await knob.inputValue(), '1.5', 'Touch-Ziehen muss denselben Pegel wie Maus-Ziehen einstellen');
          await touch.detach();
        }
      }
      const changed = await values(page);
      assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).gains, key), changed);

      await page.locator('#pause').click();
      await page.locator('#category-select').selectOption('house');
      assert.deepEqual(await values(page), changed);
      await page.locator('#pause').click();
      await signal(page);
      await page.locator('#category-select').selectOption('klassik');
      await cards.nth(2).locator('.btn-play').click();
      await signal(page);
      assert.equal(await page.evaluate(() => __eqFilters.length), 7, 'Senderwechsel darf die Filter nicht doppelt anlegen');
      assert.deepEqual(await page.evaluate(() => __eqFilters.map(filter => Math.round(filter.gain.value * 10) / 10)), changed);

      // Gespeicherte Einstellungen drehen nach Reload die Regler erneut.
      await prepare(page, server.base);
      assert.deepEqual(await values(page), changed);
      await cards.nth(1).locator('.btn-play').click();
      await signal(page);
      assert.deepEqual(await page.evaluate(() => __eqFilters.map(filter => Math.round(filter.gain.value * 10) / 10)), changed);

      // Bedienbarkeit und vollständige Darstellung auch auf schmalen Geräten.
      for (const width of [320, 390, 768]) {
        await page.setViewportSize({ width, height: 800 });
        // WebKit übernimmt Media Queries/Viewport-Einheiten im nächsten Frame.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const layout = await page.locator('.eq-knob__input').evaluateAll(inputs => inputs.map(input => {
          const box = input.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width,
            valid: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight && box.width >= 28 };
        }));
        if (!layout.every(box => box.valid)) await page.screenshot({ path: '/tmp/music-equalizer-layout-failure.png' });
        assert(layout.every(box => box.valid), 'Drehregler müssen bei ' + width + ' px im sichtbaren Bereich liegen: ' + JSON.stringify(layout));
      }
      await page.setViewportSize({ width: 390, height: 800 });
      if (process.env.EQ_SCREENSHOT) await page.screenshot({ path: process.env.EQ_SCREENSHOT });
      await page.locator('#eq-reset').click();
      assert.deepEqual(await values(page), [0, 0, 0, 0, 0, 0, 0]);
      assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).gains, key), [0, 0, 0, 0, 0, 0, 0]);
      assert.equal(await page.locator('#eq-reset').getAttribute('aria-pressed'), 'true');
      assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).lastGains, key), changed);
      // Ein unverändertes neutrales Band darf das gemerkte Profil nicht löschen.
      await page.locator('.eq-knob').first().dblclick();
      assert.equal(await page.locator('#eq-reset').getAttribute('aria-pressed'), 'true');
      await page.locator('#eq-reset').click();
      assert.deepEqual(await values(page), changed);
      assert.equal(await page.locator('#eq-reset').getAttribute('aria-pressed'), 'false');
      await page.waitForFunction(expected => __eqFilters.every((filter, index) => Math.abs(filter.gain.value - expected[index]) < 0.02), changed);

      // Neutralmodus UND Profil überleben einen Neustart sowie Senderwechsel.
      await page.locator('#eq-reset').click();
      await prepare(page, server.base);
      assert.deepEqual(await values(page), [0, 0, 0, 0, 0, 0, 0]);
      assert.equal(await page.locator('#eq-reset').getAttribute('aria-pressed'), 'true');
      await cards.nth(1).locator('.btn-play').click();
      await signal(page);
      await page.locator('#pause').click();
      await page.locator('#category-select').selectOption('house');
      await page.locator('#pause').click();
      await signal(page);
      await page.locator('#category-select').selectOption('klassik');
      await cards.nth(2).locator('.btn-play').click();
      await signal(page);
      assert.deepEqual(await values(page), [0, 0, 0, 0, 0, 0, 0]);
      await page.locator('#eq-reset').click();
      assert.deepEqual(await values(page), changed);
      await page.waitForFunction(expected => __eqFilters.every((filter, index) => Math.abs(filter.gain.value - expected[index]) < 0.02), changed);

      // Neue Reglerwerte aus dem neutralen Zustand werden zum neuen Profil.
      await page.locator('#eq-reset').click();
      await page.locator('#eq-gain-0').fill('4.5');
      const newProfile = [4.5, 0, 0, 0, 0, 0, 0];
      assert.deepEqual(await values(page), newProfile);
      assert.equal(await page.locator('#eq-reset').getAttribute('aria-pressed'), 'false');
      await page.locator('#eq-reset').click();
      assert.deepEqual(await values(page), [0, 0, 0, 0, 0, 0, 0]);
      await page.locator('#eq-reset').click();
      assert.deepEqual(await values(page), newProfile);
      await page.locator('#stop').click();
      assert.deepEqual(errors, []);
      await context.close();
    }

    // Tatsächliche Signaländerung aller sieben Bänder, nicht nur UI-/Parametertests.
    const audioContext = await browser.newContext();
    const audioPage = await audioContext.newPage();
    await audioPage.goto(server.base);
    await audioPage.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
    const measurements = await audioPage.evaluate(async key => {
      async function render(index, gain) {
        const gains = RadioEqualizer.bands.map((band, i) => i === index ? gain : 0);
        localStorage.setItem(key, JSON.stringify({ version: 1, gains }));
        RadioEqualizer.refresh();
        const ctx = new OfflineAudioContext(1, 48000, 48000);
        const input = RadioEqualizer.connect(ctx, ctx.destination);
        const oscillator = ctx.createOscillator();
        oscillator.frequency.value = Math.sqrt(RadioEqualizer.bands[index].low * RadioEqualizer.bands[index].high);
        const volume = ctx.createGain();
        volume.gain.value = 0.1;
        oscillator.connect(volume).connect(input);
        oscillator.start();
        const data = (await ctx.startRendering()).getChannelData(0);
        let sum = 0;
        for (let i = 24000; i < data.length; i++) sum += data[i] * data[i];
        return Math.sqrt(sum / 24000);
      }
      const result = [];
      for (let band = 0; band < 7; band++) {
        const neutral = await render(band, 0);
        result.push({
          boost: 20 * Math.log10(await render(band, 10) / neutral),
          cut: 20 * Math.log10(await render(band, -10) / neutral)
        });
      }
      return result;
    }, key);
    measurements.forEach((value, index) => {
      assert(Math.abs(value.boost - 10) < 0.1, 'Band ' + index + ': +10 dB müssen hörbar im Signal ankommen');
      assert(Math.abs(value.cut + 10) < 0.1, 'Band ' + index + ': −10 dB müssen im Signal ankommen');
    });
    console.log('Measured EQ gain in dB:', measurements);

    // Korrupte oder veraltete Speicherung darf den Player nicht lahmlegen.
    for (const raw of ['{broken', JSON.stringify({ version: 99, gains: preset })]) {
      await audioPage.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key, raw });
      await audioPage.reload();
      await audioPage.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
      assert.deepEqual(await values(audioPage), [0, 0, 0, 0, 0, 0, 0]);
    }
    await audioPage.evaluate(key => localStorage.setItem(key, JSON.stringify({ version: 1, gains: [20, -20, null, '2', 0.27, 1, -1] })), key);
    await audioPage.reload();
    await audioPage.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
    assert.deepEqual(await values(audioPage), [10, -10, 0, 0, 0.3, 1, -1]);
    await audioContext.close();

    // Ein nicht analysierbarer Ersatzstream bekommt keine scheinbar aktiven Regler.
    const fallbackContext = await browser.newContext();
    const fallbackPage = await fallbackContext.newPage();
    await fallbackPage.goto(server.base);
    await fallbackPage.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
    await fallbackPage.evaluate(() => {
      const station = STATIONS_GROUPS.klassik[0];
      delete station.analysisUrl;
      station.url = 'https://icecast.walmradio.com:8443/walm2';
    });
    await fallbackPage.route('https://icecast.walmradio.com:8443/walm2', route => route.fulfill({ contentType: 'audio/mpeg', body: require('fs').readFileSync(__dirname + '/fixtures/tones.mp3') }));
    await fallbackPage.locator('#panel-klassik [data-grid] .card').first().locator('.btn-play').click();
    assert.equal(await fallbackPage.locator('#eq-note').isVisible(), true);
    assert(await fallbackPage.locator('.eq-knob__input').evaluateAll(inputs => inputs.every(input => input.disabled)));
    await fallbackContext.close();

    // Ohne localStorage bleiben Regler und Filter für die Sitzung nutzbar.
    const blocked = await browser.newContext();
    await blocked.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage disabled'); } });
    });
    const blockedPage = await blocked.newPage();
    const errors = [];
    blockedPage.on('pageerror', error => errors.push(error.message));
    await prepare(blockedPage, server.base);
    await blockedPage.locator('#panel-klassik [data-grid] .card').nth(1).locator('.btn-play').click();
    await signal(blockedPage);
    await blockedPage.locator('#eq-gain-3').fill('2.5');
    await blockedPage.locator('#panel-klassik [data-grid] .card').nth(2).locator('.btn-play').click();
    assert.equal(await blockedPage.locator('#eq-gain-3').inputValue(), '2.5');
    await blockedPage.locator('#eq-reset').click();
    assert.deepEqual(await values(blockedPage), [0, 0, 0, 0, 0, 0, 0]);
    await blockedPage.locator('#eq-reset').click();
    assert.equal(await blockedPage.locator('#eq-gain-3').inputValue(), '2.5');
    assert.deepEqual(errors, []);
    await blocked.close();
    console.log('Equalizer passed: ±10 dB filters, neutral/profile toggle, persistence, rotation, pointer/keyboard, reload, layout, fallback and blocked storage');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
