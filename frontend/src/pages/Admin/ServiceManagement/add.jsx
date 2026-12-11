import { useState, useEffect, useCallback } from "react";
import api from "../../../API/api";
import Pagination2 from "../../../components/Pagination2";
import { useSelector } from "react-redux";

const DEFAULT_PACKAGES = [
  { id: 1, name: "Khởi đầu", price: 590000, duration_days: 30 },
  { id: 2, name: "Cân bằng", price: 990000, duration_days: 30 },
  { id: 3, name: "Bứt phá",  price: 1490000, duration_days: 30 },
];

const PAGE_SIZE = 5;

function formatVnd(val) {
  return new Intl.NumberFormat("vi-VN").format(Number(val) || 0) + " đ";
}

export default function GrantServiceModal({ isOpen, onClose, onGranted }) {
  const currentUser = useSelector((state) => state.auth.user);
  const [allUsers, setAllUsers] = useState([]);
  const [packages, setPackages] = useState(DEFAULT_PACKAGES);
  const [loading, setLoading] = useState(false);
  const [granting, setGranting] = useState(null);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedPkgs, setSelectedPkgs] = useState({});
  // Chế độ cấp gói: "tai_quay" (thu tiền tại quầy, ghi nhận doanh thu) | "admin_action" (tặng 0đ)
  const [grantMode, setGrantMode] = useState("tai_quay");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, pkgRes] = await Promise.all([
        api.get("ServiceController.php", { params: { action: "getAll" } }),
        api.get("ServiceController.php", { params: { action: "getPackages" } }),
      ]);

      if (pkgRes.data?.success && Array.isArray(pkgRes.data.packages) && pkgRes.data.packages.length > 0) {
        setPackages(pkgRes.data.packages.map((p) => ({
          id: Number(p.id),
          name: p.name,
          price: Number(p.price) || 0,
          duration_days: Number(p.duration_days) || 30,
        })));
      }

      if (usersRes.data?.success && Array.isArray(usersRes.data.services)) {
        setAllUsers(
          usersRes.data.services.map((s) => ({
            id: Number(s.user_id),
            username: s.username,
            email: s.email,
            currentPackage: s.status === "active" ? s.package_name : null,
            endDate: s.status === "active" ? s.end_date : null,
          }))
        );
      }
    } catch {
      // parent handles errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSearch("");
      setCurrentPage(1);
      setSelectedPkgs({});
      setGrantMode("tai_quay");
      fetchData();
    }
  }, [isOpen, fetchData]);

  const filtered = allUsers.filter((u) => {
    const q = search.toLowerCase();
    return !q || u.username?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageUsers = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  function getPkgId(userId) {
    return selectedPkgs[userId] ?? (packages[0]?.id || 1);
  }

  function setPkgId(userId, val) {
    setSelectedPkgs((prev) => ({ ...prev, [userId]: Number(val) }));
  }

  function getPkgObj(userId) {
    const id = getPkgId(userId);
    return packages.find((p) => p.id === id) || packages[0] || DEFAULT_PACKAGES[0];
  }

  async function handleGrant(user) {
    const pkg = getPkgObj(user.id);
    const isCounter = grantMode === "tai_quay";
    setGranting(user.id);
    try {
      const res = await api.post(
        "ServiceController.php",
        {
          userId: user.id,
          packageId: pkg.id,
          source: isCounter ? "counter_payment" : "admin_grant",
          adminId: currentUser?.id || null,
          paymentMethod: isCounter ? "tai_quay" : "admin_action",
          amount: isCounter ? pkg.price : 0,
          note: isCounter
            ? `Admin xác nhận thu tiền tại quầy (${formatVnd(pkg.price)})`
            : "Admin tặng gói dịch vụ (0đ)",
        },
        { params: { action: "createActive" } }
      );
      if (res.data?.success) {
        if (onGranted) {
          onGranted(
            isCounter
              ? `Đã xác nhận thu ${formatVnd(pkg.price)} tại quầy gói ${pkg.name} cho ${user.username}`
              : `Đã tặng gói ${pkg.name} (0đ) cho ${user.username}`
          );
        }
        onClose();
      }
    } catch {
      // parent handles notification
    } finally {
      setGranting(null);
    }
  }

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col"
        style={{ maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            {grantMode === "tai_quay"
              ? "💵 Xác nhận thanh toán gói tập tại quầy"
              : "🎁 Tặng gói dịch vụ miễn phí"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-red-500 transition text-xl leading-none"
          >
            ✕
          </button>
        </div>

        {/* Mode selector (QW-48) */}
        <div className="px-6 pt-4 pb-2 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => setGrantMode("tai_quay")}
            className={`flex-1 px-4 py-2.5 rounded-xl border text-sm font-semibold text-left transition ${
              grantMode === "tai_quay"
                ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
                : "border-gray-600 bg-gray-700/40 text-gray-300 hover:bg-gray-700"
            }`}
          >
            <div>💵 Thu tiền tại quầy (tai_quay)</div>
            <div className="text-xs font-normal opacity-80 mt-0.5">
              Ghi nhận doanh thu đúng giá gói vào lịch sử &amp; thống kê
            </div>
          </button>

          <button
            type="button"
            onClick={() => setGrantMode("admin_action")}
            className={`flex-1 px-4 py-2.5 rounded-xl border text-sm font-semibold text-left transition ${
              grantMode === "admin_action"
                ? "border-amber-500 bg-amber-500/15 text-amber-300"
                : "border-gray-600 bg-gray-700/40 text-gray-300 hover:bg-gray-700"
            }`}
          >
            <div>🎁 Tặng gói miễn phí</div>
            <div className="text-xs font-normal opacity-80 mt-0.5">
              Cấp gói ưu đãi, doanh thu 0 đ
            </div>
          </button>
        </div>

        {/* Search */}
        <div className="px-6 pt-2 pb-3">
          <input
            type="text"
            placeholder="Tìm hội viên theo tên hoặc email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          />
        </div>

        {/* User list */}
        <div className="flex-1 overflow-y-auto px-6 pb-2">
          {loading ? (
            <p className="text-center text-gray-400 py-8 text-sm">Đang tải danh sách...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-gray-400 py-8 text-sm">
              Không tìm thấy hội viên phù hợp.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-600">
                  <th className="pb-2 pr-4">Hội viên</th>
                  <th className="pb-2 pr-4">Gói hiện tại</th>
                  <th className="pb-2 pr-4">Chọn gói đăng ký / gia hạn</th>
                  <th className="pb-2 pr-4">Số tiền thu</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {pageUsers.map((user) => {
                  const isGranting = granting === user.id;
                  const pkg = getPkgObj(user.id);
                  const collectAmount = grantMode === "tai_quay" ? pkg.price : 0;
                  return (
                    <tr key={user.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-gray-900 dark:text-white">{user.username}</div>
                        <div className="text-xs text-gray-400 truncate max-w-[180px]">{user.email}</div>
                      </td>

                      <td className="py-3 pr-4 text-xs text-gray-300">
                        {user.currentPackage ? (
                          <span>
                            <strong className="text-emerald-400">{user.currentPackage}</strong>
                            <br />
                            <span className="text-gray-400">Hạn: {user.endDate}</span>
                          </span>
                        ) : (
                          <span className="text-gray-500">Chưa có gói</span>
                        )}
                      </td>

                      <td className="py-3 pr-4">
                        <select
                          value={getPkgId(user.id)}
                          onChange={(e) => setPkgId(user.id, e.target.value)}
                          disabled={isGranting}
                          className="px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
                        >
                          {packages.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.duration_days} ngày - {formatVnd(p.price)})
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3 pr-4 font-bold whitespace-nowrap">
                        <span className={grantMode === "tai_quay" ? "text-emerald-400" : "text-amber-300"}>
                          {formatVnd(collectAmount)}
                        </span>
                      </td>

                      <td className="py-3 text-right">
                        <button
                          onClick={() => handleGrant(user)}
                          disabled={isGranting}
                          className={`px-3 py-1.5 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold whitespace-nowrap transition ${
                            grantMode === "tai_quay"
                              ? "bg-emerald-600 hover:bg-emerald-700"
                              : "bg-blue-600 hover:bg-blue-700"
                          }`}
                        >
                          {isGranting
                            ? "Đang xử lý..."
                            : grantMode === "tai_quay"
                            ? "✓ Xác nhận thu tại quầy"
                            : "Tặng miễn phí (0đ)"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {totalPages > 1 && (
          <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700">
            <Pagination2
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        )}

        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
          <p className="text-xs text-gray-400">
            {grantMode === "tai_quay"
              ? "Phương thức ghi nhận: tai_quay • Nếu hội viên còn hạn sẽ tự cộng dồn ngày"
              : "Tặng gói không tính vào doanh thu (0 đ)"}
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 text-sm font-medium transition"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
