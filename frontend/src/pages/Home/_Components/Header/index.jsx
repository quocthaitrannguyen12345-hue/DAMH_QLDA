import { NavLink, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { useState, useEffect } from "react";

import UserDropdown from "../UserDropdown";
import api from "../../../../API/api";

const PACKAGE_LABEL = { 1: "Khởi đầu", 2: "Cân bằng", 3: "Bứt phá" };

const baseNavItems = [
    { label: "Trang chủ", path: "/" },
    { label: "Giới thiệu", path: "/about" },
    { label: "Lớp học", path: "/class" },
    { label: "Gói hội viên", path: "/service" },
    { label: "Sản phẩm", path: "/product" },
    { label: "Tin tức", path: "/news" },
];

const Header = () => {
    const user = useSelector((state) => state.auth.user);
    const location = useLocation();
    const defaultUserImage = "/images/error/user.png";
    const [timestamp] = useState(() => Date.now());
    const [memberLabel, setMemberLabel] = useState(null);

    useEffect(() => {
        if (!user?.id) return;
        api.get("ServiceController.php", { params: { action: "getUserService", userId: user.id } })
            .then((res) => {
                if (res.data?.success && res.data.service) {
                    setMemberLabel(PACKAGE_LABEL[res.data.service.package_id] ?? null);
                } else {
                    setMemberLabel(null);
                }
            })
            .catch(() => setMemberLabel(null));
    }, [user?.id]);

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
    const profilePath =
        user?.role === "admin"
            ? "/admin"
            : user?.role === "teacher"
              ? "/teacher"
              : "/user";
    const isProfileRouteActive =
        user?.role === "admin"
            ? location.pathname.startsWith("/admin")
            : user?.role === "teacher"
              ? location.pathname.startsWith("/teacher")
              : location.pathname.startsWith("/user");

    // Chỉ hiện mục AI Huấn luyện viên khi đã đăng ký / đăng nhập tài khoản (ẩn hoàn toàn với khách vãng lai)
    const navItems = user
        ? [...baseNavItems, { label: "✦ AI Huấn luyện viên", path: "/ai-coach", highlight: true }]
        : baseNavItems;

    return (
        <header className="bg-[#181224]/95 backdrop-blur-md sticky top-0 z-50 border-b border-purple-900/40">
            <div className="max-w-7xl mx-auto relative flex items-center justify-between px-6 py-3.5">
                {/* Logo THREEYOGA */}
                <NavLink to="/" className="flex items-center gap-3 group">
                    <img
                        src="/images/logo/logo.png"
                        alt="THREEYOGA Logo"
                        className="w-10 h-10 object-contain group-hover:scale-105 transition-transform"
                    />
                    <span className="text-xl md:text-2xl font-black tracking-tight">
                        <span className="text-[#8B5CF6]">THREE</span>
                        <span className="text-[#F59E0B]">YOGA</span>
                    </span>
                </NavLink>

                {/* Navigation Menu */}
                <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
                    {navItems.map((item) => {
                        const isAICoachActive =
                            item.highlight && /^\/user\/[^/]+\/ai\/?$/.test(location.pathname);
                        return (
                            <NavLink
                                key={item.label}
                                to={item.path}
                                className={({ isActive }) =>
                                    item.highlight
                                        ? `px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all duration-200 ${
                                              isActive || isAICoachActive
                                                  ? "bg-gradient-to-r from-[#7C3AED] to-[#F59E0B] text-white shadow-md shadow-purple-500/30"
                                                  : "bg-[#7C3AED]/20 text-[#FCD34D] border border-purple-400/40 hover:bg-[#7C3AED] hover:text-white"
                                          }`
                                        : `relative py-1 transition-colors duration-200 ${
                                              isActive
                                                  ? "text-white font-semibold after:absolute after:left-0 after:-bottom-1 after:w-full after:h-[2px] after:bg-[#8B5CF6] after:rounded-full"
                                                  : "text-gray-300 hover:text-white"
                                          }`
                                }
                            >
                                {item.label}
                            </NavLink>
                        );
                    })}
                </nav>

                {/* Right CTA / User Account */}
                <div className="flex items-center gap-3">
                    {user ? (
                        <div className="flex items-center gap-2.5">
                            {user.role === "admin" && (
                                <NavLink
                                    to="/admin"
                                    className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#7C3AED]/25 hover:bg-[#7C3AED] text-purple-200 hover:text-white border border-purple-400/40 transition-all duration-200 whitespace-nowrap"
                                    title="Quay lại giao diện Quản trị Admin"
                                >
                                    ⚙ Quản trị
                                </NavLink>
                            )}
                            {user.role === "teacher" && (
                                <NavLink
                                    to="/teacher"
                                    className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500/25 hover:bg-emerald-600 text-emerald-200 hover:text-white border border-emerald-400/40 transition-all duration-200 whitespace-nowrap"
                                    title="Mở Cổng Huấn luyện viên (Lịch dạy & Điểm danh)"
                                >
                                    🧘 Cổng HLV
                                </NavLink>
                            )}
                            <NavLink
                                to={profilePath}
                                className={() =>
                                    `flex items-center gap-2 px-3.5 py-1.5 rounded-full text-sm transition duration-300 min-w-0 ${
                                        isProfileRouteActive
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
                                    className="w-7 h-7 rounded-full object-cover border border-purple-300/50"
                                />
                                <span
                                    className="font-medium max-w-[130px] truncate"
                                    title={user.username}
                                >
                                    {user.username}
                                </span>
                                {memberLabel && (
                                    <span className="text-xs font-semibold opacity-90 shrink-0">
                                        ({memberLabel})
                                    </span>
                                )}
                            </NavLink>
                            <UserDropdown />
                        </div>
                    ) : (
                        <NavLink
                            to="/login"
                            className="px-6 py-2.5 rounded-full text-xs md:text-sm font-bold uppercase tracking-wider text-white bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:from-[#6D28D9] hover:to-[#7E22CE] shadow-md shadow-purple-600/30 hover:scale-105 transition-all duration-200"
                        >
                            ĐĂNG NHẬP
                        </NavLink>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;
