<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/../../config/mail_helper.php');
require_once(__DIR__ . '/../02_User/UserModel.php');
require_once(__DIR__ . '/../05_Service_Membership/ServiceModel.php');

enableCORS();

class AuthController {
    private $userModel;
    private $conn;

    public function __construct() {
        $database = new Database();
        $this->conn = $database->connect();
        $this->userModel = new UserModel($this->conn);
    }

    public function handleRequest() {
        $input = getJsonInput();
        $action = $_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'login');

        switch ($action) {
            case 'forgotPassword':
                return $this->forgotPassword($input);
            case 'resetPassword':
                return $this->resetPassword($input);
            case 'login':
            default:
                return $this->login($input);
        }
    }

    // HÃ m Ä‘Äƒng nháº­p (há»— trá»£ cáº£ Email hoáº·c Username)
    public function login($input = null) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        if ($input === null) {
            $input = getJsonInput();
        }
        
        if (empty($input['email']) || empty($input['password'])) {
            sendJsonResponse(['success' => false, 'message' => 'Email/TÃªn Ä‘Äƒng nháº­p vÃ  máº­t kháº©u khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        $identifier = trim($input['email']);
        $password = trim($input['password']);

        // TÃ¬m user theo email trÆ°á»›c, náº¿u khÃ´ng cÃ³ thÃ¬ tÃ¬m theo username
        $user = $this->userModel->findByEmail($identifier);
        if (!$user) {
            $user = $this->userModel->findByUsername($identifier);
        }

        if (!$user) {
            sendJsonResponse(['success' => false, 'message' => 'TÃ i khoáº£n hoáº·c Email khÃ´ng tá»“n táº¡i'], 401);
        }

        // Kiá»ƒm tra máº­t kháº©u
        if (!password_verify($password, $user['password'])) {
            sendJsonResponse(['success' => false, 'message' => 'Máº­t kháº©u khÃ´ng Ä‘Ãºng'], 401);
        }

        // QW-52: Tá»± Ä‘á»™ng kiá»ƒm tra vÃ  chuyá»ƒn gÃ³i quÃ¡ háº¡n sang status = 'expired' khi Ä‘Äƒng nháº­p
        try {
            $svcModel = new \Models\ServiceModel($this->conn);
            $svcModel->expireOverdueServices((int)$user['id']);
        } catch (\Throwable $e) {
            error_log('Auto expire service on login error: ' . $e->getMessage());
        }

        unset($user['password']);
        
        if (!empty($user['avatar'])) {
            $user['avatarUrl'] = '/uploads/avatars/' . $user['avatar'];
        } else {
            $user['avatarUrl'] = '/images/error/user.png';
        }
        
        if (!isset($user['role'])) {
            $user['role'] = 'user';
        }
        
        sendJsonResponse([
            'success' => true,
            'message' => 'ÄÄƒng nháº­p thÃ nh cÃ´ng, Ä‘ang chuyá»ƒn hÆ°á»›ng...',
            'user' => $user
        ], 200);
    }

    private function ensureResetTable() {
        $this->conn->exec("
            CREATE TABLE IF NOT EXISTS password_resets (
                id INT NOT NULL AUTO_INCREMENT,
                account_id INT NOT NULL,
                code_hash VARCHAR(255) NOT NULL,
                attempts INT NOT NULL DEFAULT 0,
                expires_at DATETIME NOT NULL,
                used TINYINT(1) NOT NULL DEFAULT 0,
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                KEY idx_pr_account (account_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
    }

    private function envFlag($name) {
        $value = strtolower(getBackendEnv($name, '0'));
        return $value === '1' || $value === 'true';
    }

    // Gá»­i mÃ£ xÃ¡c nháº­n 6 sá»‘ qua PHPMailer + Gmail SMTP (backend/config/mail_helper.php).
    // Khi cháº¡y local, Ä‘áº·t MAIL_DEBUG_LOG=1 trong backend/.env Ä‘á»ƒ ghi mÃ£ vÃ o backend/logs/reset_mail.log.
    private function deliverResetCode($email, $code) {
        $subject = '[THREEYOGA] MÃ£ xÃ¡c nháº­n Ä‘áº·t láº¡i máº­t kháº©u';
        $htmlBody = "
            <div style=\"font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;\">
                <h2 style=\"color: #7c3aed; margin-top: 0;\">THREEYOGA â€“ KhÃ´i phá»¥c máº­t kháº©u</h2>
                <p>Xin chÃ o,</p>
                <p>MÃ£ xÃ¡c nháº­n Ä‘áº·t láº¡i máº­t kháº©u cá»§a báº¡n lÃ :</p>
                <div style=\"font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #111827; background: #f3f4f6; padding: 14px 20px; text-align: center; border-radius: 8px; margin: 16px 0;\">
                    {$code}
                </div>
                <p style=\"color: #4b5563; font-size: 14px;\">MÃ£ cÃ³ hiá»‡u lá»±c trong <strong>15 phÃºt</strong>. Náº¿u báº¡n khÃ´ng yÃªu cáº§u Ä‘áº·t láº¡i máº­t kháº©u, vui lÃ²ng bá» qua email nÃ y.</p>
            </div>
        ";
        $plainBody = "Ma xac nhan dat lai mat khau THREEYOGA cua ban la: {$code}\nMa co hieu luc trong 15 phut. Neu ban khong yeu cau, vui long bo qua email nay.";

        sendSystemEmail($email, $subject, $htmlBody, $plainBody);

        if ($this->envFlag('MAIL_DEBUG_LOG')) {
            $dir = __DIR__ . '/../../logs';
            if (!is_dir($dir)) {
                @mkdir($dir, 0755, true);
            }
            if (!file_exists($dir . '/.htaccess')) {
                @file_put_contents($dir . '/.htaccess', "Require all denied\nDeny from all\n");
            }
            @file_put_contents($dir . '/reset_mail.log', date('c') . " | {$email} | {$code}\n", FILE_APPEND);
        }
    }
    private function findAccount($identifier) {
        $user = $this->userModel->findByEmail($identifier);
        if (!$user) {
            $user = $this->userModel->findByUsername($identifier);
        }
        return $user;
    }

    // BÆ°á»›c 1: yÃªu cáº§u mÃ£ xÃ¡c nháº­n. LuÃ´n tráº£ cÃ¹ng má»™t thÃ´ng bÃ¡o Ä‘á»ƒ khÃ´ng lá»™ email nÃ o tá»“n táº¡i.
    public function forgotPassword($input = null) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }
        if ($input === null) {
            $input = getJsonInput();
        }

        $identifier = trim((string)($input['identifier'] ?? $input['email'] ?? ''));
        if ($identifier === '') {
            sendJsonResponse(['success' => false, 'message' => 'Vui lÃ²ng nháº­p email hoáº·c tÃªn Ä‘Äƒng nháº­p'], 400);
        }

        $this->ensureResetTable();
        $user = $this->findAccount($identifier);

        if ($user) {
            // Giá»›i háº¡n: tá»‘i Ä‘a 3 yÃªu cáº§u trong 15 phÃºt cho má»—i tÃ i khoáº£n
            $cnt = $this->conn->prepare("SELECT COUNT(*) FROM password_resets WHERE account_id = :id AND created_at > (NOW() - INTERVAL 15 MINUTE)");
            $cnt->execute([':id' => $user['id']]);
            if ((int)$cnt->fetchColumn() < 3) {
                // VÃ´ hiá»‡u cÃ¡c mÃ£ cÅ© chÆ°a dÃ¹ng cá»§a tÃ i khoáº£n nÃ y
                $this->conn->prepare("UPDATE password_resets SET used = 1 WHERE account_id = :id AND used = 0")->execute([':id' => $user['id']]);
                $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
                $ins = $this->conn->prepare("INSERT INTO password_resets (account_id, code_hash, expires_at) VALUES (:id, :hash, (NOW() + INTERVAL 15 MINUTE))");
                $ins->execute([':id' => $user['id'], ':hash' => password_hash($code, PASSWORD_DEFAULT)]);
                $this->deliverResetCode($user['email'], $code);
            }
        }

        sendJsonResponse([
            'success' => true,
            'message' => 'Náº¿u tÃ i khoáº£n tá»“n táº¡i, mÃ£ xÃ¡c nháº­n gá»“m 6 sá»‘ Ä‘Ã£ Ä‘Æ°á»£c gá»­i tá»›i email Ä‘Äƒng kÃ½. MÃ£ cÃ³ hiá»‡u lá»±c 15 phÃºt.'
        ], 200);
    }

    // BÆ°á»›c 2: nháº­p mÃ£ xÃ¡c nháº­n + máº­t kháº©u má»›i.
    public function resetPassword($input = null) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }
        if ($input === null) {
            $input = getJsonInput();
        }

        $identifier = trim((string)($input['identifier'] ?? ''));
        $code = trim((string)($input['code'] ?? ''));
        $newPassword = trim((string)($input['newPassword'] ?? ''));
        $confirmPassword = trim((string)($input['confirmPassword'] ?? ''));
        $invalid = 'MÃ£ xÃ¡c nháº­n khÃ´ng Ä‘Ãºng hoáº·c Ä‘Ã£ háº¿t háº¡n';

        if ($identifier === '' || $code === '' || $newPassword === '' || $confirmPassword === '') {
            sendJsonResponse(['success' => false, 'message' => 'Vui lÃ²ng nháº­p Ä‘áº§y Ä‘á»§ thÃ´ng tin'], 400);
        }
        if (strlen($newPassword) < 6) {
            sendJsonResponse(['success' => false, 'message' => 'Máº­t kháº©u má»›i pháº£i cÃ³ Ã­t nháº¥t 6 kÃ½ tá»±'], 400);
        }
        if ($newPassword !== $confirmPassword) {
            sendJsonResponse(['success' => false, 'message' => 'Máº­t kháº©u xÃ¡c nháº­n khÃ´ng khá»›p'], 400);
        }

        $this->ensureResetTable();
        $user = $this->findAccount($identifier);
        if (!$user) {
            sendJsonResponse(['success' => false, 'message' => $invalid], 400);
        }

        $stmt = $this->conn->prepare("SELECT id, code_hash, attempts FROM password_resets WHERE account_id = :id AND used = 0 AND expires_at > NOW() ORDER BY id DESC LIMIT 1");
        $stmt->execute([':id' => $user['id']]);
        $reset = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$reset || (int)$reset['attempts'] >= 5) {
            sendJsonResponse(['success' => false, 'message' => $invalid], 400);
        }

        if (!password_verify($code, $reset['code_hash'])) {
            $this->conn->prepare("UPDATE password_resets SET attempts = attempts + 1 WHERE id = :id")->execute([':id' => $reset['id']]);
            sendJsonResponse(['success' => false, 'message' => $invalid], 400);
        }

        $upd = $this->conn->prepare("UPDATE accounts SET password = :password WHERE id = :id");
        $upd->execute([':password' => password_hash($newPassword, PASSWORD_DEFAULT), ':id' => $user['id']]);
        $this->conn->prepare("UPDATE password_resets SET used = 1 WHERE account_id = :id")->execute([':id' => $user['id']]);

        sendJsonResponse(['success' => true, 'message' => 'Äáº·t láº¡i máº­t kháº©u thÃ nh cÃ´ng! Báº¡n cÃ³ thá»ƒ Ä‘Äƒng nháº­p báº±ng máº­t kháº©u má»›i.'], 200);
    }
}
$authController = new AuthController();
$authController->handleRequest();
?>

