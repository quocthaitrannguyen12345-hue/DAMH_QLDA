import { useState, useEffect, useCallback } from "react";
import Notification from "../../../components/Notification";
import Pagination2 from "../../../components/Pagination2";
import api from "../../../API/api";
import GrantServiceModal from "./add";
import DeleteServiceModal from "./delete";
import { useSelector } from "react-redux";

const PACKAGES = [
  { value: 1, label: "NORMAL" },
  { value: 2, label: "PRO"    },
  { value: 3, label: "VIP"    },
];

const STATUSES = [
  { value: "active",  label: "Đang hoạt động" },
  { value: "expired", label: "Đã hết hạn"     },
];

const PKG_BADGE = {
  NORMAL: "bg-blue-100   text-blue-800   dark:bg-blue-900   dark:text-blue-200",
  PRO:    "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  VIP:    "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
};

const STATUS_BADGE = {
  active:  "bg-green-100 text-green-800 dark:bg-green-900  dark:text-green-200",
  expired: "bg-red-100   text-red-800   dark:bg-red-900    dark:text-red-200",
};

export default function ServiceManagement() {
  const currentUser = useSelector((state) => state.auth.user);
  const [services,     setServices]     = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [notification, setNotification] = useState(null);

  // Filters
  const [search,       setSearch]       = useState("");
  const [pkgFilter,    setPkgFilter]    = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 5;

  // Tặng gói modal
  const [showGrant,    setShowGrant]    = useState(false);

  // Xóa gói modal
  const [showDelete,   setShowDelete]   = useState(false);
  const [paymentHistory, setPaymentHistory] = useState([]);

  // ─── Fetch ──────────────────────────────────────────────────────────────────
  const fetchServices = useCallback(async () => {
    try {
      setLoading(true);
      const [res, histRes] = await Promise.all([
        api.get("ServiceController.php", { params: { action: "getAll" } }),
        api.get("ServiceController.php", { params: { action: "getPaymentHistory", limit: 15 } }),
      ]);
      if (res.data.success) {
        setServices(res.data.services || []);
      } else {
        notify(res.data.message || "Lỗi khi tải dữ liệu", "error");
      }
      if (histRes.data?.success) {
        setPaymentHistory(histRes.data.history || []);
      }
    } catch {
      notify("Lỗi kết nối server", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchServices(); }, [fetchServices]);

  const notify = (message, type = "success") => setNotification({ message, type });

  // ─── Update helpers ───────────────────────────────────────────────────────
  const handlePackageChange = async (svc, newPackageId) => {
    const pid = parseInt(newPackageId);
    try {
      const res = await api.post(
        "ServiceController.php",
        {
          userServiceId: svc.id,
          packageId: pid,
          adminId: currentUser?.id || null,
        },
        { params: { action: "updateService" } }
      );
      if (res.data.success) {
        const pkgLabel = PACKAGES.find(p => p.value === pid)?.label ?? svc.package_name;
        setServices(prev => prev.map(s =>
          s.id === svc.id ? { ...s, package_id: pid, package_name: pkgLabel } : s
        ));
        notify("Đã cập nhật gói dịch vụ");
      } else {
        notify(res.data.message || "Cập nhật thất bại", "error");
      }
    } catch {
      notify("Lỗi khi cập nhật gói", "error");
    }
  };

  const handleStatusChange = async (svc, newStatus) => {
    try {
      const res = await api.post(
        "ServiceController.php",
        {
          userServiceId: svc.id,
          status: newStatus,
          adminId: currentUser?.id || null,
        },
        { params: { action: "updateService" } }
      );
      if (res.data.success) {
        setServices(prev => prev.map(s =>
          s.id === svc.id ? { ...s, status: newStatus } : s
        ));
        notify("Đã cập nhật tình trạng");
      } else {
        notify(res.data.message || "Cập nhật thất bại", "error");
      }
    } catch {
      notify("Lỗi khi cập nhật tình trạng", "error");
    }
  };

  // ─── Reset page on filter change ────────────────────────────────────────────
  useEffect(() => { setCurrentPage(1); }, [search, pkgFilter, statusFilter]);

  // ─── Filter ───────────────────────────────────────────────────────────────
  const filtered = services.filter(s => {
    const q         = search.toLowerCase();
    const textMatch = !q || s.username?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q);
    const pkgMatch  = pkgFilter    === "all" || Number(s.package_id) === parseInt(pkgFilter);
    const stMatch   = statusFilter === "all" || s.status     === statusFilter;
    return textMatch && pkgMatch && stMatch;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const currentServices = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  // ─── Loading ──────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <p className="text-gray-400">Đang tải dữ liệu dịch vụ...</p>
      </div>
    );
  }

  // ─── Main render ──────────────────────────────────────────────────────────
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
        <h1 className="text-4xl font-bold text-white mb-2">
          <span className="text-red-500">QUẢN LÝ</span>
          <span className="text-yellow-500 ml-2">DỊCH VỤ</span>
        </h1>
        <p className="text-sm text-gray-400 mb-6">
          Xem, chỉnh sửa gói dịch vụ của người dùng hoặc TẶNG / XÓA gói dịch vụ cho họ.
        </p>

        {/* ── Toolbar ── */}
        <div className="mb-5 bg-gray-800 rounded-xl border border-gray-700 p-4">
        <div className="flex flex-col md:flex-row gap-4 items-start md:items-end">

          {/* Tìm kiếm — trái */}
          <div className="flex-1 min-w-0">
            <label className="block text-sm font-semibold text-gray-300 mb-1">
              Tìm kiếm theo tên hoặc email
            </label>
            <input
              type="text"
              placeholder="Nhập tên hoặc email..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full px-4 py-2 border border-gray-600 rounded-lg bg-gray-800 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Bộ lọc — phải */}
          <div className="flex gap-3 flex-shrink-0">
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">
                Gói dịch vụ
              </label>
              <select
                value={pkgFilter}
                onChange={e => setPkgFilter(e.target.value)}
                className="px-4 py-2 border border-gray-600 rounded-lg bg-gray-800 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Tất cả</option>
                {PACKAGES.map(p => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">
                Tình trạng
              </label>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="px-4 py-2 border border-gray-600 rounded-lg bg-gray-800 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Tất cả</option>
                {STATUSES.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                onClick={() => setShowGrant(true)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition whitespace-nowrap shadow"
              >
                💵 Thu tại quầy / Tặng gói
              </button>
            </div>

            <div className="flex items-end">
              <button
                onClick={() => setShowDelete(true)}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition whitespace-nowrap shadow"
              >
                Xóa gói
              </button>
            </div>
          </div>
        </div>
        </div>

        {/* Số lượng kết quả */}
        {/* <p className="text-sm text-gray-400 mb-3">
          Hiển thị <strong className="text-white">{filtered.length}</strong> / {services.length} bản ghi
        </p> */}

        {/* ── Bảng ── */}
        <div className="overflow-x-auto bg-gray-800 rounded-xl border border-gray-700 shadow">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-gray-500">
              Không có dữ liệu phù hợp.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-gray-700 border-b-2 border-gray-600">
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">ID</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">Tên người dùng</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">Email</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">Gói dịch vụ</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">Ngày bắt đầu</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">Ngày kết thúc</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">Tình trạng</th>
                </tr>
              </thead>
              <tbody>
                {currentServices.map((svc, idx) => (
                  <tr
                    key={svc.id ?? `user-${svc.user_id}`}
                    className="border-b border-gray-700 hover:bg-gray-700/50 transition-colors"
                  >
                    <td className="px-5 py-3 text-gray-500">{(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}</td>

                    {/* Tên */}
                    <td className="px-5 py-3 font-medium text-white whitespace-nowrap">
                      {svc.username}
                    </td>

                    {/* Email */}
                    <td className="px-5 py-3 text-gray-300">
                      {svc.email}
                    </td>

                    {/* Gói dịch vụ — thay đổi được */}
                    <td className="px-5 py-3">
                      <select
                        value={svc.package_id ?? ""}
                        onChange={e => handlePackageChange(svc, e.target.value)}
                        disabled={!svc.id}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border-0 cursor-pointer
                          focus:outline-none focus:ring-2 focus:ring-blue-400
                          ${!svc.id ? "bg-gray-100 text-gray-500 cursor-not-allowed" : (PKG_BADGE[svc.package_name] ?? "bg-gray-100 text-gray-700")}`}
                      >
                        {!svc.id && <option value="">Chưa đăng ký</option>}
                        {PACKAGES.map(p => (
                          <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                      </select>
                    </td>

                    {/* Ngày bắt đầu */}
                    <td className="px-5 py-3 text-gray-300 whitespace-nowrap">
                      {svc.start_date || "-"}
                    </td>

                    {/* Ngày kết thúc */}
                    <td className="px-5 py-3 text-gray-300 whitespace-nowrap">
                      {svc.end_date || "-"}
                    </td>

                    {/* Tình trạng — thay đổi được */}
                    <td className="px-5 py-3">
                      <select
                        value={svc.status ?? ""}
                        onChange={e => handleStatusChange(svc, e.target.value)}
                        disabled={!svc.id}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border-0 cursor-pointer
                          focus:outline-none focus:ring-2 focus:ring-blue-400
                          ${!svc.id ? "bg-gray-100 text-gray-500 cursor-not-allowed" : (STATUS_BADGE[svc.status] ?? "bg-gray-100 text-gray-700")}`}
                      >
                        {!svc.id && <option value="">Chưa đăng ký</option>}
                        {STATUSES.map(s => (
                          <option key={s.value} value={s.value}>{s.label}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* ── Pagination ── */}
        {totalPages > 1 && (
          <div className="mt-4">
            <Pagination2
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        )}

        {/* ── Lịch sử thanh toán gói tập (QW-48) ── */}
        <div className="mt-8 bg-gray-800 rounded-xl border border-gray-700 shadow overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-700 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Lịch sử thanh toán &amp; cấp gói dịch vụ</h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Ghi nhận các giao dịch thu tiền tại quầy (tai_quay), thanh toán MoMo và tặng gói
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            {paymentHistory.length === 0 ? (
              <div className="py-10 text-center text-gray-500 text-sm">Chưa có lịch sử giao dịch.</div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-gray-700/80 border-b border-gray-600 text-gray-300">
                    <th className="px-5 py-3 font-semibold">Hội viên</th>
                    <th className="px-5 py-3 font-semibold">Gói tập</th>
                    <th className="px-5 py-3 font-semibold">Phương thức</th>
                    <th className="px-5 py-3 font-semibold">Số tiền</th>
                    <th className="px-5 py-3 font-semibold">Doanh thu</th>
                    <th className="px-5 py-3 font-semibold">Ghi chú</th>
                    <th className="px-5 py-3 font-semibold">Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentHistory.map((h) => (
                    <tr key={h.id} className="border-b border-gray-700/70 hover:bg-gray-700/40">
                      <td className="px-5 py-2.5 text-white font-medium">{h.username || `User #${h.user_id}`}</td>
                      <td className="px-5 py-2.5 text-gray-200">{h.package_name || "-"}</td>
                      <td className="px-5 py-2.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            h.payment_method === "tai_quay"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              : h.payment_method === "momo"
                              ? "bg-pink-500/20 text-pink-300 border border-pink-500/40"
                              : "bg-gray-600/40 text-gray-300"
                          }`}
                        >
                          {h.payment_method === "tai_quay"
                            ? "tai_quay (Tại quầy)"
                            : h.payment_method === "momo"
                            ? "momo (MoMo)"
                            : h.payment_method || "-"}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 font-bold text-emerald-400 whitespace-nowrap">
                        {new Intl.NumberFormat("vi-VN").format(Number(h.amount) || 0)} đ
                      </td>
                      <td className="px-5 py-2.5">
                        {Number(h.is_revenue) === 1 ? (
                          <span className="text-emerald-400 font-semibold text-xs">✓ Tính doanh thu</span>
                        ) : (
                          <span className="text-gray-400 text-xs">Không (0đ)</span>
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-gray-300 text-xs">{h.note || "-"}</td>
                      <td className="px-5 py-2.5 text-gray-400 text-xs whitespace-nowrap">{h.created_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* ── Thu tại quầy / Tặng gói modal ── */}
      <GrantServiceModal
        isOpen={showGrant}
        onClose={() => setShowGrant(false)}
        onGranted={(msg) => {
          fetchServices();
          notify(msg || "Đã cập nhật gói dịch vụ thành công!");
        }}
      />

      {/* ── Xóa gói modal ── */}
      <DeleteServiceModal
        isOpen={showDelete}
        onClose={() => setShowDelete(false)}
        onDeleted={() => {
          fetchServices();
          notify("Đã xóa gói dịch vụ thành công!");
        }}
      />
    </div>
  );
}