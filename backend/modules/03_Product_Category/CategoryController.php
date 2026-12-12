<?php

require_once(__DIR__ . '/../../config/cors.php');
require_once(__DIR__ . '/../../config/database.php');
require_once(__DIR__ . '/CategoryModel.php');
require_once(__DIR__ . '/ProductModel.php');

enableCORS();

class CategoryController {
    private $categoryModel;
    private $productModel;
    private $conn;

    public function __construct() {
        $database = new Database();
        $this->conn = $database->connect();
        $this->categoryModel = new CategoryModel($this->conn);
        $this->productModel = new ProductModel($database);
    }

    // Router chÃ­nh - xá»­ lÃ½ cÃ¡c action
    public function handleRequest() {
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
            case 'add':
                return $this->add();
            case 'update':
                return $this->update();
            case 'delete':
                return $this->delete();
            default:
                sendJsonResponse(['success' => false, 'message' => 'Action not found'], 404);
        }
    }

    /**
     * ==============================================
     * GET ALL CATEGORIES
     * ==============================================
     */
    private function getAll() {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            sendJsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
        }

        // Kiá»ƒm tra authorization header
        $authHeader = getallheaders()['Authorization'] ?? null;
        if (!$authHeader || !preg_match('/Bearer\s+(.+)/', $authHeader)) {
            sendJsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        try {
            $categories = $this->categoryModel->getAll();
            
            sendJsonResponse([
                'success' => true,
                'categories' => $categories
            ], 200);
        } catch (Exception $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lá»—i khi láº¥y danh sÃ¡ch danh má»¥c: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * GET CATEGORY BY ID
     * ==============================================
     */
    private function getById() {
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
            $category = $this->categoryModel->getById($categoryId);
            
            if (!$category) {
                sendJsonResponse(['success' => false, 'message' => 'Category not found'], 404);
            }

            sendJsonResponse([
                'success' => true,
                'category' => $category
            ], 200);
        } catch (Exception $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lá»—i khi láº¥y danh má»¥c: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * ==============================================
     * ADD CATEGORY
     * ==============================================
     */
    private function add() {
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

        // Validate
        if (!$name) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn danh má»¥c khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if (strlen($name) > 50) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn danh má»¥c khÃ´ng Ä‘Æ°á»£c vÆ°á»£t quÃ¡ 50 kÃ½ tá»±'], 400);
        }

        // Kiá»ƒm tra tÃªn danh má»¥c Ä‘Ã£ tá»“n táº¡i khÃ´ng
        if ($this->categoryModel->nameExists($name)) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn danh má»¥c Ä‘Ã£ tá»“n táº¡i, vui lÃ²ng chá»n tÃªn khÃ¡c'], 400);
        }

        try {
            if ($this->categoryModel->add($name)) {
                sendJsonResponse([
                    'success' => true,
                    'message' => 'ThÃªm danh má»¥c thÃ nh cÃ´ng'
                ], 201);
            } else {
                sendJsonResponse([
                    'success' => false,
                    'message' => 'Lá»—i khi thÃªm danh má»¥c'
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
     * UPDATE CATEGORY
     * ==============================================
     */
    private function update() {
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
        $categoryId = $input['categoryId'] ?? null;
        $name = $input['name'] ?? null;

        // Validate
        if (!$categoryId) {
            sendJsonResponse(['success' => false, 'message' => 'Category ID khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if (!$name) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn danh má»¥c khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        if (strlen($name) > 50) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn danh má»¥c khÃ´ng Ä‘Æ°á»£c vÆ°á»£t quÃ¡ 50 kÃ½ tá»±'], 400);
        }

        // Kiá»ƒm tra danh má»¥c cÃ³ tá»“n táº¡i khÃ´ng
        if (!$this->categoryModel->exists($categoryId)) {
            sendJsonResponse(['success' => false, 'message' => 'Danh má»¥c khÃ´ng tá»“n táº¡i'], 404);
        }

        // Kiá»ƒm tra tÃªn danh má»¥c Ä‘Ã£ tá»“n táº¡i khÃ´ng (bá» qua danh má»¥c hiá»‡n táº¡i)
        if ($this->categoryModel->nameExists($name, $categoryId)) {
            sendJsonResponse(['success' => false, 'message' => 'TÃªn danh má»¥c Ä‘Ã£ tá»“n táº¡i, vui lÃ²ng chá»n tÃªn khÃ¡c'], 400);
        }

        try {
            if ($this->categoryModel->update($categoryId, $name)) {
                sendJsonResponse([
                    'success' => true,
                    'message' => 'Cáº­p nháº­t danh má»¥c thÃ nh cÃ´ng'
                ], 200);
            } else {
                sendJsonResponse([
                    'success' => false,
                    'message' => 'Lá»—i khi cáº­p nháº­t danh má»¥c'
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
     * DELETE CATEGORY
     * ==============================================
     */
    private function delete() {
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
        $categoryId = $input['categoryId'] ?? null;

        // Validate
        if (!$categoryId) {
            sendJsonResponse(['success' => false, 'message' => 'Category ID khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng'], 400);
        }

        // Kiá»ƒm tra danh má»¥c cÃ³ tá»“n táº¡i khÃ´ng
        if (!$this->categoryModel->exists($categoryId)) {
            sendJsonResponse(['success' => false, 'message' => 'Danh má»¥c khÃ´ng tá»“n táº¡i'], 404);
        }

        // Kiá»ƒm tra cÃ³ sáº£n pháº©m trong danh má»¥c khÃ´ng
        $productCount = $this->productModel->countByCategoryId($categoryId);
        if ($productCount > 0) {
            sendJsonResponse([
                'success' => false,
                'message' => 'KhÃ´ng thá»ƒ xÃ³a danh má»¥c vÃ¬ váº«n cÃ²n ' . $productCount . ' sáº£n pháº©m trong danh má»¥c nÃ y'
            ], 400);
        }

        try {
            if ($this->categoryModel->delete($categoryId)) {
                sendJsonResponse([
                    'success' => true,
                    'message' => 'XÃ³a danh má»¥c thÃ nh cÃ´ng'
                ], 200);
            } else {
                sendJsonResponse([
                    'success' => false,
                    'message' => 'Lá»—i khi xÃ³a danh má»¥c'
                ], 400);
            }
        } catch (Exception $e) {
            sendJsonResponse([
                'success' => false,
                'message' => 'Lá»—i: ' . $e->getMessage()
            ], 500);
        }
    }
}

// Handle request
$controller = new CategoryController();
$controller->handleRequest();

