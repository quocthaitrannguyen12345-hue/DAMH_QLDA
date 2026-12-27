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