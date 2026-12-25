// QW-55: Quản lý huấn luyện viên (admin)
// HLV là tài khoản có role = "teacher". Admin thêm HLV mới, sửa thông tin,
// và ngừng HLV (đổi về hội viên, không xóa tài khoản, lịch lớp cũ giữ tên HLV).
import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../../API/api";
import Notification from "../../../components/Notification";

const EMPTY_FORM = {
  id: null,
  fullName: "",
  username: "",
  email: "",
  phone: "",
  password: "",
};

const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem("authToken") || "temp-token"}`,
});

export default function TrainerManagement() {
  const [trainers, setTrainers] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmHide, setConfirmHide] = useState(null);

  const notify = (message, type = "success") =>
    setNotification({ message, type });

  const loadData = useCallback(async () => {
    const [trainerRes, scheduleRes] = await Promise.allSettled([
      api.get("UserController.php", {
        params: { action: "getTrainers" },
        headers: authHeaders(),
      }),
      api.get("ClassScheduleController.php", {
        params: { action: "getAll", includeHidden: 1 },
        headers: authHeaders(),
      }),
    ]);

    if (trainerRes.status === "fulfilled" && trainerRes.value.data?.success) {
      setTrainers(trainerRes.value.data.trainers || []);
    } else {
      setNotification({
        message: "Không tải được danh sách huấn luyện viên",
        type: "error",
      });
    }
    if (scheduleRes.status === "fulfilled" && scheduleRes.value.data?.success) {
      setSchedules(scheduleRes.value.data.schedules || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // Gọi API khi mở trang; setState chỉ chạy sau khi API trả về
    loadData();
  }, [loadData]);

  // Số buổi đang hiển thị của từng HLV (so khớp theo tên, như cột trainer_name)
  const sessionCount = useMemo(() => {
    const map = new Map();
    schedules
      .filter((s) => s.status === "active")
      .forEach((s) => {
        const key = (s.trainer_name || "").trim().toLowerCase();
        map.set(key, (map.get(key) || 0) + 1);
      });
    return map;
  }, [schedules]);
  const countFor = (t) =>
    sessionCount.get((t.display_name || "").trim().toLowerCase()) || 0;

  const keyword = search.trim().toLowerCase();
  const filtered = trainers.filter(
    (t) =>
      !keyword ||
      (t.display_name || "").toLowerCase().includes(keyword) ||
      (t.username || "").toLowerCase().includes(keyword) ||
      (t.email || "").toLowerCase().includes(keyword) ||
      (t.phone || "").toLowerCase().includes(keyword),
  );

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFormError("");
    setShowForm(true);
  };

  const openEdit = (t) => {
    setForm({
      id: t.id,
      fullName: t.full_name || t.username,
      username: t.username,
      email: t.email || "",
      phone: t.phone || "",
      password: "",
    });
    setFormError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setForm(EMPTY_FORM);
    setFormError("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const isEdit = Boolean(form.id);
      const payload = isEdit
        ? {
            action: "updateTrainer",
            id: form.id,
            fullName: form.fullName,
            email: form.email,
            phone: form.phone,
          }
        : {
            action: "createTrainer",
            fullName: form.fullName,
            username: form.username,
            email: form.email,
            phone: form.phone,
            password: form.password,
          };
      const res = await api.post("UserController.php", payload, {
        headers: authHeaders(),
      });
      if (res.data?.success) {
        notify(res.data.message || "Đã lưu thông tin HLV");
        closeForm();
        await loadData();
      } else {
        setFormError(res.data?.message || "Không thể lưu thông tin HLV");
      }
    } catch (error) {
      setFormError(error.response?.data?.message || "Lỗi kết nối server");
    } finally {
      setSaving(false);
    }
  };

  // "Ẩn" HLV: đổi role về hội viên
  const handleHide = async (t) => {
    try {
      const res = await api.post(
        "UserController.php",
        { action: "updateRole", userId: t.id, newRole: "user" },
        { headers: authHeaders() },
      );
      if (res.data?.success) {
        notify(`Đã ngừng HLV ${t.display_name} (chuyển về hội viên)`);
        setConfirmHide(null);
        await loadData();
      } else {
        notify(res.data?.message || "Không thể ngừng HLV", "error");
      }
    } catch (error) {
      notify(error.response?.data?.message || "Lỗi kết nối server", "error");
    }
  };

  const inputClass =
    "w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500 disabled:opacity-60";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">
        Đang tải danh sách huấn luyện viên...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 p-8">
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}

      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">
              <span className="text-red-500">QUẢN LÝ</span>
              <span className="text-yellow-500 ml-2">HUẤN LUYỆN VIÊN</span>
            </h1>
            <p className="text-gray-400 text-sm">
              Tổng:{" "}
              <span className="font-semibold text-white">{trainers.length}</span>{" "}
              HLV đang hoạt động. HLV mới sẽ xuất hiện trong ô chọn HLV khi xếp
              lịch lớp.
            </p>
          </div>
          <div className="flex gap-3 w-full lg:w-auto">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên, tài khoản, email, SĐT..."
              className="flex-1 lg:w-80 rounded-lg border border-gray-600 bg-gray-800 text-gray-100 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-yellow-500"
            />
            <button
              type="button"
              onClick={openCreate}
              className="px-5 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-bold whitespace-nowrap"
            >
              + Thêm HLV
            </button>
          </div>
        </div>

        {showForm && (
          <form
            onSubmit={handleSave}
            className="mb-6 bg-gray-800 border border-gray-700 rounded-xl p-5 space-y-4"
          >
            <h2 className="text-lg font-bold text-white">
              {form.id ? "Sửa thông tin HLV" : "Thêm HLV mới"}
            </h2>
            {formError && (
              <div className="px-4 py-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
                ⚠️ {formError}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Họ tên HLV *
                </label>
                <input
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="VD: HLV Linh Nguyễn"
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Tên đăng nhập *
                </label>
                <input
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="VD: hlv_linh"
                  className={inputClass}
                  disabled={Boolean(form.id)}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="hlv@threeyoga.vn"
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Số điện thoại
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="09xx xxx xxx"
                  className={inputClass}
                />
              </div>
              {!form.id && (
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Mật khẩu ban đầu * (ít nhất 6 ký tự)
                  </label>
                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className={inputClass}
                    minLength={6}
                    required
                  />
                </div>
              )}
            </div>
            {form.id && (
              <p className="text-xs text-gray-400">
                Đổi họ tên HLV sẽ tự cập nhật tên HLV trong các buổi đã xếp lịch.
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-yellow-500 hover:bg-yellow-600 text-gray-900 text-sm font-bold disabled:opacity-50"
              >
                {saving ? "Đang lưu..." : form.id ? "Cập nhật HLV" : "+ Tạo tài khoản HLV"}
              </button>
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 rounded-lg bg-gray-600 hover:bg-gray-500 text-white text-sm font-semibold"
              >
                Hủy
              </button>
            </div>
          </form>
        )}

        <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-gray-700 border-b border-gray-600">
                <th className="px-5 py-3 text-gray-300 font-semibold">Huấn luyện viên</th>
                <th className="px-5 py-3 text-gray-300 font-semibold">Tài khoản</th>
                <th className="px-5 py-3 text-gray-300 font-semibold">Email</th>
                <th className="px-5 py-3 text-gray-300 font-semibold">Số điện thoại</th>
                <th className="px-5 py-3 text-gray-300 font-semibold">Buổi đang dạy</th>
                <th className="px-5 py-3 text-gray-300 font-semibold">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-gray-400">
                    {trainers.length === 0
                      ? "Chưa có HLV nào. Bấm “+ Thêm HLV” để tạo tài khoản HLV đầu tiên."
                      : "Không có HLV phù hợp với từ khóa."}
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="border-b border-gray-700">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={t.avatarUrl}
                          alt={t.display_name}
                          className="w-8 h-8 rounded-full object-cover"
                          onError={(e) => {
                            e.target.src = "/images/error/user.png";
                          }}
                        />
                        <span className="font-semibold text-white">{t.display_name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-gray-300">{t.username}</td>
                    <td className="px-5 py-3 text-gray-300">{t.email}</td>
                    <td className="px-5 py-3 text-gray-300">{t.phone || "—"}</td>
                    <td className="px-5 py-3 text-yellow-400 font-semibold">{countFor(t)}</td>
                    <td className="px-5 py-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white text-xs"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmHide(t)}
                          className="px-3 py-1 rounded bg-gray-600 hover:bg-gray-500 text-white text-xs"
                          title="Chuyển tài khoản về hội viên, không xóa dữ liệu"
                        >
                          Ẩn
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {confirmHide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md bg-gray-800 border border-gray-700 rounded-xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">
              Ngừng HLV {confirmHide.display_name}?
            </h3>
            <p className="text-sm text-gray-300">
              Tài khoản sẽ chuyển về <strong>hội viên</strong> và không còn trong ô
              chọn HLV khi xếp lịch. Không xóa tài khoản; các buổi đã xếp vẫn giữ
              tên HLV.
            </p>
            {countFor(confirmHide) > 0 && (
              <p className="text-sm text-amber-300">
                ⚠️ HLV này đang dạy {countFor(confirmHide)} buổi đang hiển thị. Nên
                đổi HLV cho các buổi đó ở trang “Quản lý Phòng &amp; Lịch lớp”.
              </p>
            )}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmHide(null)}
                className="px-4 py-2 rounded-lg bg-gray-600 hover:bg-gray-500 text-white text-sm"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => handleHide(confirmHide)}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-bold"
              >
                Ngừng HLV
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
