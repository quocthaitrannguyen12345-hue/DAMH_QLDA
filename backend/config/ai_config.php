<?php
/**
 * Cấu hình hệ thống AI của THREEYOGA:
 * - Đọc trực tiếp GEMINI_API_KEY từ file backend/.env thông qua đường dẫn tương đối (__DIR__).
 * - Khi dán key mới vào backend/.env và lưu lại, hệ thống sẽ nhận ngay lập tức.
 */
$envKey = getenv('GEMINI_API_KEY') ?: '';
$envModel = 'gemini-2.5-flash';

$candidateEnvFiles = [
    __DIR__ . '/.env',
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
                if (($k === 'GEMINI_API_KEY' || $k === 'OPENAI_API_KEY') && $v !== '' && $envKey === '') {
                    $envKey = $v;
                }
                if (($k === 'GEMINI_MODEL' || $k === 'OPENAI_MODEL') && $v !== '') {
                    $envModel = $v;
                }
            }
        }
        break;
    }
}

// Bỏ qua giá trị mẫu placeholder (vd: your_gemini_api_key) để không gọi API lỗi
if ($envKey !== '' && (stripos($envKey, 'your_') === 0 || strlen($envKey) < 25)) {
    $envKey = '';
}

return [
    'api_key' => $envKey,
    'model'   => $envModel,
];