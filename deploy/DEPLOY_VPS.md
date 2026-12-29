# Hướng dẫn Triển khai Website THREEYOGA lên VPS Ubuntu (QW-102)

Đáp ứng đầy đủ 4 yêu cầu của thẻ **QW-102**: **HTTPS**, **tên miền riêng**, **sao lưu CSDL hằng ngày**, gắn bản **`v1.0-rc`**.

---

## 1. Chuẩn bị DNS tên miền
Tại trang quản trị tên miền (iNET / Tenten / Cloudflare / Namecheap), trỏ bản ghi DNS về địa chỉ IP của VPS:
- `A` record: `@` → `<IP_VPS>`
- `A` record: `www` → `<IP_VPS>`

Kiểm tra DNS đã trỏ đúng:
```bash
dig +short tenmien.vn
```

---

## 2. Cài môi trường LAMP + Node.js + Certbot trên VPS Ubuntu 22.04/24.04
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y apache2 mysql-server php libapache2-mod-php php-mysql php-curl php-mbstring php-xml php-zip git curl certbot python3-certbot-apache

# Cài Node.js 20 LTS để build Frontend React/Vite
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Bật module Apache cần thiết
sudo a2enmod rewrite headers ssl
sudo systemctl enable --now apache2 mysql
```

---

## 3. Tạo CSDL MySQL & tài khoản riêng
```bash
sudo mysql -e "
CREATE DATABASE IF NOT EXISTS threeyoga_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'threeyoga'@'localhost' IDENTIFIED BY 'THAY_MAT_KHAU_MANH_TAI_DAY';
GRANT ALL PRIVILEGES ON threeyoga_db.* TO 'threeyoga'@'localhost';
FLUSH PRIVILEGES;
"
```

---

## 4. Lấy code từ GitHub, Build Frontend & Triển khai vào `/var/www/threeyoga`
```bash
sudo mkdir -p /opt/threeyoga-src /var/www/threeyoga
sudo chown -R $USER:$USER /opt/threeyoga-src

git clone -b dev https://github.com/quocthaitrannguyen12345-hue/DAMH_QLDA.git /opt/threeyoga-src
cd /opt/threeyoga-src

# Import CSDL ban đầu
mysql -u threeyoga -p threeyoga_db < database/threeyoga.sql

# Build Frontend
cd /opt/threeyoga-src/frontend
npm ci
npm run build

# Copy bản build & backend vào webroot Apache
sudo rm -rf /var/www/threeyoga/*
sudo cp -r /opt/threeyoga-src/frontend/dist/. /var/www/threeyoga/
sudo cp -r /opt/threeyoga-src/backend /var/www/threeyoga/backend

# Tạo thư mục uploads và cấp quyền cho Apache
sudo mkdir -p /var/www/threeyoga/uploads/{avatars,products,rooms,warehouse}
sudo chown -R www-data:www-data /var/www/threeyoga/uploads
sudo chmod -R 755 /var/www/threeyoga/uploads
```

### Tạo file cấu hình bí mật `/var/www/threeyoga/backend/.env`
```bash
sudo cp /var/www/threeyoga/backend/.env.example /var/www/threeyoga/backend/.env
sudo nano /var/www/threeyoga/backend/.env
```
Điền thông tin thật:
```env
DB_HOST=localhost
DB_PORT=3306
DB_NAME=threeyoga_db
DB_USER=threeyoga
DB_PASS=THAY_MAT_KHAU_MANH_TAI_DAY

FRONTEND_URL=https://tenmien.vn
UPLOAD_BASE_DIR=/var/www/threeyoga/uploads

GEMINI_API_KEY=...
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=tls
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM_NAME=THREEYOGA
```
Bảo mật quyền đọc `.env`:
```bash
sudo chown root:www-data /var/www/threeyoga/backend/.env
sudo chmod 640 /var/www/threeyoga/backend/.env
```

---

## 5. Cấu hình VirtualHost Apache & Bật HTTPS (Let's Encrypt)
```bash
sudo cp /opt/threeyoga-src/deploy/apache-threeyoga.conf /etc/apache2/sites-available/threeyoga.conf
sudo sed -i 's/threeyoga.vn/tenmien.vn/g' /etc/apache2/sites-available/threeyoga.conf

sudo a2dissite 000-default.conf
sudo a2ensite threeyoga.conf
sudo apache2ctl configtest && sudo systemctl reload apache2

# Cấp chứng chỉ SSL miễn phí và tự động chuyển hướng HTTP -> HTTPS
sudo certbot --apache -d tenmien.vn -d www.tenmien.vn --redirect
```
Kiểm tra gia hạn tự động:
```bash
sudo certbot renew --dry-run
```

---

## 6. Thiết lập sao lưu CSDL hằng ngày (Cronjob)
```bash
sudo cp /opt/threeyoga-src/deploy/backup_db.sh /usr/local/bin/backup_threeyoga_db.sh
sudo sed -i 's/\r$//' /usr/local/bin/backup_threeyoga_db.sh
sudo chmod +x /usr/local/bin/backup_threeyoga_db.sh

# Chạy thử 1 lần để kiểm chứng tạo file .sql.gz
sudo /usr/local/bin/backup_threeyoga_db.sh
ls -lh /var/backups/threeyoga/

# Đặt cron chạy lúc 02:00 sáng mỗi ngày
(sudo crontab -l 2>/dev/null; echo "0 2 * * * /usr/local/bin/backup_threeyoga_db.sh >> /var/log/threeyoga-backup.log 2>&1") | sudo crontab -
sudo crontab -l
```

---

## 7. Checklist minh chứng nộp thẻ Jira `QW-102`
1. Ảnh trang web mở tại `https://tenmien.vn` có biểu tượng ổ khóa HTTPS.
2. Ảnh đăng nhập / danh sách lớp / Chatbot AI hoạt động thật trên domain HTTPS.
3. Ảnh terminal chạy `sudo crontab -l` và `ls -lh /var/backups/threeyoga/` cho thấy file `.sql.gz` đã được sao lưu.
4. Link GitHub tag **`v1.0-rc`** trên nhánh `dev`.
