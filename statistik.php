<?php
/** Speichert zwei Summenzähler ohne Angaben zu Besuchern oder Sendern. */
ini_set('display_errors', '0');
header('Cache-Control: no-store');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit;
}

$contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '', 2)[0]));
if ($contentType !== 'application/json') {
    http_response_code(415);
    exit;
}

$counts = ['page_impressions' => 0, 'play_clicks' => 0];
$body = file_get_contents('php://input', false, null, 0, 64);
$event = is_string($body) && strlen($body) < 64 ? json_decode($body, true) : null;
if (!is_string($event) || !array_key_exists($event, $counts)) {
    http_response_code(400);
    exit;
}

$directory = __DIR__ . '/statistik-daten';
$file = $directory . '/statistik.dat';
$lock = @fopen($directory . '/statistik.lock', 'c');
if (!$lock) {
    http_response_code(500);
    exit;
}

$temporary = false;
try {
    // Eine separate Sperrdatei bleibt gültig, wenn statistik.dat ersetzt wird.
    if (!flock($lock, LOCK_EX)) throw new RuntimeException('Statistiksperre fehlgeschlagen.');

    if (is_file($file)) {
        $stored = json_decode((string) @file_get_contents($file), true);
        foreach (array_keys($counts) as $key) {
            $value = $stored[$key] ?? null;
            if (!is_int($value) || $value < 0) throw new RuntimeException('Ungültiger Zählerstand.');
            $counts[$key] = $value;
        }
    }

    if ($counts[$event] === PHP_INT_MAX) throw new RuntimeException('Zähler voll.');
    $counts[$event]++;
    $data = json_encode($counts, JSON_PRETTY_PRINT) . "\n";

    $temporary = @tempnam($directory, '.statistik-');
    if (!$temporary || dirname($temporary) !== $directory ||
        @file_put_contents($temporary, $data) !== strlen($data) || !@rename($temporary, $file)) {
        throw new RuntimeException('Zählerstand konnte nicht gespeichert werden.');
    }
    $temporary = false;
    http_response_code(204);
} catch (RuntimeException $error) {
    http_response_code(500);
} finally {
    if ($temporary) @unlink($temporary);
    fclose($lock);
}
