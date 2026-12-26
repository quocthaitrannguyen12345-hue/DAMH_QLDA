import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import api from "../../../API/api";
import Notification from "../../../components/Notification";

const DAYS_FILTER = [
  "Tất cả",
  "Hôm nay",
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
  "Chủ nhật",
];

export default function TeacherPage() {
  const user = useSelector((state) => state.auth.user);

  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [activeTab, setActiveTab] = useState("schedule"); // 'schedule' | 'roster' | 'history'
  const [scheduleScope, setScheduleScope] = useState("mine"); // 'mine' | 'all'
  const [dayFilter, setDayFilter] = useState("Tất cả");
  const [roomFilter, setRoomFilter] = useState("all");
  const [rosterSearch, setRosterSearch] = useState("");
  const [checkingBookingId, setCheckingBookingId] = useState(null);

  const [dashboard, setDashboard] = useState({
    todayLabel: "Thứ 2",
    teacher: null,
    stats: {
      myClassesCount: 0,
      allClassesCount: 0,
      todayClassesCount: 0,
      totalStudentsBooked: 0,
      checkedInCount: 0,
    },
    mySchedules: [],
    allSchedules: [],
    roster: [],
    recentConfirmations: [],
  });

  const notify = (message, type = "success") =>
    setNotification({ message, type });

  const loadDashboard = useCallback(async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const res = await api.get("TeacherPortalController.php", {
        params: { action: "dashboard", teacherId: user.id },
      });
      if (res.data?.success) {
        const next = {
          todayLabel: res.data.todayLabel || "Thứ 2",
          teacher: res.data.teacher || null,
          stats: res.data.stats || {},
          mySchedules: res.data.mySchedules || [],
          allSchedules: res.data.allSchedules || [],
          roster: res.data.roster || [],
          recentConfirmations: res.data.recentConfirmations || [],
        };
        setDashboard(next);
        // Nếu HLV chưa có ca gán đích danh nào thì mặc định mở chế độ xem toàn trung tâm để dễ theo dõi
        if (next.mySchedules.length === 0 && next.allSchedules.length > 0) {
          setScheduleScope("all");
        }
      } else {
        notify(
          res.data?.message || "Không tải được dữ liệu Cổng Huấn luyện viên",
          "error"
        );
      }
    } catch (err) {
      notify(
        err.response?.data?.message || "Lỗi kết nối máy chủ",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const displayedSchedules = useMemo(() => {
    const source =
      scheduleScope === "mine" ? dashboard.mySchedules : dashboard.allSchedules;
    return source.filter((s) => {
      if (dayFilter === "Tất cả") return true;
      if (dayFilter === "Hôm nay") {
        return (
          (s.day_of_week || "").toLowerCase() ===
          (dashboard.todayLabel || "").toLowerCase()
        );
      }
      return (
        (s.day_of_week || "").toLowerCase() === dayFilter.toLowerCase()
      );
    });
  }, [
    dashboard.allSchedules,
    dashboard.mySchedules,
    dashboard.todayLabel,
    dayFilter,
    scheduleScope,
  ]);

  const uniqueRooms = useMemo(() => {
    const map = new Map();
    dashboard.roster.forEach((r) => {
      if (r.room_id && !map.has(String(r.room_id))) {
        map.set(String(r.room_id), r.room_name || r.class_name || `Phòng #${r.room_id}`);
      }
    });
    dashboard.allSchedules.forEach((s) => {
      if (s.room_id && !map.has(String(s.room_id))) {
        map.set(String(s.room_id), s.room_name || `Phòng #${s.room_id}`);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [dashboard.allSchedules, dashboard.roster]);

  const filteredRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    return dashboard.roster.filter((item) => {
      if (roomFilter !== "all" && String(item.room_id) !== String(roomFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        (item.full_name || "").toLowerCase().includes(q) ||
        (item.username || "").toLowerCase().includes(q) ||
        (item.email || "").toLowerCase().includes(q) ||
        (item.class_name || "").toLowerCase().includes(q) ||
        (item.booking_code || "").toLowerCase().includes(q)
      );
    });
  }, [dashboard.roster, roomFilter, rosterSearch]);

  const handleCheckIn = async (booking) => {
    if (!user?.id || checkingBookingId) return;
    setCheckingBookingId(booking.id);
    try {
      const res = await api.post("TeacherPortalController.php", {
        action: "checkInStudent",
        teacherId: user.id,
        bookingId: booking.id,
      });
      if (res.data?.success) {
        notify(res.data.message || "Điểm danh thành công!");
        await loadDashboard();
      } else {
        notify(res.data?.message || "Không thể điểm danh học viên", "error");
      }
    } catch (err) {
      notify(
        err.response?.data?.message || "Lỗi khi điểm danh học viên",
        "error"
      );
    } finally {
      setCheckingBookingId(null);
    }
  };

  const openRosterForRoom = (roomId) => {
    setRoomFilter(String(roomId));
    setActiveTab("roster");
  };

  return (
    <div className="min-h-screen bg-[#FAF8FF] pb-20">
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}

      {/* Hero Header */}
      <section className="bg-gradient-to-br from-[#1E162B] via-[#2B1B46] to-[#1A1328] text-white py-10 px-6 border-b border-purple-900/40">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-extrabold uppercase tracking-wider mb-3">
                <span>🧘 Cổng Huấn luyện viên THREEYOGA</span>
                <span>•</span>
                <span>Hôm nay: {dashboard.todayLabel}</span>
              </div>
              <h1 className="text-2xl md:text-4xl font-black tracking-tight">
                Xin chào,{" "}
                <span className="text-[#F59E0B]">
                  {dashboard.teacher?.full_name || user?.full_name || user?.username}
                </span>
              </h1>
              <p className="text-sm text-purple-200 mt-1.5">
                Theo dõi lịch giảng dạy hàng tuần, danh sách học viên đăng ký lớp và điểm danh trực tiếp tại phòng tập.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/class"
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 text-xs font-bold border border-white/15 transition"
              >
                Xem trang Lớp học ↗
              </Link>
              <button
                type="button"
                onClick={() => void loadDashboard()}
                className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-extrabold shadow-md shadow-purple-700/30 transition cursor-pointer"
              >
                ↻ Làm mới dữ liệu
              </button>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-7">
            <div className="p-4 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs">
              <p className="text-xs font-bold text-purple-200 uppercase">
                Ca dạy được phân công
              </p>
              <p className="text-3xl font-black text-white mt-1">
                {dashboard.stats.myClassesCount || 0}
                <span className="text-xs font-semibold text-purple-300 ml-2">
                  / {dashboard.stats.allClassesCount || 0} ca toàn trung tâm
                </span>
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/30 backdrop-blur-xs">
              <p className="text-xs font-bold text-amber-200 uppercase">
                Lớp có lịch hôm nay ({dashboard.todayLabel})
              </p>
              <p className="text-3xl font-black text-[#FCD34D] mt-1">
                {dashboard.stats.todayClassesCount || 0}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-sky-500/15 border border-sky-400/30 backdrop-blur-xs">
              <p className="text-xs font-bold text-sky-200 uppercase">
                Học viên đã đăng ký
              </p>
              <p className="text-3xl font-black text-sky-200 mt-1">
                {dashboard.stats.totalStudentsBooked || 0}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 backdrop-blur-xs">
              <p className="text-xs font-bold text-emerald-200 uppercase">
                Đã điểm danh vào lớp
              </p>
              <p className="text-3xl font-black text-emerald-300 mt-1">
                {dashboard.stats.checkedInCount || 0}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 pt-8 space-y-6">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-purple-200/80 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("schedule")}
            className={`px-4 py-2.5 rounded-xl text-sm font-extrabold transition cursor-pointer ${
              activeTab === "schedule"
                ? "bg-[#7C3AED] text-white shadow-sm"
                : "bg-white text-gray-700 border border-purple-100 hover:bg-purple-50"
            }`}
          >
            📅 Lịch giảng dạy ({dashboard.allSchedules.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("roster")}
            className={`px-4 py-2.5 rounded-xl text-sm font-extrabold transition cursor-pointer ${
              activeTab === "roster"
                ? "bg-[#7C3AED] text-white shadow-sm"
                : "bg-white text-gray-700 border border-purple-100 hover:bg-purple-50"
            }`}
          >
            👥 Danh sách học viên &amp; Điểm danh ({dashboard.roster.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`px-4 py-2.5 rounded-xl text-sm font-extrabold transition cursor-pointer ${
              activeTab === "history"
                ? "bg-[#7C3AED] text-white shadow-sm"
                : "bg-white text-gray-700 border border-purple-100 hover:bg-purple-50"
            }`}
          >
            📋 Lịch sử điểm danh ({dashboard.recentConfirmations.length})
          </button>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-purple-100 p-12 text-center text-gray-500 font-semibold">
            Đang tải dữ liệu lịch giảng dạy...
          </div>
        ) : null}

        {/* TAB 1: LỊCH GIẢNG DẠY */}
        {!loading && activeTab === "schedule" && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-purple-100 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScheduleScope("mine")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    scheduleScope === "mine"
                      ? "bg-[#1E162B] text-[#FCD34D]"
                      : "bg-purple-50 text-[#5B21B6] hover:bg-purple-100"
                  }`}
                >
                  Lớp tôi phụ trách ({dashboard.mySchedules.length})
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleScope("all")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    scheduleScope === "all"
                      ? "bg-[#1E162B] text-[#FCD34D]"
                      : "bg-purple-50 text-[#5B21B6] hover:bg-purple-100"
                  }`}
                >
                  Tất cả lớp trung tâm ({dashboard.allSchedules.length})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {DAYS_FILTER.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setDayFilter(day)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      dayFilter === day
                        ? "bg-[#7C3AED] text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-purple-100 hover:text-[#6D28D9]"
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            {displayedSchedules.length === 0 ? (
              <div className="bg-white rounded-2xl border border-purple-100 p-10 text-center space-y-2">
                <p className="text-base font-bold text-gray-800">
                  Chưa có ca dạy nào khớp bộ lọc hiện tại
                </p>
                <p className="text-sm text-gray-500">
                  {scheduleScope === "mine"
                    ? "Admin chưa gán buổi dạy đích danh cho tài khoản của bạn, hoặc bạn có thể chuyển sang xem 'Tất cả lớp trung tâm'."
                    : "Hãy chọn 'Tất cả' để xem đầy đủ lịch trong tuần."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {displayedSchedules.map((sch) => {
                  const isToday =
                    (sch.day_of_week || "").toLowerCase() ===
                    (dashboard.todayLabel || "").toLowerCase();
                  return (
                    <div
                      key={sch.id}
                      className={`bg-white rounded-2xl border p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4 ${
                        isToday
                          ? "border-amber-400 ring-1 ring-amber-300/60"
                          : "border-purple-100"
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-[#6D28D9] text-xs font-extrabold">
                                {sch.day_of_week}
                              </span>
                              {isToday && (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold">
                                  ★ Hôm nay
                                </span>
                              )}
                              {sch.is_mine && (
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-extrabold">
                                  Lớp của tôi
                                </span>
                              )}
                            </div>
                            <h3 className="text-lg font-black text-gray-900 mt-2">
                              {sch.class_name}
                            </h3>
                          </div>
                          <span className="px-3 py-1 rounded-xl bg-[#1E162B] text-[#FCD34D] text-xs font-black shrink-0">
                            {sch.start_time} – {sch.end_time}
                          </span>
                        </div>

                        <div className="text-sm text-gray-600 space-y-1">
                          <p>
                            <strong className="text-gray-800">HLV phụ trách:</strong>{" "}
                            {sch.trainer_name}
                          </p>
                          <p>
                            <strong className="text-gray-800">Phòng tập:</strong>{" "}
                            {sch.room_name || `Phòng #${sch.room_id}`}
                          </p>
                          {sch.room_description && (
                            <p className="text-xs text-gray-500">
                              📍 {sch.room_description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-purple-50 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#6D28D9]">
                          👥 {sch.registered_count || 0} học viên đăng ký phòng này
                        </span>
                        <button
                          type="button"
                          onClick={() => openRosterForRoom(sch.room_id)}
                          className="px-3 py-1.5 rounded-xl bg-[#F3EEFF] hover:bg-[#7C3AED] text-[#6D28D9] hover:text-white text-xs font-extrabold transition cursor-pointer"
                        >
                          Xem học viên →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: DANH SÁCH HỌC VIÊN & ĐIỂM DANH */}
        {!loading && activeTab === "roster" && (
          <div className="bg-white rounded-2xl border border-purple-100 shadow-xs p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <input
                type="text"
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                placeholder="Tìm theo tên học viên, email, tên lớp hoặc mã đăng ký MEM-..."
                className="w-full md:w-96 px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#7C3AED]"
              />
              <div className="flex items-center gap-2">
                <select
                  value={roomFilter}
                  onChange={(e) => setRoomFilter(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 bg-gray-50 focus:outline-none focus:border-[#7C3AED]"
                >
                  <option value="all">Tất cả phòng tập</option>
                  {uniqueRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                {roomFilter !== "all" && (
                  <button
                    type="button"
                    onClick={() => setRoomFilter("all")}
                    className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700 cursor-pointer"
                  >
                    Bỏ lọc
                  </button>
                )}
              </div>
            </div>

            {filteredRoster.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                Chưa có học viên nào đăng ký trong danh sách này.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-purple-50/70 border-b border-purple-100 text-xs uppercase text-[#5B21B6]">
                      <th className="py-3 px-3">Học viên</th>
                      <th className="py-3 px-3">Lớp &amp; Lịch học</th>
                      <th className="py-3 px-3">Mã đăng ký</th>
                      <th className="py-3 px-3">Gói hội viên</th>
                      <th className="py-3 px-3">Trạng thái</th>
                      <th className="py-3 px-3 text-right">Điểm danh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredRoster.map((item) => (
                      <tr key={item.id} className="hover:bg-purple-50/30">
                        <td className="py-3 px-3">
                          <p className="font-bold text-gray-900">
                            {item.full_name || item.username || `User #${item.user_id}`}
                          </p>
                          <p className="text-xs text-gray-500">{item.email}</p>
                          {item.phone && (
                            <p className="text-xs text-gray-400">{item.phone}</p>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-gray-900">
                            {item.class_name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {item.schedule} {item.time_slot ? `• ${item.time_slot}` : ""}
                          </p>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs font-bold text-[#6D28D9]">
                          {item.booking_code}
                        </td>
                        <td className="py-3 px-3 text-xs">
                          {item.package_name ? (
                            <div>
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full font-bold ${
                                  item.service_status === "active"
                                    ? "bg-emerald-100 text-emerald-700"
                                    : "bg-rose-100 text-rose-700"
                                }`}
                              >
                                {item.package_name}
                              </span>
                              <p className="text-gray-500 mt-0.5">
                                Còn {item.remaining_sessions ?? 0} buổi • Hạn{" "}
                                {item.service_end_date}
                              </p>
                            </div>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                              Học thử / Chưa mua gói
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {item.checked_in ? (
                            <div>
                              <span className="inline-block px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                                ✓ Đã điểm danh
                              </span>
                              <p className="text-[11px] text-gray-400 mt-0.5">
                                {item.confirmed_at}
                              </p>
                            </div>
                          ) : (
                            <span className="inline-block px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                              ⏳ Chờ điểm danh
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          {item.checked_in ? (
                            <span className="text-xs font-bold text-gray-400">
                              Hoàn tất
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={checkingBookingId === item.id}
                              onClick={() => void handleCheckIn(item)}
                              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap"
                            >
                              {checkingBookingId === item.id
                                ? "Đang xử lý..."
                                : "✓ Điểm danh (-1 buổi)"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: LỊCH SỬ ĐIỂM DANH */}
        {!loading && activeTab === "history" && (
          <div className="bg-white rounded-2xl border border-purple-100 shadow-xs p-5">
            {dashboard.recentConfirmations.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">
                Chưa có lượt điểm danh nào được ghi nhận.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-purple-50/70 border-b border-purple-100 text-xs uppercase text-[#5B21B6]">
                      <th className="py-3 px-3">Thời gian</th>
                      <th className="py-3 px-3">Hội viên</th>
                      <th className="py-3 px-3">Lớp / Phòng tập</th>
                      <th className="py-3 px-3">Mã xác nhận QR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {dashboard.recentConfirmations.map((c) => (
                      <tr key={c.id} className="hover:bg-purple-50/20">
                        <td className="py-3 px-3 text-xs text-gray-600">
                          {c.confirmed_at}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-gray-900">
                            {c.full_name || c.username}
                          </p>
                          <p className="text-xs text-gray-500">{c.email}</p>
                        </td>
                        <td className="py-3 px-3 font-medium text-gray-800">
                          {c.room_name}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs font-bold text-[#6D28D9]">
                          {c.confirmation_code}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
