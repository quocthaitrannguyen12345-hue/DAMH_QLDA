import { useState, useRef, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { NavLink, useNavigate } from "react-router-dom";
import { logout } from "../../../../redux/authSlice";
import MenuButton from "../../../../components/MenuButton";

const UserDropdown = () => {
    const [open, setOpen] = useState(false);
    const [timestamp] = useState(() => Date.now());
    const user = useSelector((state) => state.auth.user);
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const menuRef = useRef(null);

    const handleLogout = () => {
        dispatch(logout());
        setOpen(false);
        // quay về trang chủ sau khi đăng xuất
        navigate("/", { replace: true });
    };

    // đóng dropdown khi click ra ngoài
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setOpen(false);
            }
        };

        if (open) {
            document.addEventListener("mousedown", handleClickOutside);
            return () => document.removeEventListener("mousedown", handleClickOutside);
        }
    }, [open]);

    if (!user) return null;

    const defaultUserImage = "/images/error/user.png";

    // Lấy URL avatar từ user.avatarUrl hoặc xây dựng từ avatar filename
    const getAvatarUrl = () => {
        if (user?.avatarUrl) {
            // Thêm timestamp để tránh cache browser
            return `${user.avatarUrl}?t=${user.avatar ? user.avatar.split('_')[2] || timestamp : timestamp}`;
        }
        if (user?.avatar) {
            return `/backend/public/uploads/avatars/${user.avatar}`;
        }
        return defaultUserImage;
    };

    const userImageSrc = getAvatarUrl();

    return (
        <div ref={menuRef} className="relative inline-block">
            {/* Hamburger button */}
            <MenuButton
                isOpen={open}
                onChange={() => setOpen(!open)}
                id="user-dropdown-toggle"
            />

            {/* Dropdown menu */}
            {open && (
                <div className="absolute right-0 mt-3 z-50 w-64 bg-white border border-gray-200 rounded-xl overflow-hidden shadow-[0_10px_25px_-5px_rgba(0,0,0,0.05),0_8px_10px_-6px_rgba(0,0,0,0.04)] hover:shadow-[0_20px_25px_-5px_rgba(0,0,0,0.08),0_15px_15px_-6px_rgba(0,0,0,0.06)] transition-all duration-300">
                    {/* User information header */}
                    <div className="px-4 py-4 border-b border-gray-200 bg-gradient-to-r from-[#7C3AED] to-[#F59E0B] flex items-center gap-3">
                        <img
                            src={userImageSrc}
                            alt="avatar"
                            onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = defaultUserImage;
                            }}
                            className="w-10 h-10 rounded-full border-2 border-white object-cover"
                        />
                        <div className="min-w-0">
                            <p className="text-white font-semibold truncate">
                                {user?.username || "Người dùng"}
                            </p>
                            {user?.role === "admin" && (
                                <p className="text-[11px] text-purple-100">Đang xem với quyền Admin</p>
                            )}
                        </div>
                    </div>

                    {/* Menu items */}
                    <div className="py-1.5">
                        {user?.role === "admin" ? (
                            <>
                                <NavLink
                                    to="/admin"
                                    onClick={() => setOpen(false)}
                                    className="group relative flex items-center w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-purple-50 transition-all duration-200"
                                >
                                    <div className="absolute left-0 top-0 h-full w-1 bg-[#7C3AED] rounded-r opacity-0 group-hover:opacity-100 transition-all duration-200" />
                                    <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center mr-3 text-[#7C3AED] font-bold">
                                        ⚙
                                    </div>
                                    <span className="font-semibold text-gray-700 group-hover:text-[#6D28D9]">
                                        Quay lại Trang Quản trị
                                    </span>
                                </NavLink>

                                <NavLink
                                    to="/ai-coach"
                                    onClick={() => setOpen(false)}
                                    className="group relative flex items-center w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-purple-50 transition-all duration-200"
                                >
                                    <div className="absolute left-0 top-0 h-full w-1 bg-[#F59E0B] rounded-r opacity-0 group-hover:opacity-100 transition-all duration-200" />
                                    <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center mr-3 text-[#D97706] font-extrabold">
                                        ✦
                                    </div>
                                    <span className="font-semibold text-gray-700 group-hover:text-[#6D28D9]">
                                        AI Huấn luyện viên (PT)
                                    </span>
                                </NavLink>

                                <NavLink
                                    to="/admin/profile"
                                    onClick={() => setOpen(false)}
                                    className="group relative flex items-center w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 transition-all duration-200"
                                >
                                    <div className="absolute left-0 top-0 h-full w-1 bg-blue-500 rounded-r opacity-0 group-hover:opacity-100 transition-all duration-200" />
                                    <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center mr-3">
                                        <img src="/images/icon/user.png" alt="user" className="h-5 w-5" />
                                    </div>
                                    <span className="font-medium text-gray-700 group-hover:text-[#1a365d]">
                                        Hồ sơ Quản trị viên
                                    </span>
                                </NavLink>
                            </>
                        ) : (
                            <>
                        {/* Thông tin chi tiết */}
                        <NavLink
                            to="/user"
                            onClick={() => setOpen(false)}
                            className="group relative flex items-center w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 transition-all duration-200"
                        >
                            <div className="absolute left-0 top-0 h-full w-1 bg-blue-500 rounded-r opacity-0 group-hover:opacity-100 transition-all duration-200 group-hover:scale-y-100 scale-y-80" />
                            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center mr-3 group-hover:bg-blue-200 transition-colors duration-200">
                                <img src="/images/icon/user.png" alt="user" className="h-5 w-5" />
                            </div>
                            <span className="font-medium text-gray-700 group-hover:text-[#1a365d]">
                                Thông tin chi tiết
                            </span>
                        </NavLink>

                        {/* giỏ hàng */}
                        <NavLink
                            to={`/user/${user?.username}/wishlist`}
                            onClick={() => setOpen(false)}
                            className="group relative flex items-center w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 transition-all duration-200"
                        >
                            <div className="absolute left-0 top-0 h-full w-1 bg-blue-500 rounded-r opacity-0 group-hover:opacity-100 transition-all duration-200 group-hover:scale-y-100 scale-y-80" />
                            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center mr-3 group-hover:bg-blue-200 transition-colors duration-200">
                                <img src="/images/icon/cart.png" alt="cart" className="h-5 w-5" />
                            </div>
                            <span className="font-medium text-gray-700 group-hover:text-[#1a365d]">
                                Giỏ hàng
                            </span>
                        </NavLink>

                        {/* Đơn hàng */}
                        <NavLink
                            to={`/user/${user?.username}/orders`}
                            onClick={() => setOpen(false)}
                            className="group relative flex items-center w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 transition-all duration-200"
                        >
                            <div className="absolute left-0 top-0 h-full w-1 bg-blue-500 rounded-r opacity-0 group-hover:opacity-100 transition-all duration-200 group-hover:scale-y-100 scale-y-80" />
                            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center mr-3 group-hover:bg-blue-200 transition-colors duration-200">
                                <img src="/images/icon/order.png" alt="orders" className="h-5 w-5" />
                            </div>
                            <span className="font-medium text-gray-700 group-hover:text-[#1a365d]">
                                Đơn hàng
                            </span>
                        </NavLink>

                        {/* Các phòng gym */}
                        <NavLink
                            to={`/user/${user?.username}/room`}
                            onClick={() => setOpen(false)}
                            className="group relative flex items-center w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 transition-all duration-200"
                        >
                            <div className="absolute left-0 top-0 h-full w-1 bg-blue-500 rounded-r opacity-0 group-hover:opacity-100 transition-all duration-200 group-hover:scale-y-100 scale-y-80" />
                            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center mr-3 group-hover:bg-blue-200 transition-colors duration-200">
                                <img src="/images/icon/gym.png" alt="gym" className="h-5 w-5" />
                            </div>
                            <span className="font-medium text-gray-700 group-hover:text-[#1a365d]">
                                Các phòng gym
                            </span>
                        </NavLink>

                        {/* Các lớp học */}
                        <NavLink
                            to={`/user/${user?.username}/class`}
                            onClick={() => setOpen(false)}
                            className="group relative flex items-center w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 transition-all duration-200"
                        >
                            <div className="absolute left-0 top-0 h-full w-1 bg-blue-500 rounded-r opacity-0 group-hover:opacity-100 transition-all duration-200 group-hover:scale-y-100 scale-y-80" />
                            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center mr-3 group-hover:bg-blue-200 transition-colors duration-200">
                                <img src="/images/icon/class.png" alt="class" className="h-5 w-5" />
                            </div>
                            <span className="font-medium text-gray-700 group-hover:text-[#1a365d]">
                                Các lớp học
                            </span>
                        </NavLink>

                        {/* AI chắm sóc sức khỏe */}
                        <NavLink
                            to="/ai-coach"
                            onClick={() => setOpen(false)}
                            className="group relative flex items-center w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 transition-all duration-200"
                        >
                            <div className="absolute left-0 top-0 h-full w-1 bg-blue-500 rounded-r opacity-0 group-hover:opacity-100 transition-all duration-200 group-hover:scale-y-100 scale-y-80" />
                            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center mr-3 group-hover:bg-blue-200 transition-colors duration-200">
                                <img src="/images/icon/AI.png" alt="ai" className="h-5 w-5" />
                            </div>
                            <span className="font-medium text-gray-700 group-hover:text-[#1a365d]">
                                AI chăm sóc sức khỏe
                            </span>
                        </NavLink>
                            </>
                        )}

                        {/* Đăng xuất */}
                        <button
                            onClick={handleLogout}
                            className="group relative flex items-center w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-red-50 transition-all duration-200 text-left"
                        >
                            <div className="absolute left-0 top-0 h-full w-1 bg-red-500 rounded-r opacity-0 group-hover:opacity-100 transition-all duration-200 group-hover:scale-y-100 scale-y-80" />
                            <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center mr-3 group-hover:bg-red-200 transition-colors duration-200">
                                <svg
                                    fill="currentColor"
                                    viewBox="0 0 20 20"
                                    className="h-5 w-5 text-red-500 group-hover:text-red-600"
                                >
                                    <path
                                        clipRule="evenodd"
                                        d="M3 3a1 1 0 00-1 1v12a1 1 0 102 0V4a1 1 0 00-1-1zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z"
                                        fillRule="evenodd"
                                    />
                                </svg>
                            </div>
                            <span className="font-medium text-gray-700 group-hover:text-red-600">
                                Đăng xuất
                            </span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserDropdown;