import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../../../API/api";
import Notification from "../../../../components/Notification";
import { toSlug } from "../../../../routes/index";

export default function UM_Detail() {
  const navigate = useNavigate();
  const { username } = useParams();
  
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // QW-51: chỉnh sửa hồ sơ, gói đang dùng, lịch sử đăng ký lớp
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ phone: "", address: "" });
  const [service, setService] = useState(null);
  const [bookings, setBookings] = useState([]);

  // Fetch user detail
  useEffect(() => {
    const fetchUserDetail = async () => {
      try {
        const token = localStorage.getItem("authToken") || "temp-token";
        const response = await api.get("UserController.php", {
          params: {
            action: "getAllUsers",
          },
          headers: {
            "Authorization": `Bearer ${token}`,
          },
        });

        if (response.data.success) {
          // Tìm user theo slug (convert username to slug and compare)
          const foundUser = response.data.users.find(
            (u) => toSlug(u.username) === username
          );

          if (foundUser) {
            setUser(foundUser);
          } else {
            setNotification({
              message: "Không tìm thấy người dùng",
              type: "error",
            });
            setTimeout(() => navigate("/admin/UserManagement"), 2000);
          }
        } else {
          setNotification({
            message: response.data.message || "Lỗi khi lấy dữ liệu",
            type: "error",
          });
        }
      } catch (error) {
        setNotification({
          message: error.response?.data?.message || "Lỗi kết nối server",
          type: "error",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchUserDetail();
  }, [username, navigate]);

  // QW-51: khi có user → điền form, lấy gói đang dùng và lịch sử đăng ký lớp
  useEffect(() => {
    if (!user?.id) return;
    setForm({ phone: user.phone || "", address: user.address || "" });

    api
      .get("ServiceController.php", { params: { action: "getUserService", userId: user.id } })
      .then((res) => setService(res.data?.success ? res.data.service || null : null))
      .catch(() => setService(null));

    api
      .get("ClassBookingController.php", { params: { action: "getMyBookings", userId: user.id } })
      .then((res) => setBookings(res.data?.success && Array.isArray(res.data.bookings) ? res.data.bookings : []))
      .catch(() => setBookings([]));
  }, [user?.id]);

  const formatDate = (value) => {
    if (!value) return "-";
    const [y, m, d] = String(value).slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  };

  const handleSave = async () => {
    const phone = form.phone.trim();
    if (phone && !/^0\d{9}$/.test(phone)) {
      setNotification({ message: "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const token = localStorage.getItem("authToken") || "temp-token";
      const response = await api.post(
        "UserController.php",
        { action: "update", userId: user.id, phone, address: form.address.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setUser({ ...user, phone, address: form.address.trim() });
        setEditing(false);
        setNotification({ message: "Đã cập nhật hồ sơ hội viên", type: "success" });
      } else {
        setNotification({ message: response.data.message || "Cập nhật thất bại", type: "error" });
      }
    } catch (error) {
      setNotification({
        message: error.response?.data?.message || "Lỗi kết nối server",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full px-4 py-2 rounded-lg bg-gray-900 border border-gray-600 text-white focus:outline-none focus:border-red-500";

  const defaultUserImage = "/images/error/user.png";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="text-white text-xl">
          <svg className="animate-spin h-8 w-8 mb-4 mx-auto" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" opacity="0.3" />
            <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Đang tải dữ liệu...
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-900 py-8 px-4">
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}

      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate("/admin/UserManagement")}
            className="mb-4 text-gray-400 hover:text-gray-300 transition flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Quay lại
          </button>
          <h1 className="text-4xl font-bold text-white mb-2">
            <span className="text-red-500">CHI TIẾT</span>
            <span className="text-yellow-500 ml-2">NGƯỜI DÙNG</span>
          </h1>
        </div>

        {/* Main Container */}
        <div className="bg-gray-800 rounded-lg p-8 border border-gray-700">
          {/* Avatar Section */}
          <div className="flex justify-center mb-8 pb-8 border-b border-gray-700">
            <img
              src={user.avatarUrl}
              alt={user.username}
              className="w-32 h-32 rounded-full object-cover border-4 border-red-500"
              onError={(e) => {
                e.target.src = defaultUserImage;
              }}
            />
          </div>

          {/* Info Section - 2 Column Grid */}
          <div className="space-y-6">
            {/* Row 1: ID - Tên */}
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  ID người dùng
                </label>
                <p className="text-lg text-white font-semibold">{user.id}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  Tên người dùng
                </label>
                <p className="text-lg text-white font-semibold">{user.username}</p>
              </div>
            </div>

            {/* Row 2: Email - SĐT */}
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  Email
                </label>
                <p className="text-lg text-white font-semibold">{user.email}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  Số điện thoại
                </label>
                {editing ? (
                  <input
                    className={inputClass}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="VD: 0901234567"
                  />
                ) : (
                  <p className="text-lg text-white font-semibold">
                    {user.phone || "Chưa cập nhật"}
                  </p>
                )}
              </div>
            </div>

            {/* Row 3: Địa chỉ */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">
                Địa chỉ
              </label>
              {editing ? (
                <input
                  className={inputClass}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Địa chỉ hội viên"
                />
              ) : (
                <p className="text-lg text-white font-semibold">
                  {user.address || "Chưa cập nhật"}
                </p>
              )}
            </div>

            {/* Row 4: Quyền hạn - Ngày tạo */}
            <div className="grid grid-cols-2 gap-6 pt-4 border-t border-gray-700">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  Quyền hạn
                </label>
                <span className={`inline-block px-4 py-2 rounded-full text-sm font-semibold ${
                  user.role === "admin"
                    ? "bg-red-500/20 text-red-400"
                    : "bg-blue-500/20 text-blue-400"
                }`}>
                  {user.role === "admin" ? "Admin" : "User"}
                </span>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  Ngày tạo tài khoản
                </label>
                <p className="text-lg text-white font-semibold">
                  {user.created_at ? new Date(user.created_at).toLocaleDateString("vi-VN") : "Không rõ"}
                </p>
              </div>
            </div>

            {/* QW-51: Gói đang dùng */}
            <div className="pt-6 border-t border-gray-700">
              <h2 className="text-xl font-bold text-white mb-4">Gói đang dùng</h2>
              {service ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="rounded-lg bg-gray-900 p-4">
                    <p className="text-sm text-gray-400">Tên gói</p>
                    <p className="text-lg font-bold text-yellow-400">Gói {service.package_name}</p>
                  </div>
                  <div className="rounded-lg bg-gray-900 p-4">
                    <p className="text-sm text-gray-400">Ngày bắt đầu</p>
                    <p className="text-lg font-bold text-white">{formatDate(service.start_date)}</p>
                  </div>
                  <div className="rounded-lg bg-gray-900 p-4">
                    <p className="text-sm text-gray-400">Ngày kết thúc</p>
                    <p className="text-lg font-bold text-white">{formatDate(service.end_date)}</p>
                  </div>
                  <div className="rounded-lg bg-gray-900 p-4">
                    <p className="text-sm text-gray-400">Số buổi còn lại</p>
                    <p className="text-lg font-bold text-white">
                      {Number(service.sessions) >= 999
                        ? "Không giới hạn"
                        : service.remaining_sessions != null
                        ? `${service.remaining_sessions}${service.sessions ? ` / ${service.sessions}` : ""} buổi`
                        : "-"}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-gray-400">Hội viên chưa có gói đang hoạt động.</p>
              )}
            </div>

            {/* QW-51: Lịch sử đăng ký lớp */}
            <div className="pt-6 border-t border-gray-700">
              <h2 className="text-xl font-bold text-white mb-4">
                Lịch sử đăng ký lớp ({bookings.length})
              </h2>
              {bookings.length === 0 ? (
                <p className="text-gray-400">Hội viên chưa đăng ký lớp nào.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-gray-400 border-b border-gray-700">
                      <tr>
                        <th className="py-2 pr-4">Lớp</th>
                        <th className="py-2 pr-4">HLV</th>
                        <th className="py-2 pr-4">Lịch</th>
                        <th className="py-2 pr-4">Mã đăng ký</th>
                        <th className="py-2">Ngày đăng ký</th>
                      </tr>
                    </thead>
                    <tbody className="text-white">
                      {bookings.map((b) => (
                        <tr key={b.id} className="border-b border-gray-700/60">
                          <td className="py-2 pr-4 font-semibold">{b.class_name}</td>
                          <td className="py-2 pr-4">{b.trainer || "-"}</td>
                          <td className="py-2 pr-4">{[b.schedule, b.time_slot].filter(Boolean).join(" • ") || "-"}</td>
                          <td className="py-2 pr-4 font-mono text-xs">{b.booking_code}</td>
                          <td className="py-2">{formatDate(b.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 mt-8 pt-6 border-t border-gray-700">
              <button
                onClick={() => navigate("/admin/UserManagement")}
                className="flex-1 py-3 bg-gray-700 hover:bg-gray-600 text-white font-bold rounded-lg transition"
              >
                Quay lại
              </button>
              {editing ? (
                <>
                  <button
                    onClick={() => {
                      setEditing(false);
                      setForm({ phone: user.phone || "", address: user.address || "" });
                    }}
                    className="flex-1 py-3 bg-gray-600 hover:bg-gray-500 text-white font-bold rounded-lg transition"
                  >
                    Hủy
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex-1 py-3 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold rounded-lg transition"
                  >
                    {saving ? "Đang lưu..." : "Lưu thay đổi"}
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setEditing(true)}
                  className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg transition"
                >
                  Chỉnh sửa hồ sơ
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}