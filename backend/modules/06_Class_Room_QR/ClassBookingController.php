<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/../../config/mail_helper.php');
require_once(__DIR__ . '/ClassBookingModel.php');
require_once(__DIR__ . '/../02_User/UserModel.php');
require_once(__DIR__ . '/../05_Service_Membership/ServiceModel.php');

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
            sendJsonResponse(['success' => false, 'message' => 'Thiáº¿u userId'], 400);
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
            sendJsonResponse(['success' => false, 'message' => 'ThÃ´ng tin Ä‘Äƒng kÃ½ lá»›p khÃ´ng há»£p lá»‡'], 400);
        }

        // QW-52: Kiá»ƒm tra gÃ³i táº­p cÃ²n háº¡n trÆ°á»›c khi cho phÃ©p Ä‘Äƒng kÃ½ buá»•i há»c
        $activeService = $this->serviceModel->getUserService($userId);
        if (!$activeService) {
            $latestService = $this->serviceModel->getLatestUserService($userId);
            if ($latestService && $latestService['status'] === 'expired') {
                sendJsonResponse([
                    'success' => false,
                    'code' => 'PACKAGE_EXPIRED',
                    'message' => "GÃ³i táº­p {$latestService['package_name']} cá»§a báº¡n Ä‘Ã£ háº¿t háº¡n ngÃ y {$latestService['end_date']}. Vui lÃ²ng gia háº¡n gÃ³i táº­p Ä‘á»ƒ Ä‘Äƒng kÃ½ buá»•i há»c!",
                ], 403);
            }
            sendJsonResponse([
                'success' => false,
                'code' => 'NO_ACTIVE_PACKAGE',
                'message' => 'Báº¡n chÆ°a cÃ³ gÃ³i há»™i viÃªn Ä‘ang hoáº¡t Ä‘á»™ng. Vui lÃ²ng Ä‘Äƒng kÃ½ gÃ³i táº­p trÆ°á»›c khi Ä‘áº·t buá»•i há»c!',
            ], 403);
        }

        $existing = $this->model->findActiveBooking($userId, $roomId);
        if ($existing) {
            sendJsonResponse([
                'success' => true,
                'alreadyRegistered' => true,
                'message' => 'Báº¡n Ä‘Ã£ Ä‘Äƒng kÃ½ lá»›p há»c nÃ y rá»“i',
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
                ? 'ÄÄƒng kÃ½ buá»•i há»c thÃ nh cÃ´ng! ÄÃ£ gá»­i email xÃ¡c nháº­n tá»›i há»™p thÆ° cá»§a báº¡n.'
                : 'ÄÄƒng kÃ½ buá»•i há»c thÃ nh cÃ´ng',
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

        $memberName = !empty($user['full_name']) ? $user['full_name'] : ($user['username'] ?? 'Há»™i viÃªn');
        $safeMember = htmlspecialchars((string)$memberName, ENT_QUOTES, 'UTF-8');
        $safeClass = htmlspecialchars((string)$booking['class_name'], ENT_QUOTES, 'UTF-8');
        $safeTrainer = htmlspecialchars((string)($booking['trainer'] ?: 'HLV THREEYOGA'), ENT_QUOTES, 'UTF-8');
        $safeSchedule = htmlspecialchars((string)($booking['schedule'] ?: 'Theo lá»‹ch tuáº§n'), ENT_QUOTES, 'UTF-8');
        $safeTime = htmlspecialchars((string)($booking['time_slot'] ?: 'Theo khung giá» lá»›p'), ENT_QUOTES, 'UTF-8');
        $safeCode = htmlspecialchars((string)$booking['booking_code'], ENT_QUOTES, 'UTF-8');

        $subject = '[THREEYOGA] XÃ¡c nháº­n Ä‘Äƒng kÃ½ buá»•i há»c - ' . $booking['class_name'];
        $htmlBody = "
            <div style=\"font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 22px; border: 1px solid #e5e7eb; border-radius: 12px; color: #111827;\">
                <h2 style=\"color: #7c3aed; margin-top: 0;\">THREEYOGA â€“ XÃ¡c nháº­n Ä‘Äƒng kÃ½ buá»•i há»c</h2>
                <p>Xin chÃ o <strong>{$safeMember}</strong>,</p>
                <p>Báº¡n Ä‘Ã£ Ä‘Äƒng kÃ½ buá»•i há»c táº¡i <strong>THREEYOGA</strong> thÃ nh cÃ´ng. ThÃ´ng tin chi tiáº¿t:</p>
                <table style=\"width: 100%; border-collapse: collapse; margin: 16px 0; background: #f9fafb; border-radius: 8px;\">
                    <tr>
                        <td style=\"padding: 10px 14px; color: #6b7280; width: 38%;\">TÃªn lá»›p há»c:</td>
                        <td style=\"padding: 10px 14px; font-weight: bold;\">{$safeClass}</td>
                    </tr>
                    <tr>
                        <td style=\"padding: 10px 14px; color: #6b7280;\">Khung giá»:</td>
                        <td style=\"padding: 10px 14px; font-weight: bold;\">{$safeTime} ({$safeSchedule})</td>
                    </tr>
                    <tr>
                        <td style=\"padding: 10px 14px; color: #6b7280;\">Huáº¥n luyá»‡n viÃªn:</td>
                        <td style=\"padding: 10px 14px;\">{$safeTrainer}</td>
                    </tr>
                    <tr>
                        <td style=\"padding: 10px 14px; color: #6b7280;\">MÃ£ Ä‘Äƒng kÃ½:</td>
                        <td style=\"padding: 10px 14px; font-family: monospace; font-size: 16px; font-weight: bold; color: #7c3aed;\">{$safeCode}</td>
                    </tr>
                </table>
                <p style=\"color: #4b5563; font-size: 14px;\">Vui lÃ²ng mang theo mÃ£ Ä‘Äƒng kÃ½ hoáº·c mÃ£ QR trÃªn trang cÃ¡ nhÃ¢n khi Ä‘áº¿n phÃ²ng táº­p Ä‘á»ƒ Ä‘iá»ƒm danh vÃ o lá»›p.</p>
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
            sendJsonResponse(['success' => false, 'message' => 'Thiáº¿u thÃ´ng tin há»§y buá»•i há»c'], 400);
        }

        $affected = $this->model->cancelBooking($userId, $roomId);
        sendJsonResponse([
            'success' => true,
            'cancelled' => $affected > 0,
            'message' => 'ÄÃ£ há»§y Ä‘Äƒng kÃ½ buá»•i há»c',
        ], 200);
    }
}

$controller = new ClassBookingController();
$controller->handleRequest();

