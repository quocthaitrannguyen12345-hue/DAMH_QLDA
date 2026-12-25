import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import api from "../../../API/api";
import Notification from "../../../components/Notification";
import { toSlug } from "../../../routes/index";
import Pagination2 from "../../../components/Pagination2";
import UserActivity from "./UserActivity";
import UserService from "./UserService";

// QW-55: 3 vai trò tài khoản
const ROLE_LABELS = { user: "Hội viên", teacher: "HLV", admin: "Admin" };
const ROLE_BADGE = {
  user: "bg-blue-500/20 text-blue-400",
  teacher: "bg-emerald-500/20 text-emerald-400",
  admin: "bg-red-500/20 text-red-400",
};

export default function UserManagement() {
  const navigate = useNavigate();
  const currentUser = useSelector((state) => state.auth.user);
  const [activeTab, setActiveTab] = useState("permission");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const itemsPerPage = 5;

  // Fetch danh sách users
  useEffect(() => {
    const fetchUsers = async () => {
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
          setUsers(response.data.users);
        } else {
          setNotification({
            message: response.data.message || "Lỗi khi lấy danh sách users",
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

    fetchUsers();
  }, []);

  const handleDetail = (username) => {
    const slug = toSlug(username);
    navigate(`/admin/UserManagement/UM_Detail/${slug}`);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredUsers = users.filter((user) => {
    if (!normalizedQuery) return true;
    return (
      String(user.id).toLowerCase().includes(normalizedQuery) ||
      (user.username || "").toLowerCase().includes(normalizedQuery) ||
      (user.email || "").toLowerCase().includes(normalizedQuery)
    );
  });

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentUsers = filteredUsers.slice(startIndex, startIndex + itemsPerPage);

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  const handleRoleChange = async (userId, username, currentRole, newRole) => {
    if (!newRole || newRole === currentRole) return;

    try {
      const token = localStorage.getItem("authToken") || "temp-token";
      const response = await api.post("UserController.php", {
        action: "updateRole",
        userId: userId,
        newRole: newRole,
      }, {
        headers: {
          "Authorization": `Bearer ${token}`,
        },
      });

      if (response.data.success) {
        // Cập nhật users list
        setUsers(users.map(u =>
          u.id === userId ? { ...u, role: newRole } : u
        ));

        setNotification({
          message: `Đã đổi vai trò của ${username} thành ${ROLE_LABELS[newRole] || newRole}`,
          type: "success",
        });
      } else {
        setNotification({
          message: response.data.message || "Lỗi khi thay đổi role",
          type: "error",
        });
      }
    } catch (error) {
      setNotification({
        message: error.response?.data?.message || "Lỗi kết nối server",
        type: "error",
      });
    }
  };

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

  return (
    <div className="min-h-screen bg-gray-900 py-8 px-4">
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">
              <span className="text-red-500">QUẢN LÝ</span>
              <span className="text-yellow-500 ml-2">NGƯỜI DÙNG</span>
            </h1>
            <p className="text-gray-400 text-sm">Tổng: <span className="font-semibold text-white">{users.length}</span> người dùng</p>
          </div>

          <div className="w-full lg:w-[420px]">
            <label className="block text-xs text-gray-400 mb-1">Tìm kiếm chung (Tên người dùng, Gmail)</label>
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Nhập từ khóa tìm kiếm..."
              className="w-full rounded-lg border border-gray-600 bg-gray-800 text-gray-100 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="flex gap-2 mb-6 border-b border-gray-700">
          <button
            onClick={() => setActiveTab("permission")}
            className={`px-6 py-3 font-medium transition border-b-2 ${activeTab === "permission"
              ? "text-red-500 border-red-500"
              : "text-gray-400 border-transparent hover:text-gray-300"
              }`}
          >
            Phân quyền
          </button>
          <button
            onClick={() => setActiveTab("activity")}
            className={`px-6 py-3 font-medium transition border-b-2 ${activeTab === "activity"
              ? "text-red-500 border-red-500"
              : "text-gray-400 border-transparent hover:text-gray-300"
              }`}
          >
            Hoạt động
          </button>
          <button
            onClick={() => setActiveTab("service")}
            className={`px-6 py-3 font-medium transition border-b-2 ${activeTab === "service"
              ? "text-red-500 border-red-500"
              : "text-gray-400 border-transparent hover:text-gray-300"
              }`}
          >
            Dịch vụ
          </button>
        </div>

        {activeTab === "permission" && (
          <>
            <div className="mb-4 bg-gray-800 border border-gray-700 rounded-lg p-4">
              <p className="text-sm text-white">
                Danh sách user, xem chi tiết user và phân quyền.
              </p>
            </div>

            <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
            {filteredUsers.length === 0 ? (
              <div className="text-center text-gray-400 py-8">
                Không có người dùng nào phù hợp với từ khóa tìm kiếm.
              </div>
            ) : (

              <div className="overflow-x-auto">

                <table className="w-full">
                  <thead className="bg-gray-700 border-b border-gray-600">
                    <tr>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">ID</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">Tên người dùng</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">Email</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">Role</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-300">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-700">
                    {currentUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-gray-700/50 transition">
                        <td className="px-6 py-4 text-sm text-gray-300">{user.id}</td>
                        <td className="px-6 py-4 text-sm">
                          <div className="flex items-center gap-3">
                            <img
                              src={user.avatarUrl}
                              alt={user.username}
                              className="w-8 h-8 rounded-full object-cover"
                              onError={(e) => {
                                e.target.src = "/images/error/user.png";
                              }}
                            />
                            <span className="text-white font-medium">{user.username}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-300">{user.email}</td>
                        <td className="px-6 py-4 text-sm">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${ROLE_BADGE[user.role] || ROLE_BADGE.user}`}>
                            {ROLE_LABELS[user.role] || user.role}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm">
                          {user.id === currentUser?.id ? (
                            <div className="text-center">
                              <span className="px-4 py-2 bg-green-500/20 text-green-400 rounded-lg text-xs font-semibold">
                                Tài khoản của bạn
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleDetail(user.username)}
                                className="px-4 py-2 bg-blue-500 hover:bg-green-600 text-white rounded-lg transition font-medium text-xs"
                              >
                                Chi tiết
                              </button>
                              <select
                                value={user.role}
                                onChange={(e) =>
                                  handleRoleChange(user.id, user.username, user.role, e.target.value)
                                }
                                title="Đổi vai trò tài khoản"
                                className="px-3 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="user">Hội viên</option>
                                <option value="teacher">HLV</option>
                                <option value="admin">Admin</option>
                              </select>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {totalPages > 1 && (
              <Pagination2
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            )}
            </div>
          </>
        )}

        {activeTab === "activity" && <UserActivity searchQuery={searchQuery} />}
        {activeTab === "service" && <UserService searchQuery={searchQuery} />}
      </div>
    </div>
  );
}
