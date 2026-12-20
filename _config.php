<?php

declare(strict_types=1);

return [
    'api' => 'http://localhost:8888/alix',
    'mode' => 'multi', // 'single' or 'multi'
    'default' => 'rougemont',
    'cacheDir' => sys_get_temp_dir() . '/alix-' . hash('sha256', __DIR__),
    'cacheTtl' => 300,
    'toolbar' => [
        'q' => [
            'label' => 'Passages',
            'title' => 'Recherche de passages',
        ],
        'chrono' => [
            'label' => 'Chronologie',
            'title' => 'Variation temporelle de termes',
        ],
        'map' => [
            'label' => 'Carte',
            'title' => 'Carte des cooccurrences lexicales',
        ],
    ],
];
