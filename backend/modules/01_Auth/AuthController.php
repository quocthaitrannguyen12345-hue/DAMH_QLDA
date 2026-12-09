<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/../../models/UserModel.php');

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
            case 'login':
            default:
                return $this->login($input);
        }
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
            'message' => 'Đăng nhập thành công, đang chuyển hướng...',
            'user' => $user
        ], 200);
    }

    // Đặt lại mật khẩu khi người dùng quên mật khẩu
    public function forgotPassword($input = null) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        if ($input === null) {
            $input = getJsonInput();
        }

        $identifier = trim((string)($input['identifier'] ?? $input['email'] ?? ''));
        $newPassword = trim((string)($input['newPassword'] ?? ''));
        $confirmPassword = trim((string)($input['confirmPassword'] ?? ''));

        if ($identifier === '' || $newPassword === '' || $confirmPassword === '') {
            sendJsonResponse(['success' => false, 'message' => 'Vui lòng nhập đầy đủ thông tin'], 400);
        }

        if (strlen($newPassword) < 6) {
            sendJsonResponse(['success' => false, 'message' => 'Mật khẩu mới phải có ít nhất 6 ký tự'], 400);
        }

        if ($newPassword !== $confirmPassword) {
            sendJsonResponse(['success' => false, 'message' => 'Mật khẩu xác nhận không khớp'], 400);
        }

        $user = $this->userModel->findByEmail($identifier);
        if (!$user) {
            $user = $this->userModel->findByUsername($identifier);
        }

        if (!$user) {
            sendJsonResponse(['success' => false, 'message' => 'Không tìm thấy tài khoản hoặc email này'], 404);
        }

        $hashedPassword = password_hash($newPassword, PASSWORD_DEFAULT);
        $stmt = $this->conn->prepare("UPDATE accounts SET password = :password WHERE id = :id");
        $stmt->bindParam(':password', $hashedPassword);
        $stmt->bindParam(':id', $user['id'], PDO::PARAM_INT);

        if ($stmt->execute()) {
            sendJsonResponse([
                'success' => true,
                'message' => 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.'
            ], 200);
        }

        sendJsonResponse(['success' => false, 'message' => 'Không thể cập nhật mật khẩu, vui lòng thử lại'], 500);
    }
}

$authController = new AuthController();
$authController->handleRequest();
?>
