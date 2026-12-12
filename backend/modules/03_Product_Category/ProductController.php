<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/ProductModel.php');

enableCORS();

class ProductController
{
    private $productModel;
    private $conn;
    private $uploadDir = 'D:/Website_Gym/frontend/public/uploads/products/';

    public function __construct()
    {
        $database = new Database();
        $this->conn = $database->connect();
        $this->productModel = new ProductModel($database);

        // Táº¡o folder products náº¿u khÃ´ng tá»“n táº¡i
        if (!is_dir($this->uploadDir)) {
            mkdir($this->uploadDir, 0755, true);
        }
    }

    // Router chÃ­nh - xá»­ lÃ½ cÃ¡c action
    public function handleRequest()
    {
        // Láº¥y action tá»« $_POST, $_GET, hoáº·c JSON body
        $action = $_POST['action'] ?? $_GET['action'] ?? null;

        // Náº¿u khÃ´ng tÃ¬m tháº¥y, kiá»ƒm tra trong JSON body
        if (!$action) {
            $input = getJsonInput();
            $action = $input['action'] ?? null;
        }

        switch ($action) {
            case 'getAll':
                return $this->getAll();
            case 'getById':
                return $this->getById();
            case 'getByCategoryId':
                return $this->getByCategoryId();
            case 'add':
                return $this->add();
            case 'update':
                return $this->update();
            case 'delete':
                return $this->delete();
            case 'uploadImage':
                return $this->uploadProductImage();
            default:
                sendJsonResponse(['success' => false, 'message' => 'Action not found'], 404);
        }
    }

    /**
     * ==============================================
     * GET ALL PRODUCTS
     * ==============================================
     */
    private function getAll()
    {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiá»ƒm tra authorization header
        $authHeader = getallheaders()['Authorization'] ?? null;
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        try {
            $products = $this->productModel->getAll();

            sendJsonResponse([
                'success' => true,
                'products' => $products
            ], 200);
        } catch (Exception $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lá»—i khi láº¥y danh sÃ¡ch sáº£n pháº©m: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * GET PRODUCT BY ID
     * ==============================================
     */
    private function getById()
    {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiá»ƒm tra authorization header
        $authHeader = getallheaders()['Authorization'] ?? null;
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $productId = $_GET['productId'] ?? null;
        if (!$productId) {
            sendJsonResponse(['success' => false, 'message' => 'Product ID not provided'], 400);
        }

        try {
            $product = $this->productModel->getById($productId);

            if (!$product) {
                sendJsonResponse(['success' => false, 'message' => 'Product not found'], 404);
            }

            sendJsonResponse([
                'success' => true,
                'product' => $product
            ], 200);
        } catch (Exception $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lá»—i khi láº¥y sáº£n pháº©m: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * GET PRODUCTS BY CATEGORY ID
     * ==============================================
     */
    private function getByCategoryId()
    {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiá»ƒm tra authorization header
        $authHeader = getallheaders()['Authorization'] ?? null;
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $categoryId = $_GET['categoryId'] ?? null;
        if (!$categoryId) {
            sendJsonResponse(['success' => false, 'message' => 'Category ID not provided'], 400);
        }

        try {
            $products = $this->productModel->getByCategoryId($categoryId);

            sendJsonResponse([
                'success' => true,
                'products' => $products
            ], 200);
        } catch (Exception $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lá»—i khi láº¥y sáº£n pháº©m: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * ADD PRODUCT
     * ==============================================
     */
    private function add()
    {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiá»ƒm tra authorization header
        $authHeader = getallheaders()['Authorization'] ?? null;
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        // Láº¥y dá»¯ liá»‡u tá»« JSON body
        $input = getJsonInput();
        $name = $input['name'] ?? null;
        $description = $input['description'] ?? '';
        $price = $input['price'] ?? 0;
        $avatar = $input['avatar'] ?? '';
        $categoryId = $input['categoryId'] ?? null;

        // Validation
        if (!$name) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn sáº£n pháº©m khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if (strlen($name) > 255) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn sáº£n pháº©m khÃ´ng Ä‘Æ°á»£c vÆ°á»£t quÃ¡ 255 kÃ½ tá»±'], 400);
        }

        if ($price < 0) {
            sendJsonResponse(['success' => false, 'message' => 'GiÃ¡ sáº£n pháº©m khÃ´ng Ä‘Æ°á»£c Ã¢m'], 400);
        }

        if (!$categoryId) {
            sendJsonResponse(['success' => false, 'message' => 'Danh má»¥c sáº£n pháº©m lÃ  báº¯t buá»™c'], 400);
        }

        try {
            $productId = $this->productModel->add($name, $description, $price, $avatar, $categoryId);
            if ($productId) {
                sendJsonResponse([
                    'success' => true,
                    'message' => 'ThÃªm sáº£n pháº©m thÃ nh cÃ´ng',
                    'productId' => $productId
                ], 201);
            } else {
                sendJsonResponse([
                    'success' => false,
                    'message' => 'Lá»—i khi thÃªm sáº£n pháº©m'
                ], 400);
            }
        } catch (Exception $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lá»—i: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * UPDATE PRODUCT
     * ==============================================
     */
    private function update()
    {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiá»ƒm tra authorization header
        $authHeader = getallheaders()['Authorization'] ?? null;
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        // Láº¥y dá»¯ liá»‡u tá»« JSON body
        $input = getJsonInput();
        $productId = $input['productId'] ?? null;
        $name = $input['name'] ?? null;
        $description = $input['description'] ?? '';
        $price = $input['price'] ?? 0;
        $avatar = $input['avatar'] ?? '';
        $categoryId = $input['categoryId'] ?? null;

        // Validation
        if (!$productId) {
            sendJsonResponse(['success' => false, 'message' => 'Product ID khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if (!$name) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn sáº£n pháº©m khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if (strlen($name) > 255) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn sáº£n pháº©m khÃ´ng Ä‘Æ°á»£c vÆ°á»£t quÃ¡ 255 kÃ½ tá»±'], 400);
        }

        if ($price < 0) {
            sendJsonResponse(['success' => false, 'message' => 'GiÃ¡ sáº£n pháº©m khÃ´ng Ä‘Æ°á»£c Ã¢m'], 400);
        }

        if (!$categoryId) {
            sendJsonResponse(['success' => false, 'message' => 'Danh má»¥c sáº£n pháº©m lÃ  báº¯t buá»™c'], 400);
        }

        // Kiá»ƒm tra sáº£n pháº©m cÃ³ tá»“n táº¡i khÃ´ng
        if (!$this->productModel->exists($productId)) {
            sendJsonResponse(['success' => false, 'message' => 'Sáº£n pháº©m khÃ´ng tá»“n táº¡i'], 404);
        }

        // Náº¿u avatar thay Ä‘á»•i, xÃ³a áº£nh cÅ©
        $product = $this->productModel->getById($productId);
        if ($product && $product['avatar'] && $product['avatar'] !== $avatar) {
            $this->deleteOldAvatar($productId);
        }

        try {


            if ($this->productModel->update($productId, $name, $description, $price, $avatar, $categoryId)) {
                sendJsonResponse([
                    'success' => true,
                    'message' => 'Cáº­p nháº­t sáº£n pháº©m thÃ nh cÃ´ng'
                ], 200);
            } else {
                sendJsonResponse([
                    'success' => false,
                    'message' => 'Lá»—i khi cáº­p nháº­t sáº£n pháº©m'
                ], 400);
            }
        } catch (Exception $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lá»—i: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * DELETE PRODUCT
     * ==============================================
     */
    private function delete()
    {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiá»ƒm tra authorization header
        $authHeader = getallheaders()['Authorization'] ?? null;
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        // Láº¥y dá»¯ liá»‡u tá»« JSON body
        $input = getJsonInput();
        $productId = $input['productId'] ?? null;

        // Validation
        if (!$productId) {
            sendJsonResponse(['success' => false, 'message' => 'Product ID khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        // Kiá»ƒm tra sáº£n pháº©m cÃ³ tá»“n táº¡i khÃ´ng
        if (!$this->productModel->exists($productId)) {
            sendJsonResponse(['success' => false, 'message' => 'Sáº£n pháº©m khÃ´ng tá»“n táº¡i'], 404);
        }

        try {
            if ($this->productModel->delete($productId)) {
                sendJsonResponse([
                    'success' => true,
                    'message' => 'XÃ³a sáº£n pháº©m thÃ nh cÃ´ng'
                ], 200);
            } else {
                sendJsonResponse([
                    'success' => false,
                    'message' => 'Lá»—i khi xÃ³a sáº£n pháº©m'
                ], 400);
            }
        } catch (Exception $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lá»—i: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * UPLOAD PRODUCT IMAGE
     * ==============================================
     */
    private function uploadProductImage()
    {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiá»ƒm tra authorization header
        $authHeader = getallheaders()['Authorization'] ?? null;
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        // Kiá»ƒm tra file upload
        if (!isset($_FILES['image'])) {
            sendJsonResponse(['success' => false, 'message' => 'No file uploaded'], 400);
        }

        $file = $_FILES['image'];

        // Kiá»ƒm tra lá»—i upload
        if ($file['error'] !== UPLOAD_ERR_OK) {
            sendJsonResponse(['success' => false, 'message' => 'File upload error'], 400);
        }

        // Kiá»ƒm tra kÃ­ch thÆ°á»›c file (max 5MB)
        $maxSize = 5 * 1024 * 1024;
        if ($file['size'] > $maxSize) {
            sendJsonResponse(['success' => false, 'message' => 'File size exceeds 5MB'], 400);
        }

        // Kiá»ƒm tra loáº¡i file
        $allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);

        if (!in_array($mimeType, $allowedMimes)) {
            sendJsonResponse(['success' => false, 'message' => 'Invalid file type. Only JPEG, PNG, GIF, WebP allowed'], 400);
        }

        // Táº¡o filename duy nháº¥t
        $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
        $filename = 'product_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $filePath = $this->uploadDir . $filename;

        // Move file
        if (!move_uploaded_file($file['tmp_name'], $filePath)) {
            sendJsonResponse(['success' => false, 'message' => 'Failed to save file'], 500);
        }

        // Return uploaded file info
        sendJsonResponse([
            'success' => true,
            'message' => 'Image uploaded successfully',
            'filename' => $filename,
            'imageUrl' => '/uploads/products/' . $filename
        ], 200);
    }
    // XÃ³a áº£nh cÅ©
    private function deleteOldAvatar($productId)
    {
        $query = "SELECT avatar FROM products WHERE id = :id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(':id', $productId, PDO::PARAM_INT);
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

// Handle request
$controller = new ProductController();
$controller->handleRequest();

