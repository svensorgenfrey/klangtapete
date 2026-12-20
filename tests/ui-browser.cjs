const assert = require('assert/strict');
const { startTestServer, launchBrowser } = require('./test-server.cjs');

async function run() {
  const server = await startTestServer();
  let browser;
  try {
    browser = await launchBrowser();
    const context = await browser.newContext({ reducedMotion: 'reduce', colorScheme: 'dark' });
    const page = await context.newPage();
    const errors = [];
    const statisticEvents = [];
    await page.route('**/statistik.php', async route => {
      statisticEvents.push(route.request().postDataJSON());
      await route.fulfill({ status: 204 });
    });
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400) errors.push('HTTP ' + response.status() + ': ' + response.url());
    });

    const firstImpression = page.waitForResponse('**/statistik.php');
    await page.goto(server.base + '/#jazz');
    assert.equal((await firstImpression).request().postDataJSON(), 'page_impressions');
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
    assert.equal(await page.locator('html').getAttribute('data-group'), 'jazz');
    assert.equal(await page.locator('html').getAttribute('data-effective-theme'), 'dark');
    assert.equal(await page.locator('#theme-dark').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.card').count(), 395);
    assert.equal(await page.locator('#panel-jazz').isVisible(), true);
    assert.equal(await page.getByRole('contentinfo').getByRole('link', { name: 'Impressum und Datenschutz' }).getAttribute('href'), 'impressum.html');

    // Senderaktionen liegen im Drei-Punkte-Menü neben dem Theme-Schalter.
    assert(await page.locator('#station-add').isHidden());
    assert.equal(await page.locator('#station-export').textContent(), 'Sender exportieren');
    assert.equal(await page.locator('#station-import').textContent(), 'Sender importieren');
    const search = page.locator('#station-search');
    assert(await page.getByRole('searchbox', { name: 'Alle Sender durchsuchen' }).isVisible());
    assert.equal(await page.getByRole('searchbox').count(), 1);
    const categoryLabel = page.locator('label[for="category-select"]');
    assert.equal(await categoryLabel.textContent(), 'Kategorie wählen');
    const divider = page.locator('.category-picker').getByRole('separator');
    const logo = page.locator('img.brand__icon');
    assert.equal(await logo.getAttribute('src'), await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute('href'));
    await logo.evaluate(image => image.decode());
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.locator('#station-menu-toggle').click();
      assert(await page.locator('#station-add').isVisible());
      const position = await page.evaluate(() => {
        const star = document.querySelector('#favorites-toggle').getBoundingClientRect();
        const dice = document.querySelector('#random-play').getBoundingClientRect();
        const theme = document.querySelector('#theme-switch').getBoundingClientRect();
        const toggle = document.querySelector('#station-menu-toggle').getBoundingClientRect();
        const panel = document.querySelector('.station-menu__panel').getBoundingClientRect();
        return { starBeforeDice: star.right <= dice.left && Math.abs(star.top - dice.top) < 3,
          diceBeforeTheme: dice.right <= theme.left &&
          Math.abs(dice.top + dice.height / 2 - theme.top - theme.height / 2) < 3,
          nextToTheme: toggle.left >= theme.right && Math.abs(toggle.top - theme.top) < 3,
          fits: panel.left >= 0 && panel.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth };
      });
      assert(position.starBeforeDice, 'Favoritenstern muss links neben dem Würfel liegen');
      assert(position.diceBeforeTheme, 'Würfel muss links neben Hell/Dunkel liegen');
      assert(position.nextToTheme, 'Menü muss neben Hell/Dunkel liegen');
      assert(position.fits, 'Menü muss bei ' + width + ' px im Bildschirm bleiben');
      const title = await page.locator('h1').boundingBox();
      const icon = await logo.boundingBox();
      assert(icon && icon.width >= 24 && icon.x + icon.width <= title.x, 'Logo muss links neben dem Titel sichtbar bleiben');
      const picker = await page.getByRole('combobox', { name: 'Kategorie wählen' }).boundingBox();
      const field = await search.boundingBox();
      const line = await divider.boundingBox();
      const label = await categoryLabel.boundingBox();
      assert(title.y + title.height <= field.y && field.y + field.height <= line.y);
      assert(line.y + line.height <= label.y && label.y + label.height <= picker.y);
      assert(field.x >= 0 && field.x + field.width <= width);
      if (width === 390 && process.env.MENU_SCREENSHOT) await page.screenshot({ path: process.env.MENU_SCREENSHOT });
      await page.locator('h1').click();
      assert(await page.locator('#station-add').isHidden());
    }
    await page.locator('#station-menu-toggle').focus();
    await page.locator('#station-menu-toggle').press('ArrowDown');
    assert(await page.locator('#station-add').evaluate(element => element === document.activeElement));
    await page.keyboard.press('Escape');
    assert(await page.locator('#station-add').isHidden());
    assert(await page.locator('#station-menu-toggle').evaluate(element => element === document.activeElement));
    await page.locator('#station-menu-toggle').press('Enter');
    await page.locator('#station-import').click();
    assert(await page.locator('#station-add').isHidden());
    assert(await page.locator('#station-import-menu').isVisible());
    await page.locator('#station-import-cancel').click();
    assert(await page.locator('#station-menu-toggle').evaluate(element => element === document.activeElement));
    await page.setViewportSize({ width: 1280, height: 900 });

    await search.fill('kein-sender-mit-diesem-namen');
    assert.equal(await page.locator('#search-count').textContent(), 'Keine Sender gefunden.');
    await search.press('Escape');
    assert.equal(await search.inputValue(), '');
    assert(await page.locator('#panel-jazz').isVisible());

    await page.evaluate(async base => {
      for (const [genre, name] of [['klassik', 'Globaltest Klassik'], ['house', 'Globaltest House'], ['jazz', 'Globaltest Jazz']]) {
        await StationStore.save({ name, url: base + '/stream.mp3', type: 'mp3', strict: genre !== 'klassik' }, genre);
      }
    }, server.base);
    await search.fill('  GLOBALTEST  ');
    const results = page.locator('#search-results');
    const names = ['Globaltest Klassik', 'Globaltest House', 'Globaltest Jazz'];
    assert.deepEqual(await results.locator('.region-heading').allTextContents(), ['Klassik', 'House', 'Jazz']);
    assert.deepEqual(await results.locator('.card__name').allTextContents(), names);
    await page.locator('#category-select').selectOption('house');
    assert.deepEqual(await results.locator('.card__name').allTextContents(), names);
    assert(await page.locator('#panel-house').isHidden());
    const playRequest = page.waitForResponse('**/statistik.php');
    await results.locator('[data-station-category="house"] .btn-play').click();
    assert.equal((await playRequest).request().postDataJSON(), 'play_clicks');
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => Number(fill.style.getPropertyValue('--level')) > 0.01));

    const favoriteToggle = page.getByRole('button', { name: 'Favoriten anzeigen' });
    const klassikStar = results.getByRole('button', { name: 'Favorit: Globaltest Klassik' });
    const houseStar = results.getByRole('button', { name: 'Favorit: Globaltest House' });
    const edit = results.getByRole('button', { name: 'Sender bearbeiten: Globaltest House' });
    const starBox = await houseStar.boundingBox();
    const editBox = await edit.boundingBox();
    assert.equal(starBox.x, editBox.x);
    assert(starBox.y + starBox.height <= editBox.y);
    assert.equal(await houseStar.locator('svg').evaluate(svg => getComputedStyle(svg).fill), 'none');
    for (const star of [klassikStar, houseStar]) {
      await star.press('Space');
      await star.and(page.locator('[aria-pressed="true"]')).waitFor();
      assert(await star.evaluate(button => button === document.activeElement));
      assert.notEqual(await star.locator('svg').evaluate(svg => getComputedStyle(svg).fill), 'none');
    }
    await favoriteToggle.click();
    assert.equal(await favoriteToggle.getAttribute('aria-pressed'), 'true');
    assert(await page.getByRole('searchbox', { name: 'Favoriten durchsuchen' }).isVisible());
    assert.equal(await results.locator('h2').textContent(), 'Favoriten');
    assert.deepEqual(await results.locator('.card__name').allTextContents(), ['Globaltest Klassik', 'Globaltest House']);
    assert(await page.locator('#category-select').isHidden());
    await search.fill('Globaltest Jazz');
    assert.equal(await page.locator('#search-count').textContent(), 'Keine passenden Favoriten gefunden.');
    await search.fill('Globaltest');
    await klassikStar.press('Space');
    await klassikStar.waitFor({ state: 'hidden' });
    assert(await favoriteToggle.evaluate(button => button === document.activeElement));
    const favoriteDice = page.locator('#random-play');
    await favoriteDice.click();
    assert.equal(await page.locator('#player-name').textContent(), 'Globaltest House');
    await houseStar.click();
    await favoriteDice.and(page.locator(':disabled')).waitFor();
    assert.equal(await page.locator('#search-count').textContent(), 'Keine passenden Favoriten gefunden.');
    await favoriteToggle.click();
    assert.equal(await favoriteToggle.getAttribute('aria-pressed'), 'false');
    assert.deepEqual(await results.locator('.card__name').allTextContents(), names);
    await page.getByRole('button', { name: 'Suche löschen' }).click();
    assert(await results.isHidden());
    assert.equal(await page.locator('#panel-house .card.is-playing .card__name').textContent(), 'Globaltest House');
    await search.fill('Globaltest');
    assert.equal(await results.locator('.card.is-playing .card__name').textContent(), 'Globaltest House');
    await results.getByRole('button', { name: 'Sender bearbeiten: Globaltest Jazz' }).click();
    await page.locator('#station-note').fill('Geänderte Testbeschreibung');
    await page.locator('#station-save').click();
    await page.waitForFunction(() => !document.querySelector('#station-editor').open);
    assert.equal(await search.inputValue(), 'Globaltest');
    assert.equal(await page.locator('#category-select').inputValue(), 'house');
    assert.equal(await results.locator('[data-station-category="jazz"] .card__note').textContent(), 'Geänderte Testbeschreibung');
    await results.locator('.card.is-playing .btn-play').click();
    assert(await page.locator('#player').isHidden());
    await page.getByRole('button', { name: 'Suche löschen' }).click();
    await page.locator('#category-select').focus();
    await page.locator('#category-select').press('Home');
    await page.locator('#category-select').press('Enter');
    assert.equal(await page.locator('#category-select').inputValue(), 'klassik');
    assert.equal(await page.locator('#category-select').evaluate(element => element === document.activeElement), true);

    // Theme, Tastatursteuerung und gespeicherte Auswahl.
    await page.locator('#theme-light').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    await page.locator('#theme-light').press('ArrowRight');
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    assert.equal(await page.locator('html').getAttribute('data-effective-theme'), 'dark');
    const nextImpression = page.waitForResponse('**/statistik.php');
    await page.reload();
    assert.equal((await nextImpression).request().postDataJSON(), 'page_impressions');
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
    assert.deepEqual(statisticEvents, ['page_impressions', 'play_clicks', 'page_impressions']);
    assert.equal(await page.locator('#theme-dark').getAttribute('aria-pressed'), 'true');
    await page.evaluate(() => {
      localStorage.removeItem('theme');
      localStorage.setItem('music-tab', 'house');
    });
    await page.goto(server.base);
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
    assert.equal(await page.locator('html').getAttribute('data-group'), 'house');
    assert.equal(await page.locator('html').getAttribute('data-effective-theme'), 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForFunction(() => document.documentElement.dataset.effectiveTheme === 'dark');
    await page.goto(server.base + '/#salsa');
    await page.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
    await page.waitForFunction(() => document.documentElement.dataset.group === 'salsa');
    assert.equal(await page.locator('html').getAttribute('data-group'), 'salsa');

    // Gemeinsame Material-Oberflächen und unterschiedliche Sendernamen in Hell/Dunkel.
    // Optional pixelgenauer Vergleich gegen die HTML-Datei vor der Änderung.
    const visualContext = await browser.newContext({ reducedMotion: 'reduce' });
    const visual = await visualContext.newPage();
    for (const width of [1280, 390, 320]) {
      await visual.setViewportSize({ width, height: 900 });
      for (const theme of ['light', 'dark']) {
        await visual.emulateMedia({ colorScheme: theme });
        let sharedSurfaces;
        const nameColors = new Set();
        for (const group of ['klassik', 'house', 'salsa', 'jazz', 'funk', 'afrika', 'lateinamerika', 'indien', 'nahost']) {
          let baseline;
          if (process.env.BASELINE_HTML) {
            await visual.goto(server.base + '/before#' + group);
            baseline = await visual.screenshot();
          }
          await visual.goto(server.base + '/#' + group);
          await visual.waitForFunction(group => document.documentElement.dataset.stationsReady === "true" &&
            document.documentElement.dataset.group === group && document.getElementById('category-select').value === group, group);
          await visual.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          assert.equal(await visual.locator('#panel-' + group).isVisible(), true);
          assert.equal(await visual.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
          const styles = await visual.evaluate(group => {
            const panel = document.getElementById('panel-' + group);
            return {
              body: getComputedStyle(document.body).backgroundColor,
              card: getComputedStyle(panel.querySelector('.card')).backgroundColor,
              play: getComputedStyle(panel.querySelector('.btn-play')).backgroundColor,
              name: getComputedStyle(panel.querySelector('.card__name')).color,
              heading: getComputedStyle(panel.querySelector('.panel-heading')).color,
              tab: getComputedStyle(document.getElementById('category-select')).color
            };
          }, group);
          const surfaces = [styles.body, styles.card, styles.play];
          if (sharedSurfaces) assert.deepEqual(surfaces, sharedSurfaces, 'Tabwechsel darf die Oberflächen nicht umfärben');
          sharedSurfaces = surfaces;
          nameColors.add(styles.name);
          assert.equal(styles.heading, styles.name);
          assert.equal(styles.tab, styles.name);
          if (baseline) {
            const current = await visual.screenshot();
            // Zweistufig prüfen: meist sind die PNGs identisch. Bei Abweichung
            // maximal zwei RGB-Stufen Rundung bei der Kantenglättung zulassen.
            const maxDelta = current.equals(baseline) ? 0 : await visual.evaluate(async images => {
              const pixels = await Promise.all(images.map(async source => {
                const image = new Image();
                image.src = source;
                await image.decode();
                const canvas = document.createElement('canvas');
                canvas.width = image.width;
                canvas.height = image.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(image, 0, 0);
                return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
              }));
              if (pixels[0].length !== pixels[1].length) return 255;
              let max = 0;
              for (let i = 0; i < pixels[0].length; i++) max = Math.max(max, Math.abs(pixels[0][i] - pixels[1][i]));
              return max;
            }, [baseline, current].map(buffer => 'data:image/png;base64,' + buffer.toString('base64')));
            if (maxDelta > 2) {
              const fs = require('fs');
              const prefix = require('path').join(require('os').tmpdir(), `music-ui-${group}-${theme}-${width}`);
              fs.writeFileSync(prefix + '-before.png', baseline);
              fs.writeFileSync(prefix + '-after.png', current);
              assert.fail(`${group}/${theme}/${width} changed visually; screenshots: ${prefix}-before.png and ${prefix}-after.png`);
            }
          }
        }
        assert.equal(nameColors.size, 9, 'Jede Kategorie braucht eine eigene Sendernamenfarbe');
      }
    }
    await visualContext.close();

    // Zufallsauswahl mit lokal abspielbaren Sendern aus unterschiedlichen Kategorien.
    await page.evaluate(async base => {
      const genres = Object.fromEntries(Object.keys(GROUPS_META).map(genre => [genre, []]));
      const stream = { type: 'mp3', url: base + '/stream.mp3' };
      genres.klassik.push({ ...stream, id: 'random-klassik', name: 'Würfel Klassik' });
      genres.house.push({ ...stream, id: 'random-unavailable', name: 'Nicht verfügbar', verification: 'Nicht abspielbar' });
      genres.jazz.push({ ...stream, id: 'random-jazz', name: 'Würfel Jazz' });
      await StationStore.replace(genres);
      Math.random = () => 0;
    }, server.base);

    const dice = page.getByRole('button', { name: 'Zufälligen Sender abspielen' });
    await dice.click();
    assert.equal(await page.locator('#player-name').textContent(), 'Würfel Klassik');
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => Number(fill.style.getPropertyValue('--level')) > 0.01));
    await dice.click();
    assert.equal(await page.locator('#player-name').textContent(), 'Würfel Jazz');
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => Number(fill.style.getPropertyValue('--level')) > 0.01));
    await page.evaluate(() => StationStore.remove('random-klassik'));
    await page.locator('#pause').click();
    await dice.click();
    assert.equal(await page.locator('#pause').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('#player-name').textContent(), 'Würfel Jazz');
    await page.evaluate(() => StationStore.remove('random-jazz'));
    assert(await dice.isDisabled());

    // Gesperrter Speicher darf weder Start noch Theme-Schalter verhindern.
    const blocked = await browser.newContext();
    await blocked.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage disabled'); } });
    });
    const blockedPage = await blocked.newPage();
    blockedPage.on('pageerror', error => errors.push(error.message));
    await blockedPage.goto(server.base);
    await blockedPage.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
    assert.equal(await blockedPage.locator('#panel-klassik').isVisible(), true);
    await blockedPage.locator('#theme-dark').click();
    assert.equal(await blockedPage.locator('html').getAttribute('data-theme'), 'dark');
    await blocked.close();
    assert.deepEqual(errors, []);
    await context.close();
    console.log('UI passed: station menu, keyboard/focus, tabs, search, themes, storage, responsive layout' + (process.env.BASELINE_HTML ? ', 16 visual comparisons' : ''));
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
