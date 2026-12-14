<?php

declare(strict_types=1);

namespace Oeuvres\Alix;

use RuntimeException;

final class Alix
{
    private string $api;

    public function __construct(string $api)
    {
        $this->api = $api;
    }

    /**
     * Returns the servlet's public corpus registry, cached on disk.
     * Stale metadata is used if a refresh fails.
     *
     * @return array<string, array<string, mixed>>
     */
    public function bases(string $cacheFile, int $ttl = 300): array
    {
        $cached = self::readCache($cacheFile);
        if ($cached !== null && self::fresh($cacheFile, $ttl)) {
            return $cached;
        }

        $directory = dirname($cacheFile);
        if (!is_dir($directory) && !mkdir($directory, 0775, true) && !is_dir($directory)) {
            throw new RuntimeException('Cannot create Alix metadata cache directory');
        }

        $lock = fopen($cacheFile . '.lock', 'c');
        if ($lock === false) {
            throw new RuntimeException('Cannot lock Alix metadata cache');
        }

        try {
            if (!flock($lock, LOCK_EX)) {
                throw new RuntimeException('Cannot lock Alix metadata cache');
            }

            // Another PHP request may already have refreshed the file.
            $cached = self::readCache($cacheFile);
            if ($cached !== null && self::fresh($cacheFile, $ttl)) {
                return $cached;
            }

            try {
                $response = $this->get('', 'application/json');
                if ($response['status'] !== 200) {
                    throw new RuntimeException('Alix metadata HTTP ' . $response['status']);
                }

                $bases = json_decode($response['body'], true, 512, JSON_THROW_ON_ERROR);
                if (!is_array($bases) || !self::isRegistry($bases)) {
                    throw new RuntimeException('Invalid Alix metadata registry');
                }

                $temporary = tempnam($directory, '.bases-');
                if ($temporary === false) {
                    throw new RuntimeException('Cannot write Alix metadata cache');
                }
                try {
                    if (file_put_contents($temporary, $response['body']) === false ||
                        !rename($temporary, $cacheFile)) {
                        throw new RuntimeException('Cannot update Alix metadata cache');
                    }
                } finally {
                    if (is_file($temporary)) {
                        unlink($temporary);
                    }
                }
                return $bases;
            } catch (\Throwable $error) {
                if ($cached !== null) {
                    return $cached;
                }
                throw new RuntimeException('Cannot load Alix metadata', 0, $error);
            }
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    /**
     * Fetches a trusted HTML fragment from the Alix servlet.
     *
     * @return array{status: int, body: string}
     */
    public function html(string $index, string $operation, array $params = []): array
    {
        $path = rawurlencode($index) . '/' . rawurlencode($operation) . '.html';
        if ($params !== []) {
            $path .= '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
        }
        return $this->get($path, 'text/html');
    }

    /**
     * Open a whitelisted search endpoint. The caller must close the stream.
     * The raw query string preserves repeated parameters (e.g. t=A&t=B).
     *
     * @return array{status: int, stream: resource, contentType: string}
     */
    public function search(string $index, string $operation, string $query = ''): array
    {
        $types = [
            '' => 'application/json',
            'results.html' => 'text/html',
            'snippets.html' => 'text/html',
            'terms.json' => 'application/json',
            'suggest.json' => 'application/json',
            'chronosnips.json' => 'application/json',
        ];
        if (!isset($types[$operation])) {
            throw new \InvalidArgumentException('Unknown search operation');
        }
        $path = rawurlencode($index) . '/' . $operation;
        if ($query !== '') {
            $path .= '?' . $query;
        }
        return $this->open($path, $types[$operation]);
    }

    /** @return array{status: int, body: string} */
    private function get(string $path, string $accept): array
    {
        $response = $this->open($path, $accept);
        try {
            $body = stream_get_contents($response['stream']);
            if ($body === false || stream_get_meta_data($response['stream'])['timed_out']) {
                throw new RuntimeException('Cannot read Alix servlet response');
            }
            return ['status' => $response['status'], 'body' => $body];
        } finally {
            fclose($response['stream']);
        }
    }

    /** @return array{status: int, stream: resource, contentType: string} */
    private function open(string $path, string $accept): array
    {
        $url = rtrim($this->api, '/') . '/' . $path;
        $context = stream_context_create([
            'http' => [
                'method' => 'GET',
                'header' => "Accept: $accept\r\n",
                'timeout' => 10,
                'ignore_errors' => true,
                'follow_location' => 0,
            ],
        ]);

        $stream = @fopen($url, 'rb', false, $context);
        if ($stream === false) {
            throw new RuntimeException('Alix servlet is unreachable');
        }
        $statusLine = $http_response_header[0] ?? '';
        if (!preg_match('~^HTTP/\S+\s+(\d{3})~', $statusLine, $matches)) {
            fclose($stream);
            throw new RuntimeException('Invalid Alix servlet response');
        }
        return ['status' => (int) $matches[1], 'stream' => $stream, 'contentType' => $accept];
    }

    /** Validate the corpus registry from either the servlet or the cache. */
    private static function isRegistry(array $data): bool
    {
        foreach ($data as $key => $base) {
            if (!is_string($key) || !is_array($base)) {
                return false;
            }
        }
        return true;
    }

    /** @return array<string, array<string, mixed>>|null */
    private static function readCache(string $file): ?array
    {
        if (!is_file($file)) {
            return null;
        }
        $content = @file_get_contents($file);
        if ($content === false) {
            return null;
        }
        $data = json_decode($content, true);
        return is_array($data) && self::isRegistry($data) ? $data : null;
    }

    private static function fresh(string $file, int $ttl): bool
    {
        clearstatcache(true, $file);
        $modified = @filemtime($file);
        return $modified !== false && $modified + $ttl > time();
    }
}
