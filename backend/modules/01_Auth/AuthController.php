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

    // Hàm đăng nhập (hỗ trợ cả Email hoặc Username)
    public function login() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $input = getJsonInput();
        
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
}

$authController = new AuthController();
$authController->login();
?>
