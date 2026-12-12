<?php

class ClassScheduleModel {
    private $conn;
    private $table = 'class_schedules';

    public function __construct($database) {
        $this->conn = $database->connect();
        $this->ensureTable();
    }

    private function ensureTable() {
        $query = "
            CREATE TABLE IF NOT EXISTS {$this->table} (
                id INT NOT NULL AUTO_INCREMENT,
                class_name VARCHAR(255) NOT NULL,
                room_id INT NOT NULL,
                trainer_name VARCHAR(150) NOT NULL,
                day_of_week VARCHAR(50) NOT NULL,
                start_time TIME NOT NULL,
                end_time TIME NOT NULL,
                status ENUM('active', 'cancelled') NOT NULL DEFAULT 'active',
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                KEY idx_cs_room_day (room_id, day_of_week),
                KEY idx_cs_trainer_day (trainer_name, day_of_week)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ";
        $this->conn->exec($query);
    }

    public function getAll() {
        $query = "
            SELECT cs.id, cs.class_name, cs.room_id, r.name AS room_name,
                   cs.trainer_name, cs.day_of_week,
                   TIME_FORMAT(cs.start_time, '%H:%i') AS start_time,
                   TIME_FORMAT(cs.end_time, '%H:%i') AS end_time,
                   cs.status, cs.created_at
            FROM {$this->table} cs
            LEFT JOIN rooms r ON r.id = cs.room_id
            WHERE cs.status = 'active'
            ORDER BY FIELD(cs.day_of_week, 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'),
                     cs.start_time ASC
        ";
        $stmt = $this->conn->prepare($query);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function checkConflict($roomId, $trainerName, $dayOfWeek, $startTime, $endTime, $excludeId = null) {
        $excludeSql = $excludeId ? "AND cs.id <> :exclude_id" : "";

        // 1. Kiểm tra trùng PHÒNG (cùng phòng, cùng thứ, giao khung giờ)
        $roomSql = "
            SELECT cs.id, cs.class_name, cs.trainer_name,
                   TIME_FORMAT(cs.start_time, '%H:%i') AS start_time,
                   TIME_FORMAT(cs.end_time, '%H:%i') AS end_time,
                   r.name AS room_name
            FROM {$this->table} cs
            LEFT JOIN rooms r ON r.id = cs.room_id
            WHERE cs.status = 'active'
              AND cs.room_id = :room_id
              AND cs.day_of_week = :day_of_week
              AND cs.start_time < :end_time
              AND cs.end_time > :start_time
              {$excludeSql}
            LIMIT 1
        ";
        $roomStmt = $this->conn->prepare($roomSql);
        $roomStmt->bindValue(':room_id', (int)$roomId, PDO::PARAM_INT);
        $roomStmt->bindValue(':day_of_week', $dayOfWeek);
        $roomStmt->bindValue(':start_time', $startTime);
        $roomStmt->bindValue(':end_time', $endTime);
        if ($excludeId) {
            $roomStmt->bindValue(':exclude_id', (int)$excludeId, PDO::PARAM_INT);
        }
        $roomStmt->execute();
        $roomConflict = $roomStmt->fetch(PDO::FETCH_ASSOC);

        if ($roomConflict) {
            $roomLabel = $roomConflict['room_name'] ?: "Phòng #{$roomId}";
            return "Trùng lịch phòng tập: {$roomLabel} đã có lớp \"{$roomConflict['class_name']}\" ({$roomConflict['start_time']} - {$roomConflict['end_time']}) vào {$dayOfWeek}.";
        }

        // 2. Kiểm tra trùng HUẤN LUYỆN VIÊN (cùng HLV, cùng thứ, giao khung giờ)
        $trainerSql = "
            SELECT cs.id, cs.class_name, cs.trainer_name,
                   TIME_FORMAT(cs.start_time, '%H:%i') AS start_time,
                   TIME_FORMAT(cs.end_time, '%H:%i') AS end_time,
                   r.name AS room_name
            FROM {$this->table} cs
            LEFT JOIN rooms r ON r.id = cs.room_id
            WHERE cs.status = 'active'
              AND LOWER(TRIM(cs.trainer_name)) = LOWER(TRIM(:trainer_name))
              AND cs.day_of_week = :day_of_week
              AND cs.start_time < :end_time
              AND cs.end_time > :start_time
              {$excludeSql}
            LIMIT 1
        ";
        $trainerStmt = $this->conn->prepare($trainerSql);
        $trainerStmt->bindValue(':trainer_name', $trainerName);
        $trainerStmt->bindValue(':day_of_week', $dayOfWeek);
        $trainerStmt->bindValue(':start_time', $startTime);
        $trainerStmt->bindValue(':end_time', $endTime);
        if ($excludeId) {
            $trainerStmt->bindValue(':exclude_id', (int)$excludeId, PDO::PARAM_INT);
        }
        $trainerStmt->execute();
        $trainerConflict = $trainerStmt->fetch(PDO::FETCH_ASSOC);

        if ($trainerConflict) {
            $roomLabel = $trainerConflict['room_name'] ?: "Phòng #{$roomId}";
            return "Trùng lịch huấn luyện viên: {$trainerConflict['trainer_name']} đã có lịch dạy lớp \"{$trainerConflict['class_name']}\" tại {$roomLabel} ({$trainerConflict['start_time']} - {$trainerConflict['end_time']}) vào {$dayOfWeek}.";
        }

        return null;
    }

    public function create(array $data) {
        $query = "
            INSERT INTO {$this->table} (class_name, room_id, trainer_name, day_of_week, start_time, end_time, status)
            VALUES (:class_name, :room_id, :trainer_name, :day_of_week, :start_time, :end_time, 'active')
        ";
        $stmt = $this->conn->prepare($query);
        $stmt->bindValue(':class_name', $data['class_name']);
        $stmt->bindValue(':room_id', (int)$data['room_id'], PDO::PARAM_INT);
        $stmt->bindValue(':trainer_name', $data['trainer_name']);
        $stmt->bindValue(':day_of_week', $data['day_of_week']);
        $stmt->bindValue(':start_time', $data['start_time']);
        $stmt->bindValue(':end_time', $data['end_time']);
        $stmt->execute();
        return (int)$this->conn->lastInsertId();
    }

    public function update($id, array $data) {
        $query = "
            UPDATE {$this->table}
            SET class_name = :class_name,
                room_id = :room_id,
                trainer_name = :trainer_name,
                day_of_week = :day_of_week,
                start_time = :start_time,
                end_time = :end_time
            WHERE id = :id
        ";
        $stmt = $this->conn->prepare($query);
        $stmt->bindValue(':id', (int)$id, PDO::PARAM_INT);
        $stmt->bindValue(':class_name', $data['class_name']);
        $stmt->bindValue(':room_id', (int)$data['room_id'], PDO::PARAM_INT);
        $stmt->bindValue(':trainer_name', $data['trainer_name']);
        $stmt->bindValue(':day_of_week', $data['day_of_week']);
        $stmt->bindValue(':start_time', $data['start_time']);
        $stmt->bindValue(':end_time', $data['end_time']);
        return $stmt->execute();
    }

    public function delete($id) {
        $query = "DELETE FROM {$this->table} WHERE id = :id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindValue(':id', (int)$id, PDO::PARAM_INT);
        return $stmt->execute();
    }
}