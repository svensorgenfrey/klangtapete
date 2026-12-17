<?php
/** Feste Analyse-Streams für Dhaka FM und Radio Bangla Net. */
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
if ($station === 'dhaka') {
    $host = 'play.dhakafm904.com';
    $path = '/;';
    $types = ['audio/mpeg'];
} elseif ($station === 'bangla-net') {
    $host = 'playerservices.streamtheworld.com';
    $path = '/api/livestream-redirect/SP_R3563475_SC';
    $types = ['audio/aac', 'audio/aacp'];
} else {
    http_response_code(404);
    exit;
}

function openRegionalStream($host, $path)
{
    $socket = @stream_socket_client(
        'tls://' . $host . ':443',
        $errorNumber,
        $errorMessage,
        7,
        STREAM_CLIENT_CONNECT,
        stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true]])
    );
    if (!$socket) return [null, 0, []];

    stream_set_timeout($socket, 10);
    $request = "GET $path HTTP/1.0\r\nHost: $host\r\nUser-Agent: Klangtapete/1.0\r\nIcy-MetaData: 0\r\nConnection: close\r\n\r\n";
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

[$socket, $status, $headers] = openRegionalStream($host, $path);
// Nur der bekannte Anbieter darf einmal auf einen seiner Streamingserver
// umleiten, und nur auf denselben Sender-Mountpoint.
if ($station === 'bangla-net' && $socket && in_array($status, [301, 302, 307, 308], true) &&
    preg_match('~\Ahttps://([0-9]+\.live\.streamtheworld\.com)(?::443)?(/SP_R3563475_SC)\z~', $headers['location'] ?? '', $target)) {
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
while ($audio !== false && $audio !== '' && !connection_aborted()) {
    echo $audio;
    flush();
    $audio = fread($socket, 4096);
}
fclose($socket);
