<?php
/**
 * QW-141: Xác thực Bearer Token thật (bảng auth_tokens) & phân quyền theo vai trò (RBAC)
 * - Không có token / token sai / token hết hạn (kể cả "Bearer user_1") -> HTTP 401
 * - Token hợp lệ nhưng sai vai trò -> HTTP 403
 * - Hợp lệ -> trả về thông tin tài khoản hiện tại
 */

if (!function_exists('ensureAuthTokensTable')) {
    function ensureAuthTokensTable(PDO $conn): void
    {
        static $ensured = false;
        if ($ensured) {
            return;
        }
        $conn->exec("
            CREATE TABLE IF NOT EXISTS auth_tokens (
                id INT NOT NULL AUTO_INCREMENT,
                user_id INT NOT NULL,
                token VARCHAR(128) NOT NULL,
                expires_at DATETIME NOT NULL,
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                UNIQUE KEY uq_auth_token (token),
                KEY idx_at_user (user_id),
                KEY idx_at_expires (expires_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
        $ensured = true;
    }
}

if (!function_exists('createAuthToken')) {
    function createAuthToken(PDO $conn, int $userId, int $ttlDays = 7): string
    {
        ensureAuthTokensTable($conn);

        // Dọn token đã hết hạn của user này
        $cleanup = $conn->prepare("DELETE FROM auth_tokens WHERE user_id = :uid AND expires_at <= NOW()");
        $cleanup->execute([':uid' => $userId]);

        $token = bin2hex(random_bytes(32)); // 64 ký tự hex ngẫu nhiên an toàn
        $ttl = max(1, (int)$ttlDays);

        $stmt = $conn->prepare(
            "INSERT INTO auth_tokens (user_id, token, expires_at)
             VALUES (:uid, :token, DATE_ADD(NOW(), INTERVAL {$ttl} DAY))"
        );
        $stmt->execute([
            ':uid' => $userId,
            ':token' => $token,
        ]);

        return $token;
    }
}

if (!function_exists('revokeAuthToken')) {
    function revokeAuthToken(PDO $conn, string $token): void
    {
        if (trim($token) === '') {
            return;
        }
        ensureAuthTokensTable($conn);
        $stmt = $conn->prepare("DELETE FROM auth_tokens WHERE token = :token");
        $stmt->execute([':token' => trim($token)]);
    }
}

if (!function_exists('getAuthorizationHeader')) {
    function getAuthorizationHeader(): string
    {
        if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
            return trim((string)$_SERVER['HTTP_AUTHORIZATION']);
        }
        if (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
            return trim((string)$_SERVER['REDIRECT_HTTP_AUTHORIZATION']);
        }
        if (function_exists('getallheaders')) {
            $headers = getallheaders();
            if (is_array($headers)) {
                foreach ($headers as $k => $v) {
                    if (strtolower((string)$k) === 'authorization' && trim((string)$v) !== '') {
                        return trim((string)$v);
                    }
                }
            }
        }
        return '';
    }
}

if (!function_exists('extractBearerToken')) {
    function extractBearerToken(): ?string
    {
        $header = getAuthorizationHeader();
        if ($header === '') {
            return null;
        }
        if (preg_match('/^Bearer\s+(\S+)$/i', $header, $matches)) {
            $token = trim($matches[1]);
            return $token !== '' ? $token : null;
        }
        return null;
    }
}

if (!function_exists('sendAuthError')) {
    function sendAuthError(int $statusCode, string $code, string $message): void
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => false,
            'code' => $code,
            'message' => $message,
        ], JSON_UNESCAPED_UNICODE);
        exit();
    }
}

if (!function_exists('getAuthenticatedUser')) {
    function getAuthenticatedUser(PDO $conn): ?array
    {
        $token = extractBearerToken();
        if ($token === null) {
            return null;
        }

        ensureAuthTokensTable($conn);

        $stmt = $conn->prepare(
            "SELECT a.id, a.username, a.full_name, a.email, a.role, t.token, t.expires_at
             FROM auth_tokens t
             INNER JOIN accounts a ON a.id = t.user_id
             WHERE t.token = :token AND t.expires_at > NOW()
             LIMIT 1"
        );
        $stmt->execute([':token' => $token]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            return null;
        }

        $row['id'] = (int)$row['id'];
        $row['role'] = strtolower(trim((string)($row['role'] ?? 'user')));
        return $row;
    }
}

if (!function_exists('requireAuth')) {
    function requireAuth(PDO $conn): array
    {
        $user = getAuthenticatedUser($conn);
        if ($user === null) {
            sendAuthError(
                401,
                'UNAUTHORIZED',
                'Unauthorized: Thiếu token xác thực hoặc token không hợp lệ / đã hết hạn.'
            );
        }
        return $user;
    }
}

if (!function_exists('requireRole')) {
    /**
     * Yêu cầu đã đăng nhập hợp lệ và có vai trò thuộc $allowedRoles.
     * - Không có/sai/hết hạn token -> 401
     * - Sai vai trò -> 403
     *
     * @param PDO          $conn
     * @param string|array $allowedRoles Ví dụ 'admin' hoặc ['teacher', 'admin']
     * @return array Thông tin người dùng đã xác thực
     */
    function requireRole(PDO $conn, $allowedRoles): array
    {
        $user = requireAuth($conn);

        $roles = is_array($allowedRoles) ? $allowedRoles : [$allowedRoles];
        $normalized = array_map(static function ($r) {
            return strtolower(trim((string)$r));
        }, $roles);

        if (!in_array($user['role'], $normalized, true)) {
            sendAuthError(
                403,
                'FORBIDDEN',
                'Forbidden: Tài khoản của bạn không có quyền truy cập chức năng này.'
            );
        }

        return $user;
    }
}
