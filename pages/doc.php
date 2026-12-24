<?php
use Oeuvres\Alix\Alix;
use Oeuvres\Alix\Request;

$params = [];
foreach (['q', 'from', 'docs', 'rows', 'sort', 'slop', 'ctx', 'start', 'end'] as $name) {
    $value = $request->string($name);
    if ($value !== null) $params[$name] = $value;
}
$url = $apiBase . rawurlencode($doc) . '.html';
if ($params) $url .= '?' . Request::buildQuery($params);
try {
    $document = Alix::get($url);
} catch (RuntimeException $exception) {
    error_log($exception->getMessage());
    $document = null;
}
$status = $document['status'] ?? 502;
if ($status !== 200) {
    http_response_code($status === 404 ? 404 : 502);
    $page = 'error';
    $title = $status === 404 ? 'Not found' : 'Unavailable';
    $message = $document === null ? 'Alix servlet is unreachable.'
        : ($status === 404 ? 'Document not found.' : 'Alix servlet error.');
    require __DIR__ . '/error.php';
    return;
}
$styles[] = 'teinte.css';
$scripts[] = 'alix-snipcite.js';
?>
<article>
    <?= $document['body'] ?>
</article>
