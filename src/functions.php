<?php

declare(strict_types=1);

namespace Oeuvres\Alix;

/** URL prefix of the application, without a trailing slash. */
function appPath(): string
{
    $script = $_SERVER['SCRIPT_NAME'] ?? '';
    $suffix = '/index.php';
    if (substr($script, -strlen($suffix)) !== $suffix) {
        return '';
    }
    return substr($script, 0, -strlen($suffix));
}

/** Request path relative to the application, without the query string. */
function requestPath(): ?string
{
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    if (!is_string($path) || $path === '' || $path[0] !== '/') {
        return null;
    }
    $prefix = appPath();
    if ($path === $prefix || $path === $prefix . '/index.php') {
        return '/';
    }
    if ($prefix !== '' && strpos($path, $prefix . '/') !== 0) {
        return null;
    }
    return substr($path, strlen($prefix));
}

function pageUrl(string $mode, string $base, string $suffix = ''): string
{
    $prefix = $mode === 'multi' ? '/' . rawurlencode($base) : '';
    return appPath() . (($prefix . $suffix) ?: '/');
}

/** @return list<string> */
function docPrefixes(array $base): array
{
    $value = $base['docprefix'] ?? '';
    if (!is_string($value) || trim($value) === '') {
        return [];
    }
    return preg_split('/\s+/u', trim($value)) ?: [];
}

function matchesDocPrefix(string $doc, array $base): bool
{
    foreach (docPrefixes($base) as $prefix) {
        if (strpos($doc, $prefix) === 0 && strlen($doc) > strlen($prefix)) {
            return true;
        }
    }
    return false;
}

function documentUrl(string $mode, string $baseKey, array $base, string $doc): string
{
    $path = (matchesDocPrefix($doc, $base) ? '/' : '/doc/') . rawurlencode($doc);
    return pageUrl($mode, $baseKey, $path);
}

/** Rewrite Alix's relative document links without modifying pagination links. */
function resultLinks(string $html, string $mode, string $baseKey, array $base): string
{
    return preg_replace_callback(
        '~(<a\b[^>]*?\bhref\s*=\s*)(["\'])(.*?)\2~is',
        static function (array $match) use ($mode, $baseKey, $base): string {
            $href = html_entity_decode($match[3], ENT_QUOTES | ENT_HTML5, 'UTF-8');
            if ($href === '' || preg_match('~^(?:[a-z][a-z0-9+.-]*:|/|#|\?)~i', $href)) {
                return $match[0];
            }
            $length = strcspn($href, '?#');
            $doc = substr($href, 0, $length);
            if ($doc === '' || strpos($doc, '/') !== false || $doc === '.' || $doc === '..') {
                return $match[0];
            }
            $url = documentUrl($mode, $baseKey, $base, rawurldecode($doc)) . substr($href, $length);
            return $match[1] . $match[2]
                . htmlspecialchars($url, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')
                . $match[2];
        },
        $html
    ) ?? $html;
}

/** Parameters shared when switching between analytical tools. */
const SHARED_PARAMS = ['q', 'slop'];

/** URL query suffix containing only the shared research parameters. */
function sharedQuery(): string
{
    $params = [];
    foreach (SHARED_PARAMS as $name) {
        if (isset($_GET[$name]) && is_string($_GET[$name]) && trim($_GET[$name]) !== '') {
            $params[$name] = $_GET[$name];
        }
    }
    return $params ? '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986) : '';
}

/** Discover analytical tools without executing their PHP files. */
function tools(): array
{
    $tools = [];
    $reserved = ['assets', 'base', 'bases', 'config', 'doc', 'error', 'index',
        'layout', 'shortdoc', 'src', 'templates', 'tools', 'var', 'vendor'];
    foreach (glob(__DIR__ . '/../tools/*.php') ?: [] as $file) {
        $name = basename($file, '.php');
        if (!preg_match('/^[a-z][a-z0-9-]*$/D', $name) || in_array($name, $reserved, true)
            || !is_file($file) || !is_readable($file) || is_link($file)) {
            continue;
        }
        $header = file_get_contents($file, false, null, 0, 2048);
        $label = preg_match('/^\s*\*\s*@label[ \t]+([^\r\n]+)$/m', $header ?: '', $match)
            ? trim($match[1]) : $name;
        $requires = preg_match('/^\s*\*\s*@requires[ \t]+([a-zA-Z0-9_-]+)[ \t]*$/m', $header ?: '', $match)
            ? $match[1] : null;
        $tools[$name] = ['file' => $file, 'label' => $label, 'requires' => $requires];
    }
    // Search is the primary entry point. Other tools follow alphabetically.
    if (isset($tools['q'])) {
        $tools = ['q' => $tools['q']] + $tools;
    }
    return $tools;
}

/** Whether the corpus has the metadata required by an installed tool. */
function toolAvailable(array $tool, array $base): bool
{
    return $tool['requires'] === null || !empty($base[$tool['requires']]);
}

/** Render a common page or a trusted path obtained from tool discovery. */
function render(string $template, array $data, ?string $toolFile = null): void
{
    $e = static fn (string $value): string => htmlspecialchars(
        $value,
        ENT_QUOTES | ENT_SUBSTITUTE,
        'UTF-8'
    );
    $link = static fn (string $mode, string $base, string $suffix = ''): string =>
        pageUrl($mode, $base, $suffix);

    extract($data, EXTR_SKIP);
    $styles = [];
    $scripts = [];
    $sharedQuery = sharedQuery();

    ob_start();
    require $toolFile ?? (__DIR__ . '/../templates/' . $template . '.php');
    $content = ob_get_clean();

    require __DIR__ . '/../templates/layout.php';
}
