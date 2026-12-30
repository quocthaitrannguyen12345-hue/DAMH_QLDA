<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/../../config/auth.php');
require_once(__DIR__ . '/../02_User/UserModel.php');

enableCORS();

class RegisterController {
    private $userModel;
    private $conn;

    public function __construct() {
        $database = new Database();
        $this->conn = $database->connect();
        $this->userModel = new UserModel($this->conn);
    }

    // Hàm đăng ký hội viên THREEYOGA
    public function register() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $input = getJsonInput();
        
        if (empty($input['email']) || empty($input['username']) || empty($input['password']) || empty($input['confirmPassword'])) {
            sendJsonResponse(['success' => false, 'message' => 'Vui lòng điền đầy đủ các trường bắt buộc'], 400);
        }

        $email = trim($input['email']);
        $username = mb_substr(trim($input['username']), 0, 50);
        $fullName = isset($input['fullName']) && trim($input['fullName']) !== '' ? mb_substr(trim($input['fullName']), 0, 150) : null;
        $password = trim($input['password']);
        $confirmPassword = trim($input['confirmPassword']);
        $address = isset($input['address']) && trim($input['address']) !== '' ? mb_substr(trim($input['address']), 0, 255) : null;
        $phone = isset($input['phone']) && trim($input['phone']) !== '' ? mb_substr(trim($input['phone']), 0, 20) : null;

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJsonResponse(['success' => false, 'message' => 'Địa chỉ Email không hợp lệ'], 400);
        }

        if ($password !== $confirmPassword) {
            sendJsonResponse(['success' => false, 'message' => 'Mật khẩu xác nhận không trùng khớp'], 400);
        }

        if (strlen($password) < 6) {
            sendJsonResponse(['success' => false, 'message' => 'Mật khẩu phải có ít nhất 6 ký tự'], 400);
        }

        if ($this->userModel->findByEmail($email)) {
            sendJsonResponse(['success' => false, 'message' => 'Email này đã được đăng ký'], 400);
        }

        if ($this->userModel->findByUsername($username)) {
            sendJsonResponse(['success' => false, 'message' => 'Tên người dùng đã tồn tại'], 400);
        }

        $hashedPassword = password_hash($password, PASSWORD_DEFAULT);

        $userData = [
            'username' => $username,
            'full_name' => $fullName,
            'email' => $email,
            'password' => $hashedPassword,
            'avatar' => null,
            'address' => $address,
            'phone' => $phone,
            'role' => 'user',
            'profile_completed' => 0,
        ];

        $query = "INSERT INTO accounts (username, full_name, email, password, avatar, address, phone, role, profile_completed) 
                  VALUES (:username, :full_name, :email, :password, :avatar, :address, :phone, :role, :profile_completed)";
        
        $stmt = $this->conn->prepare($query);
        
        try {
            $stmt->execute($userData);
            $newUserId = (int)$this->conn->lastInsertId();
            $createdUser = $this->userModel->getUserById($newUserId);
            if ($createdUser) {
                unset($createdUser['password']);
            }
            $token = createAuthToken($this->conn, $newUserId);
            sendJsonResponse([
                'success' => true,
                'message' => 'Đăng ký tài khoản hội viên thành công!',
                'token' => $token,
                'user' => $createdUser,
            ], 201);
        } catch (PDOException $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lỗi khi đăng ký: ' . $e->getMessage()
            ], 500);
        }
    }
}

$registerController = new RegisterController();
$registerController->register();
