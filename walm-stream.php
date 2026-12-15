<?php
/**
 * Fester WALM-2-Stream für die Analyse über dieselbe Website wie der Player.
 * Keine URL aus Request-Parametern übernehmen; kein offener Stream-Proxy.
 * PHP mit cURL oder aktiviertem allow_url_fopen erforderlich.
 */

ini_set('display_errors', '0');
ini_set('zlib.output_compression', '0');
set_time_limit(0);
while (ob_get_level() > 0) {
    if (!ob_end_clean()) break;
}

header('Cache-Control: no-store, no-transform');
header('X-Accel-Buffering: no');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    http_response_code(405);
    header('Allow: GET');
    exit;
}

$upstream = 'https://icecast.walmradio.com:8443/walm2';
$sentAudio = false;

$sendAudio = function ($data) use (&$sentAudio) {
    if (connection_aborted()) return false;
    if (!$sentAudio) {
        header('Content-Type: audio/mpeg');
        $sentAudio = true;
    }
    echo $data;
    flush();
    return !connection_aborted();
};

// Die Header prüfen, bevor eine HTML-Fehlerseite als Audio weitergegeben wird.
$readHeader = function ($line, &$status, &$type, &$metaInt) {
    if (preg_match('~^HTTP/\S+\s+(\d+)~i', $line, $match)) {
        $status = (int) $match[1];
        $type = '';
        $metaInt = 0;
    } elseif (stripos($line, 'Content-Type:') === 0) {
        $type = strtolower(trim(substr($line, 13)));
    } elseif (stripos($line, 'icy-metaint:') === 0) {
        $metaInt = (int) trim(substr($line, 12));
    }
};
$isAudio = function ($status, $type, $metaInt) {
    return $status === 200 && $metaInt === 0 &&
        preg_match('~^audio/(mpeg|mp3|x-mpeg)(\s*;|$)~', $type);
};
$status = 0;
$type = '';
$metaInt = 0;

if (function_exists('curl_init')) {
    $curl = curl_init($upstream);
    curl_setopt_array($curl, [
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 7,
        CURLOPT_LOW_SPEED_LIMIT => 1,
        CURLOPT_LOW_SPEED_TIME => 15,
        CURLOPT_HTTPHEADER => ['Accept: audio/mpeg', 'Icy-MetaData: 0'],
        CURLOPT_USERAGENT => 'MusikNonstop/1.0',
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_BUFFERSIZE => 8192,
        CURLOPT_HEADERFUNCTION => function ($handle, $line) use ($readHeader, &$status, &$type, &$metaInt) {
            $readHeader($line, $status, $type, $metaInt);
            return strlen($line);
        },
        CURLOPT_WRITEFUNCTION => function ($handle, $data) use ($isAudio, $sendAudio, &$status, &$type, &$metaInt) {
            if (!$isAudio($status, $type, $metaInt) || !$sendAudio($data)) return 0;
            return strlen($data);
        }
    ]);
    curl_exec($curl);
} elseif (filter_var(ini_get('allow_url_fopen'), FILTER_VALIDATE_BOOLEAN)) {
    $context = stream_context_create([
        'http' => [
            'header' => "Accept: audio/mpeg\r\nIcy-MetaData: 0\r\nConnection: close\r\n",
            'user_agent' => 'MusikNonstop/1.0',
            'follow_location' => 0,
            'timeout' => 7
        ],
        'ssl' => ['verify_peer' => true, 'verify_peer_name' => true]
    ]);
    $stream = @fopen($upstream, 'rb', false, $context);
    if ($stream) {
        foreach (stream_get_meta_data($stream)['wrapper_data'] as $line) {
            $readHeader($line, $status, $type, $metaInt);
        }
        if ($isAudio($status, $type, $metaInt)) {
            stream_set_timeout($stream, 15);
            while (!feof($stream) && !connection_aborted()) {
                $data = fread($stream, 8192);
                if ($data === false || $data === '' || !$sendAudio($data)) break;
            }
        }
        fclose($stream);
    }
}

if (!$sentAudio) {
    http_response_code(502);
    header('Content-Type: text/plain; charset=utf-8');
    echo "WALM-Stream konnte nicht geladen werden.\n";
}
