import { Link, useLocation } from "react-router-dom";

const menuItems = [
	{ key: "dashboard", label: "Thống kê", short: "TK", href: "/admin" },
	{ key: "user", label: "Người dùng", short: "ND", href: "/admin/UserManagement" },
	{ key: "confirm", label: "Xác nhận", short: "XN", href: "/admin/MemberConfirmationManagement" },
	{ key: "service", label: "Dịch vụ", short: "DV", href: "/admin/ServiceManagement" },
	{ key: "package", label: "Gói tập", short: "GT", href: "/admin/PackageManagement" },
	{ key: "product", label: "Sản phẩm", short: "SP", href: "/admin/ProductManagement" },
	{ key: "order", label: "Đơn hàng", short: "ĐH", href: "/admin/OrderManagement" },
	{ key: "warehouse", label: "Kho", short: "KH", href: "/admin/WarehouseManagement" },
	{ key: "room", label: "Phòng & Lịch", short: "PL", href: "/admin/RoomManagement" },
	{ key: "trainer", label: "Huấn luyện viên", short: "HL", href: "/admin/TrainerManagement" },
	{ key: "chatbot", label: "Chatbot AI", short: "AI", href: "/admin/ChatbotManagement" },
];

export default function AdminDashboard({ isCollapsed = false, onToggle }) {
	const location = useLocation();

	return (
		<aside
			className={`h-[calc(100vh-72px)] sticky top-[72px] shrink-0 bg-[#140F1F] border-r border-purple-900/40 text-white transition-all duration-300 ${
				isCollapsed ? "w-20" : "w-64"
			}`}
		>
			<div className="h-full flex flex-col">
				<div className="px-4 py-3 border-b border-purple-900/30 flex items-center justify-between">
					{!isCollapsed && (
						<span className="text-[11px] font-bold uppercase tracking-wider text-purple-300/80 whitespace-nowrap">
							Danh mục quản trị
						</span>
					)}
					<button
						type="button"
						onClick={onToggle}
						className="w-8 h-8 rounded-lg bg-white/10 hover:bg-[#7C3AED] transition-colors flex items-center justify-center text-sm font-bold cursor-pointer shrink-0 ml-auto"
						aria-label={isCollapsed ? "Mở sidebar" : "Thu gọn sidebar"}
						title={isCollapsed ? "Mở rộng menu" : "Thu gọn menu"}
					>
						{isCollapsed ? "›" : "‹"}
					</button>
				</div>

				<nav className="p-3 space-y-1 flex-1 overflow-y-auto">
					{menuItems.map((item) => {
						const isActive =
							item.href === "/admin"
								? location.pathname === "/admin" || location.pathname === "/admin/"
								: location.pathname.startsWith(item.href);

						return (
							<Link
								key={item.key}
								to={item.href}
								title={isCollapsed ? item.label : undefined}
								className={`group flex items-center rounded-xl px-3 py-2.5 transition-all duration-200 ${
									isActive
										? "text-white bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] shadow-md shadow-purple-700/25 font-semibold"
										: "text-gray-300 hover:bg-white/10 hover:text-white"
								}`}
							>
								<span
									className={`w-8 h-8 shrink-0 flex items-center justify-center rounded-lg text-[11px] font-black tracking-tight transition-colors ${
										isActive
											? "bg-white/20 text-[#FCD34D]"
											: "bg-white/10 text-purple-200 group-hover:bg-white/20"
									}`}
								>
									{item.short}
								</span>

								<span
									className={`ml-3 text-sm whitespace-nowrap transition-all duration-300 overflow-hidden ${
										isCollapsed ? "max-w-0 opacity-0 ml-0" : "max-w-[180px] opacity-100"
									}`}
								>
									{item.label}
								</span>
							</Link>
						);
					})}
				</nav>
			</div>
		</aside>
	);
}
