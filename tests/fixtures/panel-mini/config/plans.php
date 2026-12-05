<?php
return [
    'free' => [
        'active' => (bool) env('FREE_PLAN_ENABLED', false),
        'max_projects' => 1,
    ],
    'pro' => [
        'active' => true,
        'max_projects' => 20,
    ],
];
