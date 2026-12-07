@echo off
chcp 65001 >nul
echo ============================================================================
echo   CÀI ĐẶT TỰ ĐỘNG DATABASE & BACKEND THREEYOGA (threeyoga_db)
echo ============================================================================

set "PROJECT_DIR=%~dp0.."

:: 1. Đồng bộ thư mục backend và database sang Laragon (nếu máy dùng Laragon)
if exist "C:\laragon\www" (
    echo [1/2] Đang đồng bộ thư mục backend và database sang C:\laragon\www ...
    xcopy "%PROJECT_DIR%\backend\*" "C:\laragon\www\backend\" /E /I /Y >nul
    xcopy "%PROJECT_DIR%\database\*" "C:\laragon\www\database\" /E /I /Y >nul
    xcopy "%PROJECT_DIR%\database\*" "C:\laragon\www\backend\database\" /E /I /Y >nul
    echo       - Đồng bộ sang Laragon thành công!
)

:: 2. Tự động nạp database bằng PHP
if exist "C:\laragon\bin\php" (
    for /d %%P in ("C:\laragon\bin\php\php-*") do set "PHP_EXE=%%P\php.exe"
)

if defined PHP_EXE (
    echo [2/2] Đang tự động khởi tạo database [threeyoga_db] từ database\threeyoga.sql ...
    "%PHP_EXE%" -r "require '%PROJECT_DIR%\backend\config\database.php'; $db = new Database(); $conn = $db->connect(); if ($conn) echo '      - Khởi tạo database threeyoga_db THÀNH CÔNG!' . PHP_EOL;"
) else (
    echo [2/2] Khi bạn mở trang web, backend/config/database.php sẽ TỰ ĐỘNG tạo database [threeyoga_db]!
)

echo ============================================================================
echo   HOÀN TẤT! Hệ thống đã sẵn sàng sử dụng.
echo ============================================================================
pause
