<?php
require_once __DIR__ . '/../config/env_loader.php';
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit(); }
$input = json_decode(file_get_contents("php://input"), true);
if (!$input || !isset($input['amount'], $input['userId'], $input['packageId'], $input['packageName'])) {
    echo json_encode(["success" => false, "message" => "Thieu thong tin thanh toan"]); exit();
}
$requestId = time();
$momoOrderId = "SVC_" . $input['userId'] . "_" . $input['packageId'] . "_" . $requestId;
$orderInfo = "Dang ky goi " . $input['packageName'] . " - THREEYOGA";
$frontendUrl = rtrim(getEnvValue('FRONTEND_URL', ''), '/');
if ($frontendUrl === '') {
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    $frontendUrl = ($host === 'localhost' || strpos($host, '127.0.0.1') === 0)
        ? 'http://localhost:5173'
        : (($isHttps ? 'https://' : 'http://') . $host);
}
$redirectUrl = $frontendUrl . "/service-payment-callback?userId=" . urlencode($input['userId']) . "&packageId=" . urlencode($input['packageId']);
$extraData = base64_encode(json_encode(["userId" => $input['userId'], "packageId" => $input['packageId'], "amount" => $input['amount']]));
$mockUrl = $redirectUrl . "&resultCode=0&message=Successful&amount=" . urlencode($input['amount']) . "&orderId=" . urlencode($momoOrderId) . "&orderInfo=" . urlencode($orderInfo) . "&extraData=" . urlencode($extraData);
echo json_encode(["success" => true, "payUrl" => $mockUrl]);