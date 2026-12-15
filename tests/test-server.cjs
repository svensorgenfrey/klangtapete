const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const mimeTypes = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.svg': 'image/svg+xml',
  '.ico': 'image/vnd.microsoft.icon',
};

async function startTestServer() {
  const mp3 = fs.readFileSync(path.join(__dirname, 'fixtures/tones.mp3'));
  const aac = process.env.AAC_FIXTURE ? fs.readFileSync(process.env.AAC_FIXTURE) : null;
  const sockets = new Set();
  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname.startsWith('/stream.')) {
      const isAAC = pathname.endsWith('aac');
      const data = isAAC ? aac : mp3;
      if (!data) {
        response.writeHead(415);
        response.end();
        return;
      }
      response.writeHead(200, {
        'Content-Type': isAAC ? 'audio/aac' : 'audio/mpeg',
        ...(pathname.endsWith('no-cors') ? {} : { 'Access-Control-Allow-Origin': '*' }),
      });
      let offset = 0;
      // Absichtlich keine Ausrichtung der Netzwerkpakete auf Codec-Frames.
      const timer = setInterval(() => {
        response.write(data.subarray(offset, offset + 4093));
        offset += 4093;
        if (offset >= data.length) offset = 0;
      }, 100);
      response.on('close', () => clearInterval(timer));
      return;
    }

    try {
      const before = pathname === '/before' && process.env.BASELINE_HTML;
      const file = before || path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!before && !file.startsWith(root + path.sep)) throw new Error('Invalid path');
      const data = fs.readFileSync(file);
      response.writeHead(200, { 'Content-Type': before ? 'text/html' : mimeTypes[path.extname(file)] || 'application/octet-stream' });
      response.end(data);
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  server.on('connection', socket => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {
    base: 'http://127.0.0.1:' + server.address().port,
    close: async () => {
      sockets.forEach(socket => socket.destroy());
      await new Promise(resolve => server.close(resolve));
    },
  };
}

async function launchBrowser() {
  const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  if (process.env.BROWSER === 'webkit') return playwright.webkit.launch({ headless: true });
  return playwright.chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE,
    headless: true,
    args: ['--no-sandbox'],
  });
}

module.exports = { startTestServer, launchBrowser };
