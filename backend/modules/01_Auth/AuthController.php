<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/../../config/auth.php');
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
            case 'logout':
                return $this->logout();
            case 'login':
            default:
                return $this->login($input);
        }
    }

    public function logout() {
        $token = extractBearerToken();
        if ($token !== null) {
            revokeAuthToken($this->conn, $token);
        }
        sendJsonResponse([
            'success' => true,
            'message' => 'Đã đăng xuất thành công'
        ], 200);
    }

    // Hàm đăng nhập (hỗ trợ cả Email hoặc Username)
    public function login($input = null) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        if ($input === null) {
            $input = getJsonInput();
        }
        
        if (empty($input['email']) || empty($input['password'])) {
            sendJsonResponse(['success' => false, 'message' => 'Email/Tên đăng nhập và mật khẩu không được để trống'], 400);
        }

        $identifier = trim($input['email']);
        $password = trim($input['password']);

        // Tìm user theo email trước, nếu không có thì tìm theo username
        $user = $this->userModel->findByEmail($identifier);
        if (!$user) {
            $user = $this->userModel->findByUsername($identifier);
        }

        if (!$user) {
            sendJsonResponse(['success' => false, 'message' => 'Tài khoản hoặc Email không tồn tại'], 401);
        }

        // Kiểm tra mật khẩu
        if (!password_verify($password, $user['password'])) {
            sendJsonResponse(['success' => false, 'message' => 'Mật khẩu không đúng'], 401);
        }

        // QW-52: Tự động kiểm tra và chuyển gói quá hạn sang status = 'expired' khi đăng nhập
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

        // QW-141: Tạo token ngẫu nhiên lưu vào bảng auth_tokens và trả về client
        $token = createAuthToken($this->conn, (int)$user['id']);

        sendJsonResponse([
            'success' => true,
            'message' => 'Đăng nhập thành công, đang chuyển hướng...',
            'token' => $token,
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

    // Gửi mã xác nhận 6 số qua PHPMailer + Gmail SMTP (backend/config/mail_helper.php).
    // Khi chạy local, đặt MAIL_DEBUG_LOG=1 trong backend/.env để ghi mã vào backend/logs/reset_mail.log.
    private function deliverResetCode($email, $code) {
        $subject = '[THREEYOGA] Mã xác nhận đặt lại mật khẩu';
        $htmlBody = "
            <div style=\"font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;\">
                <h2 style=\"color: #7c3aed; margin-top: 0;\">THREEYOGA – Khôi phục mật khẩu</h2>
                <p>Xin chào,</p>
                <p>Mã xác nhận đặt lại mật khẩu của bạn là:</p>
                <div style=\"font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #111827; background: #f3f4f6; padding: 14px 20px; text-align: center; border-radius: 8px; margin: 16px 0;\">
                    {$code}
                </div>
                <p style=\"color: #4b5563; font-size: 14px;\">Mã có hiệu lực trong <strong>15 phút</strong>. Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.</p>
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

    // Bước 1: yêu cầu mã xác nhận. Luôn trả cùng một thông báo để không lộ email nào tồn tại.
    public function forgotPassword($input = null) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }
        if ($input === null) {
            $input = getJsonInput();
        }

        $identifier = trim((string)($input['identifier'] ?? $input['email'] ?? ''));
        if ($identifier === '') {
            sendJsonResponse(['success' => false, 'message' => 'Vui lòng nhập email hoặc tên đăng nhập'], 400);
        }

        $this->ensureResetTable();
        $user = $this->findAccount($identifier);

        if ($user) {
            // Giới hạn: tối đa 3 yêu cầu trong 15 phút cho mỗi tài khoản
            $cnt = $this->conn->prepare("SELECT COUNT(*) FROM password_resets WHERE account_id = :id AND created_at > (NOW() - INTERVAL 15 MINUTE)");
            $cnt->execute([':id' => $user['id']]);
            if ((int)$cnt->fetchColumn() < 3) {
                // Vô hiệu các mã cũ chưa dùng của tài khoản này
                $this->conn->prepare("UPDATE password_resets SET used = 1 WHERE account_id = :id AND used = 0")->execute([':id' => $user['id']]);
                $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
                $ins = $this->conn->prepare("INSERT INTO password_resets (account_id, code_hash, expires_at) VALUES (:id, :hash, (NOW() + INTERVAL 15 MINUTE))");
                $ins->execute([':id' => $user['id'], ':hash' => password_hash($code, PASSWORD_DEFAULT)]);
                $this->deliverResetCode($user['email'], $code);
            }
        }

        sendJsonResponse([
            'success' => true,
            'message' => 'Nếu tài khoản tồn tại, mã xác nhận gồm 6 số đã được gửi tới email đăng ký. Mã có hiệu lực 15 phút.'
        ], 200);
    }

    // Bước 2: nhập mã xác nhận + mật khẩu mới.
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
        $invalid = 'Mã xác nhận không đúng hoặc đã hết hạn';

        if ($identifier === '' || $code === '' || $newPassword === '' || $confirmPassword === '') {
            sendJsonResponse(['success' => false, 'message' => 'Vui lòng nhập đầy đủ thông tin'], 400);
        }
        if (strlen($newPassword) < 6) {
            sendJsonResponse(['success' => false, 'message' => 'Mật khẩu mới phải có ít nhất 6 ký tự'], 400);
        }
        if ($newPassword !== $confirmPassword) {
            sendJsonResponse(['success' => false, 'message' => 'Mật khẩu xác nhận không khớp'], 400);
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

        sendJsonResponse(['success' => true, 'message' => 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.'], 200);
    }
}
$authController = new AuthController();
$authController->handleRequest();
?>
