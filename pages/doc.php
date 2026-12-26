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
// The servlet selects the relevant TOC for the document (book, chapter or article).
$toc = '';
try {
    $response = Alix::get($apiBase . 'toc.html?' . Request::buildQuery(['docname' => $doc]));
    if ($response['status'] === 200) {
        $toc = trim($response['body']);
    } elseif ($response['status'] !== 404) {
        error_log('Alix TOC HTTP ' . $response['status']);
    }
} catch (RuntimeException $exception) {
    error_log($exception->getMessage());
}

$styles[] = 'teinte.css';
$scripts[] = 'alix-reader.js';
$scripts[] = 'alix-snipcite.js';
?>
<?php if ($toc !== ''): ?>
<nav id="reader-toc" class="toc reader-toc" aria-label="Table des matières" data-query="<?= $e($sharedQuery) ?>">
    <?= $toc ?>
</nav>
<?php endif; ?>
<article id="reader-content" data-doc="<?= $e($doc) ?>">
    <?= $document['body'] ?>
</article>
