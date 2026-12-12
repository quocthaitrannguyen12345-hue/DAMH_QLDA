<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/../../config/mail_helper.php');
require_once(__DIR__ . '/../../models/ClassBookingModel.php');
require_once(__DIR__ . '/../../models/UserModel.php');
require_once(__DIR__ . '/../../models/ServiceModel.php');

enableCORS();

class ClassBookingController {
    private $model;
    private $userModel;
    private $serviceModel;

    public function __construct() {
        $database = new Database();
        $conn = $database->connect();
        $this->model = new ClassBookingModel($database);
        $this->userModel = new UserModel($conn);
        $this->serviceModel = new \Models\ServiceModel($conn);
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

        // QW-52: Kiểm tra gói tập còn hạn trước khi cho phép đăng ký buổi học
        $activeService = $this->serviceModel->getUserService($userId);
        if (!$activeService) {
            $latestService = $this->serviceModel->getLatestUserService($userId);
            if ($latestService && $latestService['status'] === 'expired') {
                sendJsonResponse([
                    'success' => false,
                    'code' => 'PACKAGE_EXPIRED',
                    'message' => "Gói tập {$latestService['package_name']} của bạn đã hết hạn ngày {$latestService['end_date']}. Vui lòng gia hạn gói tập để đăng ký buổi học!",
                ], 403);
            }
            sendJsonResponse([
                'success' => false,
                'code' => 'NO_ACTIVE_PACKAGE',
                'message' => 'Bạn chưa có gói hội viên đang hoạt động. Vui lòng đăng ký gói tập trước khi đặt buổi học!',
            ], 403);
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

        $emailSent = $this->sendBookingConfirmationEmail($userId, [
            'class_name' => $className,
            'trainer' => $trainer,
            'schedule' => $schedule,
            'time_slot' => $timeSlot,
            'booking_code' => $bookingCode,
        ]);

        sendJsonResponse([
            'success' => true,
            'message' => $emailSent
                ? 'Đăng ký buổi học thành công! Đã gửi email xác nhận tới hộp thư của bạn.'
                : 'Đăng ký buổi học thành công',
            'bookingId' => $id,
            'bookingCode' => $bookingCode,
            'emailSent' => $emailSent,
        ], 201);
    }

    private function sendBookingConfirmationEmail(int $userId, array $booking): bool {
        $user = $this->userModel->getUserById($userId);
        $toEmail = isset($user['email']) ? trim((string)$user['email']) : '';
        if ($toEmail === '' || !filter_var($toEmail, FILTER_VALIDATE_EMAIL)) {
            return false;
        }

        $memberName = !empty($user['full_name']) ? $user['full_name'] : ($user['username'] ?? 'Hội viên');
        $safeMember = htmlspecialchars((string)$memberName, ENT_QUOTES, 'UTF-8');
        $safeClass = htmlspecialchars((string)$booking['class_name'], ENT_QUOTES, 'UTF-8');
        $safeTrainer = htmlspecialchars((string)($booking['trainer'] ?: 'HLV THREEYOGA'), ENT_QUOTES, 'UTF-8');
        $safeSchedule = htmlspecialchars((string)($booking['schedule'] ?: 'Theo lịch tuần'), ENT_QUOTES, 'UTF-8');
        $safeTime = htmlspecialchars((string)($booking['time_slot'] ?: 'Theo khung giờ lớp'), ENT_QUOTES, 'UTF-8');
        $safeCode = htmlspecialchars((string)$booking['booking_code'], ENT_QUOTES, 'UTF-8');

        $subject = '[THREEYOGA] Xác nhận đăng ký buổi học - ' . $booking['class_name'];
        $htmlBody = "
            <div style=\"font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 22px; border: 1px solid #e5e7eb; border-radius: 12px; color: #111827;\">
                <h2 style=\"color: #7c3aed; margin-top: 0;\">THREEYOGA – Xác nhận đăng ký buổi học</h2>
                <p>Xin chào <strong>{$safeMember}</strong>,</p>
                <p>Bạn đã đăng ký buổi học tại <strong>THREEYOGA</strong> thành công. Thông tin chi tiết:</p>
                <table style=\"width: 100%; border-collapse: collapse; margin: 16px 0; background: #f9fafb; border-radius: 8px;\">
                    <tr>
                        <td style=\"padding: 10px 14px; color: #6b7280; width: 38%;\">Tên lớp học:</td>
                        <td style=\"padding: 10px 14px; font-weight: bold;\">{$safeClass}</td>
                    </tr>
                    <tr>
                        <td style=\"padding: 10px 14px; color: #6b7280;\">Khung giờ:</td>
                        <td style=\"padding: 10px 14px; font-weight: bold;\">{$safeTime} ({$safeSchedule})</td>
                    </tr>
                    <tr>
                        <td style=\"padding: 10px 14px; color: #6b7280;\">Huấn luyện viên:</td>
                        <td style=\"padding: 10px 14px;\">{$safeTrainer}</td>
                    </tr>
                    <tr>
                        <td style=\"padding: 10px 14px; color: #6b7280;\">Mã đăng ký:</td>
                        <td style=\"padding: 10px 14px; font-family: monospace; font-size: 16px; font-weight: bold; color: #7c3aed;\">{$safeCode}</td>
                    </tr>
                </table>
                <p style=\"color: #4b5563; font-size: 14px;\">Vui lòng mang theo mã đăng ký hoặc mã QR trên trang cá nhân khi đến phòng tập để điểm danh vào lớp.</p>
            </div>
        ";

        $plainBody = "THREEYOGA - Xac nhan dang ky buoi hoc\n"
            . "Ten lop: {$booking['class_name']}\n"
            . "Gio hoc: {$booking['time_slot']} ({$booking['schedule']})\n"
            . "HLV: {$booking['trainer']}\n"
            . "Ma dang ky: {$booking['booking_code']}\n";

        $result = sendSystemEmail($toEmail, $subject, $htmlBody, $plainBody);
        return !empty($result['sent']);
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
