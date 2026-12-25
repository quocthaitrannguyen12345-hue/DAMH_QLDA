<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/UserModel.php');

enableCORS();

class UserController {
    private $userModel;
    private $conn;
    //vì đang làm demo nên hãy làm đường dẫn tạm thời nên vẫn chưa dùng biến môi trường để lưu trữ, sau này sẽ chỉnh sửa lại
    private $uploadDir = 'D:/Website_Gym/frontend/public/uploads/avatars/';

    public function __construct() {
        $database = new Database();
        $this->conn = $database->connect();
        $this->userModel = new UserModel($this->conn);
        
        // Tạo folder avatars nếu không tồn tại
        if (!is_dir($this->uploadDir)) {
            mkdir($this->uploadDir, 0755, true);
        }
    }

    // Router chính - xử lý các action
    public function handleRequest() {
        // Lấy action từ $_POST, $_GET, hoặc JSON body
        $action = $_POST['action'] ?? $_GET['action'] ?? null;
        
        // Nếu không tìm thấy, kiểm tra trong JSON body
        if (!$action) {
            $input = getJsonInput();
            $action = $input['action'] ?? null;
        }

        switch ($action) {
            case 'update':
                return $this->updateUserInfo();
            case 'uploadAvatar':
                return $this->uploadAvatar();
            case 'getUser':
                return $this->getUser();
            case 'getAllUsers':
                return $this->getAllUsers();
            case 'updateRole':
                return $this->updateRole();
            // QW-55: quản lý huấn luyện viên (tài khoản role = teacher)
            case 'getTrainers':
                return $this->getTrainers();
            case 'createTrainer':
                return $this->createTrainer();
            case 'updateTrainer':
                return $this->updateTrainer();
            default:
                sendJsonResponse(['success' => false, 'message' => 'Action not found'], 404);
        }
    }

    private function extractBearerTokenHeader() {
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        return $headers['Authorization']
            ?? $headers['authorization']
            ?? $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? null;
    }

    /**
     * ==============================================
     * GET USER DATA
     * ==============================================
     */
    private function getUser() {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiểm tra authorization header
        $authHeader = $this->extractBearerTokenHeader();
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $userId = $_GET['userId'] ?? null;
        if (!$userId) {
            sendJsonResponse(['success' => false, 'message' => 'User ID not provided'], 400);
        }

        $user = $this->userModel->getUserById($userId);
        if (!$user) {
            sendJsonResponse(['success' => false, 'message' => 'User not found'], 404);
        }

        error_log("User from model: " . json_encode($user)); // Debug log
        unset($user['password']); // Không gửi password
        sendJsonResponse([
            'success' => true,
            'user' => $user
        ], 200);
    }

    /**
     * ==============================================
     * GET ALL USERS (FOR ADMIN)
     * ==============================================
     */
    private function getAllUsers() {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiểm tra authorization header
        $authHeader = $this->extractBearerTokenHeader();
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        // Lấy danh sách tất cả users (không bao gồm password)
        $query = "SELECT id, username, full_name, email, avatar, address, phone, role, created_at FROM accounts ORDER BY created_at DESC";
        $stmt = $this->conn->prepare($query);
        
        try {
            $stmt->execute();
            $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Thêm avatarUrl nếu có avatar
            foreach ($users as &$user) {
                if ($user['avatar']) {
                    $user['avatarUrl'] = '/uploads/avatars/' . $user['avatar'];
                } else {
                    $user['avatarUrl'] = '/images/error/user.png';
                }
            }

            sendJsonResponse([
                'success' => true,
                'users' => $users
            ], 200);
        } catch(PDOException $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lỗi khi lấy danh sách users: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * UPDATE USER INFO
     * ==============================================
     */
    private function updateUserInfo() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $input = getJsonInput();
        
        // Kiểm tra authorization
        $authHeader = $this->extractBearerTokenHeader();
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $userId = $input['userId'] ?? null;
        $username = isset($input['username']) ? trim($input['username']) : null;
        $fullName = array_key_exists('fullName', $input) ? trim((string)$input['fullName']) : null;
        $address = isset($input['address']) ? trim($input['address']) : null;
        $phone = isset($input['phone']) ? trim($input['phone']) : null;
        $height = array_key_exists('height', $input) ? ($input['height'] !== '' && $input['height'] !== null ? (float)$input['height'] : null) : false;
        $weight = array_key_exists('weight', $input) ? ($input['weight'] !== '' && $input['weight'] !== null ? (float)$input['weight'] : null) : false;
        $gender = array_key_exists('gender', $input) ? trim((string)$input['gender']) : false;
        $experienceLevel = array_key_exists('experienceLevel', $input) ? trim((string)$input['experienceLevel']) : false;
        $fitnessGoal = array_key_exists('fitnessGoal', $input) ? trim((string)$input['fitnessGoal']) : false;
        $profileCompleted = array_key_exists('profileCompleted', $input) ? (int)$input['profileCompleted'] : false;
        $currentPassword = isset($input['currentPassword']) ? trim($input['currentPassword']) : null;
        $newPassword = isset($input['newPassword']) ? trim($input['newPassword']) : null;
        $confirmPassword = isset($input['confirmPassword']) ? trim($input['confirmPassword']) : null;

        if (!$userId) {
            sendJsonResponse(['success' => false, 'message' => 'User ID not provided'], 400);
        }

        // Lấy user hiện tại
        $user = $this->userModel->getUserById($userId);
        if (!$user) {
            sendJsonResponse(['success' => false, 'message' => 'User not found'], 404);
        }

        // Nếu muốn đổi username
        if ($username !== null && $username !== $user['username']) {
            // Kiểm tra độ dài
            if (mb_strlen($username, 'UTF-8') < 3 || mb_strlen($username, 'UTF-8') > 50) {
                sendJsonResponse(['success' => false, 'message' => 'Tên người dùng phải từ 3 đến 50 ký tự'], 400);
            }

            // Kiểm tra username đã tồn tại
            if ($this->userModel->findByUsername($username)) {
                sendJsonResponse(['success' => false, 'message' => 'Tên người dùng đã tồn tại'], 400);
            }
        }

        // Nếu muốn đổi mật khẩu
        if ($newPassword !== null) {
            // Kiểm tra current password được nhập
            if (!$currentPassword) {
                sendJsonResponse(['success' => false, 'message' => 'Vui lòng nhập mật khẩu hiện tại'], 400);
            }

            // Kiểm tra current password đúng
            if (!password_verify($currentPassword, $user['password'])) {
                sendJsonResponse(['success' => false, 'message' => 'Mật khẩu hiện tại không đúng'], 401);
            }

            // Kiểm tra mật khẩu mới
            if (strlen($newPassword) < 6) {
                sendJsonResponse(['success' => false, 'message' => 'Mật khẩu mới phải có ít nhất 6 ký tự'], 400);
            }

            // Kiểm tra confirm password
            if ($newPassword !== $confirmPassword) {
                sendJsonResponse(['success' => false, 'message' => 'Mật khẩu xác nhận không trùng khớp'], 400);
            }
        }

        // Prepare update query
        $updateData = [':id' => $userId];
        $setClauses = [];

        if ($username !== null && $username !== $user['username']) {
            $setClauses[] = 'username = :username';
            $updateData[':username'] = $username;
        }

        if ($address !== null) {
            $setClauses[] = 'address = :address';
            $updateData[':address'] = $address;
        }

        if ($phone !== null) {
            $setClauses[] = 'phone = :phone';
            $updateData[':phone'] = $phone;
        }

        if ($fullName !== null) {
            $setClauses[] = 'full_name = :full_name';
            $updateData[':full_name'] = $fullName !== '' ? $fullName : null;
        }

        if ($height !== false) {
            $setClauses[] = 'height = :height';
            $updateData[':height'] = $height;
        }

        if ($weight !== false) {
            $setClauses[] = 'weight = :weight';
            $updateData[':weight'] = $weight;
        }

        if ($gender !== false) {
            $setClauses[] = 'gender = :gender';
            $updateData[':gender'] = $gender !== '' ? $gender : null;
        }

        if ($experienceLevel !== false) {
            $setClauses[] = 'experience_level = :experience_level';
            $updateData[':experience_level'] = $experienceLevel !== '' ? $experienceLevel : null;
        }

        if ($fitnessGoal !== false) {
            $setClauses[] = 'fitness_goal = :fitness_goal';
            $updateData[':fitness_goal'] = $fitnessGoal !== '' ? $fitnessGoal : null;
        }

        if ($profileCompleted !== false) {
            $setClauses[] = 'profile_completed = :profile_completed';
            $updateData[':profile_completed'] = $profileCompleted;
        }

        if ($newPassword !== null) {
            $setClauses[] = 'password = :password';
            $updateData[':password'] = password_hash($newPassword, PASSWORD_DEFAULT);
        }

        // Nếu không có gì thay đổi
        if (empty($setClauses)) {
            sendJsonResponse(['success' => false, 'message' => 'Không có thay đổi'], 400);
        }

        // Execute update
        $query = "UPDATE accounts SET " . implode(", ", $setClauses) . " WHERE id = :id";
        $stmt = $this->conn->prepare($query);

        try {
            $stmt->execute($updateData);

            // Lấy user updated
            $updatedUser = $this->userModel->getUserById($userId);
            unset($updatedUser['password']);

            sendJsonResponse([
                'success' => true,
                'message' => 'Cập nhật thông tin thành công',
                'user' => $updatedUser
            ], 200);
        } catch(PDOException $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lỗi khi cập nhật: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * UPLOAD AVATAR
     * ==============================================
     */
    private function uploadAvatar() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiểm tra authorization header
        $authHeader = $this->extractBearerTokenHeader();
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        // Kiểm tra file upload
        if (!isset($_FILES['avatar'])) {
            sendJsonResponse(['success' => false, 'message' => 'No file uploaded'], 400);
        }

        $file = $_FILES['avatar'];
        $userId = $_POST['userId'] ?? null;

        if (!$userId) {
            sendJsonResponse(['success' => false, 'message' => 'User ID not provided'], 400);
        }

        // Kiểm tra lỗi upload
        if ($file['error'] !== UPLOAD_ERR_OK) {
            sendJsonResponse(['success' => false, 'message' => 'File upload error'], 400);
        }

        // Kiểm tra kích thước file (max 5MB)
        $maxSize = 5 * 1024 * 1024;
        if ($file['size'] > $maxSize) {
            sendJsonResponse(['success' => false, 'message' => 'File size exceeds 5MB'], 400);
        }

        // Kiểm tra loại file
        $allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);

        if (!in_array($mimeType, $allowedMimes)) {
            sendJsonResponse(['success' => false, 'message' => 'Invalid file type. Only JPEG, PNG, GIF, WebP allowed'], 400);
        }

        // Tạo filename duy nhất
        $ext = \pathinfo($file['name'], PATHINFO_EXTENSION);
        $filename = 'avatar_' . $userId . '_' . time() . '.' . $ext;
        $filePath = $this->uploadDir . $filename;

        error_log("Upload attempt - uploadDir: " . $this->uploadDir);
        error_log("Upload attempt - filePath: " . $filePath);
        error_log("Upload attempt - uploadDir exists: " . (is_dir($this->uploadDir) ? 'yes' : 'no'));

        // Xóa avatar cũ nếu có
        $this->deleteOldAvatar($userId);

        // Move file
        if (!move_uploaded_file($file['tmp_name'], $filePath)) {
            error_log("Move failed! tmp_name: " . $file['tmp_name'] . ", filePath: " . $filePath);
            sendJsonResponse(['success' => false, 'message' => 'Failed to save file'], 500);
        }

        error_log("File moved successfully to: " . $filePath);

        // Update database
        $query = "UPDATE accounts SET avatar = :avatar WHERE id = :id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(':avatar', $filename);
        $stmt->bindParam(':id', $userId, PDO::PARAM_INT);

        try {
            $stmt->execute();
            sendJsonResponse([
                'success' => true,
                'message' => 'Avatar uploaded successfully',
                'avatar' => $filename,
                'avatarUrl' => '/uploads/avatars/' . $filename
            ], 200);
        } catch(PDOException $e) {
            // Xóa file nếu update database thất bại
            unlink($filePath);
            sendJsonResponse([
                'success' => false,
                'message' => 'Failed to update database: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * UPDATE USER ROLE (ADMIN ONLY)
     * ==============================================
     */
    private function updateRole() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $input = getJsonInput();

        // Kiểm tra authorization
        $authHeader = $this->extractBearerTokenHeader();
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $userId = $input['userId'] ?? null;
        $newRole = isset($input['newRole']) ? trim($input['newRole']) : null;

        if (!$userId || !$newRole) {
            sendJsonResponse(['success' => false, 'message' => 'User ID and new role are required'], 400);
        }

        // Validate role value
        // QW-55: thêm vai trò huấn luyện viên (teacher)
        if (!in_array($newRole, ['admin', 'user', 'teacher'], true)) {
            sendJsonResponse(['success' => false, 'message' => 'Invalid role value'], 400);
        }

        // Lấy user để update
        $user = $this->userModel->getUserById($userId);
        if (!$user) {
            sendJsonResponse(['success' => false, 'message' => 'User not found'], 404);
        }

        // Prevent self role change
        if ($user['role'] === $newRole) {
            sendJsonResponse(['success' => false, 'message' => 'User role is already ' . $newRole], 400);
        }

        // Update role in database
        $query = "UPDATE accounts SET role = :role WHERE id = :id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(':role', $newRole);
        $stmt->bindParam(':id', $userId, PDO::PARAM_INT);

        try {
            $stmt->execute();

            // Lấy user updated
            $updatedUser = $this->userModel->getUserById($userId);
            unset($updatedUser['password']);

            sendJsonResponse([
                'success' => true,
                'message' => 'Role updated successfully',
                'user' => $updatedUser
            ], 200);
        } catch(PDOException $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Error updating role: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * QW-55: QUẢN LÝ HUẤN LUYỆN VIÊN
     * HLV là tài khoản trong bảng accounts có role = 'teacher' (theo thiết kế ERD đã chốt 13/12).
     * "Ẩn" HLV = đổi role về 'user' bằng action updateRole (không xóa tài khoản, lịch lớp cũ giữ tên HLV).
     * ==============================================
     */

    // Danh sách HLV đang hoạt động (dùng cho trang Quản lý HLV và ô chọn HLV khi xếp lịch)
    private function getTrainers() {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Có email, số điện thoại của HLV nên yêu cầu header Authorization như các API quản trị khác
        $authHeader = $this->extractBearerTokenHeader();
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $query = "SELECT id, username, full_name, email, phone, avatar, created_at
                  FROM accounts WHERE role = 'teacher'
                  ORDER BY COALESCE(full_name, username) ASC";
        $stmt = $this->conn->prepare($query);
        $stmt->execute();
        $trainers = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($trainers as &$t) {
            // Tên hiển thị dùng khi xếp lịch lớp (cột class_schedules.trainer_name)
            $t['display_name'] = ($t['full_name'] !== null && trim($t['full_name']) !== '') ? $t['full_name'] : $t['username'];
            $t['avatarUrl'] = $t['avatar'] ? '/uploads/avatars/' . $t['avatar'] : '/images/error/user.png';
        }
        unset($t);

        sendJsonResponse(['success' => true, 'trainers' => $trainers], 200);
    }

    // Admin tạo tài khoản HLV mới (role = teacher)
    private function createTrainer() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $authHeader = $this->extractBearerTokenHeader();
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $input = getJsonInput();
        $fullName = mb_substr(trim((string)($input['fullName'] ?? '')), 0, 150);
        $username = mb_substr(trim((string)($input['username'] ?? '')), 0, 50);
        $email = trim((string)($input['email'] ?? ''));
        $phone = mb_substr(trim((string)($input['phone'] ?? '')), 0, 20);
        $password = trim((string)($input['password'] ?? ''));

        if ($fullName === '' || $username === '' || $email === '' || $password === '') {
            sendJsonResponse(['success' => false, 'message' => 'Vui lòng nhập họ tên, tên đăng nhập, email và mật khẩu ban đầu'], 400);
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJsonResponse(['success' => false, 'message' => 'Địa chỉ Email không hợp lệ'], 400);
        }
        if (strlen($password) < 6) {
            sendJsonResponse(['success' => false, 'message' => 'Mật khẩu ban đầu phải có ít nhất 6 ký tự'], 400);
        }
        if ($this->userModel->findByEmail($email)) {
            sendJsonResponse(['success' => false, 'message' => 'Email này đã được đăng ký'], 400);
        }
        if ($this->userModel->findByUsername($username)) {
            sendJsonResponse(['success' => false, 'message' => 'Tên đăng nhập đã tồn tại'], 400);
        }

        $query = "INSERT INTO accounts (username, full_name, email, password, phone, role, profile_completed)
                  VALUES (:username, :full_name, :email, :password, :phone, 'teacher', 1)";
        $stmt = $this->conn->prepare($query);
        try {
            $stmt->execute([
                ':username' => $username,
                ':full_name' => $fullName,
                ':email' => $email,
                ':password' => password_hash($password, PASSWORD_DEFAULT),
                ':phone' => $phone !== '' ? $phone : null,
            ]);
            sendJsonResponse([
                'success' => true,
                'message' => 'Đã tạo tài khoản HLV ' . $fullName,
                'trainerId' => (int)$this->conn->lastInsertId(),
            ], 201);
        } catch (PDOException $e) {
            sendJsonResponse(['success' => false, 'message' => 'Lỗi khi tạo HLV: ' . $e->getMessage()], 500);
        }
    }

    // Admin sửa thông tin HLV: họ tên, email, số điện thoại
    private function updateTrainer() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $authHeader = $this->extractBearerTokenHeader();
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $input = getJsonInput();
        $id = isset($input['id']) ? (int)$input['id'] : 0;
        $fullName = mb_substr(trim((string)($input['fullName'] ?? '')), 0, 150);
        $email = trim((string)($input['email'] ?? ''));
        $phone = mb_substr(trim((string)($input['phone'] ?? '')), 0, 20);

        if ($id <= 0 || $fullName === '' || $email === '') {
            sendJsonResponse(['success' => false, 'message' => 'Vui lòng nhập họ tên và email'], 400);
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJsonResponse(['success' => false, 'message' => 'Địa chỉ Email không hợp lệ'], 400);
        }

        $trainer = $this->userModel->getUserById($id);
        if (!$trainer || $trainer['role'] !== 'teacher') {
            sendJsonResponse(['success' => false, 'message' => 'Không tìm thấy huấn luyện viên'], 404);
        }
        $sameEmail = $this->userModel->findByEmail($email);
        if ($sameEmail && (int)$sameEmail['id'] !== $id) {
            sendJsonResponse(['success' => false, 'message' => 'Email này đã được tài khoản khác sử dụng'], 400);
        }

        $oldName = ($trainer['full_name'] !== null && trim($trainer['full_name']) !== '') ? $trainer['full_name'] : $trainer['username'];

        $query = "UPDATE accounts SET full_name = :full_name, email = :email, phone = :phone WHERE id = :id AND role = 'teacher'";
        $stmt = $this->conn->prepare($query);
        try {
            $this->conn->beginTransaction();
            $stmt->execute([
                ':full_name' => $fullName,
                ':email' => $email,
                ':phone' => $phone !== '' ? $phone : null,
                ':id' => $id,
            ]);
            // Đổi tên HLV thì cập nhật luôn tên trong lịch lớp đã xếp (class_schedules lưu tên dạng chữ)
            $renamed = 0;
            if (mb_strtolower(trim($oldName)) !== mb_strtolower(trim($fullName))) {
                $sync = $this->conn->prepare(
                    "UPDATE class_schedules SET trainer_name = :new_name
                     WHERE LOWER(TRIM(trainer_name)) = LOWER(TRIM(:old_name))"
                );
                $sync->execute([':new_name' => $fullName, ':old_name' => $oldName]);
                $renamed = $sync->rowCount();
            }
            $this->conn->commit();
            $message = 'Đã cập nhật thông tin HLV ' . $fullName;
            if ($renamed > 0) {
                $message .= ' (đổi tên trong ' . $renamed . ' buổi đã xếp lịch)';
            }
            sendJsonResponse(['success' => true, 'message' => $message], 200);
        } catch (PDOException $e) {
            if ($this->conn->inTransaction()) {
                $this->conn->rollBack();
            }
            sendJsonResponse(['success' => false, 'message' => 'Lỗi khi cập nhật HLV: ' . $e->getMessage()], 500);
        }
    }

    /**
     * ==============================================
     * HELPER METHODS
     * ==============================================
     */

    // Xóa avatar cũ
    private function deleteOldAvatar($userId) {
        $query = "SELECT avatar FROM accounts WHERE id = :id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(':id', $userId, PDO::PARAM_INT);
        $stmt->execute();
        $result = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($result && $result['avatar']) {
            $oldFile = $this->uploadDir . $result['avatar'];
            if (file_exists($oldFile)) {
                unlink($oldFile);
            }
        }
    }

    // Lấy avatar URL
    public function getAvatarUrl($userId) {
        $query = "SELECT avatar FROM accounts WHERE id = :id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(':id', $userId, PDO::PARAM_INT);
        $stmt->execute();
        $result = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($result && $result['avatar']) {
            return '/uploads/avatars/' . $result['avatar'];
        }
        return null;
    }
}

// Xử lý request
$userController = new UserController();
$userController->handleRequest();
?>
