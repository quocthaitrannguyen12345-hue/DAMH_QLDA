<?php
/**
 * Bộ điều khiển Quản trị Chatbot dành cho Admin (QW-61)
 * Thư mục: backend/modules/AI_01_SalesChatbot/ChatbotAdminController.php
 * Chức năng:
 * - Thống kê tổng quan phiên chat, tin nhắn, số hội thoại chờ nhân viên & kho FAQ.
 * - Xem chi tiết lịch sử hội thoại, nhân viên gửi tin nhắn phản hồi trực tiếp, đóng phiên hoặc trả phiên về cho AI.
 * - Quản lý CRUD (Thêm / Sửa / Ẩn-Hiện / Xóa) câu hỏi thường gặp (chatbot_faqs).
 * - Quản lý cấu hình lời chào và chỉ dẫn bổ sung System Prompt (chatbot_settings).
 */

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/../../config/auth.php');
require_once(__DIR__ . '/ChatbotFaqModel.php');
require_once(__DIR__ . '/ChatbotConversationModel.php');

enableCORS();

$database = new Database();
$conn = $database->connect();

if (!$conn) {
    sendJsonResponse(['success' => false, 'message' => 'Không thể kết nối cơ sở dữ liệu'], 500);
}

// QW-141: Toàn bộ API quản trị Chatbot AI chỉ dành cho admin
requireRole($conn, ['admin']);

// Đảm bảo các bảng FAQ, Hội thoại và Cấu hình đã tồn tại
$faqModel = new ChatbotFaqModel($conn);
$convModel = new ChatbotConversationModel($conn);

$conn->exec(
    "CREATE TABLE IF NOT EXISTS chatbot_settings (
        setting_key VARCHAR(80) PRIMARY KEY,
        setting_value TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
);

$defaultSettings = [
    'bot_name' => 'THREE AI • TRỢ LÝ ẢO',
    'welcome_message' => 'Chào bạn! Mình là Trợ lý AI Tư vấn của THREEYOGA. Bạn đang quan tâm đến Gói hội viên, Lịch lớp Yoga & chỗ trống, hay dụng cụ tập luyện?',
    'custom_prompt_note' => 'Ưu tiên tư vấn nhiệt tình, nhắc hội viên kiểm tra email sau khi đăng ký lớp để nhận mã QR điểm danh.',
    'auto_handoff_enabled' => '1',
];

$chkSet = $conn->query("SELECT COUNT(*) FROM chatbot_settings");
if ($chkSet && (int)$chkSet->fetchColumn() === 0) {
    $insSet = $conn->prepare("INSERT INTO chatbot_settings (setting_key, setting_value) VALUES (:k, :v)");
    foreach ($defaultSettings as $k => $v) {
        $insSet->execute([':k' => $k, ':v' => $v]);
    }
}

function loadChatbotSettings(PDO $conn, array $defaults): array {
    $out = $defaults;
    $stmt = $conn->query("SELECT setting_key, setting_value FROM chatbot_settings");
    if ($stmt) {
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $out[$row['setting_key']] = $row['setting_value'];
        }
    }
    $configFile = __DIR__ . '/../../config/ai_config.php';
    $aiCfg = file_exists($configFile) ? require($configFile) : [];
    $out['gemini_configured'] = !empty($aiCfg['api_key']) && strlen((string)$aiCfg['api_key']) >= 25;
    $out['gemini_model'] = $aiCfg['model'] ?? 'gemini-2.5-flash';
    return $out;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $action = trim((string)($_GET['action'] ?? 'overview'));

    if ($action === 'overview') {
        $stats = [
            'totalConversations' => (int)$conn->query("SELECT COUNT(*) FROM chatbot_conversations")->fetchColumn(),
            'waitingStaff' => (int)$conn->query("SELECT COUNT(*) FROM chatbot_conversations WHERE status = 'waiting_staff'")->fetchColumn(),
            'staffHandling' => (int)$conn->query("SELECT COUNT(*) FROM chatbot_conversations WHERE status = 'staff_handling'")->fetchColumn(),
            'botActive' => (int)$conn->query("SELECT COUNT(*) FROM chatbot_conversations WHERE status = 'bot_active'")->fetchColumn(),
            'closedCount' => (int)$conn->query("SELECT COUNT(*) FROM chatbot_conversations WHERE status = 'closed'")->fetchColumn(),
            'totalMessages' => (int)$conn->query("SELECT COUNT(*) FROM chatbot_messages")->fetchColumn(),
            'totalFaqs' => (int)$conn->query("SELECT COUNT(*) FROM chatbot_faqs")->fetchColumn(),
            'activeFaqs' => (int)$conn->query("SELECT COUNT(*) FROM chatbot_faqs WHERE is_active = 1")->fetchColumn(),
        ];

        $convStmt = $conn->query(
            "SELECT c.*,
                    (SELECT COUNT(*) FROM chatbot_messages m WHERE m.conversation_id = c.id) AS message_count
             FROM chatbot_conversations c
             ORDER BY FIELD(c.status, 'waiting_staff', 'staff_handling', 'bot_active', 'closed'),
                      c.updated_at DESC
             LIMIT 100"
        );
        $conversations = $convStmt ? $convStmt->fetchAll(PDO::FETCH_ASSOC) : [];

        $faqStmt = $conn->query(
            "SELECT * FROM chatbot_faqs ORDER BY sort_order ASC, id ASC"
        );
        $faqs = $faqStmt ? $faqStmt->fetchAll(PDO::FETCH_ASSOC) : [];

        sendJsonResponse([
            'success' => true,
            'stats' => $stats,
            'conversations' => $conversations,
            'faqs' => $faqs,
            'settings' => loadChatbotSettings($conn, $defaultSettings),
        ], 200);
    }

    if ($action === 'messages') {
        $cid = isset($_GET['conversation_id']) ? (int)$_GET['conversation_id'] : 0;
        if ($cid <= 0) {
            sendJsonResponse(['success' => false, 'message' => 'Thiếu mã hội thoại'], 400);
        }
        $cStmt = $conn->prepare("SELECT * FROM chatbot_conversations WHERE id = :id LIMIT 1");
        $cStmt->execute([':id' => $cid]);
        $conv = $cStmt->fetch(PDO::FETCH_ASSOC);

        $mStmt = $conn->prepare(
            "SELECT id, conversation_id, sender, sender_name, message,
                    DATE_FORMAT(created_at, '%H:%i • %d/%m') AS formatted_time
             FROM chatbot_messages
             WHERE conversation_id = :cid
             ORDER BY id ASC"
        );
        $mStmt->execute([':cid' => $cid]);

        sendJsonResponse([
            'success' => true,
            'conversation' => $conv,
            'messages' => $mStmt->fetchAll(PDO::FETCH_ASSOC),
        ], 200);
    }

    sendJsonResponse(['success' => false, 'message' => 'Action GET không hợp lệ'], 400);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
}

$input = getJsonInput() ?? [];
$action = trim((string)($input['action'] ?? ''));

// 1. Nhân viên gửi tin nhắn phản hồi trực tiếp cho khách hàng
if ($action === 'staffReply') {
    $cid = isset($input['conversationId']) ? (int)$input['conversationId'] : 0;
    $message = trim((string)($input['message'] ?? ''));
    $staffName = trim((string)($input['staffName'] ?? 'Quản trị viên THREEYOGA'));

    if ($cid <= 0 || $message === '') {
        sendJsonResponse(['success' => false, 'message' => 'Vui lòng nhập nội dung phản hồi'], 400);
    }

    $upd = $conn->prepare(
        "UPDATE chatbot_conversations
         SET status = 'staff_handling',
             assigned_staff = :staff,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = :id"
    );
    $upd->execute([':staff' => $staffName, ':id' => $cid]);

    $saved = $convModel->appendMessage($cid, 'staff', $message, $staffName);

    sendJsonResponse([
        'success' => true,
        'message' => 'Đã gửi phản hồi cho khách hàng',
        'savedMessage' => $saved,
    ], 200);
}

// 2. Đổi trạng thái phiên hội thoại (trả lại cho AI hoặc đóng phiên)
if ($action === 'updateConversationStatus') {
    $cid = isset($input['conversationId']) ? (int)$input['conversationId'] : 0;
    $newStatus = trim((string)($input['status'] ?? 'bot_active'));
    if ($cid <= 0 || !in_array($newStatus, ['bot_active', 'waiting_staff', 'staff_handling', 'closed'], true)) {
        sendJsonResponse(['success' => false, 'message' => 'Dữ liệu trạng thái không hợp lệ'], 400);
    }

    $upd = $conn->prepare("UPDATE chatbot_conversations SET status = :st, updated_at = CURRENT_TIMESTAMP WHERE id = :id");
    $upd->execute([':st' => $newStatus, ':id' => $cid]);

    if ($newStatus === 'bot_active') {
        $convModel->appendMessage($cid, 'system', '🤖 Nhân viên tư vấn đã hoàn tất hỗ trợ và chuyển phiên chat về lại Trợ lý ảo THREE AI.', 'Hệ thống');
    } elseif ($newStatus === 'closed') {
        $convModel->appendMessage($cid, 'system', '✅ Phiên hỗ trợ đã được đánh dấu hoàn tất. Khi bạn nhắn tin mới, Trợ lý ảo THREE AI sẽ tiếp tục phục vụ bạn!', 'Hệ thống');
    }

    sendJsonResponse(['success' => true, 'message' => 'Đã cập nhật trạng thái hội thoại'], 200);
}

// 3. Thêm mới hoặc Cập nhật câu hỏi thường gặp (FAQ)
if ($action === 'saveFaq') {
    $id = isset($input['id']) ? (int)$input['id'] : 0;
    $category = trim((string)($input['category'] ?? 'Chung'));
    $question = trim((string)($input['question'] ?? ''));
    $keywords = trim((string)($input['keywords'] ?? ''));
    $answer = trim((string)($input['answer'] ?? ''));
    $actionLabel = trim((string)($input['action_label'] ?? ''));
    $actionPath = trim((string)($input['action_path'] ?? ''));
    $sortOrder = isset($input['sort_order']) ? (int)$input['sort_order'] : 10;
    $isActive = isset($input['is_active']) ? ((int)$input['is_active'] ? 1 : 0) : 1;

    if ($question === '' || $answer === '') {
        sendJsonResponse(['success' => false, 'message' => 'Vui lòng nhập đầy đủ Câu hỏi và Câu trả lời FAQ'], 400);
    }

    if ($id > 0) {
        $stmt = $conn->prepare(
            "UPDATE chatbot_faqs
             SET category = :cat,
                 question = :q,
                 keywords = :kw,
                 answer = :ans,
                 action_label = :al,
                 action_path = :ap,
                 sort_order = :so,
                 is_active = :ia
             WHERE id = :id"
        );
        $stmt->execute([
            ':cat' => $category,
            ':q' => $question,
            ':kw' => $keywords,
            ':ans' => $answer,
            ':al' => $actionLabel !== '' ? $actionLabel : null,
            ':ap' => $actionPath !== '' ? $actionPath : null,
            ':so' => $sortOrder,
            ':ia' => $isActive,
            ':id' => $id,
        ]);
        sendJsonResponse(['success' => true, 'message' => 'Đã cập nhật câu hỏi FAQ'], 200);
    } else {
        $stmt = $conn->prepare(
            "INSERT INTO chatbot_faqs (category, question, keywords, answer, action_label, action_path, sort_order, is_active)
             VALUES (:cat, :q, :kw, :ans, :al, :ap, :so, :ia)"
        );
        $stmt->execute([
            ':cat' => $category,
            ':q' => $question,
            ':kw' => $keywords,
            ':ans' => $answer,
            ':al' => $actionLabel !== '' ? $actionLabel : null,
            ':ap' => $actionPath !== '' ? $actionPath : null,
            ':so' => $sortOrder,
            ':ia' => $isActive,
        ]);
        sendJsonResponse(['success' => true, 'message' => 'Đã thêm câu hỏi FAQ mới', 'id' => (int)$conn->lastInsertId()], 200);
    }
}

// 4. Bật / Ẩn nhanh 1 câu hỏi FAQ
if ($action === 'toggleFaq') {
    $id = isset($input['id']) ? (int)$input['id'] : 0;
    if ($id <= 0) {
        sendJsonResponse(['success' => false, 'message' => 'ID FAQ không hợp lệ'], 400);
    }
    $stmt = $conn->prepare("UPDATE chatbot_faqs SET is_active = IF(is_active = 1, 0, 1) WHERE id = :id");
    $stmt->execute([':id' => $id]);
    sendJsonResponse(['success' => true, 'message' => 'Đã đổi trạng thái hiển thị FAQ'], 200);
}

// 5. Xóa câu hỏi FAQ
if ($action === 'deleteFaq') {
    $id = isset($input['id']) ? (int)$input['id'] : 0;
    if ($id <= 0) {
        sendJsonResponse(['success' => false, 'message' => 'ID FAQ không hợp lệ'], 400);
    }
    $stmt = $conn->prepare("DELETE FROM chatbot_faqs WHERE id = :id");
    $stmt->execute([':id' => $id]);
    sendJsonResponse(['success' => true, 'message' => 'Đã xóa câu hỏi FAQ'], 200);
}

// 6. Lưu cấu hình lời chào & System Prompt bổ sung
if ($action === 'saveSettings') {
    $allowedKeys = ['bot_name', 'welcome_message', 'custom_prompt_note', 'auto_handoff_enabled'];
    $upStmt = $conn->prepare(
        "INSERT INTO chatbot_settings (setting_key, setting_value)
         VALUES (:k, :v)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)"
    );
    foreach ($allowedKeys as $k) {
        if (array_key_exists($k, $input)) {
            $upStmt->execute([':k' => $k, ':v' => trim((string)$input[$k])]);
        }
    }
    sendJsonResponse([
        'success' => true,
        'message' => 'Đã lưu cấu hình Chatbot thành công',
        'settings' => loadChatbotSettings($conn, $defaultSettings),
    ], 200);
}

sendJsonResponse(['success' => false, 'message' => 'Action không hợp lệ'], 400);
