<?php
// Simple router for PHP built-in server
// This file should be used when running: php -S 127.0.0.1:8000 router.php

// If the requested file exists and is not a PHP file, serve it directly
$requestedFile = $_SERVER['REQUEST_URI'];
$parsedUrl = parse_url($requestedFile);
$path = $parsedUrl['path'];

// Remove leading slash
$path = ltrim($path, '/');

// If it's a real file (like .html, .css, .js, .png, etc.), serve it
if ($path && file_exists(__DIR__ . '/' . $path) && !is_dir(__DIR__ . '/' . $path)) {
    return false; // Serve the file as-is
}

// Otherwise, route to backend/index.php
$_SERVER['SCRIPT_NAME'] = '/backend/index.php';
$_SERVER['REQUEST_URI'] = $path ? '/' . $path : '/';
if (isset($parsedUrl['query'])) {
    $_SERVER['REQUEST_URI'] .= '?' . $parsedUrl['query'];
}

require __DIR__ . '/backend/index.php';
?>
