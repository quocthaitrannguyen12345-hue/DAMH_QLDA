// api
import axios from "axios";

const backendHost =
  typeof window !== "undefined" && window.location.hostname
    ? window.location.hostname
    : "localhost";

const MODULE_ROUTE_MAP = {
  "AuthController.php": "01_Auth/AuthController.php",
  "RegisterController.php": "01_Auth/RegisterController.php",
  "UserController.php": "02_User/UserController.php",
  "CategoryController.php": "03_Product_Category/CategoryController.php",
  "ProductController.php": "03_Product_Category/ProductController.php",
  "OrderController.php": "04_Wishlist_Order/OrderController.php",
  "WishlistController.php": "04_Wishlist_Order/WishlistController.php",
  "ServiceController.php": "05_Service_Membership/ServiceController.php",
  "ClassBookingController.php": "06_Class_Room_QR/ClassBookingController.php",
  "ClassScheduleController.php": "06_Class_Room_QR/ClassScheduleController.php",
  "MemberConfirmationController.php":
    "06_Class_Room_QR/MemberConfirmationController.php",
  "TeacherPortalController.php": "06_Class_Room_QR/TeacherPortalController.php",
  "RoomController.php": "06_Class_Room_QR/RoomController.php",
  "WarehouseController.php": "07_Warehouse/WarehouseController.php",
  "StatisticsController.php": "08_Statistics/StatisticsController.php",
  "AIController.php": "AI_01_SalesChatbot/AIController.php",
  "ChatbotAdminController.php": "AI_01_SalesChatbot/ChatbotAdminController.php",
};

const api = axios.create({
  // baseURL: "https://threeyoga.vn/backend/modules/",
  baseURL: `http://${backendHost}/backend/modules/`,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: false,
});

api.interceptors.request.use((config) => {
  if (config.url && MODULE_ROUTE_MAP[config.url]) {
    config.url = MODULE_ROUTE_MAP[config.url];
  }
  return config;
});

// API instance for /backend/api/ folder (MoMo, etc)
export const apiGateway = axios.create({
  // baseURL: "https://threeyoga.vn/backend/api/",
  baseURL: `http://${backendHost}/backend/api/`,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: false,
});

export default api;
