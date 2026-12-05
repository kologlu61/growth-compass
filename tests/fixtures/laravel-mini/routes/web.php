<?php
Route::get('/', fn () => inertia('marketing/Home'));
Route::get('/dashboard', fn () => inertia('app/Dashboard'));
Route::middleware(['auth'])
    ->prefix('app')
    ->group(function (): void {
        Route::get('/welcome', fn () => inertia('app/Welcome'));
        Route::prefix('billing')->group(function () {
            Route::get('/checkout', fn () => null);
        });
    });
Route::post('/register', fn () => null);
