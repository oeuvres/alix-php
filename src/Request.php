<?php

declare(strict_types=1);

namespace Oeuvres\Alix;

/**
 * Immutable snapshot of an incoming HTTP request's method, path and query.
 * Query parameters use form encoding and preserve repeated names as lists.
 * Compatible with PHP 7.4.
 */
final class Request
{
    private string $basePath;
    private ?string $path;
    private string $method;
    private array $params;

    /**
     * Construct a request from explicit server information.
     *
     * @param string $uri Original request URI (origin-form path and query).
     * @param string $scriptName URL path of the executing PHP script.
     * @param string $method HTTP request method.
     */
    public function __construct(string $uri, string $scriptName, string $method = 'GET')
    {
        $slash = strrpos($scriptName, '/');
        $this->basePath = $slash === false ? '' : substr($scriptName, 0, $slash);
        $this->method = $method;
        [$path, $query] = array_pad(explode('?', $uri, 2), 2, '');
        $this->path = $this->relativePath($path, $scriptName);
        $this->params = self::parseQuery($query);
    }

    /** Return the installation URL prefix, without a trailing slash. */
    public function basePath(): string
    {
        return $this->basePath;
    }

    /** Return a boolean parameter, or the default if missing or invalid. */
    public function bool(string $name, ?bool $default = null): ?bool
    {
        $value = $this->string($name);
        if ($value === null || $value === '') return $default;
        return filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? $default;
    }

    /**
     * Encode scalar or list-valued parameters using repeated names.
     * Null values are omitted; booleans are encoded as 1 or 0.
     *
     * @throws \InvalidArgumentException If a value is not scalar or null.
     */
    public static function buildQuery(array $params): string
    {
        $pairs = [];
        foreach ($params as $name => $values) {
            foreach (is_array($values) ? $values : [$values] as $value) {
                if ($value === null) continue;
                if (!is_scalar($value)) {
                    throw new \InvalidArgumentException('Query values must be scalar or null');
                }
                $value = is_bool($value) ? ($value ? '1' : '0') : (string) $value;
                $pairs[] = rawurlencode((string) $name) . '=' . rawurlencode($value);
            }
        }
        return implode('&', $pairs);
    }

    /** Capture the current PHP request without modifying superglobals. */
    public static function fromGlobals(): self
    {
        return new self(
            $_SERVER['REQUEST_URI'] ?? '/',
            $_SERVER['SCRIPT_NAME'] ?? '',
            $_SERVER['REQUEST_METHOD'] ?? 'GET'
        );
    }

    /**
     * Return a decimal integer within inclusive bounds, or the default.
     *
     * @throws \InvalidArgumentException If minimum exceeds maximum.
     */
    public function int(string $name, ?int $default = null, ?int $min = null, ?int $max = null): ?int
    {
        if ($min !== null && $max !== null && $min > $max) {
            throw new \InvalidArgumentException('Minimum exceeds maximum');
        }
        $value = $this->string($name);
        if ($value === null) return $default;
        $options = [];
        if ($min !== null) $options['min_range'] = $min;
        if ($max !== null) $options['max_range'] = $max;
        $number = filter_var($value, FILTER_VALIDATE_INT, ['options' => $options]);
        return $number === false ? $default : $number;
    }

    /** Return the HTTP request method. */
    public function method(): string
    {
        return $this->method;
    }

    /**
     * Return all parameters, or only the specified names.
     * Each name maps to a list of strings, including empty values.
     */
    public function params(?array $names = null): array
    {
        if ($names === null) return $this->params;
        return array_intersect_key($this->params, array_fill_keys($names, true));
    }

    /** Return the encoded application-relative path, or null outside the mount. */
    public function path(): ?string
    {
        return $this->path;
    }

    /** Return exactly one string value, or the default if missing or repeated. */
    public function string(string $name, ?string $default = null): ?string
    {
        $values = $this->strings($name);
        return count($values) === 1 ? $values[0] : $default;
    }

    /** Return all values for a name, preserving their order. */
    public function strings(string $name): array
    {
        return $this->params[$name] ?? [];
    }

    /** Parse a form-encoded query into a map of names to lists of strings. */
    private static function parseQuery(string $query): array
    {
        $params = [];
        foreach (explode('&', $query) as $pair) {
            if ($pair === '') continue;
            [$name, $value] = array_pad(explode('=', $pair, 2), 2, '');
            $params[urldecode($name)][] = urldecode($value);
        }
        return $params;
    }

    /** Strip the application prefix and optional explicit front-controller name. */
    private function relativePath(string $path, string $scriptName): ?string
    {
        if ($path === '' || $path[0] !== '/' || strpos($path, '//') === 0) return null;
        if ($path === $this->basePath || $path === $scriptName) return '/';
        if ($this->basePath !== '' && strpos($path, $this->basePath . '/') !== 0) return null;
        if ($scriptName !== '' && strpos($path, $scriptName . '/') === 0) {
            return substr($path, strlen($scriptName));
        }
        return substr($path, strlen($this->basePath));
    }
}
