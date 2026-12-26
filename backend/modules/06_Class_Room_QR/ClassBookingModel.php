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

    public function findActiveBooking($userId, $roomId) {
        $query = "
            SELECT id, booking_code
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

    public function cancelBooking($userId, $roomId) {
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
