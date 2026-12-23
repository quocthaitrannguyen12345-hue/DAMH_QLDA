<?php
/**
 * Bộ điều phối trung tâm cho 2 hệ thống AI của THREEYOGA:
 * - botType = 'sales'    -> Gọi modules/AI_01_SalesChatbot/SalesChatbotAI.php (Chatbot tư vấn gói tập, lịch lớp & cửa hàng - tích hợp LLM QW-96)
 * - botType = 'pt_coach' -> Gọi modules/AI_02_VirtualPTCoach/VirtualPTCoachAI.php (AI Huấn luyện viên cá nhân Gemini Text & Vision)
 */

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/ChatbotFaqModel.php');
require_once(__DIR__ . '/ChatbotConversationModel.php');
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

// Các action chuyển tiếp hội thoại cho nhân viên hỗ trợ (QW-60)
$sessionKey = trim((string)($input['sessionKey'] ?? ''));
$userId = isset($input['userId']) ? (int)$input['userId'] : 0;
$history = is_array($input['history'] ?? null) ? $input['history'] : [];

if ($action === 'requestHandoff') {
    $convModel = new ChatbotConversationModel($conn);
    $reason = trim((string)($input['reason'] ?? ''));
    $res = $convModel->requestHandoff($sessionKey, $userId, $history, $reason);
    sendJsonResponse($res, $res['success'] ? 200 : 400);
}

if ($action === 'resumeBot') {
    $convModel = new ChatbotConversationModel($conn);
    $res = $convModel->resumeBotMode($sessionKey, $userId);
    sendJsonResponse($res, $res['success'] ? 200 : 400);
}

if ($action === 'pollHandoff') {
    $convModel = new ChatbotConversationModel($conn);
    $afterId = isset($input['afterMessageId']) ? (int)$input['afterMessageId'] : 0;
    $res = $convModel->pollConversation($sessionKey, $afterId);
    sendJsonResponse($res, 200);
}

$message = trim((string)($input['message'] ?? ''));
$imageDataUrl = trim((string)($input['imageDataUrl'] ?? ''));
$botType = trim((string)($input['botType'] ?? 'sales'));
$customApiKey = trim((string)($input['apiKey'] ?? ''));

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
    $convModel = new ChatbotConversationModel($conn);
    $qLower = mb_strtolower($message, 'UTF-8');

    if ($sessionKey !== '') {
        $conv = $convModel->getOrCreateConversation($sessionKey, $userId);
        if ($conv) {
            $cid = (int)$conv['id'];

            // 1. Nếu phiên đang chờ nhân viên hoặc nhân viên đang trực tiếp xử lý -> KHÔNG để bot tự động chen ngang (QW-60)
            if (in_array($conv['status'], ['waiting_staff', 'staff_handling'], true)) {
                $msgRow = $convModel->appendMessage($cid, 'user', $message, $conv['customer_name']);
                sendJsonResponse([
                    'success' => true,
                    'botType' => 'sales',
                    'handoffMode' => true,
                    'handoffStatus' => $conv['status'],
                    'queuedForStaff' => true,
                    'conversationId' => $cid,
                    'lastMessageId' => $msgRow['id'] ?? $convModel->getMaxMessageId($cid),
                ], 200);
            }

            // 2. Nếu khách gõ cụm từ yêu cầu gặp nhân viên tư vấn -> tự động chuyển phiên sang waiting_staff (QW-60)
            if (ChatbotConversationModel::isHandoffTriggerPhrase($qLower)) {
                $handoffRes = $convModel->requestHandoff($sessionKey, $userId, $history, $message);
                sendJsonResponse($handoffRes, 200);
            }
        }
    }

    $salesBot = new SalesChatbotAI($conn, $aiConfig);
    $result = $salesBot->respond($message, $history, $userId, $customApiKey);

    if ($sessionKey !== '' && isset($conv) && $conv) {
        $cid = (int)$conv['id'];
        if ($conv['status'] === 'closed') {
            $conn->prepare("UPDATE chatbot_conversations SET status = 'bot_active' WHERE id = :id")->execute([':id' => $cid]);
        }
        $convModel->syncHistoryIfEmpty($cid, $history);
        $convModel->appendMessage($cid, 'user', $message, $conv['customer_name']);
        $botMsgRow = $convModel->appendMessage($cid, 'bot', (string)($result['reply'] ?? ''), 'THREE AI');
        $result['conversationId'] = $cid;
        $result['handoffStatus'] = 'bot_active';
        $result['lastMessageId'] = $botMsgRow['id'] ?? 0;
    }

    sendJsonResponse($result, 200);
}
