<?php
/** Bounded ICY reader. Only public HTTP(S) destinations, including redirects. */

function metadata_public_ip($ip)
{
    $flags = defined('FILTER_FLAG_GLOBAL_RANGE') ? FILTER_FLAG_GLOBAL_RANGE : FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE;
    if (!filter_var($ip, FILTER_VALIDATE_IP, $flags)) return false;
    $bytes = inet_pton($ip);
    if (strlen($bytes) === 16) {
        // Global unicast only; exclude transition/special/documentation ranges.
        $hex = bin2hex($bytes);
        return (ord($bytes[0]) & 0xe0) === 0x20 &&
            substr($hex, 0, 4) !== '2002' && substr($hex, 0, 8) !== '20010db8' &&
            !(substr($hex, 0, 5) === '20010' && hexdec(substr($hex, 5, 1)) < 2) &&
            substr($hex, 0, 5) !== '3fff0';
    }
    $parts = array_map('intval', explode('.', $ip));
    return $parts[0] > 0 && $parts[0] < 224 &&
        !($parts[0] === 100 && $parts[1] >= 64 && $parts[1] <= 127) &&
        !($parts[0] === 192 && $parts[1] === 0 && in_array($parts[2], [0, 2], true)) &&
        !($parts[0] === 198 && in_array($parts[1], [18, 19], true)) &&
        !($parts[0] === 198 && $parts[1] === 51 && $parts[2] === 100) &&
        !($parts[0] === 203 && $parts[1] === 0 && $parts[2] === 113);
}

function metadata_target($url)
{
    if (!is_string($url) || strlen($url) > 4096 || preg_match('/[\x00-\x20\x7f]/', $url) ||
        !filter_var($url, FILTER_VALIDATE_URL)) throw new RuntimeException('Invalid URL');
    $parts = parse_url($url);
    if (!$parts || !isset($parts['host']) || isset($parts['user']) || isset($parts['pass']) ||
        isset($parts['fragment']) || !in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true)) {
        throw new RuntimeException('Invalid URL');
    }
    $host = strtolower(trim($parts['host'], '[]'));
    $port = $parts['port'] ?? (strtolower($parts['scheme']) === 'https' ? 443 : 80);
    if ($port < 1 || $port > 65535) throw new RuntimeException('Invalid port');
    $addresses = [];
    if (filter_var($host, FILTER_VALIDATE_IP)) $addresses[] = $host;
    else {
        if (!preg_match('/^[a-z0-9.-]+$/D', $host)) throw new RuntimeException('Invalid host');
        $addresses = @gethostbynamel($host) ?: [];
        foreach (@dns_get_record($host, DNS_AAAA) ?: [] as $record) {
            if (isset($record['ipv6'])) $addresses[] = $record['ipv6'];
        }
    }
    if (!$addresses) throw new RuntimeException('No public address');
    foreach ($addresses as $ip) {
        if (!metadata_public_ip($ip)) throw new RuntimeException('No public address');
    }
    return [$parts, $host, $port, $addresses[0]];
}

function metadata_redirect($base, $location)
{
    if (preg_match('~^https?://~i', $location)) return $location;
    $parts = parse_url($base);
    if (strpos($location, '//') === 0) return $parts['scheme'] . ':' . $location;
    $origin = $parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');
    if (substr($location, 0, 1) === '/') return $origin . $location;
    $path = $parts['path'] ?? '/';
    if (substr($location, 0, 1) === '?') return $origin . $path . $location;
    return $origin . substr($path, 0, strrpos($path, '/') + 1) . $location;
}

function metadata_decode_title($block)
{
    // Greedy field value keeps apostrophes/semicolons inside song titles intact.
    if (!preg_match("/(?:^|;)\\s*StreamTitle='(.*?)';(?=\\s*[A-Za-z]+='|\\s*$)/is", rtrim($block, "\0"), $match)) return null;
    $title = $match[1];
    if (!preg_match('//u', $title)) {
        // Legacy broadcasters commonly send Windows-1252 instead of UTF-8.
        if (function_exists('iconv')) $title = iconv('Windows-1252', 'UTF-8//IGNORE', $title);
        else {
            $converted = '';
            foreach (unpack('C*', $title) as $byte) {
                $converted .= $byte < 128 ? chr($byte) : chr(0xc0 | ($byte >> 6)) . chr(0x80 | ($byte & 63));
            }
            $title = $converted;
        }
    }
    return trim(preg_replace('/[\x00-\x1f\x7f]/u', ' ', $title));
}

function metadata_read($url)
{
    $deadline = microtime(true) + 12;
    for ($redirect = 0; $redirect <= 4; $redirect++) {
        list($parts, $host, $port, $ip) = metadata_target($url);
        $remaining = $deadline - microtime(true);
        if ($remaining <= 0) return null;
        $status = 0;
        $interval = 0;
        $location = '';
        $buffer = '';
        $total = 0;
        $title = null;
        $done = false;
        $headerBytes = 0;
        $readHeader = function ($line) use (&$status, &$interval, &$location, &$headerBytes) {
            $headerBytes += strlen($line);
            if ($headerBytes > 32768) return 0;
            if (preg_match('~^(?:HTTP/\S+|ICY)\s+(\d+)~i', $line, $match)) {
                $status = (int) $match[1]; $interval = 0; $location = '';
            } elseif (stripos($line, 'icy-metaint:') === 0) $interval = (int) trim(substr($line, 12));
            elseif (stripos($line, 'Location:') === 0) $location = trim(substr($line, 9));
            return strlen($line);
        };
        $readBody = function ($data) use (&$status, &$interval, &$buffer, &$total, &$title, &$done) {
            if ($status !== 200 || $interval < 1 || $interval > 262144) return 0;
            $total += strlen($data);
            if ($total > 1048576) return 0;
            $buffer .= $data;
            while (strlen($buffer) > $interval) {
                $size = ord($buffer[$interval]) * 16;
                if (strlen($buffer) < $interval + 1 + $size) break;
                if ($size) {
                    $title = metadata_decode_title(substr($buffer, $interval + 1, $size));
                    if ($title !== null) { $done = true; return 0; }
                }
                $buffer = substr($buffer, $interval + 1 + $size);
            }
            return strlen($data);
        };
        if (function_exists('curl_init')) {
            $curl = curl_init($url);
            $options = [
                CURLOPT_PROXY => '',
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
                CURLOPT_CONNECTTIMEOUT_MS => (int) (min(4, $remaining) * 1000),
                CURLOPT_TIMEOUT_MS => (int) ($remaining * 1000),
                CURLOPT_HTTPHEADER => ['Icy-MetaData: 1', 'Accept: audio/*', 'Connection: close'],
                CURLOPT_USERAGENT => 'Klangtapete/1.0',
                CURLOPT_HTTP200ALIASES => ['ICY 200 OK'],
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
                CURLOPT_HEADERFUNCTION => function ($handle, $line) use ($readHeader) { return $readHeader($line); },
                CURLOPT_WRITEFUNCTION => function ($handle, $data) use ($readBody) { return $readBody($data); }
            ];
            if (!filter_var($host, FILTER_VALIDATE_IP)) {
                $options[CURLOPT_RESOLVE] = [$host . ':' . $port . ':' . (strpos($ip, ':') !== false ? '[' . $ip . ']' : $ip)];
            }
            curl_setopt_array($curl, $options);
            curl_exec($curl);
            unset($curl);
        } elseif (filter_var(ini_get('allow_url_fopen'), FILTER_VALIDATE_BOOLEAN)) {
            // Pin the validated IP also without cURL; preserve Host and TLS name.
            $address = strpos($ip, ':') !== false ? '[' . $ip . ']' : $ip;
            $pinned = $parts['scheme'] . '://' . $address . ':' . $port . ($parts['path'] ?? '/') .
                (isset($parts['query']) ? '?' . $parts['query'] : '');
            $authority = $parts['host'] . (isset($parts['port']) ? ':' . $port : '');
            $context = stream_context_create([
                'http' => ['header' => "Host: $authority\r\nIcy-MetaData: 1\r\nAccept: audio/*\r\nConnection: close\r\n",
                    'user_agent' => 'Klangtapete/1.0', 'follow_location' => 0, 'ignore_errors' => true, 'timeout' => min(4, $remaining)],
                'ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $host, 'SNI_enabled' => true]
            ]);
            $stream = @fopen($pinned, 'rb', false, $context);
            if ($stream) {
                foreach (stream_get_meta_data($stream)['wrapper_data'] ?? [] as $line) {
                    if (!$readHeader($line . "\r\n")) break;
                }
                while (!feof($stream) && microtime(true) < $deadline) {
                    stream_set_timeout($stream, 1);
                    $data = fread($stream, 8192);
                    if ($data === false || $data === '' || !$readBody($data)) break;
                }
                fclose($stream);
            }
        }
        if ($done) return $title;
        if ($status < 300 || $status >= 400 || !$location) return null;
        $url = metadata_redirect($url, $location);
    }
    return null;
}
