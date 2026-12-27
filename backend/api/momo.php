<?php
require_once __DIR__ . '/../config/env_loader.php';
use Models\OrderModel;

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit(); }

$input = json_decode(file_get_contents("php://input"), true);
if (!$input || !isset($input['amount'])) {
    echo json_encode(["success" => false, "message" => "Thieu amount"]); exit();
}

try {
    require_once __DIR__ . '/../config/database.php';
    require_once __DIR__ . '/../modules/04_Wishlist_Order/OrderModel.php';

    $database = new Database();
    $conn = $database->connect();
    $orderModel = new OrderModel($conn);

    $orderId = $orderModel->createOrder(
        $input['userId'],
        $input['amount'],
        'momo',
        $input['name'] ?? '',
        $input['phone'] ?? '',
        $input['address'] ?? '',
        ''
    );

    if (!$orderId) { throw new Exception("Khong the tao don hang"); }

    if (isset($input['cartItems']) && is_array($input['cartItems'])) {
        foreach ($input['cartItems'] as $item) {
            $orderModel->createOrderItem(
                $orderId,
                $item['product_id'] ?? $item['id'] ?? 0,
                $item['name'] ?? '',
                $item['quantity'] ?? 0,
                $item['price'] ?? 0,
                ($item['price'] ?? 0) * ($item['quantity'] ?? 0)
            );
            if (isset($item['wishlist_id'])) {
                $deleteStmt = $conn->prepare("DELETE FROM wishlists WHERE id = :wishlist_id");
                $deleteStmt->execute([":wishlist_id" => $item['wishlist_id']]);
            }
        }
    }
} catch (Exception $e) {
    echo json_encode(["success" => false, "message" => "Loi tao don hang: " . $e->getMessage()]); exit();
}

$requestId = time();
$momoOrderId = "MOMO_" . $orderId . "_" . $requestId;
$orderInfo = "Thanh toan don hang #" . $orderId;
$frontendUrl = rtrim(getEnvValue('FRONTEND_URL', ''), '/');
if ($frontendUrl === '') {
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    $frontendUrl = ($host === 'localhost' || strpos($host, '127.0.0.1') === 0)
        ? 'http://localhost:5173'
        : (($isHttps ? 'https://' : 'http://') . $host);
}
$redirectUrl = $frontendUrl . "/payment-callback?orderId=" . $orderId;
$extraData = base64_encode(json_encode(["orderId" => $orderId, "userId" => $input['userId'], "amount" => $input['amount']]));
$mockUrl = $redirectUrl . "&resultCode=0&message=Successful&amount=" . urlencode($input['amount']) . "&orderId=" . urlencode($momoOrderId) . "&orderInfo=" . urlencode($orderInfo) . "&extraData=" . urlencode($extraData);

echo json_encode([
    "success" => true,
    "payUrl" => $mockUrl,
    "orderId" => $orderId,
    "message" => "Tao link thanh toan thanh cong"
]);