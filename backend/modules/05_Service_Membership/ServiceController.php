<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Origin, Content-Type, Accept, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once __DIR__ . '/../../config/cors.php';
require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/auth.php';
require_once __DIR__ . '/ServiceModel.php';

enableCORS();

use Models\ServiceModel;

$action = $_GET['action'] ?? '';

try {
    $database = new Database();
    $pdo      = $database->connect();
    $serviceModel = new ServiceModel($pdo);

    switch ($action) {
        case 'getPackages':
            getPackages();
            break;
        case 'createPackage':
            requireRole($pdo, ['admin']);
            createPackage();
            break;
        case 'updatePackage':
            requireRole($pdo, ['admin']);
            updatePackage();
            break;
        case 'deletePackage':
            requireRole($pdo, ['admin']);
            deletePackage();
            break;
        case 'togglePackage':
            requireRole($pdo, ['admin']);
            togglePackage();
            break;
        case 'getUserService':
            getUserService();
            break;
        case 'createActive':
            createActive();
            break;
        case 'getAll':
            requireRole($pdo, ['admin']);
            getAll();
            break;
        case 'updateService':
            requireRole($pdo, ['admin']);
            updateService();
            break;
        case 'getUsersWithoutService':
            requireRole($pdo, ['admin']);
            getUsersWithoutService();
            break;
        case 'deleteService':
            requireRole($pdo, ['admin']);
            deleteService();
            break;
        case 'getPaymentHistory':
            requireRole($pdo, ['admin']);
            getPaymentHistory();
            break;
        case 'getUsageStats':
            requireRole($pdo, ['admin']);
            getUsageStats();
            break;
        case 'expireOverdue':
            requireRole($pdo, ['admin']);
            expireOverdue();
            break;
        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid action']);
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}

// ─── Handlers ──────────────────────────────────────────────

function getPackages() {
    global $serviceModel;
    // QW-49: activeOnly=1 → chỉ gói đang hiển thị (trang Gói hội viên của khách)
    $activeOnly = isset($_GET['activeOnly']) && $_GET['activeOnly'] === '1';
    $packages = $serviceModel->getPackages($activeOnly);
    echo json_encode(['success' => true, 'packages' => $packages]);
}

// QW-49: đọc số buổi của gói (1–999, 999 = không giới hạn). Trả về [ok, value|null, message]
function parsePackageSessions(array $data, bool $required) {
    if (!array_key_exists('sessions', $data) || $data['sessions'] === '' || $data['sessions'] === null) {
        return $required ? [true, 12, ''] : [true, null, ''];
    }
    $raw = $data['sessions'];
    if (!is_numeric($raw) || (int)$raw < 1 || (int)$raw > 999 || (float)$raw != (int)$raw) {
        return [false, null, 'Số buổi phải là số nguyên từ 1 đến 999 (999 = không giới hạn)'];
    }
    return [true, (int)$raw, ''];
}

function createPackage() {
    global $serviceModel;
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
        return;
    }

    $data = json_decode(file_get_contents("php://input"), true) ?? [];
    $name = isset($data['name']) ? trim((string)$data['name']) : '';
    $priceRaw = $data['price'] ?? null;
    $durationRaw = $data['duration_days'] ?? ($data['durationDays'] ?? null);

    if ($name === '' || mb_strlen($name) > 100) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Tên gói tập không hợp lệ (1–100 ký tự)']);
        return;
    }

    if ($priceRaw === null || !is_numeric($priceRaw) || (float)$priceRaw < 0) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Giá gói tập phải là số không âm']);
        return;
    }

    if ($durationRaw === null || !is_numeric($durationRaw) || (int)$durationRaw < 1) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thời hạn gói tập (duration_days) phải từ 1 ngày trở lên']);
        return;
    }

    [$sessionsOk, $sessions, $sessionsMsg] = parsePackageSessions($data, true);
    if (!$sessionsOk) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => $sessionsMsg]);
        return;
    }

    [$ok, $message, $package] = $serviceModel->createPackage($name, (float)$priceRaw, (int)$durationRaw, $sessions);
    if (!$ok) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => $message]);
        return;
    }

    echo json_encode([
        'success' => true,
        'message' => $message,
        'packageId' => (int)$package['id'],
        'package' => $package,
    ]);
}

function updatePackage() {
    global $serviceModel;
    if (!in_array($_SERVER['REQUEST_METHOD'], ['POST', 'PUT'], true)) {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
        return;
    }

    $data = json_decode(file_get_contents("php://input"), true) ?? [];
    $id = isset($data['id']) ? (int)$data['id'] : (isset($data['packageId']) ? (int)$data['packageId'] : 0);
    $name = isset($data['name']) ? trim((string)$data['name']) : '';
    $priceRaw = $data['price'] ?? null;
    $durationRaw = $data['duration_days'] ?? ($data['durationDays'] ?? null);

    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thiếu id gói tập']);
        return;
    }

    if ($name === '' || mb_strlen($name) > 100) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Tên gói tập không hợp lệ (1–100 ký tự)']);
        return;
    }

    if ($priceRaw === null || !is_numeric($priceRaw) || (float)$priceRaw < 0) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Giá gói tập phải là số không âm']);
        return;
    }

    if ($durationRaw === null || !is_numeric($durationRaw) || (int)$durationRaw < 1) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thời hạn gói tập (duration_days) phải từ 1 ngày trở lên']);
        return;
    }

    [$sessionsOk, $sessions, $sessionsMsg] = parsePackageSessions($data, false);
    if (!$sessionsOk) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => $sessionsMsg]);
        return;
    }

    [$ok, $message, $package] = $serviceModel->updatePackage($id, $name, (float)$priceRaw, (int)$durationRaw, $sessions);
    if (!$ok) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => $message]);
        return;
    }

    echo json_encode([
        'success' => true,
        'message' => $message,
        'package' => $package,
    ]);
}

function deletePackage() {
    global $serviceModel;
    if (!in_array($_SERVER['REQUEST_METHOD'], ['POST', 'DELETE'], true)) {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
        return;
    }

    $data = json_decode(file_get_contents("php://input"), true) ?? [];
    $id = isset($data['id'])
        ? (int)$data['id']
        : (isset($data['packageId']) ? (int)$data['packageId'] : (isset($_GET['id']) ? (int)$_GET['id'] : 0));

    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thiếu id gói tập']);
        return;
    }

    [$ok, $message] = $serviceModel->deletePackage($id);
    if (!$ok) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => $message]);
        return;
    }

    echo json_encode(['success' => true, 'message' => $message]);
}

// QW-49: ẩn / hiện gói tập. Body: { "id": 4, "is_active": 0 }
function togglePackage() {
    global $serviceModel;
    if (!in_array($_SERVER['REQUEST_METHOD'], ['POST', 'PUT'], true)) {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
        return;
    }

    $data = json_decode(file_get_contents("php://input"), true) ?? [];
    $id = isset($data['id']) ? (int)$data['id'] : (isset($data['packageId']) ? (int)$data['packageId'] : 0);
    if ($id <= 0 || !array_key_exists('is_active', $data)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thiếu id gói tập hoặc trạng thái is_active']);
        return;
    }

    $active = filter_var($data['is_active'], FILTER_VALIDATE_BOOLEAN);
    [$ok, $message, $package] = $serviceModel->setPackageActive($id, $active);
    if (!$ok) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => $message]);
        return;
    }

    echo json_encode(['success' => true, 'message' => $message, 'package' => $package]);
}

function getUserService() {
    global $serviceModel;
    $userId = isset($_GET['userId']) ? (int)$_GET['userId'] : 0;
    if (!$userId) {
        echo json_encode(['success' => false, 'message' => 'Thiếu userId']);
        return;
    }
    $service = $serviceModel->getUserService($userId);
    $latestService = $serviceModel->getLatestUserService($userId);
    echo json_encode([
        'success' => true,
        'service' => $service,
        'latestService' => $latestService,
    ]);
}

function createActive() {
    global $serviceModel;
    $data      = json_decode(file_get_contents("php://input"), true) ?? [];
    $userId    = isset($data['userId'])    ? (int)$data['userId']    : 0;
    $packageId = isset($data['packageId']) ? (int)$data['packageId'] : 0;
    $source    = isset($data['source']) ? trim((string)$data['source']) : 'user_purchase';
    $adminId   = isset($data['adminId']) ? (int)$data['adminId'] : null;
    $amount    = isset($data['amount']) ? (float)$data['amount'] : null;
    $paymentMethod = isset($data['paymentMethod']) ? trim((string)$data['paymentMethod']) : 'momo';
    $note = isset($data['note']) ? trim((string)$data['note']) : null;

    if (!$userId || !$packageId) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thiếu userId hoặc packageId']);
        return;
    }

    if (!in_array($source, ['user_purchase', 'admin_grant', 'counter_payment'], true)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Nguồn giao dịch không hợp lệ']);
        return;
    }

    // Lấy duration_days từ DB
    $packages = $serviceModel->getPackages();
    $package  = null;
    foreach ($packages as $p) {
        if ((int)$p['id'] === $packageId) { $package = $p; break; }
    }
    if (!$package) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Gói dịch vụ không tồn tại']);
        return;
    }

    $newId = $serviceModel->createActive(
        $userId,
        $packageId,
        (int)$package['duration_days'],
        $source,
        $adminId,
        $amount,
        $paymentMethod,
        $note
    );
    echo json_encode([
        'success' => (bool)$newId,
        'userServiceId' => $newId ? (int)$newId : null,
        'service' => $newId ? $serviceModel->getUserService($userId) : null,
    ]);
}

function getUsersWithoutService() {
    global $serviceModel;
    $users = $serviceModel->getUsersWithoutService();
    echo json_encode(['success' => true, 'users' => $users]);
}

function deleteService() {
    global $serviceModel;
    $data   = json_decode(file_get_contents('php://input'), true) ?? [];
    $userId = isset($data['userId']) ? (int)$data['userId'] : 0;
    $adminId = isset($data['adminId']) ? (int)$data['adminId'] : null;
    $note = isset($data['note']) ? trim((string)$data['note']) : null;
    if (!$userId) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thiếu userId']);
        return;
    }
    $rows = $serviceModel->deleteUserService($userId, $adminId, $note);
    echo json_encode(['success' => true, 'deleted' => $rows]);
}

function getAll() {
    global $serviceModel;
    $services = $serviceModel->getAllForAdmin();
    echo json_encode(['success' => true, 'services' => $services]);
}

function updateService() {
    global $serviceModel;

    $data = json_decode(file_get_contents("php://input"), true) ?? [];
    $userServiceId = isset($data['userServiceId']) ? (int)$data['userServiceId'] : 0;
    $packageId = isset($data['packageId']) ? (int)$data['packageId'] : null;
    $status = isset($data['status']) ? trim((string)$data['status']) : null;
    $adminId = isset($data['adminId']) ? (int)$data['adminId'] : null;

    if (!$userServiceId) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thiếu userServiceId']);
        return;
    }

    if ($packageId === null && $status === null) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thiếu dữ liệu cập nhật']);
        return;
    }

    [$ok, $message] = $serviceModel->updateService($userServiceId, $packageId, $status, $adminId);
    echo json_encode(['success' => $ok, 'message' => $message]);
}

function getPaymentHistory() {
    global $serviceModel;

    $onlyRevenue = isset($_GET['onlyRevenue'])
        ? filter_var($_GET['onlyRevenue'], FILTER_VALIDATE_BOOLEAN)
        : false;
    $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 200;

    $history = $serviceModel->getServicePaymentHistory($onlyRevenue, $limit);
    echo json_encode(['success' => true, 'history' => $history]);
}

function getUsageStats() {
    global $serviceModel;
    $rows = $serviceModel->getUsageStats();
    echo json_encode(['success' => true, 'rows' => $rows]);
}

function expireOverdue() {
    global $serviceModel;
    $expiredCount = $serviceModel->expireOverdueServices();
    echo json_encode([
        'success' => true,
        'expiredCount' => $expiredCount,
        'message' => "Đã cập nhật {$expiredCount} gói quá hạn sang trạng thái expired",
    ]);
}
