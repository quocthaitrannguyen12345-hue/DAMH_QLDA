<?php
/**
 * Cổng Huấn luyện viên (Teacher Portal API)
 * Thư mục: backend/modules/06_Class_Room_QR/TeacherPortalController.php
 * Chức năng:
 * - Lấy bảng điều khiển lịch giảng dạy của HLV (từ class_schedules + rooms).
 * - Lấy danh sách học viên đã đăng ký lớp (từ class_bookings + accounts + user_services) kèm trạng thái điểm danh.
 * - Cho phép HLV điểm danh trực tiếp học viên tại lớp (tái sử dụng MemberConfirmationModel trừ 1 buổi & lưu lịch sử).
 */

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/../../config/auth.php');
require_once(__DIR__ . '/ClassScheduleModel.php');
require_once(__DIR__ . '/ClassBookingModel.php');
require_once(__DIR__ . '/MemberConfirmationModel.php');

enableCORS();

class TeacherPortalController {
    private $database;
    private $conn;
    private $scheduleModel;
    private $bookingModel;
    private $confirmModel;

    public function __construct() {
        $this->database = new Database();
        $this->conn = $this->database->connect();
        $this->scheduleModel = new ClassScheduleModel($this->database);
        $this->bookingModel = new ClassBookingModel($this->database);
        $this->confirmModel = new MemberConfirmationModel($this->database);
    }

    public function handleRequest() {
        // QW-141: Cổng Huấn luyện viên chỉ cho phép teacher hoặc admin có token hợp lệ
        $authUser = requireRole($this->conn, ['teacher', 'admin']);

        $input = getJsonInput() ?? [];
        $action = $_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'dashboard');

        switch ($action) {
            case 'dashboard':
                return $this->dashboard($authUser);
            case 'checkInStudent':
                return $this->checkInStudent($input, $authUser);
            default:
                sendJsonResponse(['success' => false, 'message' => 'Action not found'], 404);
        }
    }

    private function getVietnameseToday(): string {
        $map = [
            1 => 'Thứ 2',
            2 => 'Thứ 3',
            3 => 'Thứ 4',
            4 => 'Thứ 5',
            5 => 'Thứ 6',
            6 => 'Thứ 7',
            7 => 'Chủ nhật',
        ];
        return $map[(int)date('N')] ?? 'Thứ 2';
    }

    private function normalizeName(string $name): string {
        $clean = mb_strtolower(trim($name), 'UTF-8');
        $clean = preg_replace('/^hlv[\s.\-:]+/u', '', $clean);
        return trim((string)$clean);
    }

    private function dashboard(array $authUser) {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $teacherId = isset($_GET['teacherId']) && (int)$_GET['teacherId'] > 0
            ? (int)$_GET['teacherId']
            : (int)$authUser['id'];

        // Teacher chỉ được xem dashboard của chính mình; admin xem được của mọi HLV
        if ($authUser['role'] !== 'admin' && $teacherId !== (int)$authUser['id']) {
            sendJsonResponse(['success' => false, 'code' => 'FORBIDDEN', 'message' => 'Forbidden: Bạn chỉ có thể xem lịch dạy của chính mình'], 403);
        }

        $uStmt = $this->conn->prepare(
            "SELECT id, username, full_name, email, phone, avatar, role
             FROM accounts
             WHERE id = :id
             LIMIT 1"
        );
        $uStmt->execute([':id' => $teacherId]);
        $teacher = $uStmt->fetch(PDO::FETCH_ASSOC);

        if (!$teacher || !in_array($teacher['role'], ['teacher', 'admin'], true)) {
            sendJsonResponse(['success' => false, 'message' => 'Tài khoản không có quyền truy cập Cổng Huấn luyện viên'], 403);
        }

        $teacherDisplayName = !empty($teacher['full_name']) ? $teacher['full_name'] : $teacher['username'];
        $matchTargets = array_values(array_unique(array_filter([
            $this->normalizeName((string)$teacher['username']),
            $this->normalizeName((string)($teacher['full_name'] ?? '')),
        ])));

        // 1. Lấy tất cả lịch lớp active & phân tách lịch riêng của HLV
        $allSchedules = $this->scheduleModel->getAll(false);
        $mySchedules = [];
        $myRoomIds = [];

        foreach ($allSchedules as &$sch) {
            $schTrainerNorm = $this->normalizeName((string)($sch['trainer_name'] ?? ''));
            $isMine = false;
            foreach ($matchTargets as $target) {
                if ($target !== '' && ($schTrainerNorm === $target || mb_strpos($schTrainerNorm, $target) !== false || mb_strpos($target, $schTrainerNorm) !== false)) {
                    $isMine = true;
                    break;
                }
            }
            $sch['is_mine'] = $isMine;
            if ($isMine) {
                $mySchedules[] = $sch;
                $myRoomIds[] = (int)$sch['room_id'];
            }
        }
        unset($sch);

        $myRoomIds = array_values(array_unique($myRoomIds));

        // 2. Lấy danh sách học viên đăng ký lớp kèm gói tập & trạng thái đã điểm danh QR chưa
        $rosterSql = "
            SELECT cb.id, cb.user_id, cb.room_id, cb.class_name, cb.trainer, cb.schedule,
                   cb.time_slot, cb.booking_code, cb.status, cb.created_at,
                   r.name AS room_name,
                   a.username, a.full_name, a.email, a.phone,
                   us.status AS service_status, us.end_date AS service_end_date,
                   us.remaining_sessions,
                   sp.name AS package_name,
                   mc.id AS confirmation_id, mc.confirmed_at
            FROM class_bookings cb
            LEFT JOIN rooms r ON r.id = cb.room_id
            LEFT JOIN accounts a ON a.id = cb.user_id
            LEFT JOIN (
                SELECT t1.*
                FROM user_services t1
                INNER JOIN (
                    SELECT user_id, MAX(id) AS max_id
                    FROM user_services
                    GROUP BY user_id
                ) t2 ON t1.user_id = t2.user_id AND t1.id = t2.max_id
            ) us ON us.user_id = cb.user_id
            LEFT JOIN service_packages sp ON sp.id = us.package_id
            LEFT JOIN member_confirmations mc ON mc.confirmation_code = cb.booking_code
            WHERE cb.status = 'registered'
            ORDER BY cb.created_at DESC
        ";
        $roster = $this->conn->query($rosterSql)->fetchAll(PDO::FETCH_ASSOC);

        // Đếm số học viên đăng ký theo từng room_id & đánh dấu học viên thuộc lớp của HLV
        $bookedCountByRoom = [];
        foreach ($roster as &$row) {
            $rid = (int)$row['room_id'];
            $bookedCountByRoom[$rid] = ($bookedCountByRoom[$rid] ?? 0) + 1;

            $bookingTrainerNorm = $this->normalizeName((string)($row['trainer'] ?? ''));
            $belongsToTeacher = in_array($rid, $myRoomIds, true);
            if (!$belongsToTeacher && $bookingTrainerNorm !== '') {
                foreach ($matchTargets as $target) {
                    if ($target !== '' && ($bookingTrainerNorm === $target || mb_strpos($bookingTrainerNorm, $target) !== false)) {
                        $belongsToTeacher = true;
                        break;
                    }
                }
            }
            $row['belongs_to_teacher'] = $belongsToTeacher;
            $row['checked_in'] = !empty($row['confirmation_id']);
        }
        unset($row);

        foreach ($allSchedules as &$sch) {
            $sch['registered_count'] = $bookedCountByRoom[(int)$sch['room_id']] ?? 0;
        }
        unset($sch);
        foreach ($mySchedules as &$sch) {
            $sch['registered_count'] = $bookedCountByRoom[(int)$sch['room_id']] ?? 0;
        }
        unset($sch);

        // 3. Lịch sử điểm danh gần đây
        $recentSql = "
            SELECT mc.id, mc.user_id, mc.username, mc.email, mc.room_id, mc.room_name,
                   mc.confirmation_code, mc.confirmed_at,
                   a.full_name
            FROM member_confirmations mc
            LEFT JOIN accounts a ON a.id = mc.user_id
            ORDER BY mc.confirmed_at DESC
            LIMIT 30
        ";
        $recentConfirmations = $this->conn->query($recentSql)->fetchAll(PDO::FETCH_ASSOC);

        // 4. Tổng hợp KPI
        $todayLabel = $this->getVietnameseToday();
        $activeScope = !empty($mySchedules) ? $mySchedules : $allSchedules;
        $todayCount = 0;
        foreach ($activeScope as $s) {
            if (mb_strtolower((string)$s['day_of_week'], 'UTF-8') === mb_strtolower($todayLabel, 'UTF-8')) {
                $todayCount++;
            }
        }

        $checkedInTotal = 0;
        foreach ($roster as $r) {
            if (!empty($r['checked_in'])) {
                $checkedInTotal++;
            }
        }

        sendJsonResponse([
            'success' => true,
            'todayLabel' => $todayLabel,
            'teacher' => [
                'id' => (int)$teacher['id'],
                'username' => $teacher['username'],
                'full_name' => $teacherDisplayName,
                'email' => $teacher['email'],
                'phone' => $teacher['phone'],
                'role' => $teacher['role'],
            ],
            'stats' => [
                'myClassesCount' => count($mySchedules),
                'allClassesCount' => count($allSchedules),
                'todayClassesCount' => $todayCount,
                'totalStudentsBooked' => count($roster),
                'checkedInCount' => $checkedInTotal,
            ],
            'mySchedules' => $mySchedules,
            'allSchedules' => $allSchedules,
            'roster' => $roster,
            'recentConfirmations' => $recentConfirmations,
        ], 200);
    }

    private function checkInStudent(array $input, array $authUser) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $teacherId = $authUser['role'] === 'admin' && isset($input['teacherId']) && (int)$input['teacherId'] > 0
            ? (int)$input['teacherId']
            : (int)$authUser['id'];
        $bookingId = isset($input['bookingId']) ? (int)$input['bookingId'] : 0;

        if ($teacherId <= 0 || $bookingId <= 0) {
            sendJsonResponse(['success' => false, 'message' => 'Thiếu thông tin điểm danh'], 400);
        }

        $tStmt = $this->conn->prepare("SELECT id, role FROM accounts WHERE id = :id LIMIT 1");
        $tStmt->execute([':id' => $teacherId]);
        $actor = $tStmt->fetch(PDO::FETCH_ASSOC);
        if (!$actor || !in_array($actor['role'], ['teacher', 'admin'], true)) {
            sendJsonResponse(['success' => false, 'message' => 'Chỉ Huấn luyện viên hoặc Quản trị viên mới được phép điểm danh'], 403);
        }

        $bStmt = $this->conn->prepare(
            "SELECT cb.*, a.username, a.email, r.name AS room_name
             FROM class_bookings cb
             LEFT JOIN accounts a ON a.id = cb.user_id
             LEFT JOIN rooms r ON r.id = cb.room_id
             WHERE cb.id = :id AND cb.status = 'registered'
             LIMIT 1"
        );
        $bStmt->execute([':id' => $bookingId]);
        $booking = $bStmt->fetch(PDO::FETCH_ASSOC);

        if (!$booking) {
            sendJsonResponse(['success' => false, 'message' => 'Không tìm thấy lượt đăng ký lớp học'], 404);
        }

        if ($this->confirmModel->existsByCode($booking['booking_code'])) {
            sendJsonResponse(['success' => false, 'message' => 'Học viên này đã được điểm danh cho mã lớp này trước đó'], 409);
        }

        try {
            $confirmationId = $this->confirmModel->createConfirmation([
                'user_id' => (int)$booking['user_id'],
                'username' => $booking['username'] ?? '',
                'email' => $booking['email'] ?? '',
                'room_id' => (int)$booking['room_id'],
                'room_name' => $booking['class_name'] ?: ($booking['room_name'] ?? 'Lớp Yoga'),
                'confirmation_code' => $booking['booking_code'],
                'confirmed_by_admin_id' => $teacherId,
            ]);

            sendJsonResponse([
                'success' => true,
                'message' => 'Điểm danh thành công & đã trừ 1 buổi tập trong gói của hội viên!',
                'confirmationId' => $confirmationId,
            ], 200);
        } catch (Exception $e) {
            sendJsonResponse([
                'success' => false,
                'message' => $e->getMessage(),
            ], 400);
        }
    }
}

$controller = new TeacherPortalController();
$controller->handleRequest();
