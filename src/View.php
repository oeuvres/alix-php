<?php

declare(strict_types=1);

namespace Oeuvres\Alix;

/**
 * Request-local rendering context shared by the front controller, page
 * templates and layout. Pages may register assets and adjust layout options
 * before the layout is rendered.
 */
final class View
{
    public Request $request;
    public string $mode;
    public string $homeUrl;

    /** @var array<string, array<string, mixed>>|null */
    public ?array $bases = null;
    public ?string $baseKey = null;
    /** @var array<string, mixed>|null */
    public ?array $base = null;
    public string $corpusUrl = '';
    public string $apiBase = '';
    public ?string $citationBase = null;
    /** @var string[] */
    public array $docPrefixes = [];
    /** @var string[] */
    public array $domains = [];
    public string $doc = '';

    /** @var string[] */
    public array $toolNames = [];
    /** @var array<string, string|array> */
    public array $toolbar = [];
    /** @var string[] */
    public array $sharedParams = ['q', 'slop'];
    public string $sharedQuery = '';

    public ?string $activePage = null;
    public string $page = 'error';
    public string $title = 'Unavailable';
    public string $message = 'Alix metadata is unavailable.';
    /** @var string[] */
    public array $styles = [];
    /** @var string[] */
    public array $scripts = [];
    public ?string $formAction = null;
    public bool $formAutosubmit = false;
    public ?bool $formUrl = null;
    public string $placeholder = 'Rechercher…';
    public string $content = '';

    /** Initialize the view for the current request and deployment mode. */
    public function __construct(Request $request, string $mode)
    {
        $this->request = $request;
        $this->mode = $mode;
        $this->homeUrl = $request->basePath() . '/';
    }

    /** Escape plain text for HTML text and quoted attributes. */
    public function e(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /**
     * Render the selected page before its layout, so that the page can
     * register its styles, scripts and other layout options.
     */
    public function render(string $file): void
    {
        $this->content = $this->renderPage($file);
        $view = $this;
        require __DIR__ . '/layout.php';
    }

    /** Capture page HTML in a scope separate from the router and layout. */
    private function renderPage(string $file): string
    {
        $view = $this;
        ob_start();
        try {
            require $file;
        } finally {
            $content = ob_get_clean();
        }
        return (string) $content;
    }
}
