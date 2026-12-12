<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/WarehouseModel.php');

enableCORS();

class WarehouseController {
    private $warehouseModel;
    private $conn;
    private $uploadDir = 'D:/Website_Gym/frontend/public/uploads/warehouse/';

    public function __construct() {
        $database = new Database();
        $this->conn = $database->connect();
        $this->warehouseModel = new WarehouseModel($database);

        if (!is_dir($this->uploadDir)) {
            mkdir($this->uploadDir, 0755, true);
        }
    }

    public function handleRequest() {
        $action = $_POST['action'] ?? $_GET['action'] ?? null;

        if (!$action) {
            $input = getJsonInput();
            $action = $input['action'] ?? null;
        }

        switch ($action) {
            case 'getAll':
                return $this->getAll();
            case 'getById':
                return $this->getById();
            case 'getDistribution':
                return $this->getDistribution();
            case 'add':
                return $this->add();
            case 'update':
                return $this->update();
            case 'updateQuantity':
                return $this->updateQuantity();
            case 'updateDistribution':
                return $this->updateDistribution();
            case 'delete':
                return $this->delete();
            case 'uploadImage':
                return $this->uploadImage();
            default:
                sendJsonResponse(['success' => false, 'message' => 'Action not found'], 404);
        }
    }

    private function assertAuthorized() {
        $authHeader = getallheaders()['Authorization'] ?? null;
        if (!$authHeader || !preg_match('/Bearer\\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }
    }

    private function getAll() {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $this->assertAuthorized();

        try {
            $items = $this->warehouseModel->getAll();
            sendJsonResponse(['success' => true, 'items' => $items], 200);
        } catch (Exception $e) {
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i khi láº¥y danh sÃ¡ch kho: ' . $e->getMessage()], 500);
        }
    }

    private function getById() {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $this->assertAuthorized();

        $itemId = $_GET['itemId'] ?? null;
        if (!$itemId) {
            sendJsonResponse(['success' => false, 'message' => 'Item ID khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        try {
            $item = $this->warehouseModel->getById($itemId);
            if (!$item) {
                sendJsonResponse(['success' => false, 'message' => 'KhÃ´ng tÃ¬m tháº¥y dá»¥ng cá»¥'], 404);
            }
            sendJsonResponse(['success' => true, 'item' => $item], 200);
        } catch (Exception $e) {
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i khi láº¥y chi tiáº¿t dá»¥ng cá»¥: ' . $e->getMessage()], 500);
        }
    }

    private function add() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $this->assertAuthorized();

        $input = getJsonInput();
        $name = $input['name'] ?? null;
        $description = $input['description'] ?? '';
        $quantity = isset($input['quantity']) ? (int)$input['quantity'] : 0;
        $avatar = $input['avatar'] ?? '';

        if (!$name) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn dá»¥ng cá»¥ khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if (strlen($name) > 255) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn dá»¥ng cá»¥ khÃ´ng Ä‘Æ°á»£c vÆ°á»£t quÃ¡ 255 kÃ½ tá»±'], 400);
        }

        if ($quantity < 0) {
            sendJsonResponse(['success' => false, 'message' => 'Sá»‘ lÆ°á»£ng khÃ´ng Ä‘Æ°á»£c Ã¢m'], 400);
        }

        try {
            $itemId = $this->warehouseModel->add($name, $description, $quantity, $avatar);
            if ($itemId) {
                sendJsonResponse(['success' => true, 'message' => 'ThÃªm dá»¥ng cá»¥ thÃ nh cÃ´ng', 'itemId' => $itemId], 201);
            }
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i khi thÃªm dá»¥ng cá»¥'], 400);
        } catch (Exception $e) {
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i: ' . $e->getMessage()], 500);
        }
    }

    private function getDistribution() {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $this->assertAuthorized();
        $itemId = $_GET['itemId'] ?? null;

        if (!$itemId) {
            sendJsonResponse(['success' => false, 'message' => 'Item ID khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        try {
            $item = $this->warehouseModel->getById($itemId);
            if (!$item) {
                sendJsonResponse(['success' => false, 'message' => 'KhÃ´ng tÃ¬m tháº¥y dá»¥ng cá»¥'], 404);
            }
            $allocations = $this->warehouseModel->getRoomAllocations($itemId);
            sendJsonResponse(['success' => true, 'item' => $item, 'roomAllocations' => $allocations], 200);
        } catch (Exception $e) {
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i khi láº¥y phÃ¢n bá»• dá»¥ng cá»¥: ' . $e->getMessage()], 500);
        }
    }

    private function update() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $this->assertAuthorized();

        $input = getJsonInput();
        $itemId = $input['itemId'] ?? null;
        $name = $input['name'] ?? null;
        $description = $input['description'] ?? '';
        $avatar = $input['avatar'] ?? '';

        if (!$itemId) {
            sendJsonResponse(['success' => false, 'message' => 'Item ID khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if (!$name) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn dá»¥ng cá»¥ khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if (strlen($name) > 255) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn dá»¥ng cá»¥ khÃ´ng Ä‘Æ°á»£c vÆ°á»£t quÃ¡ 255 kÃ½ tá»±'], 400);
        }

        if (!$this->warehouseModel->exists($itemId)) {
            sendJsonResponse(['success' => false, 'message' => 'Dá»¥ng cá»¥ khÃ´ng tá»“n táº¡i'], 404);
        }

        $item = $this->warehouseModel->getById($itemId);
        if ($item && $item['avatar'] && $item['avatar'] !== $avatar) {
            $this->deleteOldAvatar($itemId);
        }

        try {
            if ($this->warehouseModel->update($itemId, $name, $description, $avatar)) {
                sendJsonResponse(['success' => true, 'message' => 'Cáº­p nháº­t dá»¥ng cá»¥ thÃ nh cÃ´ng'], 200);
            }
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i khi cáº­p nháº­t dá»¥ng cá»¥'], 400);
        } catch (Exception $e) {
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i: ' . $e->getMessage()], 500);
        }
    }

    private function updateQuantity() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $this->assertAuthorized();

        $input = getJsonInput();
        $itemId = isset($input['itemId']) ? (int)$input['itemId'] : 0;
        $quantity = isset($input['quantity']) ? (int)$input['quantity'] : -1;

        if (!$itemId) {
            sendJsonResponse(['success' => false, 'message' => 'Item ID khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if ($quantity < 0) {
            sendJsonResponse(['success' => false, 'message' => 'Sá»‘ lÆ°á»£ng khÃ´ng Ä‘Æ°á»£c Ã¢m'], 400);
        }

        if (!$this->warehouseModel->exists($itemId)) {
            sendJsonResponse(['success' => false, 'message' => 'Dá»¥ng cá»¥ khÃ´ng tá»“n táº¡i'], 404);
        }

        try {
            if ($this->warehouseModel->updateQuantity($itemId, $quantity)) {
                sendJsonResponse(['success' => true, 'message' => 'Cáº­p nháº­t sá»‘ lÆ°á»£ng thÃ nh cÃ´ng'], 200);
            }
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i khi cáº­p nháº­t sá»‘ lÆ°á»£ng'], 400);
        } catch (Exception $e) {
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i: ' . $e->getMessage()], 500);
        }
    }

    private function updateDistribution() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $this->assertAuthorized();
        $input = getJsonInput();
        $itemId = isset($input['itemId']) ? (int)$input['itemId'] : 0;
        $totalQuantity = isset($input['totalQuantity']) ? (int)$input['totalQuantity'] : -1;
        $roomAllocations = is_array($input['roomAllocations'] ?? null) ? $input['roomAllocations'] : [];

        if (!$itemId) {
            sendJsonResponse(['success' => false, 'message' => 'Item ID khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }
        if ($totalQuantity < 0) {
            sendJsonResponse(['success' => false, 'message' => 'Tá»•ng sá»‘ lÆ°á»£ng khÃ´ng Ä‘Æ°á»£c Ã¢m'], 400);
        }
        if (!$this->warehouseModel->exists($itemId)) {
            sendJsonResponse(['success' => false, 'message' => 'Dá»¥ng cá»¥ khÃ´ng tá»“n táº¡i'], 404);
        }

        $sumAllocated = 0;
        foreach ($roomAllocations as $allocation) {
            $quantity = isset($allocation['quantity']) ? (int)$allocation['quantity'] : 0;
            if ($quantity < 0) {
                sendJsonResponse(['success' => false, 'message' => 'Sá»‘ lÆ°á»£ng trong phÃ²ng khÃ´ng Ä‘Æ°á»£c Ã¢m'], 400);
            }
            $sumAllocated += $quantity;
        }

        if ($sumAllocated > $totalQuantity) {
            sendJsonResponse(['success' => false, 'message' => 'Tá»•ng sá»‘ lÆ°á»£ng trong cÃ¡c phÃ²ng vÆ°á»£t quÃ¡ sá»‘ lÆ°á»£ng trong kho'], 400);
        }

        try {
            $this->warehouseModel->updateDistribution($itemId, $totalQuantity, $roomAllocations);
            sendJsonResponse(['success' => true, 'message' => 'ÄÃ£ cáº­p nháº­t sá»‘ lÆ°á»£ng vÃ  phÃ¢n bá»• phÃ²ng'], 200);
        } catch (Exception $e) {
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i: ' . $e->getMessage()], 500);
        }
    }

    private function delete() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $this->assertAuthorized();

        $input = getJsonInput();
        $itemId = $input['itemId'] ?? null;

        if (!$itemId) {
            sendJsonResponse(['success' => false, 'message' => 'Item ID khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if (!$this->warehouseModel->exists($itemId)) {
            sendJsonResponse(['success' => false, 'message' => 'Dá»¥ng cá»¥ khÃ´ng tá»“n táº¡i'], 404);
        }

        $allocations = $this->warehouseModel->getRoomAllocations($itemId);
        if (!empty($allocations)) {
            sendJsonResponse([
                'success' => false,
                'code' => 'ITEM_IN_ROOMS',
                'message' => 'Hiá»‡n táº¡i Ä‘ang cÃ³ phÃ²ng chá»©a dá»¥ng cá»¥ nÃ y, báº¡n pháº£i xÃ³a nÃ³ khá»i phÃ²ng trÆ°á»›c khi xÃ³a khá»i kho',
                'rooms' => $allocations,
            ], 409);
        }

        $item = $this->warehouseModel->getById($itemId);

        try {
            if ($this->warehouseModel->delete($itemId)) {
                if ($item && !empty($item['avatar'])) {
                    $oldFile = $this->uploadDir . $item['avatar'];
                    if (file_exists($oldFile)) {
                        unlink($oldFile);
                    }
                }
                sendJsonResponse(['success' => true, 'message' => 'XÃ³a dá»¥ng cá»¥ thÃ nh cÃ´ng'], 200);
            }
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i khi xÃ³a dá»¥ng cá»¥'], 400);
        } catch (Exception $e) {
            sendJsonResponse(['success' => false, 'message' => 'Lá»—i: ' . $e->getMessage()], 500);
        }
    }

    private function uploadImage() {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        $this->assertAuthorized();

        if (!isset($_FILES['image'])) {
            sendJsonResponse(['success' => false, 'message' => 'No file uploaded'], 400);
        }

        $file = $_FILES['image'];

        if ($file['error'] !== UPLOAD_ERR_OK) {
            sendJsonResponse(['success' => false, 'message' => 'File upload error'], 400);
        }

        $maxSize = 5 * 1024 * 1024;
        if ($file['size'] > $maxSize) {
            sendJsonResponse(['success' => false, 'message' => 'File size exceeds 5MB'], 400);
        }

        $allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);

        if (!in_array($mimeType, $allowedMimes, true)) {
            sendJsonResponse(['success' => false, 'message' => 'Invalid file type. Only JPEG, PNG, GIF, WebP allowed'], 400);
        }

        $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
        $filename = 'warehouse_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $filePath = $this->uploadDir . $filename;

        if (!move_uploaded_file($file['tmp_name'], $filePath)) {
            sendJsonResponse(['success' => false, 'message' => 'Failed to save file'], 500);
        }

        sendJsonResponse([
            'success' => true,
            'message' => 'Image uploaded successfully',
            'filename' => $filename,
            'imageUrl' => '/uploads/warehouse/' . $filename
        ], 200);
    }

    private function deleteOldAvatar($itemId) {
        $query = "SELECT avatar FROM warehouse_items WHERE id = :id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(':id', $itemId, PDO::PARAM_INT);
        $stmt->execute();
        $result = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($result && $result['avatar']) {
            $oldFile = $this->uploadDir . $result['avatar'];
            if (file_exists($oldFile)) {
                unlink($oldFile);
            }
        }
    }
}

$controller = new WarehouseController();
$controller->handleRequest();

