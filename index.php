<?php
declare(strict_types=1);

use FastRoute\Dispatcher;
use FastRoute\RouteCollector;
use Oeuvres\Alix\Alix;
use Oeuvres\Alix\Request;
use Oeuvres\Alix\View;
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
$view = new View($request, $mode);
$pages = __DIR__ . '/pages/';
$tools = [];
foreach (glob($pages . '*.php') ?: [] as $file) {
    $name = basename($file, '.php');
    if (preg_match('/^[a-z][a-z0-9-]*$/D', $name)
        && !in_array($name, ['base', 'bases', 'doc', 'error', 'shortdoc'], true)
        && is_file($file) && is_readable($file) && !is_link($file)) {
        $tools[$name] = $file;
    }
}
$view->toolNames = array_keys($tools);
$view->toolbar = array_intersect_key($config['toolbar'] ?? ['q' => 'Passages', 'map' => 'Carte'], $tools);
$params = [];
foreach ($view->sharedParams as $name) {
    $value = $request->string($name);
    if ($value !== null && trim($value) !== '') $params[$name] = $value;
}
$view->sharedQuery = $params ? '?' . Request::buildQuery($params) : '';
try {
    $view->bases = Alix::bases($config['api'], $config['cacheDir'], $config['cacheTtl']);
} catch (RuntimeException $exception) {
    error_log($exception->getMessage());
    http_response_code(502);
}
if (isset($view->bases)) {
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
    $view->title = 'Not found';
    $view->message = 'Page unavailable.';
    if ($route[0] !== Dispatcher::FOUND) {
        http_response_code($route[0] === Dispatcher::METHOD_NOT_ALLOWED ? 405 : 404);
        if ($route[0] === Dispatcher::METHOD_NOT_ALLOWED) header('Allow: ' . implode(', ', $route[1]));
    } elseif ($route[1] === 'bases') {
        $view->page = 'bases';
        $view->title = 'Corpora';
    } else {
        $key = $route[2]['base'] ?? $config['default'];
        if (!isset($view->bases[$key])) {
            http_response_code(404);
            $view->message = 'Unknown corpus.';
        } else {
            $view->baseKey = $key;
            $view->base = $view->bases[$key];
            $view->title = (string) ($view->base['label'] ?? $key);
            $view->corpusUrl = $mode === 'multi' ? $view->homeUrl . rawurlencode($key) : $view->homeUrl;
            $view->apiBase = rtrim($config['api'], '/') . '/' . rawurlencode($key) . '/';
            $prefixes = $view->base['docprefix'] ?? '';
            $view->docPrefixes = is_string($prefixes) && trim($prefixes) !== '' ? (preg_split('/\s+/u', trim($prefixes)) ?: []) : [];
            $view->domains = $config['domains'][$key] ?? [];
            $view->citationBase = $config['citationBase'][$key] ?? null;
            $view->page = $route[1];
            $view->doc = $route[2]['doc'] ?? '';
            if ($view->page === 'shortdoc') {
                $view->page = 'error';
                foreach ($view->docPrefixes as $prefix) {
                    if (strpos($view->doc, $prefix) === 0 && strlen($view->doc) > strlen($prefix)) {
                        $view->page = 'doc';
                        break;
                    }
                }
                if ($view->page === 'error') {
                    http_response_code(404);
                    $view->title = 'Not found';
                    $view->message = 'Unknown document.';
                }
            }
            if (isset($tools[$view->page])) $view->activePage = $view->page;
        }
    }
}
if ($view->page === 'error') {
    $view->baseKey = null;
    $view->base = null;
}
$view->render($pages . $view->page . '.php');
