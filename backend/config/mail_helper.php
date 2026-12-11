<?php

/**
 * Bộ gửi email dùng chung cho hệ thống THREEYOGA (PHPMailer + Gmail SMTP).
 * Đọc cấu hình trực tiếp từ backend/.env (không lưu thông tin nhạy cảm trong code).
 */

function loadBackendEnv(): array {
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $cached = [];
    $envFile = __DIR__ . '/../.env';
    if (is_file($envFile) && is_readable($envFile)) {
        $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (is_array($lines)) {
            foreach ($lines as $line) {
                $trimmed = trim($line);
                if ($trimmed === '' || $trimmed[0] === '#' || strpos($trimmed, '=') === false) {
                    continue;
                }
                [$k, $v] = explode('=', $trimmed, 2);
                $cached[trim($k)] = trim(trim($v), "\"'");
            }
        }
    }
    return $cached;
}

function getBackendEnv(string $key, string $default = ''): string {
    $osVal = getenv($key);
    if ($osVal !== false && $osVal !== '') {
        return (string)$osVal;
    }
    $env = loadBackendEnv();
    return isset($env[$key]) && $env[$key] !== '' ? (string)$env[$key] : $default;
}

function sendSystemEmail(string $toEmail, string $subject, string $htmlBody, string $plainTextBody = ''): array {
    $smtpHost = getBackendEnv('SMTP_HOST', 'smtp.gmail.com');
    $smtpPort = (int)getBackendEnv('SMTP_PORT', '587');
    $smtpSecure = strtolower(getBackendEnv('SMTP_SECURE', 'tls'));
    $smtpUser = trim(getBackendEnv('SMTP_USER', ''));
    // Google App Password thường hiển thị dạng "abcd efgh ijkl mnop" -> tự bỏ khoảng trắng
    $smtpPass = str_replace(' ', '', getBackendEnv('SMTP_PASS', ''));
    $fromEmail = getBackendEnv('SMTP_FROM_EMAIL', $smtpUser !== '' ? $smtpUser : 'no-reply@threeyoga.vn');
    $fromName = getBackendEnv('SMTP_FROM_NAME', 'THREEYOGA');

    $altBody = $plainTextBody !== '' ? $plainTextBody : trim(strip_tags(str_replace(['<br>', '<br/>', '<br />', '</p>'], "\n", $htmlBody)));

    $autoloadPath = __DIR__ . '/../vendor/autoload.php';
    if (is_file($autoloadPath)) {
        require_once $autoloadPath;
    } elseif (is_file(__DIR__ . '/../lib/PHPMailer/PHPMailer.php')) {
        require_once __DIR__ . '/../lib/PHPMailer/Exception.php';
        require_once __DIR__ . '/../lib/PHPMailer/PHPMailer.php';
        require_once __DIR__ . '/../lib/PHPMailer/SMTP.php';
    }

    $sent = false;
    $method = 'none';
    $errorMsg = null;

    if ($smtpUser !== '' && $smtpPass !== '' && class_exists('\\PHPMailer\\PHPMailer\\PHPMailer')) {
        try {
            $mail = new \PHPMailer\PHPMailer\PHPMailer(true);
            $mail->CharSet = 'UTF-8';
            $mail->isSMTP();
            $mail->Host = $smtpHost;
            $mail->SMTPAuth = true;
            $mail->Username = $smtpUser;
            $mail->Password = $smtpPass;
            $mail->Port = $smtpPort > 0 ? $smtpPort : 587;

            if ($smtpSecure === 'ssl' || $smtpPort === 465) {
                $mail->SMTPSecure = \PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_SMTPS;
            } else {
                $mail->SMTPSecure = \PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS;
            }

            $mail->setFrom($fromEmail, $fromName);
            $mail->addAddress($toEmail);
            $mail->isHTML(true);
            $mail->Subject = $subject;
            $mail->Body = $htmlBody;
            $mail->AltBody = $altBody;

            $mail->send();
            $sent = true;
            $method = 'phpmailer';
        } catch (\Throwable $e) {
            $errorMsg = $e->getMessage();
            error_log('PHPMailer SMTP error: ' . $errorMsg);
        }
    }

    if (!$sent && $errorMsg === null) {
        $headers = "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nFrom: {$fromName} <{$fromEmail}>";
        if (@mail($toEmail, $subject, $altBody, $headers)) {
            $sent = true;
            $method = 'mail';
        }
    }

    return [
        'sent' => $sent,
        'method' => $method,
        'error' => $errorMsg,
    ];
}
