/* Echter PHP-Proxy mit lokalem Upstream ohne CORS-Freigabe. */
const assert = require('assert/strict');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { once } = require('events');
const { launchBrowser } = require('./test-server.cjs');

const root = path.resolve(__dirname, '..');
const php = process.env.PHP_BINARY || 'php';
const fixture = fs.readFileSync(path.join(__dirname, 'fixtures/tones.mp3'));
const originalURL = 'https://icecast.walmradio.com:8443/walm2';

async function unusedPort() {
  const server = net.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function run() {
  let upstreamFailure = false;
  let activeUpstreams = 0;
  let upstreamRequests = 0;
  const metadataHeaders = [];
  const sockets = new Set();
  const upstream = http.createServer((request, response) => {
    upstreamRequests++;
    metadataHeaders.push(request.headers['icy-metadata']);
    if (upstreamFailure && request.url === '/walm2') {
      response.writeHead(503, { 'Content-Type': 'text/html' });
      response.end('<html>Stream unavailable</html>');
      return;
    }
    // Audio ohne CORS-Header, so wie ein Browser es nur nativ spielen könnte.
    response.writeHead(200, { 'Content-Type': 'audio/mpeg' });
    activeUpstreams++;
    let offset = 0;
    const timer = setInterval(() => {
      response.write(fixture.subarray(offset, offset + 2003));
      offset += 2003;
      if (offset >= fixture.length) offset = 0;
    }, 50);
    response.on('close', () => { clearInterval(timer); activeUpstreams--; });
  });
  upstream.on('connection', socket => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const upstreamBase = 'http://127.0.0.1:' + upstream.address().port;
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'walm-proxy-'));
  // Nur die Testkopie spricht den lokalen Upstream an. Keine konfigurierbare
  // Zieladresse und keine Test-Hintertür im ausgelieferten PHP-Endpunkt.
  const source = fs.readFileSync(path.join(root, 'walm-stream.php'), 'utf8');
  assert(source.includes("$upstream = '" + originalURL + "';"));
  fs.writeFileSync(path.join(temporary, 'walm-stream.php'), source.replace(originalURL, upstreamBase + '/walm2'));
  fs.writeFileSync(path.join(temporary, 'router.php'), `<?php
    if (parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) === '/walm-stream.php') {
      require __DIR__ . '/walm-stream.php';
      return true;
    }
    return false;
  `);

  let browser;
  try {
    browser = await launchBrowser();
    const configurations = [[], ...(process.env.PHP_CURL_MODULE ? [['-d', 'extension=' + process.env.PHP_CURL_MODULE]] : [])];
    for (const extensions of configurations) {
      const base = 'http://127.0.0.1:' + await unusedPort();
      const child = spawn(php, ['-n', ...extensions, '-S', base.slice(7), '-t', root, path.join(temporary, 'router.php')]);
      let output = '';
      const started = new Promise((resolve, reject) => {
        child.on('error', reject);
        child.stderr.on('data', data => {
          output += data.toString();
          if (output.includes('Development Server (')) resolve();
        });
        child.once('exit', () => reject(new Error(output)));
      });
      try {
        await started;
        for (const direct of (process.env.BROWSER === 'webkit' ? [true] : [false, true])) {
          const context = await browser.newContext(direct ? {
            userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'
          } : {});
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', error => errors.push(error.message));
          const requests = [];
          page.on('request', request => requests.push(request.url()));
          await page.goto(base);
          await page.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
          assert.equal(await page.evaluate(() => STATIONS_GROUPS.klassik[0].url), originalURL);
          await page.locator('#panel-klassik [data-grid] .card').first().locator('.btn-play').click();
          await page.waitForFunction(() => Array.from(document.querySelectorAll('.rta__fill')).some(fill => parseFloat(fill.style.getPropertyValue('--level')) > 0.1));
          assert(requests.includes(base + '/walm-stream.php'));
          assert(!requests.includes(originalURL), 'Analyse darf nicht direkt zum CORS-gesperrten Host gehen');
          await page.locator('#pause').click();
          await page.locator('#stop').click();
          await context.close();
          assert.deepEqual(errors, []);
        }

        // Beide PHP-Transportwege müssen Fehler als 502 liefern und den
        // ursprünglichen Stream für die hörbare Ersatzwiedergabe freigeben.
        upstreamFailure = true;
        const failed = await fetch(base + '/walm-stream.php');
        assert.equal(failed.status, 502);
        assert.match(failed.headers.get('content-type'), /text\/plain/);
        const beforePost = upstreamRequests;
        const post = await fetch(base + '/walm-stream.php', { method: 'POST' });
        assert.equal(post.status, 405);
        assert.equal(upstreamRequests, beforePost);

        const context = await browser.newContext({
          userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'
        });
        const page = await context.newPage();
        let usedOriginal = false;
        await page.route(originalURL, route => {
          usedOriginal = true;
          return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: Buffer.concat(Array(10).fill(fixture)) });
        });
        await page.goto(base);
        await page.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
        await page.locator('#panel-klassik [data-grid] .card').first().locator('.btn-play').click();
        await page.waitForFunction(() => document.querySelector('#panel-klassik .card .status-text').textContent === 'läuft');
        assert(usedOriginal);
        assert(await page.locator('#player').isVisible());
        assert(await page.locator('.rta__fill').evaluateAll(fills => fills.every(fill => parseFloat(fill.style.getPropertyValue('--level')) === 0)));
        await context.close();
        upstreamFailure = false;
        console.log('WALM RTA and fallback passed: PHP ' + (extensions.length ? 'cURL' : 'fopen'));
      } finally {
        if (child.exitCode === null && child.signalCode === null) {
          child.kill();
          await once(child, 'exit');
        }
      }
    }
    assert(metadataHeaders.filter(value => value !== undefined).every(value => value === '0'));
  } finally {
    if (browser) await browser.close();
    sockets.forEach(socket => socket.destroy());
    await new Promise(resolve => upstream.close(resolve));
    assert.equal(activeUpstreams, 0);
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
