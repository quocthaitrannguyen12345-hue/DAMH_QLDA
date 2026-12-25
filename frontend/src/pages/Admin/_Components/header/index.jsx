import { NavLink, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { useState } from "react";

import LoginButton from "../../../../components/LoginButton";
import AdminDropdown from "../AdminDropdown";

const PAGE_TITLES = [
    { path: "/admin/ChatbotManagement", label: "Quản trị Chatbot AI" },
    { path: "/admin/MemberConfirmationManagement", label: "Xác nhận & Điểm danh QR" },
    { path: "/admin/UserManagement", label: "Quản lý Người dùng" },
    { path: "/admin/ServiceManagement", label: "Quản lý Dịch vụ" },
    { path: "/admin/PackageManagement", label: "Quản lý Gói tập" },
    { path: "/admin/ProductManagement", label: "Quản lý Sản phẩm" },
    { path: "/admin/OrderManagement", label: "Quản lý Đơn hàng" },
    { path: "/admin/WarehouseManagement", label: "Quản lý Kho" },
    { path: "/admin/RoomManagement", label: "Quản lý Phòng & Lịch lớp" },
    { path: "/admin/TrainerManagement", label: "Quản lý Huấn luyện viên" },
    { path: "/admin/profile", label: "Hồ sơ Quản trị viên" },
    { path: "/admin/password", label: "Đổi mật khẩu" },
    { path: "/admin", label: "Tổng quan & Thống kê" },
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
    const currentPageTitle =
        PAGE_TITLES.find((item) =>
            item.path === "/admin"
                ? location.pathname === "/admin" || location.pathname === "/admin/"
                : location.pathname.startsWith(item.path)
        )?.label || "Trang quản trị";

    return (
        <header className="bg-[#181224]/95 backdrop-blur-md sticky top-0 z-50 border-b border-purple-900/40 h-[72px] w-full">
            <div className="w-full h-full flex items-center justify-between gap-4 px-5">
                {/* Logo THREEYOGA ADMIN */}
                <div className="flex items-center gap-3 shrink-0">
                    <img
                        src="/images/logo/logo.png"
                        alt="THREEYOGA Logo"
                        className="w-10 h-10 object-contain"
                    />

                    <NavLink
                        to="/admin"
                        className="text-xl font-black tracking-tight transition-colors whitespace-nowrap"
                    >
                        <span className="text-[#8B5CF6]">THREE</span>
                        <span className="text-[#F59E0B]">YOGA</span>
                        <span className="text-gray-300 text-xs font-bold ml-1.5 uppercase tracking-wider">
                            ADMIN
                        </span>
                    </NavLink>
                </div>

                {/* Current Section Label (Menu chính nằm ở Sidebar trái để không bị đè chữ) */}
                <div className="hidden md:flex items-center min-w-0">
                    <span className="px-3.5 py-1.5 rounded-full bg-white/5 border border-purple-400/20 text-purple-100 text-sm font-semibold truncate">
                        {currentPageTitle}
                    </span>
                </div>

                {/* User Section */}
                <div className="flex items-center gap-2.5 shrink-0">
                    <NavLink
                        to="/"
                        className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-white/10 hover:bg-[#7C3AED] text-purple-200 hover:text-white border border-purple-400/30 transition-all duration-200 whitespace-nowrap"
                        title="Chuyển ra giao diện trang chủ Website"
                    >
                        Xem Website ↗
                    </NavLink>

                    {user ? (
                        <div className="flex items-center gap-2.5">
                            <NavLink
                                to={adminProfilePath}
                                className={() =>
                                    `flex items-center gap-2 px-3 py-1.5 rounded-full shadow-sm transition duration-300 min-w-0 whitespace-nowrap ${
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
                                    className="w-7 h-7 rounded-full object-cover border border-purple-300/50 shrink-0"
                                />
                                <span
                                    className="font-medium max-w-[120px] truncate text-sm"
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
