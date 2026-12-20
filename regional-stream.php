<?php
/** Feste Analyse-Streams für Sender ohne browserfähigen Direktzugriff. */
ini_set('display_errors', '0');
ini_set('zlib.output_compression', '0');
set_time_limit(0);
while (ob_get_level() > 0) {
    if (!ob_end_clean()) break;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    http_response_code(405);
    header('Allow: GET');
    exit;
}

$station = $_GET['station'] ?? '';
if ($station === 'marina-fm') {
    serveMarinaPlaylist();
    exit;
}
$tritonMounts = [
    'bangla-net' => ['SP_R3563475_SC', ['audio/aac', 'audio/aacp']],
    'daijiworld' => ['SAM08AAC013.aac', ['audio/aac', 'audio/aacp']],
    'estereo-azul' => ['ESTEREOAZULAAC.aac', ['audio/aac', 'audio/aacp']],
    'vibra' => ['VIBRA.mp3', ['audio/mpeg']],
    'sabrosita' => ['XEPHAMAAC_SC', ['audio/aac', 'audio/aacp']],
    'el-fonografo' => ['XEN_AM_SC', ['audio/mpeg']],
    'cumbia-total' => ['ACIR40_S01AAC.aac', ['audio/aac', 'audio/aacp']],
    'olimpica-cali' => ['OLP_CALI.mp3', ['audio/mpeg']],
    'tropicana-bogota' => ['TROPICANA_SC', ['audio/mpeg']],
    'alpha-mpb' => ['ALPHAMPBAAC.aac', ['audio/aac', 'audio/aacp']],
    'nova-brasil-fortaleza' => ['NOVABRASIL_FORAAC.aac', ['audio/aac', 'audio/aacp']],
    'slam-housuh' => ['WEB16_AAC_SC', ['audio/aac', 'audio/aacp']],
    'tropicana-cali' => ['TR_CALI.mp3', ['audio/mpeg']],
    'kan-gimel' => ['KAN_GIMMEL.mp3', ['audio/mpeg']],
    'kusc' => ['KUSC.mp3', ['audio/mpeg']],
    'olimpica-medellin' => ['OLP_MEDELLINAAC.aac', ['audio/aac', 'audio/aacp']],
    'tropicana-medellin' => ['TR_MEDELLINAAC.aac', ['audio/aac', 'audio/aacp']],
    'wclk' => ['WCLKFM.mp3', ['audio/mpeg']],
];
$streams = [
    'soma-seven-inch-soul' => ['ice2.somafm.com', '/7soul-128-mp3', ['audio/mpeg']],
    'costa-del-mar-funky' => ['radio4.cdm-radio.com', '/stream-mp3-Funk_autodj', ['audio/mpeg'], 'port' => 8008, 'tls' => false],
    'funky-ass-tunes' => ['ams1.reliastream.com', '/proxy/john12/stream', ['audio/mpeg']],
    'funky-radio' => ['funkyradio.streamingmedia.it', '/play.mp3', ['audio/mpeg']],
    'dhaka' => ['play.dhakafm904.com', '/;', ['audio/mpeg']],
    'camerhits' => ['camerhits.com', '/icecast/stream', ['audio/mpeg']],
    'girasol' => ['stream.playerlive.info', '/live.aac', ['audio/aac', 'audio/aacp'], 'port' => 8037],
    'salsa-latina' => ['play10.tikast.com', '/proxy/zsalsalatina?mp=/stream', ['audio/aac', 'audio/aacp']],
    'salsa-dura' => ['play10.tikast.com', '/proxy/colsalsadura?mp=/stream', ['audio/aac', 'audio/aacp']],
    'capital-salsa' => ['stream.integracionvirtual.com', '/proxy/capitalsalsa?mp=/stream', ['audio/mpeg']],
    'uyuni' => ['emiteradio.com', '/proxy/uyuni?mp=/stream', ['audio/mpeg']],
    'cumbia-90s' => ['emiteradio.com', '/proxy/cumbia90s?mp=/stream', ['audio/mpeg']],
    'utalca-folclore' => ['iradio.utalca.cl', '/am', ['audio/mpeg'], 'port' => 8000, 'tls' => false],
    'geracao-samba' => ['stream.geracaoradios.com.br', '/listen/samba/stream', ['audio/aac', 'audio/aacp']],
    'ancient-fm' => ['mediaserv73.live-streams.nl', '/stream', ['audio/mpeg'], 'port' => 18058],
    '0n-klassik' => ['0n-klassik.radionetz.de', '/0n-klassik.mp3', ['audio/mpeg']],
    'radio-new-band' => ['rnb.radionewband.ao', '/rnb-lq', ['audio/mpeg'], 'port' => 8445],
    'mosaique-gold' => ['radio.mosaiquefm.net', '/mosagold', ['audio/mpeg']],
    'mosaique-tarab' => ['radio.mosaiquefm.net', '/mosatarab', ['audio/mpeg']],
    'mosaique-tounsi' => ['radio.mosaiquefm.net', '/mosatounsi', ['audio/mpeg']],
    'radio-9090' => ['9090streaming.mobtada.com', '/9090FMEGYPT', ['audio/mpeg']],
    'noshmim-mizrahit' => ['rs.mizrahit.fm', '/', ['audio/mpeg']],
    'alifalif-fm' => ['alifalifjobs.com', '/radio/8000/AlifAlifLive.mp3', ['audio/mpeg']],
    'wfmu' => ['stream0.wfmu.org', '/freeform-128k', ['audio/mpeg']],
    'jazz-fm91' => ['jazzfm91.streamb.live', '/SB00009', ['audio/mpeg']],
    'dr-p8-jazz' => ['live-icy.dr.dk', '/A/A22H.mp3', ['audio/mpeg']],
    'ksds' => ['ksds-ice.streamguys1.com', '/ksds.mp3', ['audio/mpeg']],
    'wdcb' => ['wdcb-ice.streamguys1.com', '/wdcb128', ['audio/mpeg']],
    'maestro-africa' => ['radio.themaestroradio.com', '/listen/maestro_africa/radio.mp3', ['audio/mpeg']],
    'power-fm' => ['backupradiostreaming.zbc.co.zw', '/radio.mp3', ['audio/mpeg'], 'port' => 8000],
    'chaine-2' => ['webradio2.tda.dz', '/Chaine2_64K.mp3', ['audio/mpeg'], 'port' => 8001],
    'jil-fm' => ['webradio1.tda.dz', '/Jeunesse_64K.mp3', ['audio/mpeg'], 'port' => 8001],
    'el-bahdja' => ['webradio3.tda.dz', '/ElBahdja_64K.mp3', ['audio/mpeg'], 'port' => 8001],
    'radio-oran' => ['webradio2.tda.dz', '/Oran_64K.mp3', ['audio/mpeg'], 'port' => 8001],
    'zaman-fm' => ['webradio2.tda.dz', '/Zamen_64K.mp3', ['audio/mpeg'], 'port' => 8001],
    'huna-aden' => ['c30.radioboss.fm', '/stream', ['audio/mpeg'], 'port' => 18267],
    'al-khaleejiya' => ['stream.radiojar.com', '/5wpf9e4erxquv', ['audio/mpeg'],
        'redirect' => '~\Ahttps://(n[0-9a-f]{2}\.radiojar\.com)(/5wpf9e4erxquv\?rj-ttl=[0-9]+&rj-tok=[A-Za-z0-9_-]+)\z~'],
];
if (is_string($station) && isset($tritonMounts[$station])) {
    [$mount, $types] = $tritonMounts[$station];
    $mountPath = '/' . preg_quote($mount, '~');
    $stream = ['playerservices.streamtheworld.com', '/api/livestream-redirect/' . $mount,
        $types, 'redirect' => '~\Ahttps://([0-9]+\.live\.streamtheworld\.com)(?::443)?(' . $mountPath . ')\z~'];
} elseif (is_string($station) && isset($streams[$station])) {
    $stream = $streams[$station];
} else {
    http_response_code(404);
    exit;
}
[$host, $path, $types] = $stream;

function openRegionalStream($host, $path, $port = 443, $tls = true)
{
    $authority = $port === 443 ? $host : "$host:$port";
    $socket = @stream_socket_client(
        ($tls ? 'tls://' : 'tcp://') . $host . ':' . $port,
        $errorNumber,
        $errorMessage,
        7,
        STREAM_CLIENT_CONNECT,
        stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true]])
    );
    if (!$socket) return [null, 0, []];

    stream_set_timeout($socket, 10);
    $request = "GET $path HTTP/1.0\r\nHost: $authority\r\nUser-Agent: Klangtapete/1.0\r\nIcy-MetaData: 0\r\nConnection: close\r\n\r\n";
    if (fwrite($socket, $request) === strlen($request)) {
        $status = fgets($socket, 1024);
        if ($status && preg_match('~^(?:ICY|HTTP/1\.[01]) (\d{3})(?:\s|$)~', $status, $match)) {
            $headers = [];
            for ($i = 0; $i < 50; $i++) {
                $line = fgets($socket, 4096);
                if ($line === false || substr($line, -1) !== "\n") break;
                if (trim($line) === '') return [$socket, (int) $match[1], $headers];
                $fields = explode(':', $line, 2);
                if (count($fields) === 2) $headers[strtolower(trim($fields[0]))] = trim($fields[1]);
            }
        }
    }

    fclose($socket);
    return [null, 0, []];
}

function serveMarinaPlaylist()
{
    $segment = $_GET['segment'] ?? null;
    $segmentPattern = '~\A[0-9]{4}/[0-9]{2}/[0-9]{2}/[0-9]{2}/[0-9]{2}/[0-9]{2}-[0-9]{5}\.ts\z~';
    if ($segment !== null && (!is_string($segment) || !preg_match($segmentPattern, $segment))) {
        http_response_code(404);
        return;
    }

    // Der veröffentlichte HTTP-Mount bleibt fest. Liefert er eine Weiterleitung,
    // ein unerwartetes Format oder externe Segmentadressen, wird es verworfen.
    $path = '/MARINA-FM-904/tracks-a1/' . ($segment ?? 'mono.m3u8');
    [$socket, $status, $headers] = openRegionalStream('ffs3.gulfsat.com', $path, 80, false);
    $contentType = $segment === null ? 'application/vnd.apple.mpegurl' : 'video/mp2t';
    $actualType = strtolower(trim(explode(';', $headers['content-type'] ?? '', 2)[0]));
    $limit = $segment === null ? 65536 : 1048576;
    $data = $socket && $status === 200 && $actualType === $contentType && !isset($headers['transfer-encoding'])
        ? stream_get_contents($socket, $limit + 1) : false;
    if ($socket) fclose($socket);
    if ($data === false || $data === '' || strlen($data) > $limit) {
        http_response_code(502);
        return;
    }

    if ($segment === null) {
        $lines = preg_split('~\r?\n~', trim($data));
        if ($lines[0] !== '#EXTM3U') {
            http_response_code(502);
            return;
        }
        foreach ($lines as &$line) {
            if ($line === '' || ($line[0] === '#' && strpos($line, 'URI=') === false)) continue;
            if (!preg_match($segmentPattern, $line)) {
                http_response_code(502);
                return;
            }
            $line = 'regional-stream.php?station=marina-fm&segment=' . rawurlencode($line);
        }
        unset($line);
        $data = implode("\n", $lines) . "\n";
    }

    header('Content-Type: ' . $contentType);
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo $data;
}

function isAdtsSync($data, $offset)
{
    return $data[$offset] === "\xff" && (ord($data[$offset + 1]) & 0xf6) === 0xf0;
}

function repairBanglaAdts($audio, &$pending)
{
    $data = $pending . $audio;
    $length = strlen($data);
    $frames = '';
    $offset = 0;
    while ($offset + 7 <= $length) {
        if (!isAdtsSync($data, $offset)) {
            $offset++;
            continue;
        }
        $size = ((ord($data[$offset + 3]) & 3) << 11) |
            (ord($data[$offset + 4]) << 3) | (ord($data[$offset + 5]) >> 5);
        $end = $offset + $size;
        if ($size < 7 || ($end + 1 < $length && !isAdtsSync($data, $end))) {
            $offset++;
            continue;
        }
        if ($end > $length) break;

        // Dieser Mount sendet 44,1-kHz-AAC mit einem ADTS-Header für 22,05 kHz.
        // Nur den beobachteten AAC-LC-Stereo-Header ohne Prüfsumme korrigieren.
        if (substr($data, $offset, 3) === "\xff\xf1\x5e" &&
            (ord($data[$offset + 3]) >> 6) === 2) {
            $data[$offset + 2] = "\x52";
        }
        $frames .= substr($data, $offset, $size);
        $offset = $end;
    }
    $pending = substr($data, $offset);
    return $frames;
}

[$socket, $status, $headers] = openRegionalStream($host, $path, $stream['port'] ?? 443, $stream['tls'] ?? true);
// Nur der bekannte Anbieter darf einmal auf einen seiner Streamingserver
// umleiten, und nur auf denselben Sender-Mountpoint.
$redirect = $stream['redirect'] ?? null;
if ($redirect && $socket && in_array($status, [301, 302, 307, 308], true) &&
    preg_match($redirect, $headers['location'] ?? '', $target)) {
    fclose($socket);
    [$socket, $status, $headers] = openRegionalStream($target[1], $target[2]);
}

$type = strtolower(trim(explode(';', $headers['content-type'] ?? '', 2)[0]));
$validAudio = $socket && $status === 200 && in_array($type, $types, true) &&
    (int) ($headers['icy-metaint'] ?? 0) === 0 && !isset($headers['transfer-encoding']);
$audio = $validAudio ? fread($socket, 4096) : false;
if ($audio === false || $audio === '') {
    if ($socket) fclose($socket);
    http_response_code(502);
    exit;
}

header('Content-Type: ' . $type);
header('Cache-Control: no-store, no-transform');
header('X-Accel-Buffering: no');
header('X-Content-Type-Options: nosniff');
$pending = '';
while ($audio !== false && $audio !== '' && !connection_aborted()) {
    echo $station === 'bangla-net' ? repairBanglaAdts($audio, $pending) : $audio;
    flush();
    $audio = fread($socket, 4096);
}
fclose($socket);
