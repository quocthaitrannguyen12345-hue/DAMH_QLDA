<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/../../config/auth.php');
require_once(__DIR__ . '/ClassScheduleModel.php');

class ClassScheduleController {
    private $conn;
    private $model;

    public function __construct() {
        $database = new Database();
        $this->conn = $database->connect();
        $this->model = new ClassScheduleModel($database);
    }

    private function getJsonBody() {
        $raw = file_get_contents('php://input');
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    }

    private function sendJson($data, $statusCode = 200) {
        http_response_code($statusCode);
        echo json_encode($data, JSON_UNESCAPED_UNICODE);
        exit;
    }

    public function handleRequest() {
        $input = $this->getJsonBody();
        $action = $_POST['action'] ?? $_GET['action'] ?? ($input['action'] ?? null);

        switch ($action) {
            case 'getAll':
                return $this->getAll();
            case 'create':
                requireRole($this->conn, ['admin']);
                return $this->create($input);
            case 'createMany':
                requireRole($this->conn, ['admin']);
                return $this->createMany($input);
            case 'update':
                requireRole($this->conn, ['admin']);
                return $this->update($input);
            case 'delete':
                requireRole($this->conn, ['admin']);
                return $this->delete($input);
            case 'setStatus':
                requireRole($this->conn, ['admin']);
                return $this->setStatus($input);
            default:
                $this->sendJson(['success' => false, 'message' => 'Action not found'], 404);
        }
    }

    private function getAll() {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            $this->sendJson(['success' => false, 'message' => 'Method not allowed'], 405);
        }
        // includeHidden=1: trang quản trị lấy cả lớp đang ẩn (QW-53) -> yêu cầu quyền admin (QW-141)
        $includeHidden = isset($_GET['includeHidden']) && $_GET['includeHidden'] === '1';
        if ($includeHidden) {
            requireRole($this->conn, ['admin']);
        }
        $schedules = $this->model->getAll($includeHidden);
        $this->sendJson(['success' => true, 'schedules' => $schedules], 200);
    }

    private function create($input) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            $this->sendJson(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $validated = $this->validateInput($input);
        if (!$validated['valid']) {
            $this->sendJson(['success' => false, 'message' => $validated['message']], 400);
        }

        $data = $validated['data'];
        $conflictMessage = $this->model->checkConflict(
            $data['room_id'],
            $data['trainer_name'],
            $data['day_of_week'],
            $data['start_time'],
            $data['end_time']
        );

        if ($conflictMessage !== null) {
            $this->sendJson([
                'success' => false,
                'code' => 'SCHEDULE_CONFLICT',
                'message' => $conflictMessage,
            ], 409);
        }

        $id = $this->model->create($data);
        $this->sendJson([
            'success' => true,
            'message' => 'Xếp lịch lớp học thành công!',
            'scheduleId' => $id,
        ], 201);
    }

    /**
     * Xếp lịch một lớp cho nhiều thứ cùng lúc (QW-53).
     * Body: { action: 'createMany', className, roomId, trainerName, daysOfWeek: ['Thứ 2', 'Thứ 4', ...], startTime, endTime }
     * Kiểm tra trùng phòng / trùng HLV cho từng thứ; nếu có thứ nào trùng thì không lưu buổi nào.
     */
    private function createMany($input) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            $this->sendJson(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $validDays = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
        $rawDays = isset($input['daysOfWeek']) && is_array($input['daysOfWeek']) ? $input['daysOfWeek'] : [];
        $days = [];
        foreach ($validDays as $d) {
            if (in_array($d, $rawDays, true)) {
                $days[] = $d;
            }
        }
        if (count($days) === 0) {
            $this->sendJson(['success' => false, 'message' => 'Vui lòng chọn ít nhất một thứ trong tuần!'], 400);
        }

        $validated = $this->validateInput(array_merge($input, ['dayOfWeek' => $days[0]]));
        if (!$validated['valid']) {
            $this->sendJson(['success' => false, 'message' => $validated['message']], 400);
        }
        $data = $validated['data'];

        $conflicts = [];
        foreach ($days as $day) {
            $conflictMessage = $this->model->checkConflict(
                $data['room_id'],
                $data['trainer_name'],
                $day,
                $data['start_time'],
                $data['end_time']
            );
            if ($conflictMessage !== null) {
                $conflicts[] = $conflictMessage;
            }
        }
        if (count($conflicts) > 0) {
            $this->sendJson([
                'success' => false,
                'code' => 'SCHEDULE_CONFLICT',
                'message' => 'Chưa lưu buổi nào. ' . implode(' ', $conflicts),
                'conflicts' => $conflicts,
            ], 409);
        }

        $ids = $this->model->createMany($data, $days);
        $this->sendJson([
            'success' => true,
            'message' => 'Đã xếp lịch ' . count($ids) . ' buổi: ' . implode(', ', $days) . '.',
            'scheduleIds' => $ids,
        ], 201);
    }

    private function update($input) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            $this->sendJson(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $id = isset($input['id']) ? (int)$input['id'] : 0;
        if ($id <= 0) {
            $this->sendJson(['success' => false, 'message' => 'Thiếu ID lịch học cần cập nhật'], 400);
        }

        $validated = $this->validateInput($input);
        if (!$validated['valid']) {
            $this->sendJson(['success' => false, 'message' => $validated['message']], 400);
        }

        $data = $validated['data'];
        $conflictMessage = $this->model->checkConflict(
            $data['room_id'],
            $data['trainer_name'],
            $data['day_of_week'],
            $data['start_time'],
            $data['end_time'],
            $id
        );

        if ($conflictMessage !== null) {
            $this->sendJson([
                'success' => false,
                'code' => 'SCHEDULE_CONFLICT',
                'message' => $conflictMessage,
            ], 409);
        }

        $this->model->update($id, $data);
        $this->sendJson([
            'success' => true,
            'message' => 'Cập nhật lịch lớp học thành công!',
        ], 200);
    }

    private function delete($input) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            $this->sendJson(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $id = isset($input['id']) ? (int)$input['id'] : 0;
        if ($id <= 0) {
            $this->sendJson(['success' => false, 'message' => 'Thiếu ID lịch học'], 400);
        }

        $this->model->delete($id);
        $this->sendJson(['success' => true, 'message' => 'Đã xóa lịch lớp học'], 200);
    }

    /**
     * Ẩn / hiện lớp học (QW-53).
     * Body: { action: 'setStatus', id, status: 'active' | 'cancelled' }
     * Khi hiện lại lớp, kiểm tra trùng phòng / trùng HLV với các lớp đang hiển thị.
     */
    private function setStatus($input) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            $this->sendJson(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $id = isset($input['id']) ? (int)$input['id'] : 0;
        $status = trim((string)($input['status'] ?? ''));

        if ($id <= 0) {
            $this->sendJson(['success' => false, 'message' => 'Thiếu ID lịch học'], 400);
        }
        if (!in_array($status, ['active', 'cancelled'], true)) {
            $this->sendJson(['success' => false, 'message' => 'Trạng thái không hợp lệ'], 400);
        }

        $schedule = $this->model->getById($id);
        if (!$schedule) {
            $this->sendJson(['success' => false, 'message' => 'Không tìm thấy lịch lớp học'], 404);
        }

        if ($status === 'active') {
            $conflictMessage = $this->model->checkConflict(
                $schedule['room_id'],
                $schedule['trainer_name'],
                $schedule['day_of_week'],
                $schedule['start_time'],
                $schedule['end_time'],
                $id
            );
            if ($conflictMessage !== null) {
                $this->sendJson([
                    'success' => false,
                    'code' => 'SCHEDULE_CONFLICT',
                    'message' => 'Không thể hiện lại lớp. ' . $conflictMessage,
                ], 409);
            }
        }

        $this->model->setStatus($id, $status);
        $this->sendJson([
            'success' => true,
            'message' => $status === 'active'
                ? 'Đã hiện lớp học trên trang Lớp học'
                : 'Đã ẩn lớp học khỏi trang Lớp học',
        ], 200);
    }

    private function validateInput($input) {
        $className = trim((string)($input['className'] ?? ''));
        $roomId = isset($input['roomId']) ? (int)$input['roomId'] : 0;
        $trainerName = trim((string)($input['trainerName'] ?? ''));
        $dayOfWeek = trim((string)($input['dayOfWeek'] ?? ''));
        $startTime = trim((string)($input['startTime'] ?? ''));
        $endTime = trim((string)($input['endTime'] ?? ''));

        if ($className === '' || $roomId <= 0 || $trainerName === '' || $dayOfWeek === '' || $startTime === '' || $endTime === '') {
            return ['valid' => false, 'message' => 'Vui lòng nhập đầy đủ tên lớp, phòng tập, huấn luyện viên, thứ và khung giờ!'];
        }

        if (strtotime($startTime) === false || strtotime($endTime) === false) {
            return ['valid' => false, 'message' => 'Định dạng giờ bắt đầu hoặc kết thúc không hợp lệ!'];
        }

        if (strtotime($startTime) >= strtotime($endTime)) {
            return ['valid' => false, 'message' => 'Giờ kết thúc phải lớn hơn giờ bắt đầu!'];
        }

        return [
            'valid' => true,
            'data' => [
                'class_name' => $className,
                'room_id' => $roomId,
                'trainer_name' => $trainerName,
                'day_of_week' => $dayOfWeek,
                'start_time' => $startTime,
                'end_time' => $endTime,
            ],
        ];
    }
}

try {
    $controller = new ClassScheduleController();
    $controller->handleRequest();
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Lỗi hệ thống: ' . $e->getMessage(),
    ], JSON_UNESCAPED_UNICODE);
}