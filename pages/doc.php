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
    if ($document['status'] !== 200) {
        http_response_code($document['status'] === 404 ? 404 : 502);
        $message = $document['status'] === 404 ? 'Document not found.' : 'Alix servlet error.';
    }
} catch (RuntimeException $exception) {
    error_log($exception->getMessage());
    http_response_code(502);
    $message = 'Alix servlet is unreachable.';
    $document = null;
}
if ($document === null || $document['status'] !== 200) {
    $page = 'error';
    $title = 'Unavailable';
    unset($baseKey, $base);
    require __DIR__ . '/error.php';
    return;
}
$styles[] = 'teinte.css';
$scripts[] = 'alix-snipcite.js';
?>
<article>
    <?= $document['body'] ?>
</article>
