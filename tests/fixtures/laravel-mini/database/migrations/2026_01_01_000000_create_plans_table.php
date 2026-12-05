<?php
Schema::create('plans', function ($table) {
    $table->id();
    $table->string('name');
    $table->unsignedInteger('max_sites');
    $table->unsignedInteger('team_member_limit');
});
Schema::create('sites', function ($table) {
    $table->id();
    $table->string('domain');
});
