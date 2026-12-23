import { NavLink, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { useState } from "react";

import LoginButton from "../../../../components/LoginButton";
import AdminDropdown from "../AdminDropdown";

const navItems = [
    { label: "Thống kê", path: "/admin" },
    { label: "Người dùng", path: "/admin/UserManagement" },
    { label: "Xác nhận", path: "/admin/MemberConfirmationManagement" },
    { label: "Dịch vụ", path: "/admin/ServiceManagement" },
    { label: "Gói tập", path: "/admin/PackageManagement" },
    { label: "Sản phẩm", path: "/admin/ProductManagement" },
    { label: "Đơn hàng", path: "/admin/OrderManagement" },
    { label: "Kho", path: "/admin/WarehouseManagement" },
    { label: "Phòng", path: "/admin/RoomManagement" },
    { label: "Chatbot", path: "/admin/ChatbotManagement" },
];

const Header = () => {
    const user = useSelector((state) => state.auth.user);
    const location = useLocation();
    const defaultUserImage = "/images/error/user.png";
    const [timestamp] = useState(() => Date.now());

    const getAvatarUrl = () => {
        if (user?.avatarUrl) {
            return `${user.avatarUrl}?t=${user.avatar ? user.avatar.split("_")[2] || timestamp : timestamp}`;
        }
        if (user?.avatar) {
            return `/backend/public/uploads/avatars/${user.avatar}`;
        }
        return defaultUserImage;
    };

    const userImageSrc = getAvatarUrl();
    const adminProfilePath = "/admin";
    const isAdminRouteActive = location.pathname.startsWith(adminProfilePath);

    return (
        <header className="bg-[#181224]/95 backdrop-blur-md sticky top-0 z-50 border-b border-purple-900/40">
            <div className="max-w-7xl mx-auto flex items-center gap-4 px-4 py-3.5">
                {/* Logo THREEYOGA ADMIN */}
                <div className="flex items-center gap-3 shrink-0">
                    <img
                        src="/images/logo/logo.png"
                        alt="THREEYOGA Logo"
                        className="w-11 h-11 object-contain"
                    />

                    <NavLink
                        to="/admin"
                        className="text-xl lg:text-2xl font-black tracking-tight transition-colors"
                    >
                        <span className="text-[#8B5CF6]">THREE</span>
                        <span className="text-[#F59E0B]">YOGA</span>
                        <span className="text-gray-300 text-sm font-bold ml-1.5 uppercase">
                            ADMIN
                        </span>
                    </NavLink>
                </div>

                {/* Menu */}
                <nav className="hidden md:flex flex-1 min-w-0 items-center justify-center gap-3 lg:gap-5 px-3 text-sm lg:text-base font-medium">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.label}
                            to={item.path}
                            end
                            className={({ isActive }) =>
                                `relative whitespace-nowrap py-1 transition-colors duration-200 ${
                                    isActive
                                        ? "text-white font-bold after:absolute after:left-0 after:-bottom-1 after:w-full after:h-[2px] after:bg-[#8B5CF6]"
                                        : "text-gray-300 hover:text-[#F59E0B]"
                                }`
                            }
                        >
                            {item.label}
                        </NavLink>
                    ))}
                </nav>

                {/* User Section */}
                <div className="ml-auto flex items-center gap-2.5 shrink-0">
                    <NavLink
                        to="/"
                        className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-white/10 hover:bg-[#7C3AED] text-purple-200 hover:text-white border border-purple-400/30 transition-all duration-200 whitespace-nowrap"
                        title="Chuyển ra giao diện trang chủ Website"
                    >
                        Xem Website ↗
                    </NavLink>

                    {user ? (
                        <div className="flex items-center gap-3">
                            <NavLink
                                to={adminProfilePath}
                                className={() =>
                                    `flex items-center gap-2 px-3.5 py-1.5 rounded-full shadow-sm transition duration-300 min-w-0 ${
                                        isAdminRouteActive
                                            ? "bg-gradient-to-r from-[#7C3AED] to-[#F59E0B] text-white shadow-md shadow-purple-500/30"
                                            : "bg-white/10 text-gray-200 hover:bg-[#7C3AED] hover:text-white"
                                    }`
                                }
                            >
                                <img
                                    src={userImageSrc}
                                    alt="User avatar"
                                    onError={(e) => {
                                        e.currentTarget.onerror = null;
                                        e.currentTarget.src = defaultUserImage;
                                    }}
                                    className="w-8 h-8 rounded-full object-cover border border-purple-300/50"
                                />
                                <span
                                    className="font-medium max-w-[140px] truncate text-sm"
                                    title={user.username}
                                >
                                    {user.username}
                                </span>
                            </NavLink>

                            <AdminDropdown />
                        </div>
                    ) : (
                        <NavLink to="/login">
                            <LoginButton />
                        </NavLink>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;
