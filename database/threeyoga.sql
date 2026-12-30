-- ============================================================================
-- THREEYOGA DATABASE (Auto-Import Schema & Seed Data)
-- Database Name: threeyoga_db
-- ============================================================================

SET NAMES utf8mb4;
SET TIME_ZONE = '+07:00';
SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';

CREATE DATABASE IF NOT EXISTS `threeyoga_db`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `threeyoga_db`;

-- ----------------------------------------------------------------------------
-- 1. Bảng accounts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `accounts` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `full_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `avatar` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `height` decimal(5,1) DEFAULT NULL,
  `weight` decimal(5,1) DEFAULT NULL,
  `gender` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `experience_level` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fitness_goal` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `profile_completed` tinyint(1) NOT NULL DEFAULT '0',
  `role` enum('admin','user','teacher') COLLATE utf8mb4_unicode_ci DEFAULT 'user',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `accounts` (`id`, `username`, `full_name`, `email`, `password`, `avatar`, `address`, `phone`, `profile_completed`, `role`, `created_at`) VALUES
  (1, 'admin', 'Quản trị viên THREEYOGA', 'admin@threeyoga.vn', '$2y$10$/m9lN6v2njZpop4X.I.10enDinx6FcjYumM2U8.yDx8kUfNSp10Xy', NULL, 'TP. Hồ Chí Minh', '0901234567', 1, 'admin', CURRENT_TIMESTAMP),
  (4, 'hlv_linhnguyen', 'HLV Linh Nguyễn', 'linh.nguyen@threeyoga.vn', '$2y$10$4qwRoMLBq9TizRv2VEurwObeXa6DPrnXqfyptdgjsdgwUtrxLs95K', NULL, 'TP. Hồ Chí Minh', '0901234501', 1, 'teacher', CURRENT_TIMESTAMP),
  (5, 'hlv_minhanh', 'HLV Minh Anh', 'minh.anh@threeyoga.vn', '$2y$10$4qwRoMLBq9TizRv2VEurwObeXa6DPrnXqfyptdgjsdgwUtrxLs95K', NULL, 'TP. Hồ Chí Minh', '0901234502', 1, 'teacher', CURRENT_TIMESTAMP),
  (6, 'hlv_thaotran', 'HLV Thảo Trần', 'thao.tran@threeyoga.vn', '$2y$10$4qwRoMLBq9TizRv2VEurwObeXa6DPrnXqfyptdgjsdgwUtrxLs95K', NULL, 'TP. Hồ Chí Minh', '0901234503', 1, 'teacher', CURRENT_TIMESTAMP),
  (7, 'hlv_maiphuong', 'HLV Mai Phương', 'mai.phuong@threeyoga.vn', '$2y$10$4qwRoMLBq9TizRv2VEurwObeXa6DPrnXqfyptdgjsdgwUtrxLs95K', NULL, 'TP. Hồ Chí Minh', '0901234504', 1, 'teacher', CURRENT_TIMESTAMP);

-- ----------------------------------------------------------------------------
-- 2. Bảng member_confirmations (Lịch sử quét QR xác nhận vào lớp / phòng tập)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `member_confirmations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int DEFAULT NULL,
  `username` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `room_id` int DEFAULT NULL,
  `room_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `confirmation_code` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `confirmed_by_admin_id` int DEFAULT NULL,
  `confirmed_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_confirmation_code` (`confirmation_code`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_room_id` (`room_id`),
  KEY `idx_confirmed_at` (`confirmed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Bảng product_categories (Danh mục sản phẩm)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `product_categories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `product_categories` (`id`, `name`, `created_at`, `updated_at`) VALUES
  (1, 'Thiết bị', '2026-03-25 04:46:19', '2026-04-08 08:28:54'),
  (2, 'Phụ kiện', '2026-03-25 04:46:19', '2026-04-08 08:29:13'),
  (3, 'Bổ sung', '2026-03-25 04:46:19', '2026-04-08 08:29:25');

-- ----------------------------------------------------------------------------
-- 4. Bảng products (Sản phẩm dụng cụ & phụ kiện Yoga / Gym)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `products` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `price` decimal(10,2) NOT NULL,
  `avatar` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `category_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_category` (`category_id`),
  CONSTRAINT `fk_category` FOREIGN KEY (`category_id`) REFERENCES `product_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `products` (`id`, `name`, `description`, `price`, `avatar`, `created_at`, `updated_at`, `category_id`) VALUES
  (1, 'Dumbbell 5kg', 'Tạ tay 5kg phù hợp tập cơ bản', 150000.00, 'product_1778147609_a5b2dea2.jpg', '2026-03-25 04:48:01', '2026-05-07 09:53:31', 1),
  (2, 'Dumbbell 10kg', 'Tạ tay 10kg cho người tập trung cấp', 250000.00, 'product_1778147680_242ae6c8.webp', '2026-03-25 04:48:01', '2026-05-07 09:54:41', 1),
  (3, 'Barbell 20kg', 'Thanh đòn + tạ 20kg', 600000.00, 'product_1778147704_b53e4510.jpg', '2026-03-25 04:48:01', '2026-05-07 09:55:06', 1),
  (4, 'Treadmill', 'Máy chạy bộ tại nhà', 7500000.00, 'product_1778147714_0d933340.webp', '2026-03-25 04:48:01', '2026-05-07 09:55:15', 1),
  (5, 'Stationary Bike', 'Xe đạp tập thể dục', 4200000.00, 'product_1778147723_4742e30e.webp', '2026-03-25 04:48:01', '2026-05-07 09:55:26', 1),
  (6, 'Pull-up Bar', 'Xà đơn gắn cửa', 300000.00, 'product_1778151909_38372772.jpg', '2026-03-25 04:48:01', '2026-05-07 11:05:12', 1),
  (7, 'Kettlebell 8kg', 'Tạ ấm 8kg', 220000.00, 'product_1778151920_eb0d6a1b.jpg', '2026-03-25 04:48:01', '2026-05-07 11:05:21', 1),
  (8, 'Yoga Mat', 'Thảm tập Yoga định tuyến chống trượt cao cấp', 120000.00, 'product_1778151929_067de2c9.jpg', '2026-03-25 04:48:01', '2026-05-07 11:05:31', 2),
  (9, 'Resistance Band Set', 'Bộ dây kháng lực 5 mức hỗ trợ giãn cơ Yoga', 180000.00, 'product_1778151939_88582d6d.jpg', '2026-03-25 04:48:01', '2026-05-07 11:05:40', 2),
  (10, 'Gym & Yoga Gloves', 'Găng tay tập chống trượt thoáng khí', 90000.00, 'product_1778151948_19896ccd.jpg', '2026-03-25 04:48:01', '2026-05-07 11:05:49', 2),
  (11, 'Foam Roller', 'Con lăn giãn cơ phục hồi sâu', 130000.00, 'product_1778152185_7f686b0a.jpg', '2026-03-25 04:48:01', '2026-05-07 11:09:46', 2),
  (12, 'Skipping Rope', 'Dây nhảy thể lực', 50000.00, 'product_1778152174_50c9e9f7.jpg', '2026-03-25 04:48:01', '2026-05-07 11:09:35', 2),
  (13, 'Yoga & Gym Backpack', 'Balo đựng thảm tập và đồ tập', 200000.00, 'product_1778152196_5435b576.jpg', '2026-03-25 04:48:01', '2026-05-07 11:09:57', 2),
  (14, 'Lifting Belt', 'Đai lưng hỗ trợ cột sống', 250000.00, 'product_1778152205_4b83902e.webp', '2026-03-25 04:48:01', '2026-05-07 11:10:06', 2),
  (15, 'Smart Fitness Watch', 'Đồng hồ theo dõi nhịp tim & calo khi tập Yoga', 1500000.00, 'product_1778152216_01e0c749.jpg', '2026-03-25 04:48:01', '2026-05-07 11:10:18', 2),
  (16, 'Protein Whey 1kg', 'Bột whey protein hỗ trợ săn chắc cơ', 750000.00, 'product_1778152226_867d2072.jpg', '2026-03-25 04:48:01', '2026-05-07 11:10:28', 3),
  (17, 'Creatine 300g', 'Tăng sức bền và hiệu suất tập luyện', 450000.00, 'product_1778152236_8f9df0df.jpg', '2026-03-25 04:48:01', '2026-05-07 11:10:37', 3),
  (18, 'Mass Gainer 3kg', 'Bổ sung dinh dưỡng cân bằng vóc dáng', 900000.00, 'product_1778152244_65b18d2f.webp', '2026-03-25 04:48:01', '2026-05-07 11:10:47', 3),
  (19, 'Pre Workout', 'Tăng năng lượng tỉnh táo trước buổi tập', 550000.00, 'product_1778152258_59fc4906.webp', '2026-03-25 04:48:01', '2026-05-07 11:10:59', 3),
  (20, 'BCAA 2:1:1', 'Hỗ trợ phục hồi cơ bắp sau tập', 400000.00, 'product_1778152273_8abd49fd.jpg', '2026-03-25 04:48:01', '2026-05-07 11:11:15', 3);

-- ----------------------------------------------------------------------------
-- 5. Bảng orders & order_items (Đơn hàng)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `orders` (
  `id` int NOT NULL AUTO_INCREMENT,
  `account_id` int NOT NULL,
  `total_amount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `status` enum('pending','confirmed','shipped','delivered','cancelled') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `payment_method` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `recipient_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `recipient_phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `recipient_address` text COLLATE utf8mb4_unicode_ci,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_orders_account_id` (`account_id`),
  KEY `idx_orders_status` (`status`),
  KEY `idx_orders_created_at` (`created_at`),
  CONSTRAINT `orders_ibfk_1` FOREIGN KEY (`account_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `product_id` int NOT NULL,
  `product_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` int NOT NULL DEFAULT '1',
  `price` decimal(12,2) NOT NULL,
  `subtotal` decimal(12,2) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_order_items_order_id` (`order_id`),
  KEY `idx_order_items_product_id` (`product_id`),
  CONSTRAINT `order_items_ibfk_1` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `order_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Bảng rooms, warehouse_items, room_equipments (Phòng tập & Kho thiết bị)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `rooms` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `avatar` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `rooms` (`id`, `name`, `description`, `avatar`, `created_at`, `updated_at`) VALUES
  (1, 'Hatha Yoga Studio', 'Phòng Studio 1 – Tầng 2, Trung tâm THREEYOGA, 69 Phạm Hùng, TP.HCM', '', '2026-04-24 02:00:00', '2026-05-07 14:06:32'),
  (2, 'Vinyasa Yoga Studio', 'Phòng Studio 2 – Tầng 3, Trung tâm THREEYOGA, 69 Phạm Hùng, TP.HCM', '', '2026-04-24 02:05:00', '2026-05-07 14:06:09'),
  (3, 'Aerial Yoga (Yoga bay)', 'Phòng Aerial Studio – Tầng 4, Trung tâm THREEYOGA, 69 Phạm Hùng, TP.HCM', '', '2026-04-24 02:10:00', '2026-05-07 14:05:55'),
  (4, 'Yin & Zen Yoga Studio', 'Phòng Zen Studio – Tầng 2, Trung tâm THREEYOGA, 69 Phạm Hùng, TP.HCM', '', '2026-05-07 11:42:28', '2026-05-07 11:42:28');

CREATE TABLE IF NOT EXISTS `warehouse_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `quantity` int NOT NULL DEFAULT '0',
  `status` enum('available','out_of_stock','maintenance') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'available',
  `location` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `avatar` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_warehouse_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `warehouse_items` (`id`, `name`, `description`, `quantity`, `status`, `location`, `avatar`, `created_at`, `updated_at`) VALUES
  (1, 'Thảm Yoga định tuyến cao cấp', 'Thảm cao su tự nhiên chống trượt cho các lớp Yoga', 40, 'available', 'Khu Studio tầng 2', 'warehouse_1778163284_7bdf034f.jpg', '2026-04-24 01:00:00', '2026-05-07 14:18:27'),
  (2, 'Gạch tập Yoga Block & Vòng Yoga Wheel', 'Bộ dụng cụ hỗ trợ mở lưng và cân bằng tư thế', 35, 'available', 'Khu Studio tầng 3', 'warehouse_1778163278_cf5c9fd9.jpg', '2026-04-24 01:01:00', '2026-05-07 14:18:23'),
  (3, 'Võng lụa Aerial Yoga tiêu chuẩn', 'Dây lụa chịu lực 300kg cho lớp Yoga bay', 20, 'available', 'Phòng Aerial tầng 4', 'warehouse_1778163271_d151dcf3.jpg', '2026-04-24 01:02:00', '2026-05-07 14:18:19'),
  (4, 'Gối ôm Bolster & Chuông xoay trị liệu', 'Dụng cụ phục hồi sâu và thiền chuông Yin Yoga', 25, 'available', 'Phòng Zen tầng 2', 'warehouse_1778163263_1bc2a628.jpg', '2026-04-24 01:03:00', '2026-05-07 14:18:14');

CREATE TABLE IF NOT EXISTS `room_equipments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `room_id` int NOT NULL,
  `warehouse_item_id` int NOT NULL,
  `quantity` int NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_room_item` (`room_id`,`warehouse_item_id`),
  KEY `idx_room_item_room` (`room_id`),
  KEY `idx_room_item_warehouse` (`warehouse_item_id`),
  CONSTRAINT `fk_room_equipments_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_room_equipments_warehouse_item` FOREIGN KEY (`warehouse_item_id`) REFERENCES `warehouse_items` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `room_equipments` (`id`, `room_id`, `warehouse_item_id`, `quantity`) VALUES
  (1, 1, 1, 20),
  (2, 1, 2, 20),
  (3, 2, 1, 20),
  (4, 2, 2, 15),
  (5, 3, 3, 16),
  (6, 3, 1, 16),
  (7, 4, 4, 20),
  (8, 4, 1, 20);

-- ----------------------------------------------------------------------------
-- 7. Bảng service_packages, user_services, service_payment_history (Gói hội viên)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `service_packages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `price` decimal(12,2) NOT NULL DEFAULT '0.00',
  `duration_days` int NOT NULL DEFAULT '30' COMMENT 'Số ngày hiệu lực của gói',
  `sessions` int NOT NULL DEFAULT '12' COMMENT 'Số buổi tập của gói (999 = không giới hạn)',
  `is_active` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 = hiển thị cho khách, 0 = ẩn',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `service_packages` (`id`, `name`, `price`, `duration_days`, `sessions`, `created_at`) VALUES
  (1, 'Khởi đầu', 590000.00, 30, 8, '2026-04-23 10:01:54'),
  (2, 'Cân bằng', 990000.00, 30, 16, '2026-04-23 10:01:54'),
  (3, 'Bứt phá', 1490000.00, 30, 999, '2026-04-23 10:01:54');

CREATE TABLE IF NOT EXISTS `user_services` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL COMMENT 'FK → accounts.id',
  `package_id` int NOT NULL COMMENT 'FK → service_packages.id',
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `remaining_sessions` int NOT NULL DEFAULT '0' COMMENT 'Số buổi còn lại',
  `status` enum('active','expired') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_us_user_status` (`user_id`,`status`),
  KEY `idx_us_user_id` (`user_id`),
  KEY `idx_us_package_id` (`package_id`),
  KEY `idx_us_status` (`status`),
  CONSTRAINT `us_fk_package` FOREIGN KEY (`package_id`) REFERENCES `service_packages` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `us_fk_user` FOREIGN KEY (`user_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `service_payment_history` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `user_service_id` int DEFAULT NULL,
  `package_id` int DEFAULT NULL,
  `package_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_type` enum('user_purchase','admin_grant','admin_remove','admin_update') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `payment_method` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `amount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `is_revenue` tinyint(1) NOT NULL DEFAULT '0',
  `performed_by_admin_id` int DEFAULT NULL,
  `note` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `start_date` date DEFAULT NULL,
  `end_date` date DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_sph_user_id` (`user_id`),
  KEY `idx_sph_package_id` (`package_id`),
  KEY `idx_sph_event_type` (`event_type`),
  KEY `idx_sph_is_revenue` (`is_revenue`),
  KEY `idx_sph_created_at` (`created_at`),
  KEY `idx_sph_user_service_id` (`user_service_id`),
  KEY `idx_sph_admin_id` (`performed_by_admin_id`),
  CONSTRAINT `fk_sph_admin` FOREIGN KEY (`performed_by_admin_id`) REFERENCES `accounts` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sph_package` FOREIGN KEY (`package_id`) REFERENCES `service_packages` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sph_user` FOREIGN KEY (`user_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sph_user_service` FOREIGN KEY (`user_service_id`) REFERENCES `user_services` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Bảng wishlists (Giỏ hàng / Danh sách yêu thích)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `wishlists` (
  `id` int NOT NULL AUTO_INCREMENT,
  `account_id` int NOT NULL,
  `product_id` int NOT NULL,
  `quantity` int NOT NULL DEFAULT '1',
  `added_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_account_product` (`account_id`,`product_id`),
  KEY `idx_account_id` (`account_id`),
  KEY `idx_product_id` (`product_id`),
  KEY `idx_added_at` (`added_at`),
  CONSTRAINT `fk_wishlists_account` FOREIGN KEY (`account_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wishlists_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. Các bảng trước đây do code PHP tự tạo lúc chạy (QW-125)
--    Khai báo sẵn trong file SQL để import một lần là đủ CSDL.
-- ----------------------------------------------------------------------------

-- 9.1 password_resets: mã xác nhận quên mật khẩu (AuthController.php)
CREATE TABLE IF NOT EXISTS `password_resets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `account_id` int NOT NULL,
  `code_hash` varchar(255) NOT NULL,
  `attempts` int NOT NULL DEFAULT '0',
  `expires_at` datetime NOT NULL,
  `used` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pr_account` (`account_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9.2 class_schedules: lịch lớp học do admin xếp (ClassScheduleModel.php)
CREATE TABLE IF NOT EXISTS `class_schedules` (
  `id` int NOT NULL AUTO_INCREMENT,
  `class_name` varchar(255) NOT NULL,
  `room_id` int NOT NULL,
  `trainer_name` varchar(150) NOT NULL,
  `day_of_week` varchar(50) NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `status` enum('active','cancelled') NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cs_room_day` (`room_id`,`day_of_week`),
  KEY `idx_cs_trainer_day` (`trainer_name`,`day_of_week`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9.3 class_bookings: hội viên đăng ký lớp & mã QR điểm danh (ClassBookingModel.php)
CREATE TABLE IF NOT EXISTS `class_bookings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `room_id` int NOT NULL,
  `class_name` varchar(255) NOT NULL,
  `trainer` varchar(150) DEFAULT NULL,
  `schedule` varchar(150) DEFAULT NULL,
  `time_slot` varchar(150) DEFAULT NULL,
  `booking_code` varchar(150) NOT NULL,
  `status` enum('registered','cancelled') NOT NULL DEFAULT 'registered',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_booking_code` (`booking_code`),
  KEY `idx_cb_user_status` (`user_id`,`status`),
  KEY `idx_cb_room` (`room_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9.4 auth_tokens: phiên đăng nhập Bearer token thật (QW-141 - backend/config/auth.php)
CREATE TABLE IF NOT EXISTS `auth_tokens` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `token` varchar(128) NOT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_auth_token` (`token`),
  KEY `idx_at_user` (`user_id`),
  KEY `idx_at_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;