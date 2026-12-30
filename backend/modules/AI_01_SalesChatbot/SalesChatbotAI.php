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

require_once(__DIR__ . '/ChatbotFaqModel.php');

class SalesChatbotAI {
    private $conn;
    private $config;
    private $faqModel;

    public function __construct($dbConn, array $aiConfig = []) {
        $this->conn = $dbConn;
        $this->config = $aiConfig;
        $this->faqModel = new ChatbotFaqModel($dbConn);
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
                $matchedFaq = $this->faqModel->matchFaq($q, $dbContext['faqs']);
                $cards = $this->resolveProductCardsForContext($q, $matchedProducts, $dbContext['products'], $llmReply['actionPath']);
                $pkgCards = $this->resolvePackageCardsForContext($q, $dbContext['packages'], $llmReply['actionPath']);
                $clsCards = $this->resolveClassCardsForContext($q, $dbContext['liveClasses'] ?? [], $llmReply['actionPath']);
                return [
                    'success' => true,
                    'botType' => 'sales',
                    'usingGemini' => true,
                    'engine' => 'Google Gemini (' . $llmReply['model'] . ')',
                    'reply' => $llmReply['reply'],
                    'followUp' => $llmReply['followUp'],
                    'faqCategory' => $matchedFaq['category'] ?? null,
                    'classes' => $clsCards,
                    'packages' => $pkgCards,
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
        foreach (($dbContext['liveClasses'] ?? []) as $cls) {
            $slotLabel = "Còn {$cls['availableSlots']}/{$cls['capacity']} chỗ trống";
            $scheduleText[] = "- {$cls['className']} [{$cls['level']}] ({$cls['trainer']}): {$cls['timeSlot']} • {$cls['schedule']} tại {$cls['roomName']} — {$slotLabel}";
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

        $faqText = [];
        foreach (($dbContext['faqs'] ?? []) as $faq) {
            $faqText[] = "- [{$faq['category']}] Hỏi: {$faq['question']}\n  Đáp: " . str_replace("\n", " ", $faq['answer']);
        }
        $faqBlock = !empty($faqText)
            ? "\n\nCƠ SỞ TRI THỨC CÂU HỎI THƯỜNG GẶP (FAQ CHÍNH THỨC):\n" . implode("\n", $faqText)
            : '';

        $adminNoteBlock = !empty($dbContext['customPromptNote'])
            ? "\n\nCHỈ DẪN BỔ SUNG TỪ QUẢN TRỊ VIÊN (QW-61):\n" . $dbContext['customPromptNote']
            : '';

        return "Bạn là THREE AI — Trợ lý tư vấn trực tuyến chính thức của trung tâm Yoga & Fitness THREEYOGA.\n"
            . "NGUYÊN TẮC TRẢ LỜI BẮT BUỘC:\n"
            . "1. Xưng 'mình', gọi khách hàng là 'bạn'. Giọng văn thân thiện, rõ ràng, chuyên nghiệp, trả lời ngắn gọn (tối đa 5-7 dòng chính).\n"
            . "2. CHỈ SỬ DỤNG DỮ LIỆU THẬT bên dưới để báo giá gói tập, số buổi, lịch lớp học, sản phẩm và giải đáp câu hỏi thường gặp (FAQ). Tuyệt đối KHÔNG tự bịa tên gói, mức giá hoặc khung giờ không có trong dữ liệu.\n"
            . "3. Chính sách THREEYOGA: hỗ trợ thanh toán MoMo trực tuyến hoặc thanh toán trực tiếp tại quầy; gia hạn khi gói còn hạn sẽ được cộng dồn ngày còn lại; đăng ký buổi học trực tuyến nhận mã QR điểm danh và email xác nhận.\n"
            . "4. Ở cuối câu trả lời, luôn xuống dòng ghi đúng 3 dòng định dạng sau để giao diện hiển thị nút điều hướng:\n"
            . "FOLLOW_UP: <1 câu hỏi ngắn gợi mở bước tiếp theo cho khách>\n"
            . "ACTION_PATH: <chọn 1 trong: /service | /class | /product | /login>\n"
            . "SUGGESTIONS: <gợi ý 1> | <gợi ý 2> | <gợi ý 3>\n"
            . $memberInfo . "\n"
            . "DỮ LIỆU GÓI HỘI VIÊN ĐANG MỞ ĐĂNG KÝ:\n" . implode("\n", $pkgText) . "\n\n"
            . "DỮ LIỆU LỊCH LỚP HỌC HIỆN TẠI:\n" . implode("\n", $scheduleText) . "\n\n"
            . "DỮ LIỆU SẢN PHẨM CỬA HÀNG:\n" . implode("\n", $prodText)
            . $faqBlock
            . $adminNoteBlock;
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

        $configuredModel = trim((string)($this->config['model'] ?? 'gemini-3.5-flash-lite'));
        $modelsToTry = array_values(array_unique(array_filter([
            $configuredModel,
            'gemini-3.5-flash-lite',
            'gemini-3.8-flash',
            'gemini-2.5-flash',
            'gemini-2.0-flash',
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
                    'maxOutputTokens' => 2048,
                ],
            ];

            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST => true,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
                CURLOPT_TIMEOUT => 25,
                CURLOPT_SSL_VERIFYPEER => false,
            ]);

            $res = curl_exec($ch);
            $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($code === 200 && $res) {
                $decoded = json_decode($res, true);
                $parts = $decoded['candidates'][0]['content']['parts'] ?? [];
                $textChunks = [];
                foreach ($parts as $part) {
                    if (!empty($part['thought'])) continue;
                    if (isset($part['text']) && is_string($part['text'])) {
                        $textChunks[] = $part['text'];
                    }
                }
                $rawText = trim(implode("\n", $textChunks));
                if ($rawText !== '') {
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
        if ($this->isPackageConsultationQuery($q) && strpos($q, 'combo') === false) {
            return [];
        }
        if (!empty($matchedProducts)) {
            return $matchedProducts;
        }
        if ($actionPath === '/product' || strpos($q, 'sản phẩm') !== false || strpos($q, 'mua') !== false || strpos($q, 'cửa hàng') !== false) {
            return array_slice($this->formatProductCards($allProducts), 0, 3);
        }
        return [];
    }

    /**
     * Trả về danh sách thẻ gói tập được đánh dấu đề xuất phù hợp nhu cầu (QW-57)
     */
    private function resolvePackageCardsForContext(string $q, array $packages, string $actionPath): array {
        if (empty($packages)) {
            return [];
        }
        if ($actionPath === '/service' || $this->isPackageConsultationQuery($q)) {
            $analysis = $this->analyzePackageNeed($q, $packages);
            return $this->formatPackageCards($packages, $analysis['recommendedId'], $analysis['maxBudget']);
        }
        return [];
    }

    private function isPackageConsultationQuery(string $q): bool {
        $triggers = [
            'gói', 'hội viên', 'so sánh', 'khởi đầu', 'cân bằng', 'bứt phá',
            'buổi/tuần', 'buổi 1 tuần', 'buổi một tuần', 'ngân sách', 'triệu',
            'dưới 1', 'dưới 600', 'dưới 700', 'tiết kiệm', 'rẻ nhất', 'gia hạn',
            'văn phòng', 'đau lưng', 'vai gáy', 'giảm stress', 'giảm cân',
            'giảm mỡ', 'giữ dáng', 'săn chắc', 'mới tập', 'người mới', 'bắt đầu',
        ];
        foreach ($triggers as $kw) {
            if (strpos($q, $kw) !== false) {
                return true;
            }
        }
        return false;
    }

    /**
     * Phân tích nhu cầu (mục tiêu, tần suất, ngân sách) để chọn gói đề xuất tối ưu (QW-57)
     */
    private function analyzePackageNeed(string $q, array $packages): array {
        $sorted = $packages;
        usort($sorted, function ($a, $b) {
            return ((float)$a['price']) <=> ((float)$b['price']);
        });

        $starter = $sorted[0] ?? null;
        $balanced = $sorted[min(1, count($sorted) - 1)] ?? $starter;
        $pro = $sorted[count($sorted) - 1] ?? $balanced;

        $recommended = $balanced;
        $reason = '';
        $maxBudget = 0.0;
        $intentType = 'compare';

        // 1. Phân tích theo ngân sách (vd: dưới 600k, dưới 1 triệu, 500k - 1tr...)
        if (preg_match('/dưới\s*(\d+(?:[.,]\d+)?)\s*(triệu|tr|k|nghìn|ngàn)/u', $q, $m)) {
            $num = (float)str_replace(',', '.', $m[1]);
            $unit = $m[2];
            $maxBudget = ($unit === 'triệu' || $unit === 'tr') ? $num * 1000000 : $num * 1000;
            $affordable = array_values(array_filter($sorted, function ($p) use ($maxBudget) {
                return (float)$p['price'] <= $maxBudget;
            }));
            if (!empty($affordable)) {
                $recommended = $affordable[count($affordable) - 1];
                $budgetFmt = number_format($maxBudget, 0, ',', '.') . 'đ';
                $intentType = 'budget';
                $reason = "Với ngân sách dưới {$budgetFmt}, **Gói {$recommended['name']}** là lựa chọn tối ưu nhất giúp bạn tối đa số buổi tập trong 30 ngày mà vẫn nằm gọn trong chi phí dự kiến.";
            } else {
                $recommended = $starter;
                $budgetFmt = number_format($maxBudget, 0, ',', '.') . 'đ';
                $starterPrice = number_format((float)$starter['price'], 0, ',', '.') . 'đ';
                $intentType = 'budget';
                $reason = "Hiện mức ngân sách {$budgetFmt} thấp hơn gói cơ bản một chút; gói tiết kiệm nhất tại THREEYOGA là **Gói {$starter['name']} ({$starterPrice})** — tính ra chỉ khoảng 49.000đ/buổi tập cùng HLV.";
            }
        } elseif (strpos($q, 'tiết kiệm') !== false || strpos($q, 'rẻ nhất') !== false || strpos($q, 'sinh viên') !== false || strpos($q, 'khởi đầu') !== false) {
            $recommended = $starter;
            $intentType = 'starter';
            $reason = "**Gói {$recommended['name']}** có chi phí tiết kiệm nhất, rất phù hợp cho học sinh/sinh viên hoặc người muốn trải nghiệm nhịp tập 2–3 buổi/tuần.";
        }
        // 2. Phân tích theo tần suất cao / giảm cân chuyên sâu
        elseif (
            preg_match('/(5|6|7)\s*buổi/u', $q) ||
            strpos($q, 'mỗi ngày') !== false ||
            strpos($q, 'hàng ngày') !== false ||
            strpos($q, 'giảm cân') !== false ||
            strpos($q, 'giảm mỡ') !== false ||
            strpos($q, 'săn chắc') !== false ||
            strpos($q, 'bứt phá') !== false
        ) {
            $recommended = $pro;
            $intentType = 'intensive';
            $reason = "Với mục tiêu giảm mỡ, săn chắc vóc dáng hoặc cường độ tập dày (5–7 buổi/tuần), **Gói {$recommended['name']}** cho phép bạn tập tối đa 30 buổi/tháng (kết hợp Vinyasa Yoga đốt calo & Yoga bay) với chi phí trên mỗi buổi cực tốt.";
        }
        // 3. Phân tích cho dân văn phòng / trị liệu đau mỏi / 3-4 buổi/tuần
        elseif (
            preg_match('/(3|4)\s*buổi/u', $q) ||
            strpos($q, 'văn phòng') !== false ||
            strpos($q, 'đau lưng') !== false ||
            strpos($q, 'vai gáy') !== false ||
            strpos($q, 'giảm stress') !== false ||
            strpos($q, 'thư giãn') !== false ||
            strpos($q, 'cân bằng') !== false
        ) {
            $recommended = $balanced;
            $intentType = 'office_balanced';
            $reason = "Dành cho dân văn phòng hoặc lịch tập đều 3–4 buổi/tuần: **Gói {$recommended['name']}** (20 buổi / 30 ngày) là gói được chọn nhiều nhất, vừa đủ để duy trì kết hợp lớp Hatha mở khớp & Yin Yoga thư giãn cổ vai gáy sau giờ làm.";
        }
        // 4. Phân tích cho người mới bắt đầu / 1-2 buổi/tuần
        elseif (
            preg_match('/(1|2)\s*buổi/u', $q) ||
            strpos($q, 'mới tập') !== false ||
            strpos($q, 'người mới') !== false ||
            strpos($q, 'bắt đầu') !== false
        ) {
            $recommended = $starter;
            $intentType = 'beginner';
            $reason = "Với người mới làm quen Yoga (tập 2–3 buổi/tuần để cơ thể thích nghi dần), **Gói {$recommended['name']}** là bước khởi đầu vừa vặn nhất để học nền tảng Hatha Yoga cùng HLV Linh Nguyễn.";
        }

        return [
            'recommended' => $recommended,
            'recommendedId' => (int)($recommended['id'] ?? 0),
            'reason' => $reason,
            'maxBudget' => $maxBudget,
            'intentType' => $intentType,
        ];
    }

    private function formatPackageCards(array $packages, int $recommendedId = 0, float $maxBudget = 0.0): array {
        $cards = [];
        $total = count($packages);
        foreach (array_values($packages) as $idx => $p) {
            $id = (int)$p['id'];
            $price = (float)$p['price'];
            if ($maxBudget > 0 && $price > $maxBudget && $id !== $recommendedId) {
                continue;
            }
            $days = max(1, (int)($p['duration_days'] ?? 30));
            $sessions = (int)($p['sessions'] ?? 12);
            $isUnlimited = $sessions >= 999;
            $sessionsLabel = $isUnlimited
                ? "Không giới hạn buổi • {$days} ngày"
                : "{$sessions} buổi • {$days} ngày";
            $perSession = (!$isUnlimited && $sessions > 0)
                ? '~' . number_format(round($price / $sessions, -2), 0, ',', '.') . 'đ/buổi'
                : 'Tập mọi khung giờ';

            if ($idx === 0) {
                $suitability = 'Phù hợp người mới • 2–3 buổi/tuần';
                $badge = 'TIẾT KIỆM';
            } elseif ($idx === $total - 1 && $total >= 3) {
                $suitability = 'Giảm cân & chuyên sâu • 5–7 buổi/tuần';
                $badge = 'CHUYÊN SÂU';
            } else {
                $suitability = 'Dân văn phòng & giữ dáng • 3–4 buổi/tuần';
                $badge = 'PHỔ BIẾN NHẤT';
            }

            $cards[] = [
                'id' => $id,
                'name' => 'Gói ' . $p['name'],
                'rawName' => $p['name'],
                'price' => number_format($price, 0, ',', '.') . 'đ',
                'rawPrice' => $price,
                'durationDays' => $days,
                'sessions' => $sessions,
                'sessionsLabel' => $sessionsLabel,
                'pricePerSession' => $perSession,
                'suitability' => $suitability,
                'badge' => $badge,
                'recommended' => ($id === $recommendedId),
                'path' => '/service',
            ];
        }
        return $cards;
    }

    private function buildPackageConsultationReply(string $q, array $dbContext): array {
        $packages = $dbContext['packages'];
        $analysis = $this->analyzePackageNeed($q, $packages);
        $rec = $analysis['recommended'];
        $cards = $this->formatPackageCards($packages, $analysis['recommendedId'], $analysis['maxBudget']);

        $pkgLines = [];
        foreach ($packages as $p) {
            $priceFmt = number_format((float)$p['price'], 0, ',', '.') . 'đ';
            $sess = (int)($p['sessions'] ?? 12);
            $sessText = $sess >= 999 ? 'Không giới hạn buổi' : "{$sess} buổi";
            $star = ((int)$p['id'] === $analysis['recommendedId']) ? ' ⭐ (Đề xuất)' : '';
            $pkgLines[] = "• Gói {$p['name']}{$star}: {$priceFmt} / {$p['duration_days']} ngày ({$sessText})";
        }

        $memberNote = '';
        if (!empty($dbContext['activePackageName'])) {
            $remText = $dbContext['remainingSessions'] !== null
                ? ", còn {$dbContext['remainingSessions']} buổi"
                : '';
            $memberNote = "\n📌 Lưu ý tài khoản của bạn: Bạn đang có gói {$dbContext['activePackageName']} (hạn đến {$dbContext['activeEndDate']}{$remText}). Nếu đăng ký gia hạn ngay bây giờ, hệ thống sẽ tự động cộng dồn thêm ngày và số buổi vào gói hiện tại!";
        } elseif (strpos($q, 'gia hạn') !== false) {
            $memberNote = "\n📌 Chính sách gia hạn THREEYOGA: Khi gói cũ vẫn còn hạn, hệ thống tự động cộng dồn ngày hết hạn mới = ngày hết hạn cũ + số ngày gói mới (không mất ngày hay buổi còn lại).";
        }

        if ($analysis['reason'] !== '') {
            $cleanReason = str_replace('**', '', $analysis['reason']);
            $reply = "🎯 Tư vấn gói tập theo nhu cầu của bạn:\n{$cleanReason}\n\nBảng đối chiếu các gói đang mở đăng ký:\n" . implode("\n", $pkgLines) . $memberNote;
        } else {
            $reply = "Bảng so sánh chi tiết các Gói Hội Viên đang mở đăng ký tại THREEYOGA:\n" . implode("\n", $pkgLines)
                . "\n• Quyền lợi chung: Đặt lớp trực tuyến nhận mã QR điểm danh, email xác nhận tự động & hỗ trợ thanh toán MoMo hoặc tại quầy." . $memberNote;
        }

        $followUp = $rec
            ? "Bạn có thể bấm trực tiếp vào thẻ Gói {$rec['name']} bên dưới để chuyển đến trang đăng ký ngay nhé!"
            : "Bạn đang dự định tập khoảng mấy buổi/tuần để mình chọn gói sát nhất?";

        return [
            'success' => true,
            'botType' => 'sales',
            'reply' => $reply,
            'followUp' => $followUp,
            'packages' => $cards,
            'products' => [],
            'suggestedAction' => ['label' => 'Đăng ký Gói hội viên →', 'path' => '/service'],
            'suggestions' => [
                'Tư vấn gói tập 3 buổi/tuần cho dân văn phòng',
                'Ngân sách dưới 1 triệu nên chọn gói nào?',
                'Tư vấn gói giảm cân & săn chắc vóc dáng',
            ],
        ];
    }

    private function buildFaqReply(array $faq, array $allFaqs): array {
        $related = [];
        foreach ($allFaqs as $item) {
            if ((int)$item['id'] !== (int)$faq['id']) {
                $related[] = $item['question'];
            }
            if (count($related) >= 3) {
                break;
            }
        }

        $action = (!empty($faq['action_label']) && !empty($faq['action_path']))
            ? ['label' => $faq['action_label'], 'path' => $faq['action_path']]
            : ['label' => 'Xem Gói hội viên →', 'path' => '/service'];

        return [
            'success' => true,
            'botType' => 'sales',
            'faqCategory' => $faq['category'],
            'faqQuestion' => $faq['question'],
            'reply' => $faq['answer'],
            'followUp' => "Bạn còn thắc mắc nào khác về {$faq['category']} hoặc muốn xem thêm câu hỏi thường gặp bên dưới không?",
            'packages' => [],
            'products' => [],
            'suggestedAction' => $action,
            'suggestions' => $related,
        ];
    }

    /**
     * Kiểm tra câu hỏi có phải tra cứu lớp học / lịch tập / chỗ trống hay không (QW-59)
     */
    private function isClassScheduleLookupQuery(string $q): bool {
        // Không cướp các câu hỏi FAQ hướng dẫn quy trình điểm danh / hủy lớp / giờ mở cửa
        $faqHowTo = ['cách đặt lớp', 'điểm danh', 'mã qr', 'quét qr', 'trừ buổi', 'hủy lớp', 'hủy lịch', 'giờ mở cửa'];
        foreach ($faqHowTo as $ht) {
            if (strpos($q, $ht) !== false) {
                return false;
            }
        }

        $classTriggers = [
            'chỗ trống', 'còn chỗ', 'bao nhiêu chỗ', 'sĩ số', 'còn trống', 'hết chỗ',
            'lịch lớp', 'lịch tập', 'lịch học', 'xem lịch', 'tra cứu lớp', 'tra cứu lịch',
            'lớp nào', 'có lớp', 'lớp yoga', 'các lớp', '4 lớp',
            'hatha', 'vinyasa', 'yoga bay', 'aerial', 'yin yoga', 'lớp yin',
            'ca sáng', 'ca tối', 'ca chiều', 'lớp sáng', 'lớp tối', 'buổi sáng', 'buổi tối', 'sau giờ làm',
            'thứ 2', 'thứ 3', 'thứ 4', 'thứ 5', 'thứ 6', 'thứ 7', 'chủ nhật', 'hôm nay', 'ngày mai',
            'hlv linh', 'hlv minh anh', 'hlv thảo', 'hlv mai phương',
        ];
        foreach ($classTriggers as $kw) {
            if (strpos($q, $kw) !== false) {
                return true;
            }
        }
        return false;
    }

    private function resolveClassCardsForContext(string $q, array $liveClasses, string $actionPath): array {
        if (empty($liveClasses)) {
            return [];
        }
        if ($actionPath === '/class' || $this->isClassScheduleLookupQuery($q)) {
            $filtered = $this->filterLiveClasses($q, $liveClasses);
            return $filtered['classes'];
        }
        return [];
    }

    private function getVietnameseDayLabel(int $isoDay): string {
        $map = [
            1 => 'Thứ 2',
            2 => 'Thứ 3',
            3 => 'Thứ 4',
            4 => 'Thứ 5',
            5 => 'Thứ 6',
            6 => 'Thứ 7',
            7 => 'Chủ nhật',
        ];
        return $map[$isoDay] ?? 'Thứ 2';
    }

    private function doesScheduleMatchDay(string $scheduleStr, string $targetDay): bool {
        $sLower = mb_strtolower($scheduleStr, 'UTF-8');
        $dLower = mb_strtolower($targetDay, 'UTF-8');
        if (strpos($sLower, 'hàng ngày') !== false || strpos($sLower, 'mỗi ngày') !== false) {
            return true;
        }
        if (strpos($sLower, $dLower) !== false) {
            return true;
        }
        // Xử lý định dạng rút gọn "Thứ 2 - 4 - 6" hoặc "Thứ 3 - 5 - 7"
        if (preg_match('/thứ\s*([2-7])/u', $dLower, $m)) {
            $num = $m[1];
            if (preg_match('/(^|[\s\-–,])' . preg_quote($num, '/') . '($|[\s\-–,])/u', $sLower)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Lọc danh sách lớp theo thứ/hôm nay, buổi sáng/tối, bộ môn, HLV và chỗ trống (QW-59)
     */
    private function filterLiveClasses(string $q, array $liveClasses): array {
        $targetDay = null;
        $dayContextLabel = '';

        if (strpos($q, 'hôm nay') !== false) {
            $targetDay = $this->getVietnameseDayLabel((int)date('N'));
            $dayContextLabel = "hôm nay ({$targetDay})";
        } elseif (strpos($q, 'ngày mai') !== false) {
            $tomorrowIso = ((int)date('N') % 7) + 1;
            $targetDay = $this->getVietnameseDayLabel($tomorrowIso);
            $dayContextLabel = "ngày mai ({$targetDay})";
        } elseif (strpos($q, 'chủ nhật') !== false || strpos($q, 'cuối tuần') !== false) {
            $targetDay = 'Chủ nhật';
            $dayContextLabel = 'Chủ nhật';
        } elseif (preg_match('/thứ\s*([2-7]|hai|ba|tư|năm|sáu|bảy)/u', $q, $m)) {
            $wordMap = ['hai' => '2', 'ba' => '3', 'tư' => '4', 'năm' => '5', 'sáu' => '6', 'bảy' => '7'];
            $num = $wordMap[$m[1]] ?? $m[1];
            $targetDay = "Thứ {$num}";
            $dayContextLabel = $targetDay;
        }

        $shiftFilter = null; // 'morning' | 'evening'
        if (strpos($q, 'sáng') !== false || strpos($q, '06:00') !== false || strpos($q, '6h') !== false) {
            $shiftFilter = 'morning';
        } elseif (
            strpos($q, 'tối') !== false ||
            strpos($q, 'chiều') !== false ||
            strpos($q, 'sau giờ làm') !== false ||
            strpos($q, 'tan làm') !== false
        ) {
            $shiftFilter = 'evening';
        }

        $typeKeyword = null;
        if (strpos($q, 'hatha') !== false) {
            $typeKeyword = 'hatha';
        } elseif (strpos($q, 'vinyasa') !== false) {
            $typeKeyword = 'vinyasa';
        } elseif (strpos($q, 'yoga bay') !== false || strpos($q, 'aerial') !== false) {
            $typeKeyword = 'bay';
        } elseif (strpos($q, 'yin') !== false) {
            $typeKeyword = 'yin';
        }

        $onlyAvailable = (
            strpos($q, 'còn chỗ') !== false ||
            strpos($q, 'chỗ trống') !== false ||
            strpos($q, 'còn trống') !== false
        );

        $matched = [];
        foreach ($liveClasses as $cls) {
            if ($targetDay !== null && !$this->doesScheduleMatchDay($cls['schedule'], $targetDay)) {
                continue;
            }
            if ($shiftFilter !== null && $cls['shift'] !== $shiftFilter) {
                continue;
            }
            if ($typeKeyword !== null) {
                $nameNorm = mb_strtolower($cls['className'], 'UTF-8');
                if (mb_strpos($nameNorm, $typeKeyword) === false) {
                    continue;
                }
            }
            if ($onlyAvailable && $cls['availableSlots'] <= 0) {
                continue;
            }
            $matched[] = $cls;
        }

        $fallbackUsed = false;
        if (empty($matched)) {
            $matched = $liveClasses;
            $fallbackUsed = true;
        }

        $criteriaParts = [];
        if ($dayContextLabel !== '') {
            $criteriaParts[] = "vào {$dayContextLabel}";
        }
        if ($shiftFilter === 'morning') {
            $criteriaParts[] = 'khung giờ buổi sáng';
        } elseif ($shiftFilter === 'evening') {
            $criteriaParts[] = 'khung giờ chiều tối';
        }
        if ($typeKeyword !== null) {
            $criteriaParts[] = 'bộ môn ' . mb_strtoupper($typeKeyword, 'UTF-8');
        }

        return [
            'classes' => $matched,
            'criteriaSummary' => implode(', ', $criteriaParts),
            'fallbackUsed' => $fallbackUsed,
        ];
    }

    private function buildClassLookupReply(string $q, array $dbContext): array {
        $liveClasses = $dbContext['liveClasses'] ?? [];
        $filtered = $this->filterLiveClasses($q, $liveClasses);
        $classes = $filtered['classes'];

        $totalAvailable = 0;
        $lines = [];
        foreach ($classes as $c) {
            $totalAvailable += (int)$c['availableSlots'];
            $slotStatus = $c['availableSlots'] > 0
                ? "Còn {$c['availableSlots']}/{$c['capacity']} chỗ trống"
                : "Đã đầy ({$c['capacity']}/{$c['capacity']})";
            $lines[] = "• {$c['className']} ({$c['level']}) — {$c['timeSlot']} • {$c['schedule']} | {$c['trainer']} | {$slotStatus}";
        }

        if ($filtered['fallbackUsed'] && $filtered['criteriaSummary'] !== '') {
            $header = "Hiện chưa có ca lớp khớp chính xác với tiêu chí ({$filtered['criteriaSummary']}). Mình gửi bạn toàn bộ lịch lớp & số chỗ trống thực tế đang mở đăng ký:";
        } elseif ($filtered['criteriaSummary'] !== '') {
            $count = count($classes);
            $header = "📅 Kết quả tra cứu lịch lớp {$filtered['criteriaSummary']} ({$count} lớp • tổng còn {$totalAvailable} chỗ trống):";
        } else {
            $count = count($classes);
            $header = "📅 Lịch học & số chỗ trống thực tế của {$count} lớp Yoga tại THREEYOGA:";
        }

        return [
            'success' => true,
            'botType' => 'sales',
            'reply' => $header . "\n" . implode("\n", $lines),
            'followUp' => "Bấm 'Đặt lớp →' trên thẻ lớp bất kỳ bên dưới để giữ chỗ, nhận mã QR check-in và email xác nhận tự động nhé!",
            'classes' => $classes,
            'packages' => [],
            'products' => [],
            'suggestedAction' => ['label' => 'Mở trang Đặt lớp & Lấy QR →', 'path' => '/class'],
            'suggestions' => [
                'Hôm nay có lớp Yoga nào còn chỗ trống?',
                'Tra cứu lịch lớp buổi tối sau giờ làm',
                'Tư vấn gói tập phù hợp lịch lớp',
            ],
        ];
    }

    private function generateRuleBasedReply(string $q, array $dbContext, array $matchedProducts): array {
        // 0. ƯU TIÊN TRA CỨU LỚP HỌC, LỊCH TẬP & CHỖ TRỐNG THỰC TẾ (QW-59)
        if ($this->isClassScheduleLookupQuery($q) && !empty($dbContext['liveClasses'])) {
            return $this->buildClassLookupReply($q, $dbContext);
        }

        // 0A. ƯU TIÊN GIẢI ĐÁP CÂU HỎI THƯỜNG GẶP - FAQ (QW-58)
        // Trừ khi người dùng đang yêu cầu tư vấn/so sánh chọn gói tập theo ngân sách hoặc tần suất
        $isExplicitPackageSelection = (
            strpos($q, 'so sánh') !== false ||
            strpos($q, 'tư vấn gói') !== false ||
            strpos($q, 'chọn gói') !== false ||
            strpos($q, 'ngân sách') !== false ||
            strpos($q, 'buổi/tuần') !== false
        );

        if (!$isExplicitPackageSelection) {
            $matchedFaq = $this->faqModel->matchFaq($q, $dbContext['faqs'] ?? []);
            if ($matchedFaq !== null) {
                return $this->buildFaqReply($matchedFaq, $dbContext['faqs'] ?? []);
            }
        }

        // 0B. ƯU TIÊN TƯ VẤN GÓI TẬP & COMBO (QW-57)
        if (strpos($q, 'combo') !== false) {
            $starterProducts = $this->findMatchingProducts('yoga mat resistance foam', $dbContext['products']);
            $pkgCards = $this->formatPackageCards($dbContext['packages'], (int)($dbContext['packages'][0]['id'] ?? 0));
            return [
                'success' => true,
                'botType' => 'sales',
                'reply' => "Chào mừng bạn mới! Mình gợi ý Combo khởi đầu trọn gói tại THREEYOGA:\n1. Gói tập đề xuất: Gói Khởi đầu (590.000đ • 12 buổi / 30 ngày) giúp cơ thể làm quen nhịp tập 3 buổi/tuần.\n2. Lớp học phù hợp: Hatha Yoga cơ bản (06:00 – 07:00, Thứ 2-4-6 cùng HLV Linh Nguyễn).\n3. Phụ kiện nên chuẩn bị: Thảm Yoga cá nhân chống trượt & Dây kháng lực hỗ trợ mở khớp.",
                'followUp' => "Bạn có thể chọn Gói tập hoặc xem phụ kiện dành cho người mới ngay bên dưới:",
                'packages' => array_slice($pkgCards, 0, 2),
                'products' => array_slice($starterProducts, 0, 2),
                'suggestedAction' => ['label' => 'Đăng ký Gói cho người mới →', 'path' => '/service'],
                'suggestions' => ['So sánh 3 gói hội viên', 'Ngân sách dưới 1 triệu nên chọn gói nào?', 'Xem lịch các lớp Yoga'],
            ];
        }

        $hasExplicitProductKeyword = (
            strpos($q, 'thảm') !== false ||
            strpos($q, 'phụ kiện') !== false ||
            strpos($q, 'whey') !== false ||
            strpos($q, 'bcaa') !== false ||
            strpos($q, 'creatine') !== false ||
            strpos($q, 'sản phẩm') !== false ||
            strpos($q, 'cửa hàng') !== false ||
            strpos($q, 'giỏ hàng') !== false ||
            (bool)preg_match('/(^|\s)(tạ|tạ tay|tạ đơn|tạ ấm|máy chạy|xà đơn)(\s|$)/u', $q)
        );

        if (!$hasExplicitProductKeyword && $this->isPackageConsultationQuery($q) && !empty($dbContext['packages'])) {
            return $this->buildPackageConsultationReply($q, $dbContext);
        }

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
                'packages' => [],
                'products' => $cards,
                'suggestedAction' => ['label' => 'Xem toàn bộ cửa hàng →', 'path' => '/product'],
                'suggestions' => ['So sánh 3 gói hội viên', 'Thực phẩm bổ sung Whey / BCAA', 'Xem lịch lớp Yoga'],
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
                'packages' => [],
                'products' => $cards,
                'suggestedAction' => ['label' => 'Mua thực phẩm bổ sung →', 'path' => '/product'],
                'suggestions' => ['Mua Thảm tập & Phụ kiện Yoga', 'Tư vấn gói tập phù hợp nhu cầu', 'Combo cho người mới bắt đầu'],
            ];
        }

        // 3. Hỏi mua thiết bị tập tại nhà (category_id = 1) — dùng ranh giới từ cho 'tạ' để không khớp nhầm chữ 'tại'
        if (
            (bool)preg_match('/(^|\s)(tạ|tạ tay|tạ đơn|tạ ấm|bộ tạ)(\s|$)/u', $q) ||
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
                'packages' => [],
                'products' => $cards,
                'suggestedAction' => ['label' => 'Xem tất cả thiết bị →', 'path' => '/product'],
                'suggestions' => ['Mua Thảm tập & Phụ kiện Yoga', 'Tư vấn gói tập phù hợp nhu cầu', 'Xem lịch lớp Yoga'],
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
                'packages' => [],
                'products' => $cards,
                'suggestedAction' => ['label' => 'Mở trang Sản phẩm →', 'path' => '/product'],
                'suggestions' => ['Mua Thảm tập & Phụ kiện Yoga', 'Thực phẩm bổ sung Whey / BCAA', 'Thiết bị & Tạ tập tại nhà'],
            ];
        }

        // 5. Tư vấn lịch các lớp Yoga (QW-59)
        if (
            strpos($q, 'lịch') !== false ||
            strpos($q, 'lớp') !== false ||
            strpos($q, 'hatha') !== false ||
            strpos($q, 'vinyasa') !== false ||
            strpos($q, 'yoga bay') !== false ||
            strpos($q, 'yin') !== false
        ) {
            return $this->buildClassLookupReply($q, $dbContext);
        }

        // 6. Mặc định: Giới thiệu dịch vụ tư vấn Gói tập & Cửa hàng
        $pkgCards = $this->formatPackageCards($dbContext['packages'], (int)($dbContext['packages'][1]['id'] ?? ($dbContext['packages'][0]['id'] ?? 0)));
        return [
            'success' => true,
            'botType' => 'sales',
            'reply' => "Chào bạn! Mình là THREE AI – Trợ lý tư vấn Gói tập, Lịch lớp & Cửa hàng THREEYOGA.\nMình có thể hỗ trợ bạn:\n• Tư vấn & đề xuất Gói hội viên theo mục tiêu, tần suất tập và ngân sách\n• Tra cứu lịch lớp Yoga & hướng dẫn đặt lớp nhận mã QR\n• Tìm mua Thảm tập, Dụng cụ Gym/Yoga & Thực phẩm bổ sung chính hãng",
            'followUp' => "Bạn có thể chia sẻ số buổi tập/tuần hoặc ngân sách dự kiến, hoặc xem nhanh các gói bên dưới:",
            'packages' => $pkgCards,
            'products' => [],
            'suggestedAction' => ['label' => 'Khám phá Gói hội viên →', 'path' => '/service'],
            'suggestions' => ['Tư vấn gói tập 3 buổi/tuần cho dân văn phòng', 'Ngân sách dưới 1 triệu nên chọn gói nào?', 'Xem lịch các lớp Yoga'],
        ];
    }

    private function loadShopAndPackageData(int $userId = 0): array {
        $packages = [];
        $products = [];
        $schedules = [];
        $memberSummary = '';
        $activePackageName = '';
        $activeEndDate = '';
        $remainingSessions = null;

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
                        "SELECT cs.id, cs.room_id, cs.class_name, cs.trainer_name, cs.day_of_week,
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
                    $usColsStmt = $this->conn->query("SHOW COLUMNS FROM user_services");
                    $usCols = $usColsStmt ? $usColsStmt->fetchAll(PDO::FETCH_COLUMN, 0) : [];
                    $remColSql = in_array('remaining_sessions', $usCols, true) ? ", us.remaining_sessions" : "";

                    $uStmt = $this->conn->prepare(
                        "SELECT a.username, a.full_name, sp.name AS package_name, us.end_date, us.status{$remColSql}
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
                        if (!empty($uRow['package_name'])) {
                            $activePackageName = (string)$uRow['package_name'];
                            $activeEndDate = (string)$uRow['end_date'];
                            if (array_key_exists('remaining_sessions', $uRow) && $uRow['remaining_sessions'] !== null) {
                                $remainingSessions = (int)$uRow['remaining_sessions'];
                            }
                            $remNote = $remainingSessions !== null ? ", còn {$remainingSessions} buổi" : "";
                            $pkgStatus = "Đang sử dụng gói {$activePackageName} (hạn đến {$activeEndDate}{$remNote})";
                        } else {
                            $pkgStatus = "Chưa có gói hội viên đang hoạt động";
                        }
                        $memberSummary = "- Tên hội viên: {$displayName} | Trạng thái gói: {$pkgStatus}";
                    }
                }
            } catch (Exception $e) {
                // Ignore DB error
            }
        }

        $customPromptNote = '';
        if ($this->conn) {
            try {
                $setCheck = $this->conn->query("SHOW TABLES LIKE 'chatbot_settings'");
                if ($setCheck && $setCheck->rowCount() > 0) {
                    $nStmt = $this->conn->query("SELECT setting_value FROM chatbot_settings WHERE setting_key = 'custom_prompt_note' LIMIT 1");
                    if ($nStmt) {
                        $customPromptNote = trim((string)$nStmt->fetchColumn());
                    }
                }
            } catch (Exception $e) {
                // Ignore
            }
        }

        $liveClasses = $this->buildLiveClassesCatalog($schedules);

        return [
            'packages' => $packages,
            'products' => $products,
            'schedules' => $schedules,
            'liveClasses' => $liveClasses,
            'faqs' => $this->faqModel ? $this->faqModel->getActiveFaqs() : [],
            'customPromptNote' => $customPromptNote,
            'memberSummary' => $memberSummary,
            'activePackageName' => $activePackageName,
            'activeEndDate' => $activeEndDate,
            'remainingSessions' => $remainingSessions,
        ];
    }

    /**
     * Tổng hợp danh sách lớp học kèm phòng tập, lịch học và số chỗ trống thực tế từ CSDL (QW-59)
     */
    private function buildLiveClassesCatalog(array $dbSchedules): array {
        $roomsById = [];
        $bookedByRoom = [];

        if ($this->conn) {
            try {
                $rStmt = $this->conn->query("SELECT id, name, description FROM rooms ORDER BY id ASC");
                if ($rStmt) {
                    foreach ($rStmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
                        $roomsById[(int)$r['id']] = $r;
                    }
                }

                $cbCheck = $this->conn->query("SHOW TABLES LIKE 'class_bookings'");
                if ($cbCheck && $cbCheck->rowCount() > 0) {
                    $bStmt = $this->conn->query(
                        "SELECT room_id, COUNT(*) AS cnt
                         FROM class_bookings
                         WHERE status = 'registered'
                         GROUP BY room_id"
                    );
                    if ($bStmt) {
                        foreach ($bStmt->fetchAll(PDO::FETCH_ASSOC) as $b) {
                            $bookedByRoom[(int)$b['room_id']] = (int)$b['cnt'];
                        }
                    }
                }
            } catch (Exception $e) {
                // Fallback
            }
        }

        // 4 lớp chuẩn trên trang /class gắn trực tiếp với rooms (id 1..4) và số lượng thảm/võng thực tế
        $coreTemplates = [
            [
                'roomId' => 1,
                'className' => 'Hatha Yoga',
                'level' => 'Cơ bản',
                'trainer' => 'HLV Linh Nguyễn',
                'schedule' => 'Thứ 2 - 4 - 6',
                'timeSlot' => '06:00 – 07:00',
                'shift' => 'morning',
                'capacity' => 20,
                'defaultRoom' => 'Hatha Yoga Studio',
                'defaultAddress' => 'Tầng 2, 302 Lê Văn Trúc, TP. Thủ Đức, TP.HCM',
            ],
            [
                'roomId' => 2,
                'className' => 'Vinyasa Yoga',
                'level' => 'Trung cấp',
                'trainer' => 'HLV Minh Anh',
                'schedule' => 'Thứ 3 - 5 - 7',
                'timeSlot' => '18:00 – 19:00',
                'shift' => 'evening',
                'capacity' => 25,
                'defaultRoom' => 'Vinyasa Yoga Studio',
                'defaultAddress' => 'Tầng 3, 45/9 Nguyễn Hải Minh, Gò Vấp, TP.HCM',
            ],
            [
                'roomId' => 3,
                'className' => 'Yoga bay (Aerial)',
                'level' => 'Nâng cao',
                'trainer' => 'HLV Thảo Trần',
                'schedule' => 'Thứ 2 - 4 - 6',
                'timeSlot' => '17:30 – 18:30',
                'shift' => 'evening',
                'capacity' => 16,
                'defaultRoom' => 'Aerial Yoga Studio',
                'defaultAddress' => 'Tầng 4, 1287 Hoa Phượng Tím, Quận 11, TP.HCM',
            ],
            [
                'roomId' => 4,
                'className' => 'Yin Yoga phục hồi',
                'level' => 'Mọi cấp độ',
                'trainer' => 'HLV Mai Phương',
                'schedule' => 'Hàng ngày',
                'timeSlot' => '19:30 – 20:30',
                'shift' => 'evening',
                'capacity' => 20,
                'defaultRoom' => 'Yin & Zen Yoga Studio',
                'defaultAddress' => 'Tầng 2, 69 Phạm Hùng, Bình Chánh, TP.HCM',
            ],
        ];

        $catalog = [];
        foreach ($coreTemplates as $tpl) {
            $rid = $tpl['roomId'];
            $roomRow = $roomsById[$rid] ?? null;
            $booked = $bookedByRoom[$rid] ?? 0;
            $cap = $tpl['capacity'];
            $avail = max(0, $cap - $booked);

            $catalog[] = [
                'id' => 'core_' . $rid,
                'roomId' => $rid,
                'className' => $tpl['className'],
                'level' => $tpl['level'],
                'trainer' => $tpl['trainer'],
                'schedule' => $tpl['schedule'],
                'timeSlot' => $tpl['timeSlot'],
                'shift' => $tpl['shift'],
                'roomName' => $roomRow['name'] ?? $tpl['defaultRoom'],
                'address' => $roomRow['description'] ?? $tpl['defaultAddress'],
                'capacity' => $cap,
                'bookedCount' => $booked,
                'availableSlots' => $avail,
                'path' => '/class',
            ];
        }

        // Bổ sung các ca lớp xếp lịch động từ bảng class_schedules (nếu khác ca mặc định)
        $capacityByRoom = [1 => 20, 2 => 25, 3 => 16, 4 => 20];
        foreach ($dbSchedules as $idx => $s) {
            $rid = isset($s['room_id']) ? (int)$s['room_id'] : 1;
            $startHour = (int)substr((string)($s['start_time'] ?? '06:00'), 0, 2);
            $cap = $capacityByRoom[$rid] ?? 20;
            $booked = $bookedByRoom[$rid] ?? 0;
            $avail = max(0, $cap - $booked);
            $rawName = trim((string)($s['class_name'] ?? 'Yoga Class'));
            // Chuẩn hóa lỗi gõ thường gặp nếu dữ liệu test ghi 'yoya'
            $cleanName = preg_replace('/^yoya\b/iu', 'Yoga', $rawName);
            $cleanName = mb_convert_case($cleanName, MB_CASE_TITLE, 'UTF-8');

            $catalog[] = [
                'id' => 'sch_' . ($s['id'] ?? ($idx + 1)),
                'roomId' => $rid,
                'className' => $cleanName . ' (Ca bổ sung)',
                'level' => 'Theo ca xếp lịch',
                'trainer' => $s['trainer_name'] ?? 'HLV THREEYOGA',
                'schedule' => $s['day_of_week'] ?? 'Hàng tuần',
                'timeSlot' => ($s['start_time'] ?? '06:00') . ' – ' . ($s['end_time'] ?? '07:00'),
                'shift' => ($startHour < 12) ? 'morning' : 'evening',
                'roomName' => $s['room_name'] ?? ($roomsById[$rid]['name'] ?? 'Studio THREEYOGA'),
                'address' => $roomsById[$rid]['description'] ?? 'THREEYOGA Center, TP.HCM',
                'capacity' => $cap,
                'bookedCount' => $booked,
                'availableSlots' => $avail,
                'path' => '/class',
            ];
        }

        return $catalog;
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
            'tạ tay' => ['dumbbell', 'barbell', 'kettlebell', 'tạ'],
            'tạ ấm' => ['kettlebell', 'tạ'],
            'dumbbell' => ['dumbbell'],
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
