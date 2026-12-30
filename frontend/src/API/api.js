// api
import axios from "axios";

const getBackendOrigin = () => {
  const envOrigin = import.meta.env?.VITE_BACKEND_ORIGIN;
  if (envOrigin && typeof envOrigin === "string") {
    return envOrigin.replace(/\/+$/, "");
  }
  if (typeof window === "undefined") {
    return "http://localhost";
  }
  const { protocol, hostname, port, origin } = window.location;
  // Khi chạy Vite dev server cục bộ (5173/5174), trỏ sang Laragon/XAMPP cổng 80
  if (port === "5173" || port === "5174") {
    return `${protocol}//${hostname}`;
  }
  // Khi deploy domain/HTTPS thật, tự động dùng đúng https://tenmien.vn
  return origin;
};

const BACKEND_ORIGIN = getBackendOrigin();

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
  baseURL: `${BACKEND_ORIGIN}/backend/modules/`,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: false,
});

api.interceptors.request.use((config) => {
  if (config.url && MODULE_ROUTE_MAP[config.url]) {
    config.url = MODULE_ROUTE_MAP[config.url];
  }
  // QW-141: Tự động gắn Bearer token thật từ localStorage cho mọi request API (Admin, HLV, User)
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("authToken");
    if (token) {
      config.headers = config.headers || {};
      const existingAuth =
        config.headers.Authorization || config.headers.authorization || "";
      if (!existingAuth || existingAuth === "Bearer temp-token") {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
  }
  return config;
});

// API instance for /backend/api/ folder (MoMo, etc)
export const apiGateway = axios.create({
  baseURL: `${BACKEND_ORIGIN}/backend/api/`,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: false,
});

export { BACKEND_ORIGIN };
export default api;
