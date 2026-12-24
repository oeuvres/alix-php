<?php

declare(strict_types=1);

namespace Oeuvres\Alix;

function pageUrl(string $basePath, string $mode, string $base, string $suffix = ''): string
{
    $prefix = $mode === 'multi' ? '/' . rawurlencode($base) : '';
    return $basePath . (($prefix . $suffix) ?: '/');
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

function documentUrl(string $basePath, string $mode, string $baseKey, array $base, string $doc): string
{
    $path = (matchesDocPrefix($doc, $base) && !templateAvailable($doc) ? '/' : '/doc/') . rawurlencode($doc);
    return pageUrl($basePath, $mode, $baseKey, $path);
}

/** Rewrite Alix's relative document links without modifying pagination links. */
function resultLinks(string $html, string $basePath, string $mode, string $baseKey, array $base): string
{
    return preg_replace_callback(
        '~(<a\b[^>]*?\bhref\s*=\s*)(["\'])(.*?)\2~is',
        static function (array $match) use ($basePath, $mode, $baseKey, $base): string {
            $href = html_entity_decode($match[3], ENT_QUOTES | ENT_HTML5, 'UTF-8');
            if ($href === '' || preg_match('~^(?:[a-z][a-z0-9+.-]*:|/|#|\?)~i', $href)) {
                return $match[0];
            }
            $length = strcspn($href, '?#');
            $doc = substr($href, 0, $length);
            if ($doc === '' || strpos($doc, '/') !== false || $doc === '.' || $doc === '..') {
                return $match[0];
            }
            $url = documentUrl($basePath, $mode, $baseKey, $base, rawurldecode($doc)) . substr($href, $length);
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
function sharedQuery(Request $request): string
{
    $params = [];
    foreach (SHARED_PARAMS as $name) {
        $value = $request->string($name);
        if ($value !== null && trim($value) !== '') {
            $params[$name] = $value;
        }
    }
    return $params ? '?' . Request::buildQuery($params) : '';
}

/** Whether a public page template exists (excluding structural templates). */
function templateAvailable(string $name): bool
{
    if (!preg_match('/^[a-z][a-z0-9-]*$/D', $name)
        || in_array($name, ['assets', 'base', 'bases', 'config', 'doc', 'error',
            'index', 'layout', 'shortdoc', 'src', 'templates', 'tools', 'var', 'vendor'], true)) {
        return false;
    }
    $file = __DIR__ . '/../templates/' . $name . '.php';
    return is_file($file) && is_readable($file) && !is_link($file);
}

/** Render a trusted template inside the common layout. */
function render(Request $request, string $template, array $data): void
{
    $e = static fn (string $value): string => htmlspecialchars(
        $value,
        ENT_QUOTES | ENT_SUBSTITUTE,
        'UTF-8'
    );
    $link = static fn (string $mode, string $base, string $suffix = ''): string =>
        pageUrl($request->basePath(), $mode, $base, $suffix);

    extract($data, EXTR_SKIP);
    $styles = [];
    $scripts = [];
    $sharedQuery = sharedQuery($request);

    ob_start();
    require __DIR__ . '/../templates/' . $template . '.php';
    $content = ob_get_clean();

    require __DIR__ . '/../templates/layout.php';
}
