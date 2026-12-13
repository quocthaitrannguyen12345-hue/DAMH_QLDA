# THREEYOGA – Hệ Thống Quản Lý Phòng Gym & Yoga (Full-Stack Web App)

Ứng dụng web quản lý phòng tập Gym & Yoga tích hợp đặt lịch lớp học, điểm danh QR, quản lý gói tập/kho hàng, thanh toán MoMo, thống kê doanh thu và trợ lý ảo AI Virtual PT Coach.

---

## 1. Công nghệ sử dụng

- **Frontend:** React.js (Vite), Axios, TailwindCSS / CSS3
- **Backend:** PHP 8.x (Kiến trúc Modular MVC trong `backend/modules/`), PHPMailer
- **Database:** MySQL (`threeyoga_db`)
- **Môi trường Local Server khuyến nghị:** Laragon (hoặc XAMPP) + Node.js >= 18 + Composer

---

## 2. Cấu trúc thư mục chính

```text
DAMH_QLDA/
├── backend/
│   ├── api/                # Endpoint tích hợp thanh toán (MoMo)
│   ├── config/             # Cấu hình Database, CORS, Mail Helper
│   ├── modules/            # Các module nghiệp vụ (Auth, User, Product, Order, Service, Class_Room_QR, Warehouse, Statistics, AI...)
│   ├── .env.example        # File mẫu biến môi trường (copy thành .env trước khi chạy)
│   └── composer.json       # Khai báo thư viện PHP (PHPMailer)
├── frontend/               # Mã nguồn giao diện React (Vite)
└── README.md               # Tài liệu hướng dẫn cài đặt và chạy thử
```

---

## 3. Hướng dẫn cài đặt và chạy thử

### Bước 1: Khởi tạo Cơ sở dữ liệu (MySQL)

1. Khởi động **Apache** và **MySQL** trên **Laragon**.
2. Mở **phpMyAdmin** hoặc **HeidiSQL**, tạo cơ sở dữ liệu mới tên `threeyoga_db` (mã hóa `utf8mb4_unicode_ci`).
3. Import file SQL khởi tạo dữ liệu của dự án vào `threeyoga_db`.

### Bước 2: Cài đặt & Cấu hình Backend (PHP)

1. Copy thư mục `backend/` vào thư mục web root của Laragon (ví dụ: `C:\laragon\www\backend\`).
2. Mở Terminal tại thư mục `backend/` và cài đặt thư viện phụ thuộc (PHPMailer):
   ```bash
   composer install
   ```
3. Tạo file cấu hình môi trường `backend/.env` (từ `.env.example` hoặc tạo mới) và điền thông tin phù hợp với máy local:

   ```env
   DB_HOST=localhost
   DB_NAME=threeyoga_db
   DB_USER=root
   DB_PASS=

   # Cấu hình Gmail SMTP (dùng cho chức năng Quên mật khẩu / gửi OTP)
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=tls
   SMTP_USER=your_email@gmail.com
   SMTP_PASS=your_16_char_app_password
   SMTP_FROM_NAME=THREEYOGA
   MAIL_DEBUG_LOG=0

   # Cấu hình API AI & Thanh toán (tùy chọn nếu test tính năng tương ứng)
   GEMINI_API_KEY=your_gemini_api_key
   ```

4. Kiểm tra API hoạt động bằng cách truy cập thử trên trình duyệt:
   `http://localhost/backend/modules/06_Class_Room_QR/RoomController.php?action=getAll` (trả về dữ liệu JSON là thành công).

### Bước 3: Cài đặt & Chạy Frontend (React + Vite)

1. Mở Terminal tại thư mục `frontend/` (hoặc thư mục chứa `package.json`):
   ```bash
   npm install
   ```
2. Khởi chạy server phát triển:
   ```bash
   npm run dev
   ```
3. Truy cập trình duyệt tại địa chỉ hiển thị trên Terminal (mặc định: **`http://localhost:5173`** hoặc **`http://localhost:5174`**).

---

## 4. Lưu ý khi kiểm thử

- **Chức năng Quên mật khẩu:** Yêu cầu điền đúng `SMTP_USER` và **Google App Password (16 ký tự)** vào `backend/.env`. Mỗi tài khoản giới hạn tối đa 3 lần yêu cầu mã OTP trong vòng 15 phút.
- **Định tuyến API:** Toàn bộ API Backend được chuẩn hóa theo từng module trong `backend/modules/` và ánh xạ tập trung qua `MODULE_ROUTE_MAP` ở Frontend.
- **Thư mục phụ thuộc:** Mã nguồn đóng gói đã lược bỏ `node_modules`, `vendor`, `dist` và `.env` để tối ưu dung lượng và bảo mật; cần chạy `composer install` và `npm install` trước khi khởi chạy.

---

## 5. Tài khoản mẫu kiểm thử

- **Quản trị viên (Admin):** dmin@threeyoga.vn (mật khẩu mặc định theo thiết lập ban đầu)
- **Huấn luyện viên (HLV / Teacher):** hlv@threeyoga.vn / Mật khẩu: Hlv@123456`r
- **Học viên (User):** Có thể đăng ký trực tiếp trên giao diện trang chủ.
