<?php
/**
 * Bá»™ Ä‘iá»u phá»‘i trung tÃ¢m cho 2 há»‡ thá»‘ng AI cá»§a THREEYOGA:
 * - botType = 'sales'    -> Gá»i modules/AI_01_SalesChatbot/SalesChatbotAI.php (Bong bÃ³ng tÆ° váº¥n gÃ³i táº­p & bÃ¡n sáº£n pháº©m)
 * - botType = 'pt_coach' -> Gá»i modules/AI_02_VirtualPTCoach/VirtualPTCoachAI.php (AI Huáº¥n luyá»‡n viÃªn cÃ¡ nhÃ¢n Gemini Text & Vision)
 */

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/SalesChatbotAI.php');
require_once(__DIR__ . '/../AI_02_VirtualPTCoach/VirtualPTCoachAI.php');

enableCORS();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
}

$input = getJsonInput() ?? [];
$message = trim((string)($input['message'] ?? ''));
$imageDataUrl = trim((string)($input['imageDataUrl'] ?? ''));
$botType = trim((string)($input['botType'] ?? 'sales'));

if ($message === '' && $imageDataUrl === '') {
    sendJsonResponse(['success' => false, 'message' => 'Vui lÃ²ng nháº­p cÃ¢u há»i hoáº·c Ä‘Ã­nh kÃ¨m hÃ¬nh áº£nh'], 400);
}

$database = new Database();
$conn = $database->connect();

if ($botType === 'pt_coach') {
    $configFile = __DIR__ . '/../../config/ai_config.php';
    $aiConfig = file_exists($configFile) ? require($configFile) : [];
    $history = is_array($input['history'] ?? null) ? $input['history'] : [];
    $customApiKey = trim((string)($input['apiKey'] ?? ''));
    $userId = isset($input['userId']) ? (int)$input['userId'] : 0;
    $focusMode = trim((string)($input['focusMode'] ?? 'general'));

    $ptCoachAI = new VirtualPTCoachAI($aiConfig, $conn);
    $result = $ptCoachAI->respond($message, $history, $customApiKey, $userId, $imageDataUrl, $focusMode);
    sendJsonResponse($result, 200);
} else {
    $salesBot = new SalesChatbotAI($conn);
    $result = $salesBot->respond($message);
    sendJsonResponse($result, 200);
}

