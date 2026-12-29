<?php

function loadEnvFile(): void
{
    $candidateEnvFiles = [
        __DIR__ . '/../.env',
        __DIR__ . '/../../.env',
    ];

    foreach ($candidateEnvFiles as $envFile) {
        if (is_file($envFile) && is_readable($envFile)) {
            $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            if (is_array($lines)) {
                foreach ($lines as $line) {
                    $trimmed = trim($line);
                    if ($trimmed === '' || strpos($trimmed, '#') === 0 || strpos($trimmed, '=') === false) {
                        continue;
                    }
                    [$k, $v] = explode('=', $trimmed, 2);
                    $k = trim($k);
                    $v = trim(trim($v), "\"'");

                    if ($k !== '' && !array_key_exists($k, $_ENV)) {
                        $_ENV[$k] = $v;
                        putenv("$k=$v");
                    }
                }
            }
            break;
        }
    }
}

loadEnvFile();

if (!function_exists('getEnvValue')) {
    function getEnvValue(string $key, string $default = ''): string
    {
        $val = $_ENV[$key] ?? getenv($key);
        if ($val === false || $val === null || trim((string)$val) === '') {
            return $default;
        }
        return trim((string)$val);
    }
}

if (!function_exists('getFrontendBaseUrl')) {
    function getFrontendBaseUrl(): string
    {
        $envUrl = getEnvValue('FRONTEND_URL', '');
        if ($envUrl !== '') {
            return rtrim($envUrl, '/');
        }
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
        $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
        if ($host === 'localhost' || strpos($host, '127.0.0.1') === 0) {
            return 'http://localhost:5173';
        }
        return ($isHttps ? 'https://' : 'http://') . $host;
    }
}

if (!function_exists('getUploadDir')) {
    function getUploadDir(string $subFolder): string
    {
        $sub = trim(str_replace(['\\', '..'], ['/', ''], $subFolder), '/');
        $envBase = getEnvValue('UPLOAD_BASE_DIR', '');
        if ($envBase !== '') {
            $base = rtrim(str_replace('\\', '/', $envBase), '/');
        } else {
            $repoPublicUploads = __DIR__ . '/../../frontend/public/uploads';
            $docRoot = !empty($_SERVER['DOCUMENT_ROOT'])
                ? rtrim(str_replace('\\', '/', $_SERVER['DOCUMENT_ROOT']), '/')
                : '';
            if (is_dir($repoPublicUploads)) {
                $base = str_replace('\\', '/', realpath($repoPublicUploads) ?: $repoPublicUploads);
            } elseif ($docRoot !== '' && is_dir($docRoot)) {
                $base = $docRoot . '/uploads';
            } else {
                $base = str_replace('\\', '/', __DIR__ . '/../uploads');
            }
        }
        $dir = $base . ($sub !== '' ? '/' . $sub : '') . '/';
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        return $dir;
    }
}