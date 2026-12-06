<?php

use Illuminate\Support\Facades\Route;

Route::get('/cities/{city}', fn ($city) => view('cities.show', ['city' => $city]));

Route::middleware('auth')->group(function () {
    Route::get('/account/{id}', fn ($id) => view('account.show', ['id' => $id]));
});
