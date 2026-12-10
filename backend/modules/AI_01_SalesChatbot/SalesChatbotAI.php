<?php
/**
 * ============================================================================
 * CON AI THỨ 1: CHATBOX TƯ VẤN GÓI TẬP, LỊCH LỚP & BÁN SẢN PHẨM (BONG BÓNG GÓC PHẢI)
 * Thư mục: backend/modules/AI_01_SalesChatbot/SalesChatbotAI.php
 * ============================================================================
 * Chức năng:
 * - Tư vấn & so sánh 3 gói hội viên (Khởi đầu 590k, Cân bằng 990k, Bứt phá 1.490k) từ bảng `service_packages`.
 * - Tư vấn lịch 4 lớp Yoga (Hatha, Vinyasa, Yoga bay, Yin Yoga) & hướng dẫn lấy mã QR Check-in.
 * - Tìm kiếm và hiển thị Thẻ Sản Phẩm (Ảnh, Tên, Giá, Nút Mua ngay) trực tiếp từ bảng `products`.
 */

class SalesChatbotAI {
    private $conn;

    public function __construct($dbConn) {
        $this->conn = $dbConn;
    }

    public function respond($message) {
        $dbContext = $this->loadShopAndPackageData();
        $q = mb_strtolower(trim($message), 'UTF-8');
        $matchedProducts = $this->findMatchingProducts($q, $dbContext['products']);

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
            ];
        }

        // 2. Hỏi mua thực phẩm bổ sung / Whey / BCAA / Creatine / Pre-workout (category_id = 3)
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
            ];
        }

        // 3. Hỏi mua thiết bị tập tại nhà / tạ / máy chạy / xe đạp / xà đơn (category_id = 1)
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
            ];
        }

        // 5. Tư vấn / So sánh 3 gói hội viên từ bảng service_packages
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
                if ((int)$p['id'] === 1) {
                    $pkgLines[] = "• Gói {$p['name']} ({$priceFmt} / {$p['duration_days']} ngày): 8 buổi tập, đặt lớp Yoga cơ bản, hỗ trợ AI 24/7.";
                } elseif ((int)$p['id'] === 2) {
                    $pkgLines[] = "• Gói {$p['name']} ({$priceFmt} / {$p['duration_days']} ngày - PHỔ BIẾN NHẤT): 16 buổi tập, tất cả lớp Yoga & phục hồi, ưu tiên đặt lớp, bảo lưu 7 ngày.";
                } else {
                    $pkgLines[] = "• Gói {$p['name']} ({$priceFmt} / {$p['duration_days']} ngày): Không giới hạn số buổi, gồm cả Yoga bay, 01 buổi tư vấn HLV 1:1, bảo lưu 14 ngày.";
                }
            }

            return [
                'success' => true,
                'botType' => 'sales',
                'reply' => "Bảng giá 3 Gói Hội Viên THREEYOGA hiện tại:\n" . implode("\n", $pkgLines),
                'followUp' => "Nếu bạn tập đều 3–4 buổi/tuần thì Gói Cân bằng (990.000đ) là tiết kiệm nhất. Bạn muốn đăng ký gói nào?",
                'products' => [],
                'suggestedAction' => ['label' => 'Đăng ký Gói hội viên →', 'path' => '/service'],
            ];
        }

        // 6. Tư vấn người mới bắt đầu (Gói tập + Lớp học + Gợi ý mua kèm Thảm Yoga Mat)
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
                'reply' => "Chào mừng bạn mới! Mình gợi ý combo hoàn hảo để bắt đầu tại THREEYOGA:\n1. Lớp học: Hatha Yoga (06:00 – 07:00, Thứ 2-4-6 cùng HLV Linh Nguyễn) giúp làm quen tư thế cơ bản.\n2. Gói tập: Gói Khởi đầu (590.000đ • 8 buổi/30 ngày) hoặc Gói Cân bằng (990.000đ • 16 buổi/30 ngày).\n3. Phụ kiện nên có: Thảm Yoga cá nhân chống trượt & Dây kháng lực hỗ trợ mở khớp.",
                'followUp' => "Bạn có thể xem nhanh các phụ kiện cho người mới hoặc đăng ký gói tập ngay bên dưới:",
                'products' => array_slice($starterProducts, 0, 2),
                'suggestedAction' => ['label' => 'Xem Gói tập cho người mới →', 'path' => '/service'],
            ];
        }

        // 7. Tư vấn lịch các lớp Yoga (Hatha, Vinyasa, Yoga bay, Yin)
        if (
            strpos($q, 'lịch') !== false ||
            strpos($q, 'lớp') !== false ||
            strpos($q, 'hatha') !== false ||
            strpos($q, 'vinyasa') !== false ||
            strpos($q, 'yoga bay') !== false ||
            strpos($q, 'yin') !== false
        ) {
            return [
                'success' => true,
                'botType' => 'sales',
                'reply' => "Lịch các lớp Yoga đang mở đăng ký tại THREEYOGA:\n• Hatha Yoga (HLV Linh Nguyễn): 06:00 – 07:00 • Thứ 2 - 4 - 6\n• Yoga bay / Aerial (HLV Thảo Trần): 17:30 – 18:30 • Thứ 2 - 4 - 6\n• Vinyasa Yoga (HLV Minh Anh): 18:00 – 19:00 • Thứ 3 - 5 - 7\n• Yin Yoga phục hồi (HLV Mai Phương): 19:30 – 20:30 • Hàng ngày",
                'followUp' => "Khi bấm 'Đăng ký lớp', bạn sẽ nhận ngay mã QR để quét check-in tại phòng tập!",
                'products' => [],
                'suggestedAction' => ['label' => 'Đặt lịch lớp & Lấy QR →', 'path' => '/class'],
            ];
        }

        // 8. Mặc định: Giới thiệu Gói tập & Sản phẩm nổi bật
        $featuredCards = array_slice($this->formatProductCards($dbContext['products']), 7, 3);
        return [
            'success' => true,
            'botType' => 'sales',
            'reply' => "Chào bạn! Mình là Chatbot Tư vấn Gói tập & Cửa hàng THREEYOGA.\nMình có thể giúp bạn:\n• Tư vấn & so sánh 3 Gói hội viên (Khởi đầu 590k, Cân bằng 990k, Bứt phá 1.490k)\n• Xem lịch 4 lớp Yoga & hướng dẫn lấy mã QR Check-in\n• Tìm mua Thảm tập, Dụng cụ Gym/Yoga & Thực phẩm bổ sung Whey/BCAA chính hãng",
            'followUp' => "Bạn đang muốn tìm Gói tập hay mua Dụng cụ tập luyện?",
            'products' => $featuredCards,
            'suggestedAction' => ['label' => 'Khám phá Cửa hàng →', 'path' => '/product'],
        ];
    }

    private function loadShopAndPackageData() {
        $packages = [];
        $products = [];

        if ($this->conn) {
            try {
                $stmtPkg = $this->conn->query("SELECT id, name, price, duration_days FROM service_packages ORDER BY id ASC");
                if ($stmtPkg) {
                    $packages = $stmtPkg->fetchAll(PDO::FETCH_ASSOC);
                }

                $stmtProd = $this->conn->query("SELECT p.id, p.name, p.description, p.price, p.avatar, p.category_id, c.name AS category_name FROM products p LEFT JOIN product_categories c ON p.category_id = c.id ORDER BY p.id ASC");
                if ($stmtProd) {
                    $products = $stmtProd->fetchAll(PDO::FETCH_ASSOC);
                }
            } catch (Exception $e) {
                // Ignore DB error
            }
        }

        return [
            'packages' => $packages,
            'products' => $products,
        ];
    }

    private function formatProductCards($products) {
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

    private function filterProductsByCategory($products, $categoryId, $limit = 4) {
        $filtered = array_filter($products, function($p) use ($categoryId) {
            return (int)($p['category_id'] ?? 0) === (int)$categoryId;
        });
        return array_slice($this->formatProductCards(array_values($filtered)), 0, $limit);
    }

    private function findMatchingProducts($queryLower, $products) {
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

