<?php

declare(strict_types=1);

use FastRoute\Dispatcher;
use FastRoute\RouteCollector;
use Oeuvres\Alix\Alix;
use Oeuvres\Alix\Request;
use function FastRoute\simpleDispatcher;
use function Oeuvres\Alix\docPrefixes;
use function Oeuvres\Alix\matchesDocPrefix;
use function Oeuvres\Alix\render;
use function Oeuvres\Alix\templateAvailable;

// PHP's development server must serve static assets itself.
if (PHP_SAPI === 'cli-server') {
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $file = is_string($path) ? realpath(__DIR__ . rawurldecode($path)) : false;
    if ($file !== false && is_file($file)
        && strpos($file, __DIR__ . DIRECTORY_SEPARATOR . 'assets' . DIRECTORY_SEPARATOR) === 0) {
        return false;
    }
}

require __DIR__ . '/vendor/autoload.php';
require __DIR__ . '/src/functions.php';

$request = Request::fromGlobals();

$config = require __DIR__ . '/config.php';
$mode = $config['mode'];
if (!in_array($mode, ['single', 'multi'], true)) {
    throw new LogicException('Invalid Alix mode');
}

try {
    $bases = Alix::bases($config['api'], $config['cacheDir'], $config['cacheTtl']);
} catch (RuntimeException $exception) {
    error_log($exception->getMessage());
    http_response_code(502);
    render($request, 'error', ['title' => 'Unavailable', 'message' => 'Alix metadata is unavailable.']);
    return;
}

$toolbar = $config['toolbar'] ?? ['q' => 'Passages', 'map' => 'Carte'];
$router = simpleDispatcher(static function (RouteCollector $routes) use ($mode): void {
    $prefix = $mode === 'multi' ? '/{base}' : '';
    $routes->get('/', $mode === 'multi' ? 'bases' : 'base');
    $routes->get($prefix . '/doc/{doc}', 'doc');
    if ($mode === 'multi') {
        $routes->get('/{base}', 'base');
    }
    $routes->get($prefix . '/{doc}', 'segment');
});

$uri = $request->path();
if ($uri === null) {
    http_response_code(404);
    render($request, 'error', ['title' => 'Not found', 'message' => 'Page unavailable.']);
    return;
}
$route = $router->dispatch($request->method(), rawurldecode($uri));
if ($route[0] !== Dispatcher::FOUND) {
    http_response_code($route[0] === Dispatcher::METHOD_NOT_ALLOWED ? 405 : 404);
    if ($route[0] === Dispatcher::METHOD_NOT_ALLOWED) {
        header('Allow: ' . implode(', ', $route[1]));
    }
    render($request, 'error', ['title' => 'Not found', 'message' => 'Page unavailable.']);
    return;
}

$page = $route[1];
$vars = $route[2];
$baseKey = $vars['base'] ?? $config['default'];

if ($page === 'bases') {
    render($request, 'bases', ['title' => 'Corpora', 'mode' => $mode, 'bases' => $bases, 'toolbar' => $toolbar]);
    return;
}

if (!isset($bases[$baseKey])) {
    http_response_code(404);
    render($request, 'error', ['title' => 'Not found', 'message' => 'Unknown corpus.']);
    return;
}

$base = $bases[$baseKey];
$data = [
    'title' => (string) ($base['label'] ?? $baseKey),
    'mode' => $mode,
    'baseKey' => $baseKey,
    'base' => $base,
    'bases' => $bases,
    'toolbar' => $toolbar,
    'page' => $page,
    'apiBase' => rtrim($config['api'], '/') . '/' . rawurlencode($baseKey) . '/',
    'docPrefixes' => docPrefixes($base),
    'domains' => $config['domains'][$baseKey] ?? [],
    'citationBase' => $config['citationBase'][$baseKey] ?? null,
];

if ($page === 'segment' && templateAvailable($vars['doc'])) {
    $name = $vars['doc'];
    $data['page'] = $name;
    $data['activePage'] = $name;
    render($request, $name, $data);
    return;
}

if ($page === 'base') {
    render($request, $page, $data);
    return;
}

if ($page === 'segment' && !matchesDocPrefix($vars['doc'], $base)) {
    http_response_code(404);
    render($request, 'error', ['title' => 'Not found', 'message' => 'Unknown document.']);
    return;
}

// Only forward parameters used by the document/highlighting endpoint.
$params = [];
foreach (['q', 'from', 'docs', 'rows', 'sort', 'slop', 'ctx', 'start', 'end'] as $name) {
    $value = $request->string($name);
    if ($value !== null) {
        $params[$name] = $value;
    }
}

$url = $data['apiBase'] . rawurlencode($vars['doc']) . '.html';
if ($params !== []) {
    $url .= '?' . Request::buildQuery($params);
}

try {
    $response = Alix::get($url);
    if ($response['status'] !== 200) {
        http_response_code($response['status'] === 404 ? 404 : 502);
        render($request, 'error', [
            'title' => 'Unavailable',
            'message' => $response['status'] === 404 ? 'Document not found.' : 'Alix servlet error.',
        ]);
        return;
    }
    render($request, 'doc', $data + ['doc' => $vars['doc'], 'fragment' => $response['body']]);
} catch (RuntimeException $exception) {
    error_log($exception->getMessage());
    http_response_code(502);
    render($request, 'error', ['title' => 'Unavailable', 'message' => 'Alix servlet is unreachable.']);
}
