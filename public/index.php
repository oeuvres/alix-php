<?php

declare(strict_types=1);

use FastRoute\Dispatcher;
use FastRoute\RouteCollector;
use Oeuvres\Alix\Alix;
use function FastRoute\simpleDispatcher;
use function Oeuvres\Alix\appPath;
use function Oeuvres\Alix\docPrefixes;
use function Oeuvres\Alix\matchesDocPrefix;
use function Oeuvres\Alix\render;
use function Oeuvres\Alix\requestPath;

// PHP's development server must serve static assets itself.
if (PHP_SAPI === 'cli-server') {
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $file = is_string($path) ? realpath(__DIR__ . rawurldecode($path)) : false;
    if ($file !== false && strpos($file, __DIR__ . DIRECTORY_SEPARATOR) === 0 && is_file($file) && $file !== __FILE__) {
        return false;
    }
}

require dirname(__DIR__) . '/vendor/autoload.php';
require dirname(__DIR__) . '/src/functions.php';

$config = require dirname(__DIR__) . '/config.php';
$mode = $config['mode'];
if (!in_array($mode, ['single', 'multi'], true)) {
    throw new LogicException('Invalid Alix mode');
}

$alix = new Alix($config['api']);
try {
    $bases = $alix->bases($config['cacheFile'], $config['cacheTtl']);
} catch (RuntimeException $exception) {
    error_log($exception->getMessage());
    http_response_code(502);
    render('error', ['title' => 'Unavailable', 'message' => 'Alix metadata is unavailable.']);
    return;
}

$router = simpleDispatcher(static function (RouteCollector $routes) use ($mode): void {
    $routes->get('/api/{base}/', 'api');
    $routes->get('/api/{base}/{operation:results\.html|snippets\.html|terms\.json|suggest\.json|chronosnips\.json}', 'api');
    if ($mode === 'multi') {
        $routes->get('/', 'bases');
        $routes->get('/{base}/q', 'q');
        $routes->get('/{base}/doc/{doc}', 'doc');
        $routes->get('/{base}', 'base');
        $routes->get('/{base}/{doc}', 'shortdoc');
    } else {
        $routes->get('/', 'base');
        $routes->get('/q', 'q');
        $routes->get('/doc/{doc}', 'doc');
        $routes->get('/{doc}', 'shortdoc');
    }
});

$uri = requestPath();
if ($uri === null) {
    http_response_code(404);
    render('error', ['title' => 'Not found', 'message' => 'Page unavailable.']);
    return;
}
$route = $router->dispatch($_SERVER['REQUEST_METHOD'] ?? 'GET', rawurldecode($uri));
if ($route[0] !== Dispatcher::FOUND) {
    http_response_code($route[0] === Dispatcher::METHOD_NOT_ALLOWED ? 405 : 404);
    if ($route[0] === Dispatcher::METHOD_NOT_ALLOWED) {
        header('Allow: ' . implode(', ', $route[1]));
    }
    render('error', ['title' => 'Not found', 'message' => 'Page unavailable.']);
    return;
}

$page = $route[1];
$vars = $route[2];
$baseKey = $vars['base'] ?? $config['default'];

if ($page === 'bases') {
    render('bases', ['title' => 'Corpora', 'mode' => $mode, 'bases' => $bases]);
    return;
}

if (!isset($bases[$baseKey])) {
    http_response_code(404);
    render('error', ['title' => 'Not found', 'message' => 'Unknown corpus.']);
    return;
}

if ($page === 'api') {
    // Do not parse via $_GET: repeated parameters such as t=A&t=B must survive.
    try {
        $response = $alix->search($baseKey, $vars['operation'] ?? '', $_SERVER['QUERY_STRING'] ?? '');
    } catch (RuntimeException $exception) {
        error_log($exception->getMessage());
        http_response_code(502);
        header('Content-Type: text/plain; charset=UTF-8');
        echo 'Alix servlet is unreachable.';
        return;
    }
    $stream = $response['stream'];
    http_response_code($response['status']);
    header('Content-Type: ' . $response['contentType'] . '; charset=UTF-8');
    // Forward complete chunks without accumulating a second copy of the response.
    try {
        while (!feof($stream) && !connection_aborted()) {
            $chunk = fread($stream, 8192);
            if ($chunk === false || ($chunk === '' && stream_get_meta_data($stream)['timed_out'])) {
                error_log('Interrupted Alix servlet response');
                break;
            }
            echo $chunk;
            if (ob_get_level() > 0) {
                ob_flush();
            }
            flush();
        }
    } finally {
        fclose($stream);
    }
    return;
}

$base = $bases[$baseKey];
$data = [
    'title' => (string) ($base['label'] ?? $baseKey),
    'mode' => $mode,
    'baseKey' => $baseKey,
    'base' => $base,
    'page' => $page,
    'apiBase' => appPath() . '/api/' . rawurlencode($baseKey) . '/',
    'docPrefixes' => docPrefixes($base),
    'domains' => $config['domains'][$baseKey] ?? [],
    'citationBase' => $config['citationBase'][$baseKey] ?? null,
];

if ($page === 'base' || $page === 'q') {
    render($page, $data);
    return;
}

if ($page === 'shortdoc' && !matchesDocPrefix($vars['doc'], $base)) {
    http_response_code(404);
    render('error', ['title' => 'Not found', 'message' => 'Unknown document.']);
    return;
}

// Only forward parameters used by the document/highlighting endpoint.
$params = [];
foreach (['q', 'from', 'docs', 'rows', 'sort', 'slop', 'ctx', 'start', 'end'] as $name) {
    if (isset($_GET[$name]) && is_string($_GET[$name])) {
        $params[$name] = $_GET[$name];
    }
}

try {
    $response = $alix->html($baseKey, $vars['doc'], $params);
    if ($response['status'] !== 200) {
        http_response_code($response['status'] === 404 ? 404 : 502);
        render('error', [
            'title' => 'Unavailable',
            'message' => $response['status'] === 404 ? 'Document not found.' : 'Alix servlet error.',
        ]);
        return;
    }
    render('doc', $data + ['doc' => $vars['doc'], 'fragment' => $response['body']]);
} catch (RuntimeException $exception) {
    error_log($exception->getMessage());
    http_response_code(502);
    render('error', ['title' => 'Unavailable', 'message' => 'Alix servlet is unreachable.']);
}
