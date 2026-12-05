<?php
return [
    'features' => ['live_chat' => (bool) env('FEATURE_LIVE_CHAT', false)],
    'max_sites_check' => 'max_sites',
    'payment_gateway_driver' => env('HOSTING_PAYMENT_DRIVER', 'fake'),
    'marketing' => [
        'features' => [
            'client-report' => false,
            'bulk-redeploy' => true,
            'analytics_debug' => false,
        ],
        'pillars' => [
            'hosting' => 'live',
            'email' => 'roadmap',
        ],
    ],
    'analytics' => [
        'consent_approved' => (bool) env('ANALYTICS_CONSENT_APPROVED', false),
    ],
    'trial' => [
        'enabled' => (bool) env('TRIAL_ENABLED', false),
    ],
    'isolation' => [
        'require_verified_nodes' => (bool) env('REQUIRE_VERIFIED_NODES', true),
    ],
    'stacks' => [
        // canlı kabul tamamlanana dek yalnız bu yığınlar; ödeme sağlayıcı onayı da bekleniyor
        'enabled_stacks' => env('ENABLED_STACKS', 'php,python'),
    ],
    'export_features' => [
        'beta_tools' => false,
    ],
    'domains' => [
        'verified_capabilities' => explode(',', (string) env('DOMAIN_VERIFIED_CAPABILITIES', '')),
    ],
];
