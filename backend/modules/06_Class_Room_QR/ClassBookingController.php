<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/../../models/ClassBookingModel.php');

enableCORS();

class ClassBookingController {
    private $model;

    public function __construct() {
        $database = new Database();
        $this->model = new ClassBookingModel($database);
    }

    public function handleRequest() {
        $input = getJsonInput();
        $action = $_POST['action'] ?? $_GET['action'] ?? ($input['action'] ?? null);

        switch ($action) {
            case 'getMyBookings':
                return $this->getMyBookings();
            case 'register':
                return $this->register($input);
            case 'cancel':
                return $this->cancel($input);
            default:
                sendJsonResponse(['success' => false, 'message' => 'Action not found'], 404);
        }
    }

    private function getMyBookings() {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $userId = isset($_GET['userId']) ? (int)$_GET['userId'] : 0;
        if ($userId <= 0) {
            sendJsonResponse(['success' => false, 'message' => 'Thiếu userId'], 400);
        }

        $bookings = $this->model->getByUser($userId);
        sendJsonResponse(['success' => true, 'bookings' => $bookings], 200);
    }

    private function register($input) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $userId = isset($input['userId']) ? (int)$input['userId'] : 0;
        $roomId = isset($input['roomId']) ? (int)$input['roomId'] : 0;
        $className = trim((string)($input['className'] ?? ''));
        $trainer = trim((string)($input['trainer'] ?? ''));
        $schedule = trim((string)($input['schedule'] ?? ''));
        $timeSlot = trim((string)($input['timeSlot'] ?? ''));
        $bookingCode = trim((string)($input['bookingCode'] ?? ''));

        if ($userId <= 0 || $roomId <= 0 || $className === '' || $bookingCode === '') {
            sendJsonResponse(['success' => false, 'message' => 'Thông tin đăng ký lớp không hợp lệ'], 400);
        }

        $existing = $this->model->findActiveBooking($userId, $roomId);
        if ($existing) {
            sendJsonResponse([
                'success' => true,
                'alreadyRegistered' => true,
                'message' => 'Bạn đã đăng ký lớp học này rồi',
                'bookingId' => (int)$existing['id'],
                'bookingCode' => $existing['booking_code'],
            ], 200);
        }

        $id = $this->model->createBooking([
            'user_id' => $userId,
            'room_id' => $roomId,
            'class_name' => $className,
            'trainer' => $trainer,
            'schedule' => $schedule,
            'time_slot' => $timeSlot,
            'booking_code' => $bookingCode,
        ]);

        sendJsonResponse([
            'success' => true,
            'message' => 'Đăng ký buổi học thành công',
            'bookingId' => $id,
            'bookingCode' => $bookingCode,
        ], 201);
    }

    private function cancel($input) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $userId = isset($input['userId']) ? (int)$input['userId'] : 0;
        $roomId = isset($input['roomId']) ? (int)$input['roomId'] : 0;

        if ($userId <= 0 || $roomId <= 0) {
            sendJsonResponse(['success' => false, 'message' => 'Thiếu thông tin hủy buổi học'], 400);
        }

        $affected = $this->model->cancelBooking($userId, $roomId);
        sendJsonResponse([
            'success' => true,
            'cancelled' => $affected > 0,
            'message' => 'Đã hủy đăng ký buổi học',
        ], 200);
    }
}

$controller = new ClassBookingController();
$controller->handleRequest();
