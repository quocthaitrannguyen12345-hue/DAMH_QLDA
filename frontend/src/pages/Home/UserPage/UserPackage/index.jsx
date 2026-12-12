// QW-50: Xem gói tập của tôi
// Hiển thị gói đang dùng, ngày bắt đầu – kết thúc, số ngày còn lại
// và lối tắt sang lịch sử đăng ký lớp (/user/<username>/class).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../../../API/api";

// Số buổi lấy từ backend: sessions (của gói) và remaining_sessions (còn lại, trừ khi điểm danh – QW-56).
// 999 = gói không giới hạn số buổi.
const UNLIMITED_SESSIONS = 999;

function formatDate(value) {
  if (!value) return "-";
  const [y, m, d] = String(value).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

// Số ngày từ hôm nay đến ngày kết thúc (tính theo ngày lịch, không theo giờ)
function daysLeft(endDate) {
  if (!endDate) return 0;
  const [y, m, d] = String(endDate).slice(0, 10).split("-").map(Number);
  const end = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((end - today) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

export default function UserPackage({ user, userBasePath }) {
  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.id) return;
    setLoading(true);
    api
      .get("ServiceController.php", { params: { action: "getUserService", userId: user.id } })
      .then((res) => {
        if (res.data?.success) setService(res.data.service || res.data.latestService || null);
        else setError(res.data?.message || "Không tải được thông tin gói tập.");
      })
      .catch(() => setError("Không kết nối được máy chủ. Vui lòng thử lại."))
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (loading) {
    return <p className="text-gray-400">Đang tải thông tin gói tập...</p>;
  }

  if (error) {
    return <p className="text-red-400">{error}</p>;
  }

  if (!service) {
    return (
      <div className="rounded-2xl border border-gray-700 bg-gray-900/60 p-8 text-center">
        <p className="text-lg font-semibold text-white mb-2">Bạn chưa có gói hội viên nào</p>
        <p className="text-gray-400 mb-6">
          Đăng ký gói để đặt lớp, sử dụng phòng tập và nhận hỗ trợ từ THREE AI.
        </p>
        <Link
          to="/service"
          className="inline-block rounded-xl bg-[#8B5CF6] px-6 py-3 font-semibold text-white hover:bg-[#7C3AED] transition"
        >
          Xem các gói hội viên
        </Link>
      </div>
    );
  }

  const remainingDays = daysLeft(service.end_date);
  const isActive = service.status === "active" && remainingDays > 0;
  const totalDays = Number(service.duration_days) || 30;
  const percent = Math.min(100, Math.round((remainingDays / totalDays) * 100));
  const price = Number(service.price || 0).toLocaleString("vi-VN");

  const rows = [
    { label: "Ngày bắt đầu", value: formatDate(service.start_date) },
    { label: "Ngày kết thúc", value: formatDate(service.end_date) },
    { label: "Số ngày còn lại", value: `${remainingDays} ngày` },
    {
      label: "Số buổi còn lại",
      value:
        Number(service.sessions) >= UNLIMITED_SESSIONS
          ? "Không giới hạn"
          : service.remaining_sessions != null
          ? `${service.remaining_sessions} / ${service.sessions} buổi`
          : "-",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-gray-700 bg-gray-900/60 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <p className="text-sm uppercase tracking-widest text-gray-400">Gói đang sử dụng</p>
            <h3 className="text-2xl font-black text-white">Gói {service.package_name}</h3>
            <p className="text-[#F59E0B] font-semibold">{price} VNĐ / {totalDays} ngày</p>
          </div>
          <span
            className={`rounded-full px-4 py-1 text-sm font-semibold ${
              isActive ? "bg-green-900/60 text-green-300" : "bg-red-900/60 text-red-300"
            }`}
          >
            {isActive ? "Đang hoạt động" : "Đã hết hạn"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          {rows.map((row) => (
            <div key={row.label} className="rounded-xl bg-gray-800/80 p-4">
              <p className="text-sm text-gray-400">{row.label}</p>
              <p className="text-lg font-bold text-white">{row.value}</p>
            </div>
          ))}
        </div>

        <div>
          <div className="flex justify-between text-sm text-gray-400 mb-2">
            <span>Thời hạn còn lại</span>
            <span>{percent}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-gray-700">
            <div className="h-2 rounded-full bg-[#8B5CF6]" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          to={`${userBasePath}/class`}
          className="rounded-xl bg-[#8B5CF6] px-6 py-3 font-semibold text-white hover:bg-[#7C3AED] transition"
        >
          Xem lịch sử đăng ký lớp
        </Link>
        <Link
          to="/service"
          className="rounded-xl border border-gray-600 px-6 py-3 font-semibold text-gray-200 hover:bg-gray-800 transition"
        >
          Gia hạn / đổi gói
        </Link>
      </div>
    </div>
  );
}