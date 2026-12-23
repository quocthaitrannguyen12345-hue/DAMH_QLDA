<?php
/**
 * Model quản lý Phiên hội thoại Chatbot & Chuyển tiếp cho Nhân viên hỗ trợ (QW-60 & QW-61)
 * Thư mục: backend/modules/AI_01_SalesChatbot/ChatbotConversationModel.php
 */

class ChatbotConversationModel {
    private $conn;

    public function __construct($dbConn) {
        $this->conn = $dbConn;
        $this->ensureTables();
    }

    private function ensureTables(): void {
        if (!$this->conn) {
            return;
        }
        try {
            $this->conn->exec(
                "CREATE TABLE IF NOT EXISTS chatbot_conversations (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    session_key VARCHAR(80) NOT NULL UNIQUE,
                    user_id INT DEFAULT NULL,
                    customer_name VARCHAR(150) NOT NULL DEFAULT 'Khách vãng lai',
                    customer_email VARCHAR(150) DEFAULT NULL,
                    status ENUM('bot_active', 'waiting_staff', 'staff_handling', 'closed') NOT NULL DEFAULT 'bot_active',
                    handoff_reason VARCHAR(255) DEFAULT NULL,
                    assigned_staff VARCHAR(120) DEFAULT NULL,
                    last_message VARCHAR(255) DEFAULT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    INDEX idx_cc_status_updated (status, updated_at)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
            );

            $this->conn->exec(
                "CREATE TABLE IF NOT EXISTS chatbot_messages (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    conversation_id INT NOT NULL,
                    sender ENUM('user', 'bot', 'staff', 'system') NOT NULL,
                    sender_name VARCHAR(120) DEFAULT NULL,
                    message TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    INDEX idx_cm_conv_id (conversation_id, id)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
            );
        } catch (Exception $e) {
            error_log("ChatbotConversationModel ensureTables error: " . $e->getMessage());
        }
    }

    public static function isHandoffTriggerPhrase(string $qLower): bool {
        $phrases = [
            'gặp nhân viên',
            'chuyển nhân viên',
            'nhân viên tư vấn',
            'nhân viên hỗ trợ',
            'tư vấn viên',
            'chat với nhân viên',
            'nói chuyện với nhân viên',
            'người thật',
            'gặp lễ tân',
            'hỗ trợ trực tiếp',
        ];
        foreach ($phrases as $p) {
            if (mb_strpos($qLower, $p) !== false) {
                return true;
            }
        }
        return false;
    }

    private function resolveUserInfo(int $userId): array {
        if (!$this->conn || $userId <= 0) {
            return ['name' => 'Khách truy cập Website', 'email' => null];
        }
        try {
            $stmt = $this->conn->prepare("SELECT username, full_name, email FROM accounts WHERE id = :id LIMIT 1");
            $stmt->execute([':id' => $userId]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if ($row) {
                $name = !empty($row['full_name']) ? $row['full_name'] : $row['username'];
                return ['name' => $name, 'email' => $row['email'] ?? null];
            }
        } catch (Exception $e) {
            // Ignore
        }
        return ['name' => "Hội viên #{$userId}", 'email' => null];
    }

    public function getOrCreateConversation(string $sessionKey, int $userId = 0): ?array {
        if (!$this->conn || trim($sessionKey) === '') {
            return null;
        }
        $cleanKey = substr(trim($sessionKey), 0, 80);
        $stmt = $this->conn->prepare("SELECT * FROM chatbot_conversations WHERE session_key = :sk LIMIT 1");
        $stmt->execute([':sk' => $cleanKey]);
        $conv = $stmt->fetch(PDO::FETCH_ASSOC);

        $uInfo = $this->resolveUserInfo($userId);

        if ($conv) {
            if ($userId > 0 && empty($conv['user_id'])) {
                $upd = $this->conn->prepare(
                    "UPDATE chatbot_conversations
                     SET user_id = :uid, customer_name = :cname, customer_email = :cemail
                     WHERE id = :id"
                );
                $upd->execute([
                    ':uid' => $userId,
                    ':cname' => $uInfo['name'],
                    ':cemail' => $uInfo['email'],
                    ':id' => (int)$conv['id'],
                ]);
                $conv['user_id'] = $userId;
                $conv['customer_name'] = $uInfo['name'];
                $conv['customer_email'] = $uInfo['email'];
            }
            return $conv;
        }

        $ins = $this->conn->prepare(
            "INSERT INTO chatbot_conversations (session_key, user_id, customer_name, customer_email, status)
             VALUES (:sk, :uid, :cname, :cemail, 'bot_active')"
        );
        $ins->execute([
            ':sk' => $cleanKey,
            ':uid' => $userId > 0 ? $userId : null,
            ':cname' => $uInfo['name'],
            ':cemail' => $uInfo['email'],
        ]);

        $stmt->execute([':sk' => $cleanKey]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    public function appendMessage(int $conversationId, string $sender, string $message, ?string $senderName = null): ?array {
        if (!$this->conn || $conversationId <= 0 || trim($message) === '') {
            return null;
        }
        $ins = $this->conn->prepare(
            "INSERT INTO chatbot_messages (conversation_id, sender, sender_name, message)
             VALUES (:cid, :sender, :sname, :msg)"
        );
        $ins->execute([
            ':cid' => $conversationId,
            ':sender' => $sender,
            ':sname' => $senderName,
            ':msg' => $message,
        ]);
        $msgId = (int)$this->conn->lastInsertId();

        $preview = mb_substr(preg_replace('/\s+/u', ' ', trim($message)), 0, 240, 'UTF-8');
        $upd = $this->conn->prepare(
            "UPDATE chatbot_conversations SET last_message = :lm, updated_at = CURRENT_TIMESTAMP WHERE id = :id"
        );
        $upd->execute([':lm' => $preview, ':id' => $conversationId]);

        return [
            'id' => $msgId,
            'conversation_id' => $conversationId,
            'sender' => $sender,
            'sender_name' => $senderName,
            'message' => $message,
            'time' => date('H:i'),
        ];
    }

    public function syncHistoryIfEmpty(int $conversationId, array $history): void {
        if (!$this->conn || $conversationId <= 0 || empty($history)) {
            return;
        }
        $cntStmt = $this->conn->prepare("SELECT COUNT(*) FROM chatbot_messages WHERE conversation_id = :cid");
        $cntStmt->execute([':cid' => $conversationId]);
        if ((int)$cntStmt->fetchColumn() > 0) {
            return;
        }

        foreach (array_slice($history, -10) as $turn) {
            $txt = trim((string)($turn['text'] ?? ''));
            if ($txt === '') {
                continue;
            }
            $s = (($turn['sender'] ?? '') === 'user') ? 'user' : 'bot';
            $this->appendMessage($conversationId, $s, $txt, $s === 'bot' ? 'THREE AI' : null);
        }
    }

    public function requestHandoff(string $sessionKey, int $userId = 0, array $history = [], string $reason = ''): array {
        $conv = $this->getOrCreateConversation($sessionKey, $userId);
        if (!$conv) {
            return ['success' => false, 'message' => 'Không thể khởi tạo phiên hỗ trợ'];
        }

        $cid = (int)$conv['id'];
        $this->syncHistoryIfEmpty($cid, $history);

        if ($reason !== '') {
            $this->appendMessage($cid, 'user', $reason, $conv['customer_name']);
        }

        $upd = $this->conn->prepare(
            "UPDATE chatbot_conversations
             SET status = 'waiting_staff',
                 handoff_reason = COALESCE(:reason, handoff_reason),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = :id"
        );
        $upd->execute([
            ':reason' => $reason !== '' ? mb_substr($reason, 0, 250, 'UTF-8') : 'Khách hàng yêu cầu gặp nhân viên tư vấn',
            ':id' => $cid,
        ]);

        $noticeText = "🎧 Đã chuyển cuộc trò chuyện sang Nhân viên Tư vấn THREEYOGA (Mã phiên #{$cid}).\n"
            . "• Trợ lý AI đã tạm dừng trả lời tự động để nhân viên lễ tân tiếp nhận toàn bộ lịch sử chat của bạn.\n"
            . "• Bạn có thể nhắn thêm yêu cầu chi tiết hoặc số điện thoại ngay bên dưới nhé!";
        $sysMsg = $this->appendMessage($cid, 'system', $noticeText, 'Hệ thống');

        return [
            'success' => true,
            'conversationId' => $cid,
            'handoffMode' => true,
            'handoffStatus' => 'waiting_staff',
            'systemMessage' => $noticeText,
            'lastMessageId' => $sysMsg['id'] ?? 0,
        ];
    }

    public function resumeBotMode(string $sessionKey, int $userId = 0): array {
        $conv = $this->getOrCreateConversation($sessionKey, $userId);
        if (!$conv) {
            return ['success' => false, 'message' => 'Không tìm thấy phiên hội thoại'];
        }
        $cid = (int)$conv['id'];
        $upd = $this->conn->prepare(
            "UPDATE chatbot_conversations SET status = 'bot_active', updated_at = CURRENT_TIMESTAMP WHERE id = :id"
        );
        $upd->execute([':id' => $cid]);

        $notice = "🤖 Bạn đã quay lại chế độ trò chuyện tức thì cùng Trợ lý ảo THREE AI.";
        $sysMsg = $this->appendMessage($cid, 'system', $notice, 'Hệ thống');

        return [
            'success' => true,
            'conversationId' => $cid,
            'handoffMode' => false,
            'handoffStatus' => 'bot_active',
            'systemMessage' => $notice,
            'lastMessageId' => $sysMsg['id'] ?? 0,
        ];
    }

    public function pollConversation(string $sessionKey, int $afterMessageId = 0): array {
        if (!$this->conn || trim($sessionKey) === '') {
            return ['success' => true, 'handoffStatus' => 'bot_active', 'newMessages' => []];
        }
        $stmt = $this->conn->prepare("SELECT * FROM chatbot_conversations WHERE session_key = :sk LIMIT 1");
        $stmt->execute([':sk' => substr(trim($sessionKey), 0, 80)]);
        $conv = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$conv) {
            return ['success' => true, 'handoffStatus' => 'bot_active', 'newMessages' => []];
        }

        $mStmt = $this->conn->prepare(
            "SELECT id, sender, sender_name, message, DATE_FORMAT(created_at, '%H:%i') AS time
             FROM chatbot_messages
             WHERE conversation_id = :cid AND id > :after_id AND sender IN ('staff', 'system')
             ORDER BY id ASC"
        );
        $mStmt->execute([
            ':cid' => (int)$conv['id'],
            ':after_id' => $afterMessageId,
        ]);
        $newMsgs = $mStmt->fetchAll(PDO::FETCH_ASSOC);

        return [
            'success' => true,
            'conversationId' => (int)$conv['id'],
            'handoffStatus' => $conv['status'],
            'assignedStaff' => $conv['assigned_staff'],
            'newMessages' => $newMsgs,
        ];
    }

    public function getMaxMessageId(int $conversationId): int {
        if (!$this->conn || $conversationId <= 0) {
            return 0;
        }
        $stmt = $this->conn->prepare("SELECT COALESCE(MAX(id), 0) FROM chatbot_messages WHERE conversation_id = :cid");
        $stmt->execute([':cid' => $conversationId]);
        return (int)$stmt->fetchColumn();
    }
}
