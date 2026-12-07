import { NavLink } from "react-router-dom";

const discoverLinks = [
    { label: "Giới thiệu", path: "/about" },
    { label: "Lớp học", path: "/class" },
    { label: "Gói hội viên", path: "/service" },
    { label: "Sản phẩm", path: "/product" },
    { label: "Tin tức", path: "/news" },
];

const memberLinks = [
    { label: "Đăng nhập / Đăng ký", path: "/login" },
    { label: "Quản lý gói tập", path: "/service" },
    { label: "Câu hỏi thường gặp", path: "/about" },
    { label: "Chat với THREE AI", path: "/user" },
];

export default function Footer() {
    const year = new Date().getFullYear();

    return (
        <footer className="bg-[#181224] text-gray-400 border-t border-purple-900/30">
            <div className="max-w-7xl mx-auto px-6 pt-14 pb-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
                    {/* Col 1: THREEYOGA Brand */}
                    <div>
                        <NavLink to="/" className="inline-flex items-center gap-3 mb-4 group">
                            <img
                                src="/images/logo/logo.png"
                                alt="THREEYOGA Logo"
                                className="w-10 h-10 object-contain group-hover:scale-105 transition-transform"
                            />
                            <span className="text-xl font-black tracking-tight">
                                <span className="text-[#8B5CF6]">THREE</span>
                                <span className="text-[#F59E0B]">YOGA</span>
                            </span>
                        </NavLink>
                        <p className="text-gray-400 text-xs leading-relaxed max-w-xs">
                            Đa dạng lớp tập, linh hoạt gói hội viên. Phòng tập &amp; cộng đồng
                            đồng hành cùng bạn.
                        </p>
                    </div>

                    {/* Col 2: Khám phá */}
                    <div>
                        <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-4">
                            Khám phá
                        </h4>
                        <ul className="space-y-2.5 text-xs">
                            {discoverLinks.map((item, idx) => (
                                <li key={idx}>
                                    <NavLink
                                        to={item.path}
                                        className="text-gray-400 hover:text-[#F59E0B] transition-colors"
                                    >
                                        {item.label}
                                    </NavLink>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Col 3: Hỗ trợ hội viên */}
                    <div>
                        <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-4">
                            Hỗ trợ hội viên
                        </h4>
                        <ul className="space-y-2.5 text-xs">
                            {memberLinks.map((item, idx) => (
                                <li key={idx}>
                                    <NavLink
                                        to={item.path}
                                        className="text-gray-400 hover:text-[#F59E0B] transition-colors"
                                    >
                                        {item.label}
                                    </NavLink>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Col 4: Kết nối THREEYOGA */}
                    <div>
                        <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-4">
                            Kết nối THREEYOGA
                        </h4>
                        <ul className="space-y-2.5 text-xs text-gray-400">
                            <li>hello@threeyoga.vn</li>
                            <li>Hỗ trợ: 06:00 – 21:00</li>
                            <li className="text-gray-300 font-medium">Facebook • Instagram</li>
                        </ul>
                    </div>
                </div>

                {/* Bottom copyright row */}
                <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-gray-500">
                    <p>© {year} THREEYOGA. Bảo lưu mọi quyền.</p>
                    <div className="flex items-center gap-6">
                        <a href="#terms" className="hover:text-gray-300 transition-colors">
                            Điều khoản sử dụng
                        </a>
                        <a href="#privacy" className="hover:text-gray-300 transition-colors">
                            Chính sách bảo mật
                        </a>
                    </div>
                </div>
            </div>
        </footer>
    );
}
