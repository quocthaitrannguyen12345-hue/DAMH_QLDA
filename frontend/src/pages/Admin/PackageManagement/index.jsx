// QW-49: Quản lý danh mục gói tập (admin)
// Thêm, sửa, ẩn/hiện, xóa gói tập; cấu hình giá, thời hạn, số buổi.
import { useCallback, useEffect, useState } from "react";
import Notification from "../../../components/Notification";
import api from "../../../API/api";

const UNLIMITED_SESSIONS = 999;
const EMPTY_FORM = { id: null, name: "", price: "", duration_days: "30", sessions: "8", unlimited: false };

const formatPrice = (value) => Number(value || 0).toLocaleString("vi-VN");

export default function PackageManagement() {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const notify = (message, type = "success") => setNotification({ message, type });

  const loadPackages = useCallback(async () => {
    try {
      const res = await api.get("ServiceController.php", { params: { action: "getPackages" } });
      if (res.data?.success) setPackages(res.data.packages || []);
      else notify(res.data?.message || "Không tải được danh sách gói tập", "error");
    } catch (error) {
      notify(error.response?.data?.message || "Lỗi kết nối server", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (pkg) => {
    const unlimited = Number(pkg.sessions) >= UNLIMITED_SESSIONS;
    setForm({
      id: Number(pkg.id),
      name: pkg.name || "",
      price: String(Math.round(Number(pkg.price || 0))),
      duration_days: String(pkg.duration_days || 30),
      sessions: unlimited ? "" : String(pkg.sessions || ""),
      unlimited,
    });
    setShowForm(true);
  };

  const validate = () => {
    if (!form.name.trim()) return "Vui lòng nhập tên gói";
    if (form.name.trim().length > 100) return "Tên gói tối đa 100 ký tự";
    if (form.price === "" || Number(form.price) < 0) return "Giá phải là số không âm";
    if (!Number.isInteger(Number(form.duration_days)) || Number(form.duration_days) < 1)
      return "Thời hạn phải là số ngày nguyên, từ 1 ngày trở lên";
    if (!form.unlimited) {
      const s = Number(form.sessions);
      if (!Number.isInteger(s) || s < 1 || s >= UNLIMITED_SESSIONS)
        return "Số buổi phải là số nguyên từ 1 đến 998, hoặc chọn Không giới hạn";
    }
    return "";
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const error = validate();
    if (error) {
      notify(error, "error");
      return;
    }

    const body = {
      name: form.name.trim(),
      price: Number(form.price),
      duration_days: Number(form.duration_days),
      sessions: form.unlimited ? UNLIMITED_SESSIONS : Number(form.sessions),
    };
    const isEdit = Boolean(form.id);
    if (isEdit) body.id = form.id;

    setSaving(true);
    try {
      // Gọi qua params để api.js đổi đúng đường dẫn module
      const res = await api.post("ServiceController.php", body, {
        params: { action: isEdit ? "updatePackage" : "createPackage" },
      });
      if (res.data?.success) {
        notify(res.data.message || (isEdit ? "Đã cập nhật gói tập" : "Đã thêm gói tập"));
        setShowForm(false);
        loadPackages();
      } else {
        notify(res.data?.message || "Lưu gói tập thất bại", "error");
      }
    } catch (error) {
      notify(error.response?.data?.message || "Lỗi kết nối server", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (pkg) => {
    const nextActive = Number(pkg.is_active) !== 1;
    try {
      const res = await api.post(
        "ServiceController.php",
        { id: Number(pkg.id), is_active: nextActive ? 1 : 0 },
        { params: { action: "togglePackage" } }
      );
      if (res.data?.success) {
        notify(res.data.message || (nextActive ? "Đã hiện gói tập" : "Đã ẩn gói tập"));
        loadPackages();
      } else {
        notify(res.data?.message || "Không đổi được trạng thái gói", "error");
      }
    } catch (error) {
      notify(error.response?.data?.message || "Lỗi kết nối server", "error");
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      const res = await api.post(
        "ServiceController.php",
        { id: Number(confirmDelete.id) },
        { params: { action: "deletePackage" } }
      );
      if (res.data?.success) {
        notify(res.data.message || "Đã xóa gói tập");
        loadPackages();
      } else {
        notify(res.data?.message || "Xóa gói tập thất bại", "error");
      }
    } catch (error) {
      // Gói đã có hội viên đăng ký → backend trả HTTP 400 kèm thông báo
      notify(error.response?.data?.message || "Lỗi kết nối server", "error");
    } finally {
      setConfirmDelete(null);
    }
  };

  const inputClass =
    "w-full px-4 py-2 border border-gray-600 rounded-lg bg-gray-900 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500";

  return (
    <div className="min-h-screen bg-gray-900">
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}

      <div className="p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">
              <span className="text-red-500">QUẢN LÝ</span>
              <span className="text-yellow-500 ml-2">GÓI TẬP</span>
            </h1>
            <p className="text-sm text-gray-400">
              Thêm, sửa, ẩn/hiện gói tập và cấu hình giá, thời hạn, số buổi. Gói bị ẩn không hiển thị
              trên trang Gói hội viên.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow transition"
          >
            + Thêm gói tập
          </button>
        </div>

        <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-x-auto">
          {loading ? (
            <p className="p-6 text-gray-400">Đang tải danh sách gói tập...</p>
          ) : packages.length === 0 ? (
            <p className="p-6 text-gray-400">Chưa có gói tập nào.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-gray-400 border-b border-gray-700">
                <tr>
                  <th className="px-4 py-3">Tên gói</th>
                  <th className="px-4 py-3 text-right">Giá (VNĐ)</th>
                  <th className="px-4 py-3 text-center">Thời hạn</th>
                  <th className="px-4 py-3 text-center">Số buổi</th>
                  <th className="px-4 py-3 text-center">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="text-white">
                {packages.map((pkg) => {
                  const active = Number(pkg.is_active) === 1;
                  return (
                    <tr key={pkg.id} className="border-b border-gray-700/60">
                      <td className="px-4 py-3 font-semibold">Gói {pkg.name}</td>
                      <td className="px-4 py-3 text-right">{formatPrice(pkg.price)}</td>
                      <td className="px-4 py-3 text-center">{pkg.duration_days} ngày</td>
                      <td className="px-4 py-3 text-center">
                        {Number(pkg.sessions) >= UNLIMITED_SESSIONS ? "Không giới hạn" : `${pkg.sessions} buổi`}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                            active ? "bg-green-900 text-green-200" : "bg-gray-700 text-gray-300"
                          }`}
                        >
                          {active ? "Đang hiển thị" : "Đã ẩn"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => openEdit(pkg)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                          >
                            Sửa
                          </button>
                          <button
                            onClick={() => handleToggle(pkg)}
                            className="px-3 py-1.5 rounded-lg bg-yellow-600 hover:bg-yellow-700 text-white text-xs font-semibold"
                          >
                            {active ? "Ẩn" : "Hiện"}
                          </button>
                          <button
                            onClick={() => setConfirmDelete(pkg)}
                            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Form thêm / sửa */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-xl bg-gray-800 border border-gray-700 p-6 space-y-4"
          >
            <h2 className="text-2xl font-bold text-white">
              {form.id ? "Sửa gói tập" : "Thêm gói tập"}
            </h2>

            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">Tên gói</label>
              <input
                className={inputClass}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: Khởi đầu"
                maxLength={100}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-1">Giá (VNĐ)</label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  className={inputClass}
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="VD: 590000"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-1">Thời hạn (ngày)</label>
                <input
                  type="number"
                  min="1"
                  className={inputClass}
                  value={form.duration_days}
                  onChange={(e) => setForm({ ...form, duration_days: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">Số buổi tập</label>
              <div className="flex items-center gap-4">
                <input
                  type="number"
                  min="1"
                  className={`${inputClass} ${form.unlimited ? "opacity-40" : ""}`}
                  value={form.sessions}
                  disabled={form.unlimited}
                  onChange={(e) => setForm({ ...form, sessions: e.target.value })}
                  placeholder="VD: 8"
                />
                <label className="flex items-center gap-2 text-gray-300 whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={form.unlimited}
                    onChange={(e) => setForm({ ...form, unlimited: e.target.checked })}
                  />
                  Không giới hạn
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-5 py-2 rounded-lg bg-gray-600 hover:bg-gray-500 text-white font-semibold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold"
              >
                {saving ? "Đang lưu..." : "Lưu"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Xác nhận xóa */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-gray-800 border border-gray-700 p-6">
            <h2 className="text-xl font-bold text-white mb-2">Xóa gói {confirmDelete.name}?</h2>
            <p className="text-gray-400 mb-6">
              Chỉ xóa được gói chưa có hội viên đăng ký. Gói đã có hội viên thì dùng nút "Ẩn" để ngừng bán.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-5 py-2 rounded-lg bg-gray-600 hover:bg-gray-500 text-white font-semibold"
              >
                Hủy
              </button>
              <button
                onClick={handleDelete}
                className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
