<?php
Schema::create('plans', function ($table) {
    $table->id();
    $table->string('name');
    $table->unsignedInteger('max_projects');
    $table->unsignedInteger('backup_limit');
});
