<?php
Route::get('/', fn () => inertia('marketing/Home'));
Route::post('/register', [RegisteredUserController::class, 'store'])->name('register');
Route::middleware(['auth', 'verified'])->prefix('app')->group(function () {
    Route::get('/projects', fn () => inertia('app/Projects'))->name('projects.index');
    Route::get('/projects/create', fn () => inertia('app/ProjectCreate'))->name('projects.create');
    Route::get('/backups', fn () => inertia('app/Backups'))->name('backups.index');
    Route::get('/invoices', fn () => inertia('app/Invoices'))->name('invoices.index');
    Route::get('/billing/plans', fn () => inertia('app/Plans'))->name('billing.plans');
    Route::get('/billing/checkout', fn () => inertia('app/Checkout'))->name('billing.checkout');
});
Route::get('/workspace', function () { $x = 1; return inertia('Workspace'); })->middleware('auth')->name('workspace');
