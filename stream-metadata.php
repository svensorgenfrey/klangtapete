<?php
/** Short ICY metadata request; never relays audio to the client. */
ini_set('display_errors', '0');
set_time_limit(20);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    http_response_code(405);
    header('Allow: GET');
    echo '{"title":null}';
    exit;
}
require __DIR__ . '/metadata-reader.php';
try {
    $title = metadata_read($_GET['url'] ?? '');
    echo json_encode(['title' => $title], JSON_INVALID_UTF8_SUBSTITUTE | JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    http_response_code(400);
    echo '{"title":null}';
}
