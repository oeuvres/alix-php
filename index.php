<?php
declare(strict_types=1);

use FastRoute\Dispatcher;
use FastRoute\RouteCollector;
use Oeuvres\Alix\Alix;
use Oeuvres\Alix\Request;
use function FastRoute\simpleDispatcher;

if (PHP_SAPI === 'cli-server') {
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $file = is_string($path) ? realpath(__DIR__ . rawurldecode($path)) : false;
    if ($file !== false && is_file($file)
        && strpos($file, __DIR__ . DIRECTORY_SEPARATOR . 'assets' . DIRECTORY_SEPARATOR) === 0) {
        return false;
    }
}
require __DIR__ . '/vendor/autoload.php';
$request = Request::fromGlobals();
$config = require __DIR__ . '/config.php';
$mode = $config['mode'];
if (!in_array($mode, ['single', 'multi'], true)) {
    throw new LogicException('Invalid Alix mode');
}
$pages = __DIR__ . '/pages/';
$tools = [];
foreach (glob($pages . '*.php') ?: [] as $file) {
    $name = basename($file, '.php');
    if (preg_match('/^[a-z][a-z0-9-]*$/D', $name)
        && !in_array($name, ['base', 'bases', 'doc', 'error', 'shortdoc', 'suggestions-table'], true)
        && is_file($file) && is_readable($file) && !is_link($file)) {
        $tools[$name] = $file;
    }
}
$toolbar = array_intersect_key($config['toolbar'] ?? ['q' => 'Passages', 'map' => 'Carte'], $tools);
$homeUrl = $request->basePath() . '/';
$sharedParams = ['q', 'slop'];
$params = [];
foreach ($sharedParams as $name) {
    $value = $request->string($name);
    if ($value !== null && trim($value) !== '') $params[$name] = $value;
}
$sharedQuery = $params ? '?' . Request::buildQuery($params) : '';
$e = static fn (string $value): string => htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$styles = [];
$scripts = [];
$activePage = null;
$page = 'error';
$title = 'Unavailable';
$message = 'Alix metadata is unavailable.';
try {
    $bases = Alix::bases($config['api'], $config['cacheDir'], $config['cacheTtl']);
} catch (RuntimeException $exception) {
    error_log($exception->getMessage());
    http_response_code(502);
}
if (isset($bases)) {
    $router = simpleDispatcher(static function (RouteCollector $routes) use ($mode, $tools): void {
        $prefix = $mode === 'multi' ? '/{base}' : '';
        $routes->get('/', $mode === 'multi' ? 'bases' : 'base');
        if ($mode === 'multi') $routes->get('/{base}', 'base');
        foreach ($tools as $name => $file) $routes->get($prefix . '/' . $name, $name);
        $routes->get($prefix . '/doc/{doc}', 'doc');
        $routes->get($prefix . '/{doc}', 'shortdoc');
    });
    $uri = $request->path();
    $route = $uri === null ? [Dispatcher::NOT_FOUND] : $router->dispatch($request->method(), rawurldecode($uri));
    $title = 'Not found';
    $message = 'Page unavailable.';
    if ($route[0] !== Dispatcher::FOUND) {
        http_response_code($route[0] === Dispatcher::METHOD_NOT_ALLOWED ? 405 : 404);
        if ($route[0] === Dispatcher::METHOD_NOT_ALLOWED) header('Allow: ' . implode(', ', $route[1]));
    } elseif ($route[1] === 'bases') {
        $page = 'bases';
        $title = 'Corpora';
    } else {
        $key = $route[2]['base'] ?? $config['default'];
        if (!isset($bases[$key])) {
            http_response_code(404);
            $message = 'Unknown corpus.';
        } else {
            $baseKey = $key;
            $base = $bases[$key];
            $title = (string) ($base['label'] ?? $key);
            $corpusUrl = $mode === 'multi' ? $homeUrl . rawurlencode($key) : $homeUrl;
            $apiBase = rtrim($config['api'], '/') . '/' . rawurlencode($key) . '/';
            $prefixes = $base['docprefix'] ?? '';
            $docPrefixes = is_string($prefixes) && trim($prefixes) !== '' ? (preg_split('/\s+/u', trim($prefixes)) ?: []) : [];
            $domains = $config['domains'][$key] ?? [];
            $citationBase = $config['citationBase'][$key] ?? null;
            $page = $route[1];
            $doc = $route[2]['doc'] ?? null;
            if ($page === 'shortdoc') {
                $page = 'error';
                foreach ($docPrefixes as $prefix) {
                    if (strpos($doc, $prefix) === 0 && strlen($doc) > strlen($prefix)) {
                        $page = 'doc';
                        break;
                    }
                }
                if ($page === 'error') {
                    http_response_code(404);
                    $title = 'Not found';
                    $message = 'Unknown document.';
                }
            }
            if (isset($tools[$page])) $activePage = $page;
        }
    }
}
if ($page === 'error') unset($baseKey, $base);
ob_start();
require $pages . $page . '.php';
$content = ob_get_clean();
require __DIR__ . '/src/layout.php';
