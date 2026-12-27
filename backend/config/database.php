<?php
require_once __DIR__ . '/env_loader.php';

class Database {
    private $host;
    private $port;
    private $db_name;
    private $username;
    private $password;
    public $conn;

    public function __construct() {
        $this->host = getEnvValue('DB_HOST', 'localhost');
        $this->port = getEnvValue('DB_PORT', '3306');
        $this->db_name = getEnvValue('DB_NAME', 'threeyoga_db');
        $this->username = getEnvValue('DB_USER', 'root');
        $this->password = getEnvValue('DB_PASS', '');
    }

    /**
     * Tự động kết nối MySQL (hỗ trợ cả local Laragon/XAMPP và VPS qua file backend/.env).
     * Nếu database chưa tồn tại (hoặc chưa có bảng `accounts`) khi chạy trên máy mới,
     * hệ thống sẽ tự động tạo database và nạp dữ liệu từ `database/threeyoga.sql`.
     */
    public function connect() {
        $this->conn = null;

        try {
            // 1. Kết nối tới MySQL Server (chưa chỉ định dbname để tránh lỗi Unknown database)
            $dsn = "mysql:host=" . $this->host . ";port=" . $this->port . ";charset=utf8mb4";
            $pdo = new PDO(
                $dsn,
                $this->username,
                $this->password,
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                ]
            );

            // 2. Tạo database nếu chưa tồn tại
            $pdo->exec("CREATE DATABASE IF NOT EXISTS `" . $this->db_name . "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            $pdo->exec("USE `" . $this->db_name . "`");

            // 3. Kiểm tra xem bảng `accounts` đã tồn tại chưa
            $stmt = $pdo->query("SHOW TABLES LIKE 'accounts'");
            $hasAccountsTable = $stmt && $stmt->rowCount() > 0;

            if (!$hasAccountsTable) {
                $this->autoImportSql($pdo);
            } else {
                $this->ensureHealthProfileColumns($pdo);
            }

            // Bổ sung cột số buổi cho gói hội viên (QW-56) nếu database tạo từ phiên bản cũ
            $this->ensureMembershipSessionColumns($pdo);

            $this->conn = $pdo;
        } catch (PDOException $exception) {
            error_log("Database connection error: " . $exception->getMessage());
        }

        return $this->conn;
    }

    /**
     * Tự động bổ sung các cột hồ sơ thể trạng (full_name, height, weight, gender, experience_level, fitness_goal, profile_completed)
     * nếu bảng accounts đã tồn tại từ phiên bản trước.
     */
    private function ensureHealthProfileColumns(PDO $pdo) {
        try {
            $colsStmt = $pdo->query("SHOW COLUMNS FROM `accounts`");
            $existing = $colsStmt ? $colsStmt->fetchAll(PDO::FETCH_COLUMN, 0) : [];
            $alterList = [];

            if (!in_array('full_name', $existing, true)) {
                $alterList[] = "ADD COLUMN `full_name` VARCHAR(150) DEFAULT NULL AFTER `username`";
            }
            if (!in_array('height', $existing, true)) {
                $alterList[] = "ADD COLUMN `height` DECIMAL(5,1) DEFAULT NULL AFTER `phone`";
            }
            if (!in_array('weight', $existing, true)) {
                $alterList[] = "ADD COLUMN `weight` DECIMAL(5,1) DEFAULT NULL AFTER `height`";
            }
            if (!in_array('gender', $existing, true)) {
                $alterList[] = "ADD COLUMN `gender` VARCHAR(20) DEFAULT NULL AFTER `weight`";
            }
            if (!in_array('experience_level', $existing, true)) {
                $alterList[] = "ADD COLUMN `experience_level` VARCHAR(50) DEFAULT NULL AFTER `gender`";
            }
            if (!in_array('fitness_goal', $existing, true)) {
                $alterList[] = "ADD COLUMN `fitness_goal` VARCHAR(150) DEFAULT NULL AFTER `experience_level`";
            }
            if (!in_array('profile_completed', $existing, true)) {
                $alterList[] = "ADD COLUMN `profile_completed` TINYINT(1) NOT NULL DEFAULT 0 AFTER `fitness_goal`";
            }

            if (!empty($alterList)) {
                $pdo->exec("ALTER TABLE `accounts` " . implode(", ", $alterList));
            }
        } catch (Exception $e) {
            // Ignore schema check error
        }
    }

    /**
     * Tự động bổ sung cột số buổi cho gói hội viên (QW-56):
     * - service_packages.sessions: số buổi của gói (999 = không giới hạn)
     * - user_services.remaining_sessions: số buổi còn lại của hội viên
     * Dùng cho database đã tạo trước khi có chức năng trừ buổi.
     */
    private function ensureMembershipSessionColumns(PDO $pdo) {
        try {
            $hasTable = function ($table) use ($pdo) {
                $stmt = $pdo->query("SHOW TABLES LIKE " . $pdo->quote($table));
                return $stmt && $stmt->rowCount() > 0;
            };
            $hasColumn = function ($table, $column) use ($pdo) {
                $stmt = $pdo->query("SHOW COLUMNS FROM `" . $table . "` LIKE " . $pdo->quote($column));
                return $stmt && $stmt->rowCount() > 0;
            };

            if ($hasTable('service_packages') && !$hasColumn('service_packages', 'sessions')) {
                $pdo->exec("ALTER TABLE `service_packages` ADD COLUMN `sessions` INT NOT NULL DEFAULT 12 COMMENT 'Số buổi tập của gói (999 = không giới hạn)' AFTER `duration_days`");
                $pdo->exec("UPDATE `service_packages` SET `sessions` = CASE `id` WHEN 1 THEN 8 WHEN 2 THEN 16 WHEN 3 THEN 999 ELSE `sessions` END");
            }

            // QW-49: cột ẩn/hiện gói tập
            if ($hasTable('service_packages') && !$hasColumn('service_packages', 'is_active')) {
                $pdo->exec("ALTER TABLE `service_packages` ADD COLUMN `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 = hiển thị cho khách, 0 = ẩn' AFTER `sessions`");
            }

            if ($hasTable('user_services') && !$hasColumn('user_services', 'remaining_sessions')) {
                $pdo->exec("ALTER TABLE `user_services` ADD COLUMN `remaining_sessions` INT NOT NULL DEFAULT 0 COMMENT 'Số buổi còn lại' AFTER `end_date`");
                $pdo->exec("UPDATE `user_services` us JOIN `service_packages` sp ON sp.id = us.package_id SET us.remaining_sessions = sp.sessions WHERE us.status = 'active'");
            }
        } catch (Exception $e) {
            error_log("Schema check (membership sessions) error: " . $e->getMessage());
        }
    }

    /**
     * Tự động đọc file threeyoga.sql trong thư mục database/ và khởi tạo toàn bộ bảng + dữ liệu mẫu
     */
    private function autoImportSql(PDO $pdo) {
        $candidatePaths = [
            __DIR__ . '/../../database/threeyoga.sql',
            __DIR__ . '/../database/threeyoga.sql',
        ];

        $sqlFile = null;
        foreach ($candidatePaths as $path) {
            if (file_exists($path)) {
                $sqlFile = $path;
                break;
            }
        }

        if (!$sqlFile) {
            return;
        }

        $sql = file_get_contents($sqlFile);
        if ($sql === false || trim($sql) === '') {
            return;
        }

        // Loại bỏ các dòng comment '-- ...' và thực thi toàn bộ script SQL
        $lines = explode("\n", $sql);
        $cleanLines = [];
        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || strpos($trimmed, '--') === 0) {
                continue;
            }
            $cleanLines[] = $line;
        }

        $cleanSql = implode("\n", $cleanLines);
        $statements = explode(";", $cleanSql);

        foreach ($statements as $statement) {
            $stmtSql = trim($statement);
            if ($stmtSql !== '') {
                $pdo->exec($stmtSql);
            }
        }
    }
}