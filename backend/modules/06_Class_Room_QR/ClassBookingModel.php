<?php

class ClassBookingModel {
    private $conn;
    private $table = 'class_bookings';

    public function __construct($database) {
        $this->conn = $database->connect();
        $this->ensureTable();
    }

    private function ensureTable() {
        $query = "
            CREATE TABLE IF NOT EXISTS {$this->table} (
                id INT NOT NULL AUTO_INCREMENT,
                user_id INT NOT NULL,
                room_id INT NOT NULL,
                class_name VARCHAR(255) NOT NULL,
                trainer VARCHAR(150) DEFAULT NULL,
                schedule VARCHAR(150) DEFAULT NULL,
                time_slot VARCHAR(150) DEFAULT NULL,
                booking_code VARCHAR(150) NOT NULL,
                status ENUM('registered', 'cancelled') NOT NULL DEFAULT 'registered',
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                UNIQUE KEY uq_booking_code (booking_code),
                KEY idx_cb_user_status (user_id, status),
                KEY idx_cb_room (room_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ";
        $this->conn->exec($query);
    }

    public function getByUser($userId) {
        $query = "
            SELECT id, user_id, room_id, class_name, trainer, schedule, time_slot, booking_code, status, created_at
            FROM {$this->table}
            WHERE user_id = :user_id AND status = 'registered'
            ORDER BY created_at DESC
        ";
        $stmt = $this->conn->prepare($query);
        $stmt->bindValue(':user_id', (int)$userId, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function findActiveBooking($userId, $roomId, $schedule = '', $timeSlot = '') {
        $targetSchedule = trim((string)$schedule);
        $targetTimeSlot = trim((string)$timeSlot);

        // Nếu không truyền buổi cụ thể, giữ tương thích cũ theo (user_id, room_id)
        if ($targetSchedule === '' && $targetTimeSlot === '') {
            $query = "
                SELECT id, booking_code, schedule, time_slot
                FROM {$this->table}
                WHERE user_id = :user_id AND room_id = :room_id AND status = 'registered'
                LIMIT 1
            ";
            $stmt = $this->conn->prepare($query);
            $stmt->bindValue(':user_id', (int)$userId, PDO::PARAM_INT);
            $stmt->bindValue(':room_id', (int)$roomId, PDO::PARAM_INT);
            $stmt->execute();
            return $stmt->fetch(PDO::FETCH_ASSOC);
        }

        // QW-140: Chỉ coi là đã đăng ký rồi khi trùng cả phòng + cùng lịch thứ + cùng khung giờ
        $query = "
            SELECT id, booking_code, schedule, time_slot
            FROM {$this->table}
            WHERE user_id = :user_id AND room_id = :room_id AND status = 'registered'
            ORDER BY id DESC
        ";
        $stmt = $this->conn->prepare($query);
        $stmt->bindValue(':user_id', (int)$userId, PDO::PARAM_INT);
        $stmt->bindValue(':room_id', (int)$roomId, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $targetDays = $this->parseScheduleDays($targetSchedule);
        sort($targetDays);
        $targetRange = $this->parseTimeRange($targetTimeSlot);

        foreach ($rows as $row) {
            $rowSchedule = trim((string)($row['schedule'] ?? ''));
            $rowTimeSlot = trim((string)($row['time_slot'] ?? ''));

            if ($rowSchedule === $targetSchedule && $rowTimeSlot === $targetTimeSlot) {
                return $row;
            }

            if (!empty($targetDays) && $targetRange !== null) {
                $rowDays = $this->parseScheduleDays($rowSchedule);
                sort($rowDays);
                $rowRange = $this->parseTimeRange($rowTimeSlot);
                if ($rowDays === $targetDays && $rowRange === $targetRange) {
                    return $row;
                }
            }
        }

        return false;
    }

    public function findTimeConflict($userId, $schedule, $timeSlot) {
        $newDays = $this->parseScheduleDays($schedule);
        $newRange = $this->parseTimeRange($timeSlot);
        if (empty($newDays) || $newRange === null) {
            return null;
        }

        [$newStart, $newEnd] = $newRange;
        $bookings = $this->getByUser($userId);

        foreach ($bookings as $booking) {
            $existingDays = $this->parseScheduleDays($booking['schedule'] ?? '');
            $existingRange = $this->parseTimeRange($booking['time_slot'] ?? '');
            if (empty($existingDays) || $existingRange === null) {
                continue;
            }

            $overlapDays = array_values(array_intersect($newDays, $existingDays));
            if (empty($overlapDays)) {
                continue;
            }

            [$exStart, $exEnd] = $existingRange;
            if ($newStart < $exEnd && $newEnd > $exStart) {
                $booking['overlap_days'] = $overlapDays;
                return $booking;
            }
        }

        return null;
    }

    private function parseScheduleDays($schedule) {
        $raw = trim((string)$schedule);
        if ($raw === '') {
            return [];
        }

        $allDays = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
        if (mb_stripos($raw, 'Hàng ngày', 0, 'UTF-8') !== false) {
            return $allDays;
        }

        $days = [];
        if (preg_match_all('/Thứ\s*([2-7](?:\s*[-,–]\s*[2-7])*)/iu', $raw, $matches)) {
            foreach ($matches[1] as $group) {
                if (preg_match_all('/[2-7]/', $group, $nums)) {
                    foreach ($nums[0] as $num) {
                        $days[] = 'Thứ ' . $num;
                    }
                }
            }
        }

        if (mb_stripos($raw, 'Chủ nhật', 0, 'UTF-8') !== false || preg_match('/\bCN\b/iu', $raw)) {
            $days[] = 'Chủ nhật';
        }

        return array_values(array_unique($days));
    }

    private function parseTimeRange($timeSlot) {
        $raw = trim((string)$timeSlot);
        if ($raw === '') {
            return null;
        }

        if (!preg_match('/(\d{1,2}):(\d{2})(?::\d{2})?\s*[-–—~]\s*(\d{1,2}):(\d{2})(?::\d{2})?/u', $raw, $m)) {
            return null;
        }

        $start = ((int)$m[1]) * 60 + (int)$m[2];
        $end = ((int)$m[3]) * 60 + (int)$m[4];

        if ($start >= $end) {
            return null;
        }

        return [$start, $end];
    }

    public function countRegisteredByUser($userId) {
        $query = "
            SELECT COUNT(*)
            FROM {$this->table}
            WHERE user_id = :user_id AND status = 'registered'
        ";
        $stmt = $this->conn->prepare($query);
        $stmt->bindValue(':user_id', (int)$userId, PDO::PARAM_INT);
        $stmt->execute();
        return (int)$stmt->fetchColumn();
    }

    public function createBooking(array $data) {
        $query = "
            INSERT INTO {$this->table} (user_id, room_id, class_name, trainer, schedule, time_slot, booking_code, status)
            VALUES (:user_id, :room_id, :class_name, :trainer, :schedule, :time_slot, :booking_code, 'registered')
        ";
        $stmt = $this->conn->prepare($query);
        $stmt->bindValue(':user_id', (int)$data['user_id'], PDO::PARAM_INT);
        $stmt->bindValue(':room_id', (int)$data['room_id'], PDO::PARAM_INT);
        $stmt->bindValue(':class_name', $data['class_name']);
        $stmt->bindValue(':trainer', $data['trainer']);
        $stmt->bindValue(':schedule', $data['schedule']);
        $stmt->bindValue(':time_slot', $data['time_slot']);
        $stmt->bindValue(':booking_code', $data['booking_code']);
        $stmt->execute();
        return (int)$this->conn->lastInsertId();
    }

    public function cancelBooking($userId, $roomId, $bookingId = 0, $schedule = '', $timeSlot = '') {
        // QW-140: Ưu tiên hủy đúng từng buổi theo booking_id để không hủy nhầm buổi khác cùng phòng
        if ((int)$bookingId > 0) {
            $query = "
                UPDATE {$this->table}
                SET status = 'cancelled'
                WHERE id = :id AND user_id = :user_id AND status = 'registered'
            ";
            $stmt = $this->conn->prepare($query);
            $stmt->bindValue(':id', (int)$bookingId, PDO::PARAM_INT);
            $stmt->bindValue(':user_id', (int)$userId, PDO::PARAM_INT);
            $stmt->execute();
            return $stmt->rowCount();
        }

        $targetSchedule = trim((string)$schedule);
        $targetTimeSlot = trim((string)$timeSlot);
        if ($targetSchedule !== '' && $targetTimeSlot !== '') {
            $query = "
                UPDATE {$this->table}
                SET status = 'cancelled'
                WHERE user_id = :user_id AND room_id = :room_id
                  AND schedule = :schedule AND time_slot = :time_slot
                  AND status = 'registered'
            ";
            $stmt = $this->conn->prepare($query);
            $stmt->bindValue(':user_id', (int)$userId, PDO::PARAM_INT);
            $stmt->bindValue(':room_id', (int)$roomId, PDO::PARAM_INT);
            $stmt->bindValue(':schedule', $targetSchedule);
            $stmt->bindValue(':time_slot', $targetTimeSlot);
            $stmt->execute();
            return $stmt->rowCount();
        }

        $query = "
            UPDATE {$this->table}
            SET status = 'cancelled'
            WHERE user_id = :user_id AND room_id = :room_id AND status = 'registered'
        ";
        $stmt = $this->conn->prepare($query);
        $stmt->bindValue(':user_id', (int)$userId, PDO::PARAM_INT);
        $stmt->bindValue(':room_id', (int)$roomId, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->rowCount();
    }
}
