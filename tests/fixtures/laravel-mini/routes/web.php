<?php
Route::get('/', fn () => inertia('marketing/Home'));
Route::get('/dashboard', fn () => inertia('app/Dashboard'));
