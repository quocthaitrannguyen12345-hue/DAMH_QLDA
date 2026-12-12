<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/UserModel.php');

enableCORS();

class UserController {
    private $userModel;
    private $conn;
    //vÃ¬ Ä‘ang lÃ m demo nÃªn hÃ£y lÃ m Ä‘Æ°á»ng dáº«n táº¡m thá»i nÃªn váº«n chÆ°a dÃ¹ng biáº¿n mÃ´i trÆ°á»ng Ä‘á»ƒ lÆ°u trá»¯, sau nÃ y sáº½ chá»‰nh sá»­a láº¡i
    private $uploadDir = 'D:/Website_Gym/frontend/public/uploads/avatars/';

    public function __construct() {
        $database = new Database();
        $this->conn = $database->connect();
        $this->userModel = new UserModel($this->conn);
        
        // Táº¡o folder avatars náº¿u khÃ´ng tá»“n táº¡i
        if (!is_dir($this->uploadDir)) {
            mkdir($this->uploadDir, 0755, true);
        }
    }

    // Router chÃ­nh - xá»­ lÃ½ cÃ¡c action
    public function handleRequest() {
        // Láº¥y action tá»« $_POST, $_GET, hoáº·c JSON body
        $action = $_POST['action'] ?? $_GET['action'] ?? null;
        
        // Náº¿u khÃ´ng tÃ¬m tháº¥y, kiá»ƒm tra trong JSON body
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

        // Kiá»ƒm tra authorization header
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
        unset($user['password']); // KhÃ´ng gá»­i password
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

        // Kiá»ƒm tra authorization header
        $authHeader = $this->extractBearerTokenHeader();
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        // Láº¥y danh sÃ¡ch táº¥t cáº£ users (khÃ´ng bao gá»“m password)
        $query = "SELECT id, username, email, avatar, address, phone, role, created_at FROM accounts ORDER BY created_at DESC";
        $stmt = $this->conn->prepare($query);
        
        try {
            $stmt->execute();
            $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // ThÃªm avatarUrl náº¿u cÃ³ avatar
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
                'message' => 'Lá»—i khi láº¥y danh sÃ¡ch users: ' . $e->getMessage()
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
        
        // Kiá»ƒm tra authorization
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

        // Láº¥y user hiá»‡n táº¡i
        $user = $this->userModel->getUserById($userId);
        if (!$user) {
            sendJsonResponse(['success' => false, 'message' => 'User not found'], 404);
        }

        // Náº¿u muá»‘n Ä‘á»•i username
        if ($username !== null && $username !== $user['username']) {
            // Kiá»ƒm tra Ä‘á»™ dÃ i
            if (mb_strlen($username, 'UTF-8') < 3 || mb_strlen($username, 'UTF-8') > 50) {
                sendJsonResponse(['success' => false, 'message' => 'TÃªn ngÆ°á»i dÃ¹ng pháº£i tá»« 3 Ä‘áº¿n 50 kÃ½ tá»±'], 400);
            }

            // Kiá»ƒm tra username Ä‘Ã£ tá»“n táº¡i
            if ($this->userModel->findByUsername($username)) {
                sendJsonResponse(['success' => false, 'message' => 'TÃªn ngÆ°á»i dÃ¹ng Ä‘Ã£ tá»“n táº¡i'], 400);
            }
        }

        // Náº¿u muá»‘n Ä‘á»•i máº­t kháº©u
        if ($newPassword !== null) {
            // Kiá»ƒm tra current password Ä‘Æ°á»£c nháº­p
            if (!$currentPassword) {
                sendJsonResponse(['success' => false, 'message' => 'Vui lÃ²ng nháº­p máº­t kháº©u hiá»‡n táº¡i'], 400);
            }

            // Kiá»ƒm tra current password Ä‘Ãºng
            if (!password_verify($currentPassword, $user['password'])) {
                sendJsonResponse(['success' => false, 'message' => 'Máº­t kháº©u hiá»‡n táº¡i khÃ´ng Ä‘Ãºng'], 401);
            }

            // Kiá»ƒm tra máº­t kháº©u má»›i
            if (strlen($newPassword) < 6) {
                sendJsonResponse(['success' => false, 'message' => 'Máº­t kháº©u má»›i pháº£i cÃ³ Ã­t nháº¥t 6 kÃ½ tá»±'], 400);
            }

            // Kiá»ƒm tra confirm password
            if ($newPassword !== $confirmPassword) {
                sendJsonResponse(['success' => false, 'message' => 'Máº­t kháº©u xÃ¡c nháº­n khÃ´ng trÃ¹ng khá»›p'], 400);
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

        // Náº¿u khÃ´ng cÃ³ gÃ¬ thay Ä‘á»•i
        if (empty($setClauses)) {
            sendJsonResponse(['success' => false, 'message' => 'KhÃ´ng cÃ³ thay Ä‘á»•i'], 400);
        }

        // Execute update
        $query = "UPDATE accounts SET " . implode(", ", $setClauses) . " WHERE id = :id";
        $stmt = $this->conn->prepare($query);

        try {
            $stmt->execute($updateData);

            // Láº¥y user updated
            $updatedUser = $this->userModel->getUserById($userId);
            unset($updatedUser['password']);

            sendJsonResponse([
                'success' => true,
                'message' => 'Cáº­p nháº­t thÃ´ng tin thÃ nh cÃ´ng',
                'user' => $updatedUser
            ], 200);
        } catch(PDOException $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lá»—i khi cáº­p nháº­t: ' . $e->getMessage()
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

        // Kiá»ƒm tra authorization header
        $authHeader = $this->extractBearerTokenHeader();
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        // Kiá»ƒm tra file upload
        if (!isset($_FILES['avatar'])) {
            sendJsonResponse(['success' => false, 'message' => 'No file uploaded'], 400);
        }

        $file = $_FILES['avatar'];
        $userId = $_POST['userId'] ?? null;

        if (!$userId) {
            sendJsonResponse(['success' => false, 'message' => 'User ID not provided'], 400);
        }

        // Kiá»ƒm tra lá»—i upload
        if ($file['error'] !== UPLOAD_ERR_OK) {
            sendJsonResponse(['success' => false, 'message' => 'File upload error'], 400);
        }

        // Kiá»ƒm tra kÃ­ch thÆ°á»›c file (max 5MB)
        $maxSize = 5 * 1024 * 1024;
        if ($file['size'] > $maxSize) {
            sendJsonResponse(['success' => false, 'message' => 'File size exceeds 5MB'], 400);
        }

        // Kiá»ƒm tra loáº¡i file
        $allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);

        if (!in_array($mimeType, $allowedMimes)) {
            sendJsonResponse(['success' => false, 'message' => 'Invalid file type. Only JPEG, PNG, GIF, WebP allowed'], 400);
        }

        // Táº¡o filename duy nháº¥t
        $ext = \pathinfo($file['name'], PATHINFO_EXTENSION);
        $filename = 'avatar_' . $userId . '_' . time() . '.' . $ext;
        $filePath = $this->uploadDir . $filename;

        error_log("Upload attempt - uploadDir: " . $this->uploadDir);
        error_log("Upload attempt - filePath: " . $filePath);
        error_log("Upload attempt - uploadDir exists: " . (is_dir($this->uploadDir) ? 'yes' : 'no'));

        // XÃ³a avatar cÅ© náº¿u cÃ³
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
            // XÃ³a file náº¿u update database tháº¥t báº¡i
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

        // Kiá»ƒm tra authorization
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
        if (!in_array($newRole, ['admin', 'user'])) {
            sendJsonResponse(['success' => false, 'message' => 'Invalid role value'], 400);
        }

        // Láº¥y user Ä‘á»ƒ update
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

            // Láº¥y user updated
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
     * HELPER METHODS
     * ==============================================
     */

    // XÃ³a avatar cÅ©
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

    // Láº¥y avatar URL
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

// Xá»­ lÃ½ request
$userController = new UserController();
$userController->handleRequest();
?>

