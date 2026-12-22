<?php
/**
 * ============================================================================
 * CON AI THỨ 1: CHATBOT TƯ VẤN GÓI TẬP, LỊCH LỚP & BÁN SẢN PHẨM (QW-96)
 * Thư mục: backend/modules/AI_01_SalesChatbot/SalesChatbotAI.php
 * ============================================================================
 * Chức năng:
 * - Xây dựng System Prompt chuẩn hóa tri thức phòng tập THREEYOGA dựa trên dữ liệu CSDL thực tế.
 * - Tích hợp Google Gemini LLM API (generateContent) hỗ trợ hội thoại đa lượt (multi-turn history).
 * - Cơ chế Fallback tri thức nội bộ đảm bảo phản hồi chính xác ngay cả khi chưa cấu hình API key hoặc mất kết nối LLM.
 */

class SalesChatbotAI {
    private $conn;
    private $config;

    public function __construct($dbConn, array $aiConfig = []) {
        $this->conn = $dbConn;
        $this->config = $aiConfig;
    }

    public function respond($message, array $history = [], int $userId = 0, string $customApiKey = ''): array {
        $dbContext = $this->loadShopAndPackageData($userId);
        $q = mb_strtolower(trim((string)$message), 'UTF-8');
        $matchedProducts = $this->findMatchingProducts($q, $dbContext['products']);

        $apiKey = $customApiKey !== ''
            ? $customApiKey
            : trim((string)($this->config['api_key'] ?? ''));

        // 1. Ưu tiên gọi API LLM (Google Gemini) với System Prompt grounded theo CSDL thật (QW-96)
        if ($apiKey !== '' && strlen($apiKey) >= 25 && function_exists('curl_init')) {
            $systemPrompt = $this->buildSystemPrompt($dbContext);
            $llmReply = $this->callGeminiLLM($apiKey, $systemPrompt, $message, $history);

            if ($llmReply !== null) {
                $cards = $this->resolveProductCardsForContext($q, $matchedProducts, $dbContext['products'], $llmReply['actionPath']);
                return [
                    'success' => true,
                    'botType' => 'sales',
                    'usingGemini' => true,
                    'engine' => 'Google Gemini (' . $llmReply['model'] . ')',
                    'reply' => $llmReply['reply'],
                    'followUp' => $llmReply['followUp'],
                    'products' => $cards,
                    'suggestedAction' => $this->mapActionButton($llmReply['actionPath']),
                    'suggestions' => $llmReply['suggestions'],
                ];
            }
        }

        // 2. Fallback tri thức nội bộ khi chưa cấu hình API key thực hoặc LLM hết hạn mức
        $fallback = $this->generateRuleBasedReply($q, $dbContext, $matchedProducts);
        $fallback['usingGemini'] = false;
        $fallback['engine'] = 'THREE AI Knowledge Engine';
        return $fallback;
    }

    /**
     * Xây dựng System Prompt chuẩn hóa tri thức phòng tập THREEYOGA cho LLM (QW-96)
     */
    public function buildSystemPrompt(array $dbContext): string {
        $pkgText = [];
        foreach ($dbContext['packages'] as $p) {
            $priceFmt = number_format((float)$p['price'], 0, ',', '.') . 'đ';
            $sessions = isset($p['sessions']) && (int)$p['sessions'] >= 999
                ? 'Không giới hạn số buổi'
                : ((int)($p['sessions'] ?? 12)) . ' buổi';
            $pkgText[] = "- Gói {$p['name']}: {$priceFmt} / {$p['duration_days']} ngày ({$sessions})";
        }

        $scheduleText = [];
        if (!empty($dbContext['schedules'])) {
            foreach ($dbContext['schedules'] as $s) {
                $roomLabel = !empty($s['room_name']) ? " tại {$s['room_name']}" : '';
                $scheduleText[] = "- {$s['class_name']} ({$s['trainer_name']}): {$s['start_time']} - {$s['end_time']} • {$s['day_of_week']}{$roomLabel}";
            }
        } else {
            $scheduleText = [
                "- Hatha Yoga (HLV Linh Nguyễn): 06:00 – 07:00 • Thứ 2 - 4 - 6 (Cơ bản)",
                "- Yoga bay / Aerial (HLV Thảo Trần): 17:30 – 18:30 • Thứ 2 - 4 - 6 (Nâng cao)",
                "- Vinyasa Yoga (HLV Minh Anh): 18:00 – 19:00 • Thứ 3 - 5 - 7 (Trung cấp)",
                "- Yin Yoga phục hồi (HLV Mai Phương): 19:30 – 20:30 • Hàng ngày (Mọi cấp độ)",
            ];
        }

        $prodText = [];
        foreach (array_slice($dbContext['products'], 0, 20) as $pr) {
            $priceFmt = number_format((float)$pr['price'], 0, ',', '.') . 'đ';
            $cat = !empty($pr['category_name']) ? " [{$pr['category_name']}]" : '';
            $prodText[] = "- {$pr['name']}{$cat}: {$priceFmt} — {$pr['description']}";
        }

        $memberInfo = !empty($dbContext['memberSummary'])
            ? "\nTHÔNG TIN HỘI VIÊN ĐANG CHAT:\n{$dbContext['memberSummary']}\n"
            : '';

        return "Bạn là THREE AI — Trợ lý tư vấn trực tuyến chính thức của trung tâm Yoga & Fitness THREEYOGA.\n"
            . "NGUYÊN TẮC TRẢ LỜI BẮT BUỘC:\n"
            . "1. Xưng 'mình', gọi khách hàng là 'bạn'. Giọng văn thân thiện, rõ ràng, chuyên nghiệp, trả lời ngắn gọn (tối đa 5-7 dòng chính).\n"
            . "2. CHỈ SỬ DỤNG DỮ LIỆU THẬT bên dưới để báo giá gói tập, số buổi, lịch lớp học và sản phẩm. Tuyệt đối KHÔNG tự bịa tên gói, mức giá hoặc khung giờ không có trong dữ liệu.\n"
            . "3. Chính sách THREEYOGA: hỗ trợ thanh toán MoMo trực tuyến hoặc thanh toán trực tiếp tại quầy; gia hạn khi gói còn hạn sẽ được cộng dồn ngày còn lại; đăng ký buổi học trực tuyến nhận mã QR điểm danh và email xác nhận.\n"
            . "4. Ở cuối câu trả lời, luôn xuống dòng ghi đúng 3 dòng định dạng sau để giao diện hiển thị nút điều hướng:\n"
            . "FOLLOW_UP: <1 câu hỏi ngắn gợi mở bước tiếp theo cho khách>\n"
            . "ACTION_PATH: <chọn 1 trong: /service | /class | /product | /login>\n"
            . "SUGGESTIONS: <gợi ý 1> | <gợi ý 2> | <gợi ý 3>\n"
            . $memberInfo . "\n"
            . "DỮ LIỆU GÓI HỘI VIÊN ĐANG MỞ ĐĂNG KÝ:\n" . implode("\n", $pkgText) . "\n\n"
            . "DỮ LIỆU LỊCH LỚP HỌC HIỆN TẠI:\n" . implode("\n", $scheduleText) . "\n\n"
            . "DỮ LIỆU SẢN PHẨM CỬA HÀNG:\n" . implode("\n", $prodText);
    }

    /**
     * Gọi Google Gemini REST API với hội thoại đa lượt (QW-96)
     */
    private function callGeminiLLM(string $apiKey, string $systemPrompt, string $message, array $history): ?array {
        $contents = [];
        foreach (array_slice($history, -8) as $turn) {
            $text = trim((string)($turn['text'] ?? ''));
            if ($text === '') {
                continue;
            }
            $contents[] = [
                'role' => (($turn['sender'] ?? '') === 'user') ? 'user' : 'model',
                'parts' => [['text' => $text]],
            ];
        }

        $contents[] = [
            'role' => 'user',
            'parts' => [['text' => $message]],
        ];

        $configuredModel = trim((string)($this->config['model'] ?? 'gemini-2.5-flash'));
        $modelsToTry = array_values(array_unique(array_filter([
            $configuredModel,
            'gemini-2.5-flash',
            'gemini-2.0-flash',
            'gemini-2.5-flash-lite',
            'gemini-1.5-flash',
        ])));

        foreach ($modelsToTry as $modelName) {
            $url = "https://generativelanguage.googleapis.com/v1beta/models/{$modelName}:generateContent?key={$apiKey}";
            $payload = [
                'system_instruction' => [
                    'parts' => [['text' => $systemPrompt]],
                ],
                'contents' => $contents,
                'generationConfig' => [
                    'temperature' => 0.35,
                    'maxOutputTokens' => 750,
                ],
            ];

            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST => true,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
                CURLOPT_TIMEOUT => 15,
                CURLOPT_SSL_VERIFYPEER => false,
            ]);

            $res = curl_exec($ch);
            $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($code === 200 && $res) {
                $decoded = json_decode($res, true);
                $rawText = $decoded['candidates'][0]['content']['parts'][0]['text'] ?? null;
                if (is_string($rawText) && trim($rawText) !== '') {
                    return $this->parseStructuredLLMOutput($rawText, $modelName);
                }
            } elseif ($code === 400 || $code === 403) {
                // Key không hợp lệ -> dừng sớm không thử lặp các model khác
                error_log("Gemini SalesChatbotAI auth/config error HTTP {$code} on {$modelName}");
                if (strpos((string)$res, 'API_KEY_INVALID') !== false) {
                    break;
                }
            }
        }

        return null;
    }

    private function parseStructuredLLMOutput(string $rawText, string $modelName): array {
        $text = trim($rawText);
        $followUp = '';
        $actionPath = '/service';
        $suggestions = [];

        if (preg_match('/^SUGGESTIONS:\s*(.+)$/im', $text, $m)) {
            $parts = array_map('trim', explode('|', trim($m[1])));
            foreach ($parts as $p) {
                $clean = trim($p, " \t\n\r\0\x0B-*•\"'");
                if ($clean !== '') {
                    $suggestions[] = $clean;
                }
            }
            $text = trim((string)preg_replace('/^SUGGESTIONS:\s*.+$/im', '', $text));
        }

        if (preg_match('/^ACTION_PATH:\s*(\/[a-zA-Z0-9_-]*)/im', $text, $m)) {
            $candidate = trim($m[1]);
            if (in_array($candidate, ['/service', '/class', '/product', '/login'], true)) {
                $actionPath = $candidate;
            }
            $text = trim((string)preg_replace('/^ACTION_PATH:\s*.+$/im', '', $text));
        }

        if (preg_match('/^FOLLOW_UP:\s*(.+)$/im', $text, $m)) {
            $followUp = trim($m[1]);
            $text = trim((string)preg_replace('/^FOLLOW_UP:\s*.+$/im', '', $text));
        }

        return [
            'model' => $modelName,
            'reply' => $text,
            'followUp' => $followUp,
            'actionPath' => $actionPath,
            'suggestions' => array_slice($suggestions, 0, 3),
        ];
    }

    private function mapActionButton(string $actionPath): array {
        switch ($actionPath) {
            case '/class':
                return ['label' => 'Đặt lịch lớp & Lấy QR →', 'path' => '/class'];
            case '/product':
                return ['label' => 'Mở Cửa hàng Sản phẩm →', 'path' => '/product'];
            case '/login':
                return ['label' => 'Đăng nhập Hội viên →', 'path' => '/login'];
            case '/service':
            default:
                return ['label' => 'Xem & Đăng ký Gói hội viên →', 'path' => '/service'];
        }
    }

    private function resolveProductCardsForContext(string $q, array $matchedProducts, array $allProducts, string $actionPath): array {
        if (!empty($matchedProducts)) {
            return $matchedProducts;
        }
        if ($actionPath === '/product' || strpos($q, 'sản phẩm') !== false || strpos($q, 'mua') !== false || strpos($q, 'cửa hàng') !== false) {
            return array_slice($this->formatProductCards($allProducts), 0, 3);
        }
        return [];
    }

    private function generateRuleBasedReply(string $q, array $dbContext, array $matchedProducts): array {
        // 1. Hỏi mua thảm tập / phụ kiện Yoga (category_id = 2)
        if (
            strpos($q, 'thảm') !== false ||
            strpos($q, 'phụ kiện') !== false ||
            strpos($q, 'dây') !== false ||
            strpos($q, 'con lăn') !== false ||
            strpos($q, 'găng') !== false ||
            strpos($q, 'balo') !== false ||
            strpos($q, 'đồng hồ') !== false
        ) {
            $cards = !empty($matchedProducts)
                ? $matchedProducts
                : $this->filterProductsByCategory($dbContext['products'], 2, 4);

            return [
                'success' => true,
                'botType' => 'sales',
                'reply' => "Dưới đây là các phụ kiện & dụng cụ tập Yoga/Gym đang bán chạy nhất tại cửa hàng THREEYOGA (lấy trực tiếp từ kho sản phẩm):",
                'followUp' => "Bạn có thể bấm trực tiếp vào thẻ sản phẩm bên dưới để xem chi tiết và đặt mua ngay!",
                'products' => $cards,
                'suggestedAction' => ['label' => 'Xem toàn bộ cửa hàng →', 'path' => '/product'],
                'suggestions' => ['So sánh các gói hội viên', 'Thực phẩm bổ sung Whey / BCAA', 'Xem lịch lớp Yoga'],
            ];
        }

        // 2. Hỏi mua thực phẩm bổ sung (category_id = 3)
        if (
            strpos($q, 'whey') !== false ||
            strpos($q, 'protein') !== false ||
            strpos($q, 'bổ sung') !== false ||
            strpos($q, 'creatine') !== false ||
            strpos($q, 'bcaa') !== false ||
            strpos($q, 'mass') !== false ||
            strpos($q, 'pre workout') !== false ||
            strpos($q, 'tăng cơ') !== false
        ) {
            $cards = !empty($matchedProducts)
                ? $matchedProducts
                : $this->filterProductsByCategory($dbContext['products'], 3, 4);

            return [
                'success' => true,
                'botType' => 'sales',
                'reply' => "Để phục hồi cơ bắp, tăng năng lượng trước và sau buổi tập, cửa hàng THREEYOGA hiện có sẵn các dòng thực phẩm bổ sung chính hãng sau:",
                'followUp' => "Bạn đang muốn tăng cơ săn chắc (Whey/BCAA) hay tăng năng lượng trước buổi tập (Pre-Workout)?",
                'products' => $cards,
                'suggestedAction' => ['label' => 'Mua thực phẩm bổ sung →', 'path' => '/product'],
                'suggestions' => ['Mua Thảm tập & Phụ kiện Yoga', 'So sánh các gói hội viên', 'Combo cho người mới bắt đầu'],
            ];
        }

        // 3. Hỏi mua thiết bị tập tại nhà (category_id = 1)
        if (
            strpos($q, 'tạ') !== false ||
            strpos($q, 'thiết bị') !== false ||
            strpos($q, 'máy chạy') !== false ||
            strpos($q, 'xe đạp') !== false ||
            strpos($q, 'xà đơn') !== false ||
            strpos($q, 'dumbbell') !== false ||
            strpos($q, 'kettlebell') !== false
        ) {
            $cards = !empty($matchedProducts)
                ? $matchedProducts
                : $this->filterProductsByCategory($dbContext['products'], 1, 4);

            return [
                'success' => true,
                'botType' => 'sales',
                'reply' => "Nếu bạn muốn trang bị thêm dụng cụ tập thể lực tại nhà kết hợp với các buổi Yoga tại phòng tập, dưới đây là các thiết bị đang có sẵn trong kho:",
                'followUp' => "Bấm vào sản phẩm bất kỳ để thêm vào giỏ hàng và thanh toán qua MoMo nhé!",
                'products' => $cards,
                'suggestedAction' => ['label' => 'Xem tất cả thiết bị →', 'path' => '/product'],
                'suggestions' => ['Mua Thảm tập & Phụ kiện Yoga', 'So sánh các gói hội viên', 'Xem lịch lớp Yoga'],
            ];
        }

        // 4. Hỏi chung về mua hàng / sản phẩm / cửa hàng / shop
        if (
            strpos($q, 'sản phẩm') !== false ||
            strpos($q, 'dụng cụ') !== false ||
            strpos($q, 'mua') !== false ||
            strpos($q, 'shop') !== false ||
            strpos($q, 'cửa hàng') !== false ||
            strpos($q, 'giỏ hàng') !== false
        ) {
            $cards = !empty($matchedProducts)
                ? $matchedProducts
                : array_slice($this->formatProductCards($dbContext['products']), 0, 4);

            return [
                'success' => true,
                'botType' => 'sales',
                'reply' => "Cửa hàng THREEYOGA cung cấp 3 nhóm sản phẩm chính:\n• Phụ kiện Yoga & Gym (Thảm Yoga Mat 120k, Dây kháng lực 180k, Con lăn giãn cơ 130k...)\n• Thiết bị tập luyện (Tạ tay, Tạ ấm Kettlebell, Xà đơn, Máy chạy bộ...)\n• Thực phẩm bổ sung (Whey Protein, BCAA, Creatine, Pre-Workout...)",
                'followUp' => "Mình gửi bạn một số sản phẩm nổi bật bên dưới, bạn muốn tìm nhóm sản phẩm nào?",
                'products' => $cards,
                'suggestedAction' => ['label' => 'Mở trang Sản phẩm →', 'path' => '/product'],
                'suggestions' => ['Mua Thảm tập & Phụ kiện Yoga', 'Thực phẩm bổ sung Whey / BCAA', 'Thiết bị & Tạ tập tại nhà'],
            ];
        }

        // 5. Tư vấn / So sánh gói hội viên từ bảng service_packages
        if (
            strpos($q, 'gói') !== false ||
            strpos($q, 'so sánh') !== false ||
            strpos($q, 'giá') !== false ||
            strpos($q, 'khởi đầu') !== false ||
            strpos($q, 'cân bằng') !== false ||
            strpos($q, 'bứt phá') !== false
        ) {
            $pkgLines = [];
            foreach ($dbContext['packages'] as $p) {
                $priceFmt = number_format((float)$p['price'], 0, ',', '.') . 'đ';
                $sessText = isset($p['sessions']) && (int)$p['sessions'] >= 999
                    ? 'Không giới hạn số buổi'
                    : ((int)($p['sessions'] ?? 12)) . ' buổi tập';
                $pkgLines[] = "• Gói {$p['name']} ({$priceFmt} / {$p['duration_days']} ngày): {$sessText}, đặt lớp trực tuyến & hỗ trợ AI 24/7.";
            }

            return [
                'success' => true,
                'botType' => 'sales',
                'reply' => "Bảng giá các Gói Hội Viên đang mở đăng ký tại THREEYOGA:\n" . implode("\n", $pkgLines),
                'followUp' => "Nếu bạn tập đều 3–4 buổi/tuần thì Gói Cân bằng là lựa chọn tối ưu nhất. Bạn muốn đăng ký gói nào?",
                'products' => [],
                'suggestedAction' => ['label' => 'Đăng ký Gói hội viên →', 'path' => '/service'],
                'suggestions' => ['Combo cho người mới bắt đầu', 'Xem lịch các lớp Yoga', 'Mua Thảm tập & Phụ kiện Yoga'],
            ];
        }

        // 6. Tư vấn người mới bắt đầu
        if (
            strpos($q, 'mới tập') !== false ||
            strpos($q, 'người mới') !== false ||
            strpos($q, 'bắt đầu') !== false ||
            strpos($q, 'chọn lớp') !== false ||
            strpos($q, 'combo') !== false
        ) {
            $starterProducts = $this->findMatchingProducts('yoga mat resistance foam', $dbContext['products']);
            return [
                'success' => true,
                'botType' => 'sales',
                'reply' => "Chào mừng bạn mới! Mình gợi ý lộ trình khởi đầu lý tưởng tại THREEYOGA:\n1. Lớp học: Hatha Yoga (06:00 – 07:00, Thứ 2-4-6 cùng HLV Linh Nguyễn) giúp làm quen tư thế cơ bản.\n2. Gói tập: Gói Khởi đầu (590.000đ • 8 buổi/30 ngày) hoặc Gói Cân bằng (990.000đ • 16 buổi/30 ngày).\n3. Phụ kiện nên có: Thảm Yoga cá nhân chống trượt & Dây kháng lực hỗ trợ mở khớp.",
                'followUp' => "Bạn có thể xem nhanh phụ kiện cho người mới hoặc đăng ký gói tập ngay bên dưới:",
                'products' => array_slice($starterProducts, 0, 2),
                'suggestedAction' => ['label' => 'Xem Gói tập cho người mới →', 'path' => '/service'],
                'suggestions' => ['So sánh các gói hội viên', 'Xem lịch các lớp Yoga', 'Mua Thảm tập & Phụ kiện Yoga'],
            ];
        }

        // 7. Tư vấn lịch các lớp Yoga
        if (
            strpos($q, 'lịch') !== false ||
            strpos($q, 'lớp') !== false ||
            strpos($q, 'hatha') !== false ||
            strpos($q, 'vinyasa') !== false ||
            strpos($q, 'yoga bay') !== false ||
            strpos($q, 'yin') !== false
        ) {
            $lines = [];
            if (!empty($dbContext['schedules'])) {
                foreach ($dbContext['schedules'] as $s) {
                    $roomLabel = !empty($s['room_name']) ? " ({$s['room_name']})" : '';
                    $lines[] = "• {$s['class_name']} – {$s['trainer_name']}: {$s['start_time']} - {$s['end_time']} • {$s['day_of_week']}{$roomLabel}";
                }
            } else {
                $lines = [
                    "• Hatha Yoga (HLV Linh Nguyễn): 06:00 – 07:00 • Thứ 2 - 4 - 6",
                    "• Yoga bay / Aerial (HLV Thảo Trần): 17:30 – 18:30 • Thứ 2 - 4 - 6",
                    "• Vinyasa Yoga (HLV Minh Anh): 18:00 – 19:00 • Thứ 3 - 5 - 7",
                    "• Yin Yoga phục hồi (HLV Mai Phương): 19:30 – 20:30 • Hàng ngày",
                ];
            }

            return [
                'success' => true,
                'botType' => 'sales',
                'reply' => "Lịch các lớp Yoga đang mở đăng ký tại THREEYOGA:\n" . implode("\n", $lines),
                'followUp' => "Khi bấm 'Đăng ký lớp', bạn sẽ nhận ngay mã QR check-in và email xác nhận lịch học!",
                'products' => [],
                'suggestedAction' => ['label' => 'Đặt lịch lớp & Lấy QR →', 'path' => '/class'],
                'suggestions' => ['So sánh các gói hội viên', 'Combo cho người mới bắt đầu', 'Mua Thảm tập & Phụ kiện Yoga'],
            ];
        }

        // 8. Mặc định: Giới thiệu Gói tập & Sản phẩm nổi bật
        $featuredCards = array_slice($this->formatProductCards($dbContext['products']), 7, 3);
        return [
            'success' => true,
            'botType' => 'sales',
            'reply' => "Chào bạn! Mình là THREE AI – Trợ lý tư vấn Gói tập, Lịch lớp & Cửa hàng THREEYOGA.\nMình có thể hỗ trợ bạn:\n• Tư vấn & so sánh Gói hội viên phù hợp tần suất tập\n• Tra cứu lịch lớp Yoga & hướng dẫn đặt lớp nhận mã QR\n• Tìm mua Thảm tập, Dụng cụ Gym/Yoga & Thực phẩm bổ sung chính hãng",
            'followUp' => "Bạn đang quan tâm đến Gói tập, Lịch lớp học hay Dụng cụ tập luyện?",
            'products' => $featuredCards,
            'suggestedAction' => ['label' => 'Khám phá Gói hội viên →', 'path' => '/service'],
            'suggestions' => ['So sánh 3 gói hội viên', 'Xem lịch 4 lớp Yoga', 'Mua Thảm tập & Phụ kiện Yoga'],
        ];
    }

    private function loadShopAndPackageData(int $userId = 0): array {
        $packages = [];
        $products = [];
        $schedules = [];
        $memberSummary = '';

        if ($this->conn) {
            try {
                // Lấy các gói đang hiển thị (hỗ trợ cả schema có hoặc chưa có cột is_active / sessions)
                $colsStmt = $this->conn->query("SHOW COLUMNS FROM service_packages");
                $pkgCols = $colsStmt ? $colsStmt->fetchAll(PDO::FETCH_COLUMN, 0) : [];
                $whereActive = in_array('is_active', $pkgCols, true) ? "WHERE is_active = 1" : "";
                $selectSessions = in_array('sessions', $pkgCols, true) ? ", sessions" : "";

                $stmtPkg = $this->conn->query("SELECT id, name, price, duration_days{$selectSessions} FROM service_packages {$whereActive} ORDER BY price ASC, id ASC");
                if ($stmtPkg) {
                    $packages = $stmtPkg->fetchAll(PDO::FETCH_ASSOC);
                }

                $stmtProd = $this->conn->query("SELECT p.id, p.name, p.description, p.price, p.avatar, p.category_id, c.name AS category_name FROM products p LEFT JOIN product_categories c ON p.category_id = c.id ORDER BY p.id ASC");
                if ($stmtProd) {
                    $products = $stmtProd->fetchAll(PDO::FETCH_ASSOC);
                }

                $tblCheck = $this->conn->query("SHOW TABLES LIKE 'class_schedules'");
                if ($tblCheck && $tblCheck->rowCount() > 0) {
                    $stmtSch = $this->conn->query(
                        "SELECT cs.class_name, cs.trainer_name, cs.day_of_week,
                                TIME_FORMAT(cs.start_time, '%H:%i') AS start_time,
                                TIME_FORMAT(cs.end_time, '%H:%i') AS end_time,
                                r.name AS room_name
                         FROM class_schedules cs
                         LEFT JOIN rooms r ON r.id = cs.room_id
                         WHERE cs.status = 'active'
                         ORDER BY cs.id ASC"
                    );
                    if ($stmtSch) {
                        $schedules = $stmtSch->fetchAll(PDO::FETCH_ASSOC);
                    }
                }

                if ($userId > 0) {
                    $uStmt = $this->conn->prepare(
                        "SELECT a.username, a.full_name, sp.name AS package_name, us.end_date, us.status
                         FROM accounts a
                         LEFT JOIN user_services us ON us.user_id = a.id AND us.status = 'active'
                         LEFT JOIN service_packages sp ON sp.id = us.package_id
                         WHERE a.id = :uid
                         ORDER BY us.id DESC
                         LIMIT 1"
                    );
                    $uStmt->execute([':uid' => $userId]);
                    $uRow = $uStmt->fetch(PDO::FETCH_ASSOC);
                    if ($uRow) {
                        $displayName = !empty($uRow['full_name']) ? $uRow['full_name'] : $uRow['username'];
                        $pkgStatus = !empty($uRow['package_name'])
                            ? "Đang sử dụng gói {$uRow['package_name']} (hạn đến {$uRow['end_date']})"
                            : "Chưa có gói hội viên đang hoạt động";
                        $memberSummary = "- Tên hội viên: {$displayName} | Trạng thái gói: {$pkgStatus}";
                    }
                }
            } catch (Exception $e) {
                // Ignore DB error
            }
        }

        return [
            'packages' => $packages,
            'products' => $products,
            'schedules' => $schedules,
            'memberSummary' => $memberSummary,
        ];
    }

    private function formatProductCards(array $products): array {
        $cards = [];
        foreach ($products as $p) {
            $cards[] = [
                'id' => (int)$p['id'],
                'name' => $p['name'],
                'description' => $p['description'],
                'price' => number_format((float)$p['price'], 0, ',', '.') . 'đ',
                'rawPrice' => (float)$p['price'],
                'category' => $p['category_name'] ?? 'Sản phẩm',
                'image' => !empty($p['avatar']) ? '/uploads/products/' . $p['avatar'] : '/images/error/product.png',
                'path' => '/ProductDetail/' . (int)$p['id'],
            ];
        }
        return $cards;
    }

    private function filterProductsByCategory(array $products, int $categoryId, int $limit = 4): array {
        $filtered = array_filter($products, function($p) use ($categoryId) {
            return (int)($p['category_id'] ?? 0) === $categoryId;
        });
        return array_slice($this->formatProductCards(array_values($filtered)), 0, $limit);
    }

    private function findMatchingProducts(string $queryLower, array $products): array {
        $keywords = [
            'thảm' => ['yoga mat', 'thảm'],
            'yoga mat' => ['yoga mat'],
            'resistance' => ['resistance', 'kháng lực'],
            'dây' => ['resistance', 'skipping', 'dây'],
            'con lăn' => ['foam roller', 'con lăn'],
            'foam' => ['foam roller'],
            'găng' => ['gloves', 'găng'],
            'balo' => ['backpack', 'balo'],
            'đai' => ['belt', 'đai'],
            'đồng hồ' => ['watch', 'đồng hồ'],
            'tạ' => ['dumbbell', 'barbell', 'kettlebell', 'tạ'],
            'máy chạy' => ['treadmill', 'chạy bộ'],
            'xe đạp' => ['bike', 'xe đạp'],
            'xà đơn' => ['pull-up', 'xà đơn'],
            'whey' => ['whey', 'protein'],
            'creatine' => ['creatine'],
            'mass' => ['mass'],
            'pre' => ['pre workout'],
            'bcaa' => ['bcaa'],
        ];

        $matched = [];
        foreach ($products as $p) {
            $haystack = mb_strtolower(($p['name'] ?? '') . ' ' . ($p['description'] ?? ''), 'UTF-8');
            foreach ($keywords as $trigger => $terms) {
                if (strpos($queryLower, $trigger) !== false) {
                    foreach ($terms as $t) {
                        if (strpos($haystack, $t) !== false) {
                            $matched[$p['id']] = $p;
                        }
                    }
                }
            }
        }

        return array_slice($this->formatProductCards(array_values($matched)), 0, 4);
    }
}
