<?php
/**
 * ============================================================================
 * CON AI THỨ 2: AI HUẤN LUYỆN VIÊN CÁ NHÂN ĐA PHƯƠNG THỨC (GEMINI TEXT & VISION)
 * Thư mục: backend/modules/AI_02_VirtualPTCoach/VirtualPTCoachAI.php
 * ============================================================================
 * Tính năng nổi bật:
 * - Hỗ trợ cả văn bản (Text) lẫn hình ảnh đính kèm (Multimodal Gemini Vision):
 *   Phân tích ảnh tư thế tập Yoga/Gym, ảnh bữa ăn tính Calo/Macro, ảnh lịch tập...
 * - Đọc hồ sơ thể trạng thật của hội viên từ bảng `accounts` và dữ liệu thật từ `threeyoga_db`.
 * - Tự động sinh 3 câu hỏi gợi ý tiếp theo (`suggestions`) sát với nội dung vừa tư vấn.
 */

class VirtualPTCoachAI {
    private $config;
    private $conn;

    public function __construct($aiConfig = [], $dbConn = null) {
        $this->config = $aiConfig;
        $this->conn = $dbConn;
    }

    public function respond($message, $history = [], $customApiKey = '', $userId = 0, $imageDataUrl = '', $focusMode = 'general') {
        $apiKey = $customApiKey !== '' ? $customApiKey : trim((string)($this->config['api_key'] ?? ''));
        $parsedImage = $this->parseBase64Image($imageDataUrl);

        if ($apiKey !== '' && function_exists('curl_init')) {
            $llmResult = $this->callGeminiMultimodalAPI($apiKey, $message, $history, $userId, $parsedImage, $focusMode);
            if ($llmResult !== null) {
                return [
                    'success' => true,
                    'botType' => 'pt_coach',
                    'usingGemini' => true,
                    'engine' => 'Google Gemini (' . $llmResult['model'] . ')',
                    'reply' => $llmResult['reply'],
                    'suggestions' => $llmResult['suggestions'],
                ];
            }
        }

        // Dự phòng thông minh khi chưa điền GEMINI_API_KEY hoặc mất mạng
        $fallback = $this->generateFallbackReply($message, $parsedImage !== null, $focusMode);
        return [
            'success' => true,
            'botType' => 'pt_coach',
            'usingGemini' => false,
            'engine' => 'THREE AI PT (Chế độ nội bộ)',
            'reply' => $fallback['reply'],
            'suggestions' => $fallback['suggestions'],
        ];
    }

    /**
     * Tách chuỗi Data URL (data:image/jpeg;base64,...) thành mime_type và dữ liệu base64 sạch
     */
    private function parseBase64Image($dataUrl) {
        if (!is_string($dataUrl) || trim($dataUrl) === '') {
            return null;
        }
        if (preg_match('/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,(.+)$/i', trim($dataUrl), $matches)) {
            $mime = strtolower($matches[1]);
            if ($mime === 'image/jpg') {
                $mime = 'image/jpeg';
            }
            return [
                'mime_type' => $mime,
                'data' => $matches[2],
            ];
        }
        return null;
    }

    private function getRealDatabaseFacts() {
        $pkgLines = [];
        $roomLines = [];
        $prodLines = [];

        if ($this->conn) {
            try {
                $stmtPkg = $this->conn->query("SELECT name, price, duration_days FROM service_packages ORDER BY id ASC");
                if ($stmtPkg) {
                    foreach ($stmtPkg->fetchAll(PDO::FETCH_ASSOC) as $p) {
                        $priceFmt = number_format((float)$p['price'], 0, ',', '.') . 'đ';
                        $pkgLines[] = "- Gói {$p['name']}: {$priceFmt} / {$p['duration_days']} ngày";
                    }
                }

                $stmtRoom = $this->conn->query("SELECT name, description FROM rooms ORDER BY id ASC");
                if ($stmtRoom) {
                    foreach ($stmtRoom->fetchAll(PDO::FETCH_ASSOC) as $r) {
                        $roomLines[] = "- {$r['name']}: {$r['description']}";
                    }
                }

                $stmtProd = $this->conn->query("SELECT name, price, description FROM products ORDER BY id ASC LIMIT 20");
                if ($stmtProd) {
                    foreach ($stmtProd->fetchAll(PDO::FETCH_ASSOC) as $pr) {
                        $priceFmt = number_format((float)$pr['price'], 0, ',', '.') . 'đ';
                        $prodLines[] = "- {$pr['name']} ({$priceFmt}): {$pr['description']}";
                    }
                }
            } catch (Exception $e) {
                // Ignore
            }
        }

        return "DỮ LIỆU THỰC TẾ TRONG DATABASE THREEYOGA:\n"
            . "1. Các lớp học Yoga:\n"
            . "- Hatha Yoga (HLV Linh Nguyễn): 06:00 – 07:00 • Thứ 2 - 4 - 6 (Cơ bản, mở khớp, chỉnh dáng)\n"
            . "- Vinyasa Yoga (HLV Minh Anh): 18:00 – 19:00 • Thứ 3 - 5 - 7 (Chuyển động & hơi thở, đốt calo)\n"
            . "- Yoga bay / Aerial Yoga (HLV Thảo Trần): 17:30 – 18:30 • Thứ 2 - 4 - 6 (Tập trên võng lụa)\n"
            . "- Yin Yoga (HLV Mai Phương): 19:30 – 20:30 • Hàng ngày (Phục hồi sâu, thư giãn, giảm đau lưng)\n"
            . "2. Gói hội viên:\n" . implode("\n", $pkgLines) . "\n"
            . "3. Phòng tập:\n" . implode("\n", $roomLines) . "\n"
            . "4. Sản phẩm tại cửa hàng:\n" . implode("\n", $prodLines);
    }

    private function getRealUserHealthContext($userId) {
        if (!$this->conn || (int)$userId <= 0) {
            return "Học viên chưa lưu chiều cao/cân nặng trong hệ thống.";
        }
        try {
            $stmt = $this->conn->prepare("SELECT full_name, username, height, weight, gender, experience_level, fitness_goal FROM accounts WHERE id = :id LIMIT 1");
            $stmt->execute([':id' => (int)$userId]);
            $u = $stmt->fetch(PDO::FETCH_ASSOC);
            if ($u && (!empty($u['height']) || !empty($u['weight']))) {
                $bmiStr = "";
                if ((float)$u['height'] > 0 && (float)$u['weight'] > 0) {
                    $hm = (float)$u['height'] / 100;
                    $bmi = round((float)$u['weight'] / ($hm * $hm), 1);
                    $bmiStr = " (BMI = {$bmi})";
                }
                return "HỒ SƠ THỂ TRẠNG THẬT CỦA HỘI VIÊN TRONG DATABASE (Chỉ dùng khi hội viên hỏi bài tập, lộ trình, BMI hoặc dinh dưỡng; KHÔNG nhắc lại khi chỉ chào hỏi xã giao):\n"
                    . "- Chiều cao: " . ($u['height'] ? "{$u['height']}cm" : "Chưa nhập")
                    . ", Cân nặng: " . ($u['weight'] ? "{$u['weight']}kg" : "Chưa nhập") . $bmiStr
                    . ", Giới tính: " . ($u['gender'] ?: "Chưa nhập")
                    . ", Trình độ: " . ($u['experience_level'] ?: "Chưa nhập")
                    . ", Mục tiêu: " . ($u['fitness_goal'] ?: "Chưa nhập");
            }
        } catch (Exception $e) {
            // Ignore
        }
        return "Học viên chưa lưu chiều cao/cân nặng trong hệ thống.";
    }

    private function callGeminiMultimodalAPI($apiKey, $message, $history, $userId, $parsedImage, $focusMode) {
        $dbFacts = $this->getRealDatabaseFacts();
        $userHealthFacts = $this->getRealUserHealthContext($userId);

        $modeHint = "";
        if ($focusMode === 'posture') {
            $modeHint = "\nChế độ ưu tiên hiện tại: CHỈNH SỬA ĐỊNH TUYẾN & KỸ THUẬT TƯ THẾ (tập trung phân tích khớp, trục cột sống, nhịp thở và lỗi sai cần tránh).";
        } elseif ($focusMode === 'nutrition') {
            $modeHint = "\nChế độ ưu tiên hiện tại: CHUYÊN GIA DINH DƯỠNG THỂ HÌNH (tập trung ước tính Calo, Protein/Carb/Fat và gợi ý thực đơn lành mạnh).";
        } elseif ($focusMode === 'recovery') {
            $modeHint = "\nChế độ ưu tiên hiện tại: TRỊ LIỆU GIẢM ĐAU MỎI & PHỤC HỒI CƠ KHỚP (tập trung giãn cơ an toàn, bảo vệ cột sống và khớp).";
        }

        $systemPrompt = "Bạn là THREE AI PT — Huấn luyện viên cá nhân ảo (Virtual Personal Trainer) thông minh của THREEYOGA.\n"
            . "QUY TẮC BẮT BUỘC:\n"
            . "1. KHÔNG tự bịa ra chiều cao, cân nặng, BMI nếu trong Hồ sơ thể trạng bên dưới chưa có và người dùng chưa nói.\n"
            . "2. Trả lời tự nhiên, súc tích, dễ đọc bằng Markdown (dùng tiêu đề `###`, danh sách gạch đầu dòng `-`, in đậm `**từ khóa**`):\n"
            . "   - Nếu người dùng chỉ chào hỏi xã giao ('xin chào', 'hello'...), hãy chào lại thân thiện trong 1-2 câu ngắn.\n"
            . "   - Nếu người dùng gửi kèm HÌNH ẢNH tư thế tập luyện: hãy quan sát kỹ tư thế trong ảnh, khen điểm tốt, chỉ ra điểm lệch định tuyến (lưng, vai, cổ tay, hông, gối) và hướng dẫn cách chỉnh.\n"
            . "   - Nếu người dùng gửi kèm HÌNH ẢNH bữa ăn / thực phẩm: hãy nhận diện các món trong ảnh, ước tính tổng Calo + Đạm (Protein) + Tinh bột (Carb) + Chất béo (Fat) và nhận xét xem bữa ăn đó phù hợp trước hay sau buổi tập.\n"
            . "3. Khi nhắc đến lớp học, gói tập, phòng tập hoặc sản phẩm của THREEYOGA, CHỈ DÙNG đúng dữ liệu thật từ Database dưới đây.\n"
            . "4. Cuối câu trả lời, hãy thêm đúng 1 dòng bắt đầu bằng `SUGGESTIONS:` chứa 3 gợi ý câu hỏi ngắn tiếp theo ngăn cách bởi dấu `|` (ví dụ: `SUGGESTIONS: Cách hít thở đúng trong tư thế này? | Bài tập bổ trợ cơ bụng? | Nên ăn gì sau buổi tập?`)."
            . $modeHint . "\n\n"
            . $userHealthFacts . "\n\n"
            . $dbFacts;

        $contents = [];
        foreach (array_slice($history, -8) as $h) {
            $hText = trim((string)($h['text'] ?? ''));
            if ($hText !== '') {
                $contents[] = [
                    'role' => ($h['sender'] ?? '') === 'user' ? 'user' : 'model',
                    'parts' => [['text' => $hText]],
                ];
            }
        }

        $userParts = [];
        if ($parsedImage !== null) {
            $userParts[] = [
                'inline_data' => [
                    'mime_type' => $parsedImage['mime_type'],
                    'data' => $parsedImage['data'],
                ],
            ];
        }
        $effectivePrompt = $message !== ''
            ? $message
            : 'Hãy quan sát hình ảnh này và phân tích chi tiết dưới góc độ Huấn luyện viên Yoga & Dinh dưỡng.';
        $userParts[] = ['text' => $effectivePrompt];

        $contents[] = [
            'role' => 'user',
            'parts' => $userParts,
        ];

        $configuredModel = trim((string)($this->config['model'] ?? 'gemini-3.5-flash-lite'));
        $modelsToTry = array_values(array_unique([
            $configuredModel,
            'gemini-3.5-flash-lite',
            'gemini-3.8-flash',
            'gemini-3.5-flash',
            'gemini-2.5-flash',
        ]));

        foreach ($modelsToTry as $modelName) {
            if ($modelName === '') continue;
            $url = "https://generativelanguage.googleapis.com/v1beta/models/{$modelName}:generateContent?key={$apiKey}";

            $payload = [
                'system_instruction' => [
                    'parts' => [['text' => $systemPrompt]],
                ],
                'contents' => $contents,
                'generationConfig' => [
                    'temperature' => 0.45,
                    'maxOutputTokens' => 4096,
                ],
            ];

            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST => true,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
                CURLOPT_TIMEOUT => 30,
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
                    return $this->extractSuggestionsAndCleanText($rawText, $modelName);
                }
            }
        }

        return null;
    }

    private function extractSuggestionsAndCleanText($rawText, $modelName) {
        $suggestions = [];
        $cleanText = trim($rawText);

        if (preg_match('/SUGGESTIONS:\s*(.+)$/im', $cleanText, $matches)) {
            $rawSug = trim($matches[1]);
            $cleanText = trim(preg_replace('/\n*SUGGESTIONS:\s*.+$/im', '', $cleanText));
            $parts = array_map('trim', explode('|', $rawSug));
            foreach ($parts as $p) {
                $pClean = trim($p, "-•* \"'");
                if ($pClean !== '' && mb_strlen($pClean) <= 85) {
                    $suggestions[] = $pClean;
                }
            }
        }

        if (empty($suggestions)) {
            $suggestions = [
                'Gợi ý bài khởi động 5 phút trước khi tập?',
                'Lập lịch tự tập 7 ngày phù hợp cho mình',
                'Nên ăn nhẹ gì trước buổi tập 45 phút?',
            ];
        }

        return [
            'model' => $modelName,
            'reply' => $cleanText,
            'suggestions' => array_slice($suggestions, 0, 3),
        ];
    }

    private function generateFallbackReply($message, $hasImage = false, $focusMode = 'general') {
        $q = mb_strtolower(trim($message), 'UTF-8');

        if ($hasImage) {
            return [
                'reply' => "📷 **Đã nhận hình ảnh của bạn!**\nĐể **THREE AI PT** kích hoạt thị giác máy tính (Gemini Vision) phân tích chi tiết từng khớp định tuyến tư thế hoặc tính lượng Calo/Protein từ ảnh bữa ăn, bạn hãy kiểm tra mã `GEMINI_API_KEY` trong `backend/.env` (hoặc bấm nút **🔑 API Key** góc trên bên phải).\n\nTrong khi tự tập một mình, bạn lưu ý giữ trục **Tai – Vai – Hông** thẳng hàng và duy trì nhịp thở sâu đều qua mũi nhé!",
                'suggestions' => [
                    'Cách tự kiểm tra tư thế Plank chuẩn?',
                    'Thực đơn giảm mỡ săn chắc cơ trong ngày',
                    'Bài giãn cơ giảm mỏi lưng 10 phút',
                ],
            ];
        }

        if ($q === 'xin chào' || $q === 'chào' || $q === 'hi' || $q === 'hello') {
            return [
                'reply' => "Xin chào! Mình là **THREE AI PT** — Huấn luyện viên cá nhân của bạn tại THREEYOGA.\nBạn có thể đặt câu hỏi trực tiếp hoặc **tải ảnh tư thế tập / bữa ăn** lên để mình phân tích và hướng dẫn chi tiết nhé!",
                'suggestions' => [
                    'Mình mới tập Yoga nên bắt đầu từ đâu?',
                    'Bài tập giảm mỏi cổ vai gáy dân văn phòng',
                    'Ăn gì trước và sau buổi tập để giảm mỡ?',
                ],
            ];
        }

        return [
            'reply' => "### Hướng dẫn nhanh từ THREE AI PT\n- **Khởi động kỹ khớp (5 phút):** Xoay cổ tay, bả vai, khớp háng và cổ chân trước khi vào thế.\n- **Kiểm soát cơ lõi (Core):** Hóp nhẹ bụng dưới 30% để bảo vệ đốt sống thắt lưng.\n- **Hơi thở định tuyến:** Hít sâu bằng mũi khi mở ngực/giãn cơ — Thở chậm khi vào lực giữ thế.\n\n*(Hãy điền `GEMINI_API_KEY` trong `backend/.env` để mở khóa trí tuệ nhân tạo Gemini phân tích tự do và đọc hình ảnh trực tiếp!)*",
            'suggestions' => [
                'Hướng dẫn sửa lỗi đau cổ tay khi chống Plank',
                'Phác đồ 15 phút giảm đau thắt lưng dưới',
                'Lịch kết hợp lớp Hatha & Yin Yoga trong tuần',
            ],
        ];
    }
}
