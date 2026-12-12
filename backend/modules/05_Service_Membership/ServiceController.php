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
require_once __DIR__ . '/ServiceModel.php';

enableCORS();

use Models\ServiceModel;

$action = $_GET['action'] ?? '';

try {
    $database = new Database();
    $pdo      = $database->connect();
    $serviceModel = new ServiceModel($pdo);

    switch ($action) {
        case 'getPackages':    getPackages();    break;
        case 'createPackage':  createPackage();  break;
        case 'updatePackage':  updatePackage();  break;
        case 'deletePackage':  deletePackage();  break;
        case 'getUserService': getUserService(); break;
        case 'createActive':   createActive();   break;
        case 'getAll':               getAll();               break;
        case 'updateService':        updateService();        break;
        case 'getUsersWithoutService': getUsersWithoutService(); break;
        case 'deleteService':           deleteService();           break;
        case 'getPaymentHistory':      getPaymentHistory();        break;
        case 'getUsageStats':          getUsageStats();            break;
        case 'expireOverdue':          expireOverdue();            break;
        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid action']);
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}

// â”€â”€â”€ Handlers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function getPackages() {
    global $serviceModel;
    $packages = $serviceModel->getPackages();
    echo json_encode(['success' => true, 'packages' => $packages]);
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
        echo json_encode(['success' => false, 'message' => 'TÃªn gÃ³i táº­p khÃ´ng há»£p lá»‡ (1â€“100 kÃ½ tá»±)']);
        return;
    }

    if ($priceRaw === null || !is_numeric($priceRaw) || (float)$priceRaw < 0) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'GiÃ¡ gÃ³i táº­p pháº£i lÃ  sá»‘ khÃ´ng Ã¢m']);
        return;
    }

    if ($durationRaw === null || !is_numeric($durationRaw) || (int)$durationRaw < 1) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thá»i háº¡n gÃ³i táº­p (duration_days) pháº£i tá»« 1 ngÃ y trá»Ÿ lÃªn']);
        return;
    }

    [$ok, $message, $package] = $serviceModel->createPackage($name, (float)$priceRaw, (int)$durationRaw);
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
        echo json_encode(['success' => false, 'message' => 'Thiáº¿u id gÃ³i táº­p']);
        return;
    }

    if ($name === '' || mb_strlen($name) > 100) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'TÃªn gÃ³i táº­p khÃ´ng há»£p lá»‡ (1â€“100 kÃ½ tá»±)']);
        return;
    }

    if ($priceRaw === null || !is_numeric($priceRaw) || (float)$priceRaw < 0) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'GiÃ¡ gÃ³i táº­p pháº£i lÃ  sá»‘ khÃ´ng Ã¢m']);
        return;
    }

    if ($durationRaw === null || !is_numeric($durationRaw) || (int)$durationRaw < 1) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thá»i háº¡n gÃ³i táº­p (duration_days) pháº£i tá»« 1 ngÃ y trá»Ÿ lÃªn']);
        return;
    }

    [$ok, $message, $package] = $serviceModel->updatePackage($id, $name, (float)$priceRaw, (int)$durationRaw);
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
        echo json_encode(['success' => false, 'message' => 'Thiáº¿u id gÃ³i táº­p']);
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

function getUserService() {
    global $serviceModel;
    $userId = isset($_GET['userId']) ? (int)$_GET['userId'] : 0;
    if (!$userId) {
        echo json_encode(['success' => false, 'message' => 'Thiáº¿u userId']);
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
        echo json_encode(['success' => false, 'message' => 'Thiáº¿u userId hoáº·c packageId']);
        return;
    }

    if (!in_array($source, ['user_purchase', 'admin_grant', 'counter_payment'], true)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Nguá»“n giao dá»‹ch khÃ´ng há»£p lá»‡']);
        return;
    }

    // Láº¥y duration_days tá»« DB
    $packages = $serviceModel->getPackages();
    $package  = null;
    foreach ($packages as $p) {
        if ((int)$p['id'] === $packageId) { $package = $p; break; }
    }
    if (!$package) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'GÃ³i dá»‹ch vá»¥ khÃ´ng tá»“n táº¡i']);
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
        echo json_encode(['success' => false, 'message' => 'Thiáº¿u userId']);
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
        echo json_encode(['success' => false, 'message' => 'Thiáº¿u userServiceId']);
        return;
    }

    if ($packageId === null && $status === null) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Thiáº¿u dá»¯ liá»‡u cáº­p nháº­t']);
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
        'message' => "ÄÃ£ cáº­p nháº­t {$expiredCount} gÃ³i quÃ¡ háº¡n sang tráº¡ng thÃ¡i expired",
    ]);
}

