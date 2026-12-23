<?php
/**
 * Model quản lý Cơ sở tri thức Câu hỏi thường gặp (FAQ) cho Chatbot THREE AI (QW-58)
 * Thư mục: backend/modules/AI_01_SalesChatbot/ChatbotFaqModel.php
 */

class ChatbotFaqModel {
    private $conn;

    public function __construct($dbConn) {
        $this->conn = $dbConn;
        $this->ensureTableAndSeed();
    }

    private function ensureTableAndSeed(): void {
        if (!$this->conn) {
            return;
        }

        try {
            $this->conn->exec(
                "CREATE TABLE IF NOT EXISTS chatbot_faqs (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    category VARCHAR(80) NOT NULL DEFAULT 'Chung',
                    question VARCHAR(255) NOT NULL,
                    keywords TEXT NOT NULL,
                    answer TEXT NOT NULL,
                    action_label VARCHAR(100) DEFAULT NULL,
                    action_path VARCHAR(120) DEFAULT NULL,
                    sort_order INT NOT NULL DEFAULT 0,
                    is_active TINYINT(1) NOT NULL DEFAULT 1,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    INDEX idx_faq_active_order (is_active, sort_order)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
            );

            $countStmt = $this->conn->query("SELECT COUNT(*) FROM chatbot_faqs");
            $count = $countStmt ? (int)$countStmt->fetchColumn() : 0;

            if ($count === 0) {
                $this->seedDefaultFaqs();
            }
        } catch (Exception $e) {
            error_log("ChatbotFaqModel ensureTableAndSeed error: " . $e->getMessage());
        }
    }

    private function seedDefaultFaqs(): void {
        $defaults = [
            [
                'category' => 'Phòng tập & Giờ mở cửa',
                'question' => 'Giờ mở cửa và lịch hoạt động của phòng tập THREEYOGA?',
                'keywords' => 'giờ mở cửa, mở cửa, đóng cửa, mấy giờ, thời gian hoạt động, chủ nhật, cuối tuần, ngày lễ',
                'answer' => "⏰ Giờ hoạt động của THREEYOGA:\n• Thứ 2 – Chủ Nhật: 05:30 – 21:30 (mở cửa xuyên suốt cả tuần).\n• Các ca lớp Yoga có HLV hướng dẫn diễn ra vào khung sáng sớm (06:00), chiều tối (17:30, 18:00) và tối muộn (19:30).\n• Dịp Lễ/Tết lịch hoạt động sẽ được thông báo trước trên mục Tin tức website.",
                'action_label' => 'Xem lịch lớp Yoga →',
                'action_path' => '/class',
                'sort_order' => 1,
            ],
            [
                'category' => 'Phòng tập & Giờ mở cửa',
                'question' => 'Địa chỉ phòng tập THREEYOGA ở đâu? Có chỗ gửi xe và phòng tắm không?',
                'keywords' => 'địa chỉ, ở đâu, cơ sở, chi nhánh, đường nào, gửi xe, bãi xe, tủ đồ, locker, phòng tắm',
                'answer' => "📍 Hệ thống cơ sở THREEYOGA tại TP.HCM:\n• Cơ sở Bình Chánh: Tầng 2, 69 Phạm Hùng, Bình Chánh, TP.HCM.\n• Cơ sở Quận 11: Tầng 4, 1287 Đường Hòa Bình (Hoàng Văn Thụ), Quận 11, TP.HCM.\n✨ Tiện ích miễn phí cho hội viên: Bãi giữ xe an ninh, tủ locker có khóa riêng, phòng thay đồ & tắm nước nóng, nước uống lọc tại phòng tập.",
                'action_label' => 'Xem lớp & phòng tập →',
                'action_path' => '/class',
                'sort_order' => 2,
            ],
            [
                'category' => 'Thanh toán & Gia hạn',
                'question' => 'THREEYOGA hỗ trợ những hình thức thanh toán nào?',
                'keywords' => 'thanh toán, momo, tiền mặt, chuyển khoản, tại quầy, mua gói như thế nào, cách đóng tiền, hóa đơn',
                'answer' => "💳 THREEYOGA hỗ trợ 2 phương thức thanh toán linh hoạt:\n1. Thanh toán trực tuyến qua Ví MoMo: Quét mã ngay trên website, gói hội viên hoặc đơn hàng được kích hoạt tự động tức thì.\n2. Thanh toán trực tiếp tại quầy lễ tân: Đóng tiền mặt hoặc chuyển khoản tại quầy, nhân viên quản trị xác nhận thu tại quầy và kích hoạt gói ngay trên hệ thống.",
                'action_label' => 'Đăng ký gói tập →',
                'action_path' => '/service',
                'sort_order' => 3,
            ],
            [
                'category' => 'Thanh toán & Gia hạn',
                'question' => 'Gia hạn gói tập khi gói cũ chưa hết hạn thì tính ngày thế nào?',
                'keywords' => 'gia hạn, cộng dồn, mất ngày, còn hạn, mua thêm gói, hết hạn gói, tính ngày gia hạn',
                'answer' => "🔄 Chính sách gia hạn cộng dồn quyền lợi tại THREEYOGA:\n• Nếu gói tập hiện tại của bạn vẫn còn hạn, khi mua/gia hạn gói mới hệ thống sẽ TỰ ĐỘNG CỘNG DỒN: Ngày hết hạn mới = Ngày hết hạn cũ + Số ngày gói mới.\n• Số buổi tập còn lại cũng được cộng dồn tương ứng — hội viên hoàn toàn không bị mất ngày hay buổi tập chưa sử dụng!",
                'action_label' => 'Gia hạn gói tập →',
                'action_path' => '/service',
                'sort_order' => 4,
            ],
            [
                'category' => 'Đặt lớp & Điểm danh QR',
                'question' => 'Cách đặt lớp học, nhận mã QR điểm danh và trừ buổi tập như thế nào?',
                'keywords' => 'điểm danh, mã qr, quét qr, check in, check-in, trừ buổi, cách đặt lớp, email xác nhận, đăng ký lớp',
                'answer' => "📲 Quy trình đặt lớp & điểm danh QR tại THREEYOGA:\n1. Vào trang Lớp học → bấm 'Đăng ký lớp' ở ca học mong muốn (cần có gói hội viên còn hạn và còn số buổi).\n2. Hệ thống cấp ngay Mã QR cá nhân trên web và gửi Email xác nhận lịch học về hộp thư của bạn.\n3. Khi đến phòng tập, xuất trình mã QR để quét điểm danh — mỗi lần điểm danh thành công hệ thống tự động trừ 1 buổi trong gói tập.",
                'action_label' => 'Đến trang Đặt lớp →',
                'action_path' => '/class',
                'sort_order' => 5,
            ],
            [
                'category' => 'Đặt lớp & Điểm danh QR',
                'question' => 'Bận đột xuất có hủy lớp đã đăng ký được không? Có bị trừ buổi không?',
                'keywords' => 'hủy lớp, hủy lịch, bận đột xuất, đổi ca, nghỉ tập, vắng mặt, có bị mất buổi',
                'answer' => "✅ Chính sách hủy lịch đăng ký lớp học:\n• Bạn có thể chủ động bấm 'Hủy đăng ký' ngay trên trang Lớp học hoặc Hồ sơ cá nhân trước giờ lớp bắt đầu.\n• Khi hủy lịch trước giờ học, bạn KHÔNG bị trừ buổi tập (chỉ khi quét QR điểm danh thực tế tại phòng tập mới trừ buổi), đồng thời nhường lại chỗ trống cho hội viên khác.",
                'action_label' => 'Quản lý lịch lớp →',
                'action_path' => '/class',
                'sort_order' => 6,
            ],
            [
                'category' => 'Tập luyện & Người mới',
                'question' => 'Người mới đi tập Yoga lần đầu cần chuẩn bị và mang theo những gì?',
                'keywords' => 'chuẩn bị gì, mang theo gì, đi tập cần gì, trang phục, quần áo tập, ăn trước khi tập, có sẵn thảm không',
                'answer' => "🧘‍♀️ Hành trang cho buổi tập Yoga đầu tiên:\n• Phòng tập đã chuẩn bị sẵn thảm tập tiêu chuẩn, gạch Yoga (block), dây kéo giãn và nước uống miễn phí.\n• Bạn chỉ cần mặc trang phục thể thao co giãn thấm hút mồ hôi, mang theo khăn mặt cá nhân (hoặc thảm riêng nếu thích).\n• Lưu ý: Nên ăn nhẹ trước giờ tập 60–90 phút, không để bụng quá no hoặc quá đói và đến sớm 10 phút để khởi động.",
                'action_label' => 'Xem phụ kiện Yoga →',
                'action_path' => '/product',
                'sort_order' => 7,
            ],
            [
                'category' => 'Tập luyện & Người mới',
                'question' => 'Có được bảo lưu gói tập khi bận công tác hoặc chấn thương không?',
                'keywords' => 'bảo lưu, tạm dừng gói, chấn thương, ốm đau, đi công tác, mang thai, chuyển nhượng gói',
                'answer' => "🛡️ Chính sách bảo lưu gói hội viên:\n• Hội viên đi công tác dài ngày hoặc gặp vấn đề sức khỏe/chấn thương (có giấy xác nhận y tế) được hỗ trợ tạm bảo lưu thời hạn gói tập tối đa 30 ngày tại quầy lễ tân.\n• Nếu bạn bị đau lưng, mỏi cổ vai gáy nhẹ, hãy báo HLV đầu buổi học để được hướng dẫn biến thể động tác trị liệu an toàn.",
                'action_label' => 'Xem các gói hội viên →',
                'action_path' => '/service',
                'sort_order' => 8,
            ],
            [
                'category' => 'Tài khoản & Hỗ trợ',
                'question' => 'Quên mật khẩu tài khoản THREEYOGA thì lấy lại bằng cách nào?',
                'keywords' => 'quên mật khẩu, mất mật khẩu, đổi mật khẩu, mã xác minh, mã 6 số, không đăng nhập được, khôi phục tài khoản',
                'answer' => "🔐 Cách khôi phục mật khẩu bảo mật qua Email:\n1. Vào trang Đăng nhập → chọn 'Quên mật khẩu?'.\n2. Nhập Email hoặc Tên đăng nhập của bạn → hệ thống gửi Mã xác minh 6 chữ số về Gmail đã đăng ký (hiệu lực trong 15 phút).\n3. Nhập đúng mã 6 số kèm mật khẩu mới để hoàn tất đặt lại mật khẩu an toàn.",
                'action_label' => 'Mở trang Đăng nhập →',
                'action_path' => '/login',
                'sort_order' => 9,
            ],
            [
                'category' => 'Tài khoản & Hỗ trợ',
                'question' => 'Số điện thoại hotline và kênh liên hệ hỗ trợ trực tiếp của THREEYOGA?',
                'keywords' => 'liên hệ, hotline, số điện thoại, tổng đài, email hỗ trợ, fanpage, tư vấn trực tiếp, khiếu nại',
                'answer' => "☎️ Thông tin liên hệ chính thức của THREEYOGA:\n• Hotline Lễ tân & CSKH: 0909 333 888 (hoạt động 06:00 – 21:30 hàng ngày).\n• Email hỗ trợ: support@threeyoga.vn\n• Trực tiếp tại quầy lễ tân các cơ sở Bình Chánh & Quận 11, hoặc yêu cầu gặp nhân viên tư vấn ngay trên khung chat này.",
                'action_label' => 'Xem giới thiệu THREEYOGA →',
                'action_path' => '/about',
                'sort_order' => 10,
            ],
        ];

        $stmt = $this->conn->prepare(
            "INSERT INTO chatbot_faqs (category, question, keywords, answer, action_label, action_path, sort_order, is_active)
             VALUES (:category, :question, :keywords, :answer, :action_label, :action_path, :sort_order, 1)"
        );

        foreach ($defaults as $row) {
            $stmt->execute([
                ':category' => $row['category'],
                ':question' => $row['question'],
                ':keywords' => $row['keywords'],
                ':answer' => $row['answer'],
                ':action_label' => $row['action_label'],
                ':action_path' => $row['action_path'],
                ':sort_order' => $row['sort_order'],
            ]);
        }
    }

    public function getActiveFaqs(): array {
        if (!$this->conn) {
            return [];
        }
        try {
            $stmt = $this->conn->query(
                "SELECT id, category, question, keywords, answer, action_label, action_path, sort_order
                 FROM chatbot_faqs
                 WHERE is_active = 1
                 ORDER BY sort_order ASC, id ASC"
            );
            return $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
        } catch (Exception $e) {
            return [];
        }
    }

    /**
     * Tìm câu hỏi thường gặp khớp nhất với câu hỏi người dùng (QW-58)
     */
    public function matchFaq(string $queryLower, array $faqs = []): ?array {
        if (empty($faqs)) {
            $faqs = $this->getActiveFaqs();
        }
        if (empty($faqs) || trim($queryLower) === '') {
            return null;
        }

        $cleanQuery = trim((string)preg_replace('/[?!.,;:"\'()]+/u', ' ', $queryLower));
        $bestFaq = null;
        $bestScore = 0;

        foreach ($faqs as $faq) {
            $score = 0;
            $qNorm = mb_strtolower(trim((string)preg_replace('/[?!.,;:"\'()]+/u', ' ', $faq['question'])), 'UTF-8');

            // 1. Khớp nguyên câu hỏi FAQ (người dùng bấm trực tiếp từ danh sách FAQ)
            if ($cleanQuery === $qNorm || mb_strpos($cleanQuery, $qNorm) !== false) {
                return $faq;
            }

            // 2. Tính điểm theo danh sách cụm từ khóa (keywords)
            $kwList = array_filter(array_map('trim', explode(',', mb_strtolower((string)$faq['keywords'], 'UTF-8'))));
            foreach ($kwList as $kw) {
                if ($kw === '') {
                    continue;
                }
                if (mb_strpos($cleanQuery, $kw) !== false) {
                    // Cụm từ khóa càng dài (càng đặc thù) thì điểm càng cao
                    $wordCount = count(preg_split('/\s+/u', $kw));
                    $score += ($wordCount >= 2) ? (12 + $wordCount * 4) : 7;
                }
            }

            // 3. Điểm thưởng nếu khớp nhiều từ có nghĩa trong tiêu đề câu hỏi
            $stopWords = ['có', 'không', 'là', 'gì', 'như', 'thế', 'nào', 'ở', 'và', 'của', 'cho', 'mình', 'hỏi', 'tại', 'thì', 'được'];
            $qTokens = array_filter(preg_split('/\s+/u', $qNorm), function ($w) use ($stopWords) {
                return mb_strlen($w, 'UTF-8') >= 3 && !in_array($w, $stopWords, true);
            });
            $matchedTokens = 0;
            foreach ($qTokens as $tk) {
                if (mb_strpos($cleanQuery, $tk) !== false) {
                    $matchedTokens++;
                }
            }
            if ($matchedTokens >= 2) {
                $score += $matchedTokens * 4;
            }

            if ($score > $bestScore) {
                $bestScore = $score;
                $bestFaq = $faq;
            }
        }

        return ($bestScore >= 12) ? $bestFaq : null;
    }
}
