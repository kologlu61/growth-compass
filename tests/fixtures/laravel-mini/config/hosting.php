<?php
return [
    'features' => ['live_chat' => (bool) env('FEATURE_LIVE_CHAT', false)],
    'max_sites_check' => 'max_sites',
    'payment_gateway_driver' => env('HOSTING_PAYMENT_DRIVER', 'fake'),
    'marketing' => [
        'features' => [
            'client-report' => false,
            'bulk-redeploy' => true,
        ],
        'pillars' => [
            'hosting' => 'live',
            'email' => 'roadmap',
        ],
    ],
    'domains' => [
        'verified_capabilities' => explode(',', (string) env('DOMAIN_VERIFIED_CAPABILITIES', '')),
    ],
];
