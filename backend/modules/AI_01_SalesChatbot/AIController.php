<?php
/**
 * Bộ điều phối trung tâm cho 2 hệ thống AI của THREEYOGA:
 * - botType = 'sales'    -> Gọi modules/AI_01_SalesChatbot/SalesChatbotAI.php (Chatbot tư vấn gói tập, lịch lớp & cửa hàng - tích hợp LLM QW-96)
 * - botType = 'pt_coach' -> Gọi modules/AI_02_VirtualPTCoach/VirtualPTCoachAI.php (AI Huấn luyện viên cá nhân Gemini Text & Vision)
 */

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/ChatbotFaqModel.php');
require_once(__DIR__ . '/SalesChatbotAI.php');
require_once(__DIR__ . '/../AI_02_VirtualPTCoach/VirtualPTCoachAI.php');

enableCORS();

$database = new Database();
$conn = $database->connect();

// Hỗ trợ GET danh sách FAQ cho widget Chatbot trên website (QW-58)
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $action = trim((string)($_GET['action'] ?? 'faqs'));
    if ($action === 'faqs') {
        $faqModel = new ChatbotFaqModel($conn);
        sendJsonResponse([
            'success' => true,
            'faqs' => $faqModel->getActiveFaqs(),
        ], 200);
    }
    sendJsonResponse(['success' => false, 'message' => 'Invalid GET action'], 400);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
}

$input = getJsonInput() ?? [];
$action = trim((string)($input['action'] ?? ''));

if ($action === 'getFaqs') {
    $faqModel = new ChatbotFaqModel($conn);
    sendJsonResponse([
        'success' => true,
        'faqs' => $faqModel->getActiveFaqs(),
    ], 200);
}

$message = trim((string)($input['message'] ?? ''));
$imageDataUrl = trim((string)($input['imageDataUrl'] ?? ''));
$botType = trim((string)($input['botType'] ?? 'sales'));
$history = is_array($input['history'] ?? null) ? $input['history'] : [];
$customApiKey = trim((string)($input['apiKey'] ?? ''));
$userId = isset($input['userId']) ? (int)$input['userId'] : 0;

if ($message === '' && $imageDataUrl === '') {
    sendJsonResponse(['success' => false, 'message' => 'Vui lòng nhập câu hỏi hoặc đính kèm hình ảnh'], 400);
}

$configFile = __DIR__ . '/../../config/ai_config.php';
$aiConfig = file_exists($configFile) ? require($configFile) : [];

if ($botType === 'pt_coach') {
    $focusMode = trim((string)($input['focusMode'] ?? 'general'));
    $ptCoachAI = new VirtualPTCoachAI($aiConfig, $conn);
    $result = $ptCoachAI->respond($message, $history, $customApiKey, $userId, $imageDataUrl, $focusMode);
    sendJsonResponse($result, 200);
} else {
    $salesBot = new SalesChatbotAI($conn, $aiConfig);
    $result = $salesBot->respond($message, $history, $userId, $customApiKey);
    sendJsonResponse($result, 200);
}
