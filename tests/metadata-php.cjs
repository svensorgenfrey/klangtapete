const assert = require('assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { once } = require('events');
const php = process.env.PHP_BINARY || 'php';
const root = path.resolve(__dirname, '..');

function icy(title) {
  const block = Buffer.isBuffer(title) ? title : Buffer.from("StreamTitle='" + title + "';StreamUrl='';");
  const size = Math.ceil(block.length / 16);
  return Buffer.concat([Buffer.alloc(32, 0x41), Buffer.from([size]), block, Buffer.alloc(size * 16 - block.length)]);
}

async function run() {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'klangtapete-icy-'));
  const library = path.join(root, 'metadata-reader.php');
  // Verify destination checks in the original production library.
  const checks = `require $argv[1];
    foreach (['127.0.0.1','10.0.0.1','169.254.169.254','100.64.1.1','192.168.1.1','224.0.0.1','192.0.2.1','198.18.0.1','203.0.113.1','240.0.0.1','::1','::ffff:127.0.0.1','2001:db8::1','2002:7f00:1::'] as $ip) {
      if (metadata_public_ip($ip)) throw new Exception('Unsafe IP: '.$ip);
    }
    foreach (['8.8.8.8','2606:4700:4700::1111'] as $ip) if (!metadata_public_ip($ip)) throw new Exception('Public IP rejected');
    foreach (['file:///etc/passwd','http://127.0.0.1/','http://[::1]/','http://user:pass@example.org/','gopher://example.org/'] as $url) {
      try { metadata_target($url); } catch (Throwable $e) { continue; } throw new Exception('Unsafe URL accepted');
    }
    echo 'Destination checks passed';`;
  console.log(execFileSync(php, ['-n', '-r', checks, library], { encoding: 'utf8' }));
  // Local upstream is permitted ONLY in this temporary test copy.
  const source = fs.readFileSync(library, 'utf8');
  const guard = 'if (!metadata_public_ip($ip))';
  assert(source.includes(guard));
  fs.writeFileSync(path.join(temporary, 'metadata-reader.php'), source.replace(guard, "if ($ip !== '127.0.0.1' && !metadata_public_ip($ip))"));
  fs.copyFileSync(path.join(root, 'stream-metadata.php'), path.join(temporary, 'stream-metadata.php'));
  let requests = 0;
  const upstream = http.createServer((request, response) => {
    requests++;
    assert.equal(request.headers['icy-metadata'], '1');
    if (request.url === '/redirect') { response.writeHead(302, { Location: '/utf8' }); response.end(); return; }
    if (request.url === '/unsafe-redirect') { response.writeHead(302, { Location: 'http://10.0.0.1/private' }); response.end(); return; }
    if (request.url === '/absent') { response.writeHead(200, { 'Content-Type': 'audio/mpeg' }); response.end('No ICY'); return; }
    if (request.url === '/error') { response.writeHead(503, { 'Content-Type': 'text/html' }); response.end('Unavailable'); return; }
    response.writeHead(200, { 'Content-Type': 'audio/mpeg', 'icy-metaint': '32' });
    const body = request.url === '/latin1' ? icy(Buffer.from("StreamTitle='B\xf6hm - Gr\xfc\xdfe';", 'latin1')) :
      request.url === '/empty' ? icy('') : Buffer.concat([Buffer.alloc(32), Buffer.from([0]), icy("Björk – Artist's Song; Live")]);
    // Split headers/audio/length/UTF-8 metadata across arbitrary network chunks.
    let offset = 0;
    const timer = setInterval(() => {
      response.write(body.subarray(offset, offset += 7));
      if (offset >= body.length) { clearInterval(timer); response.end(); }
    }, 2);
    response.on('close', () => clearInterval(timer));
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const upstreamBase = 'http://127.0.0.1:' + upstream.address().port;
  try {
    for (const extensions of [[], ...(process.env.PHP_CURL_MODULE ? [['-d', 'extension=' + process.env.PHP_CURL_MODULE]] : [])]) {
      const child = spawn(php, ['-n', ...extensions, '-S', '127.0.0.1:0', '-t', temporary]);
      let output = '';
      const base = await new Promise((resolve, reject) => {
        child.on('error', reject);
        child.stderr.on('data', data => {
          output += data.toString();
          const match = output.match(/Development Server \((http:\/\/[^)]+)\) started/);
          if (match) resolve(match[1]);
        });
        child.once('exit', () => reject(new Error(output)));
      });
      try {
        for (const [stream, title] of [['/utf8', "Björk – Artist's Song; Live"], ['/redirect', "Björk – Artist's Song; Live"], ['/latin1', 'Böhm - Grüße'], ['/empty', ''], ['/absent', null], ['/error', null]]) {
          const response = await fetch(base + '/stream-metadata.php?url=' + encodeURIComponent(upstreamBase + stream));
          assert.equal(response.status, 200, output);
          assert.deepEqual(await response.json(), { title });
        }
        const redirected = await fetch(base + '/stream-metadata.php?url=' + encodeURIComponent(upstreamBase + '/unsafe-redirect'));
        assert.equal(redirected.status, 400);
        const before = requests;
        assert.equal((await fetch(base + '/stream-metadata.php?url=file:///etc/passwd')).status, 400);
        assert.equal((await fetch(base + '/stream-metadata.php?url[]=bad')).status, 400);
        assert.equal((await fetch(base + '/stream-metadata.php', { method: 'POST' })).status, 405);
        assert.equal(requests, before);
        console.log('ICY PHP passed: ' + (extensions.length ? 'cURL' : 'fopen') + ', UTF-8/Latin-1, chunk boundaries, empty/missing metadata and redirects');
      } finally {
        child.kill();
        await once(child, 'exit');
      }
    }
  } finally {
    await new Promise(resolve => upstream.close(resolve));
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
