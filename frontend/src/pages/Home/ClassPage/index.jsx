import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate, Link } from "react-router-dom";
import api from "../../../API/api";
import Pagination2 from "../../../components/Pagination2";
import Notification from "../../../components/Notification";
import { DAY_ORDER, fetchClassesFromDb } from "../../../utils/classSchedules";

// Bộ lọc lịch: lớp hiện ra nếu có ít nhất một buổi rơi vào các thứ của bộ lọc
const SCHEDULE_FILTERS = [
  { key: "all", label: "Tất cả lịch", days: null },
  { key: "246", label: "Thứ 2 - 4 - 6", days: ["Thứ 2", "Thứ 4", "Thứ 6"] },
  { key: "357", label: "Thứ 3 - 5 - 7", days: ["Thứ 3", "Thứ 5", "Thứ 7"] },
  { key: "daily", label: "Hàng ngày", days: DAY_ORDER },
];

export default function ClassPage() {
  const user = useSelector((state) => state.auth.user);
  const navigate = useNavigate();

  const [classesList, setClassesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [notification, setNotification] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedScheduleFilter, setSelectedScheduleFilter] = useState("all");
  const [activeService, setActiveService] = useState(null);
  const [latestService, setLatestService] = useState(null);
  const [myBookingsCount, setMyBookingsCount] = useState(0);

  const [confirmationModal, setConfirmationModal] = useState({
    open: false,
    roomId: "",
    roomName: "",
    trainer: "",
    time: "",
    schedule: "",
    code: "",
  });

  // Modal chọn buổi tập cụ thể trong tuần khi bấm "Đăng ký lớp"
  const [sessionPicker, setSessionPicker] = useState({
    open: false,
    cls: null,
    selectedScheduleId: null,
    submitting: false,
  });

  const itemsPerPage = 4;

  // QW-53: lấy lịch lớp đang hiển thị (class_schedules) + thông tin phòng tập (rooms, dụng cụ)
  // QW-94: phần tải và gộp lớp chuyển sang utils/classSchedules.js để dùng chung với trang Lịch đã đặt
  useEffect(() => {
    fetchClassesFromDb(api).then(({ classes, error }) => {
      setLoadError(error);
      setClassesList(classes);
      setLoading(false);
    });
  }, []);

  // Fetch user's active membership package
  useEffect(() => {
    if (!user?.id) {
      setActiveService(null);
      setLatestService(null);
      return;
    }
    api
      .get("ServiceController.php", {
        params: { action: "getUserService", userId: user.id },
      })
      .then((res) => {
        if (res.data?.success) {
          setActiveService(res.data.service || null);
          setLatestService(res.data.latestService || null);
        } else {
          setActiveService(null);
          setLatestService(null);
        }
      })
      .catch(() => {
        setActiveService(null);
        setLatestService(null);
      });

    api
      .get("ClassBookingController.php", {
        params: { action: "getMyBookings", userId: user.id },
      })
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.bookings)) {
          setMyBookingsCount(res.data.bookings.length);
        }
      })
      .catch(() => setMyBookingsCount(0));
  }, [user?.id]);

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  // Same QR code generator format as DACS UserRoom
  const generateMemberCode = (roomId) => {
    const timePart = Date.now().toString().slice(-6);
    const randomPart = Math.floor(1000 + Math.random() * 9000);
    return `MEM-${roomId}-${timePart}-${randomPart}`;
  };

  const openSessionPicker = (cls) => {
    if (!user) {
      setNotification({
        message: "Vui lòng đăng nhập tài khoản hội viên để đăng ký lớp học!",
        type: "error",
      });
      setTimeout(() => navigate("/login"), 1200);
      return;
    }

    const sessions = Array.isArray(cls.sessions) ? cls.sessions : [];
    if (sessions.length <= 1) {
      void submitClassRegistration(cls, sessions[0] || null);
      return;
    }

    setSessionPicker({
      open: true,
      cls,
      selectedScheduleId: sessions[0]?.scheduleId ?? null,
      submitting: false,
    });
  };

  const closeSessionPicker = () => {
    setSessionPicker({
      open: false,
      cls: null,
      selectedScheduleId: null,
      submitting: false,
    });
  };

  const submitClassRegistration = async (cls, chosenSession = null) => {
    const targetRoomId = chosenSession?.roomId || cls.roomId;
    const targetRoomDbName = chosenSession?.roomDbName || cls.roomDbName || cls.name;
    const targetTrainer = chosenSession?.trainer || cls.trainer;
    const targetSchedule = chosenSession?.dayOfWeek || cls.schedule;
    const targetTime = chosenSession?.timeLabel || cls.time;
    const targetDesc = chosenSession?.roomDescription || cls.description;

    setSessionPicker((prev) => ({ ...prev, submitting: true }));

    let code = generateMemberCode(targetRoomId);
    let bookingId = null;
    try {
      const res = await api.post("ClassBookingController.php", {
        action: "register",
        userId: user.id,
        roomId: targetRoomId,
        className: targetRoomDbName,
        trainer: targetTrainer,
        schedule: targetSchedule,
        timeSlot: targetTime,
        bookingCode: code,
      });

      if (res.data?.bookingCode) {
        code = res.data.bookingCode;
      }
      if (res.data?.bookingId) {
        bookingId = Number(res.data.bookingId);
      }

      if (res.data?.success === false) {
        setNotification({
          message:
            res.data.message ||
            "Không thể đăng ký buổi học. Vui lòng kiểm tra gói tập của bạn!",
          type: "error",
        });
        setSessionPicker((prev) => ({ ...prev, submitting: false }));
        return;
      }

      if (res.data?.alreadyRegistered) {
        setNotification({
          message: "Bạn đã đăng ký buổi học này rồi! Đang mở mã QR của bạn.",
          type: "info",
        });
      } else if (res.data?.success) {
        setMyBookingsCount((prev) => prev + 1);
        setNotification({
          message: res.data.message || "Đăng ký buổi học thành công!",
          type: "success",
        });
      }
    } catch (err) {
      if (err.response) {
        setNotification({
          message:
            err.response.data?.message ||
            "Gói hội viên đã hết hạn hoặc chưa kích hoạt — không thể đăng ký buổi học!",
          type: "error",
        });
        setSessionPicker((prev) => ({ ...prev, submitting: false }));
        return;
      }
      // Fallback to localStorage only if backend is completely unreachable
    }

    closeSessionPicker();

    // QW-140: Lưu bookingId kèm (room_id, schedule, time) để đăng ký nhiều buổi cùng phòng không ghi đè mã QR cũ
    const bookingRecord = {
      bookingId,
      id: targetRoomId,
      name: cls.name,
      roomDbName: targetRoomDbName,
      trainer: targetTrainer,
      time: targetTime,
      schedule: targetSchedule,
      description: targetDesc,
      code,
      bookedAt: new Date().toISOString(),
    };

    // Save to localStorage so UserClass (/user/:username/class) shows booked classes & QR
    try {
      const storageKey = `threeyoga_bookings_${user.id}`;
      const existing = JSON.parse(localStorage.getItem(storageKey) || "[]");
      const isSameSession = (item) =>
        (bookingId && item.bookingId && Number(item.bookingId) === Number(bookingId)) ||
        (Number(item.id) === Number(targetRoomId) &&
          String(item.schedule || "").trim() === String(targetSchedule || "").trim() &&
          String(item.time || "").trim() === String(targetTime || "").trim());
      const updated = [
        bookingRecord,
        ...existing.filter((item) => !isSameSession(item)),
      ];
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {
      // Ignore storage error
    }

    setConfirmationModal({
      open: true,
      roomId: targetRoomId,
      roomName: targetRoomDbName,
      trainer: targetTrainer,
      time: targetTime,
      schedule: targetSchedule,
      code,
    });
  };

  const closeConfirmationModal = () => {
    setConfirmationModal({
      open: false,
      roomId: "",
      roomName: "",
      trainer: "",
      time: "",
      schedule: "",
      code: "",
    });
  };

  // Exact DACS QR Payload so Admin MemberConfirmationManagement camera scanner works seamlessly
  const qrValue = confirmationModal.code
    ? `MEMBER_CONFIRM|ROOM_ID=${confirmationModal.roomId || ""}|ROOM=${confirmationModal.roomName}|USER_ID=${user?.id || ""}|USER=${encodeURIComponent(user?.username || "")}|EMAIL=${encodeURIComponent(user?.email || "")}|CODE=${confirmationModal.code}`
    : "";
  const qrImageUrl = qrValue
    ? `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(qrValue)}`
    : "";

  const filteredClasses = classesList.filter((cls) => {
    const keyword = searchTerm.trim().toLowerCase();
    const matchKeyword =
      !keyword ||
      (cls.name || "").toLowerCase().includes(keyword) ||
      (cls.trainer || "").toLowerCase().includes(keyword) ||
      (cls.description || "").toLowerCase().includes(keyword);

    const filterDays = SCHEDULE_FILTERS.find(
      (f) => f.key === selectedScheduleFilter,
    )?.days;
    const matchSchedule =
      !filterDays ||
      (selectedScheduleFilter === "daily"
        ? DAY_ORDER.every((d) => (cls.days || []).includes(d))
        : (cls.days || []).some((d) => filterDays.includes(d)));

    return matchKeyword && matchSchedule;
  });

  const totalPages = Math.ceil(filteredClasses.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentClasses = filteredClasses.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
    setExpandedId(null);
  }, [searchTerm, selectedScheduleFilter]);

  return (
    <div className="min-h-screen bg-[#FAF8FF] pb-20">
      {/* Modal Chọn Buổi Tập Trong Tuần */}
      {sessionPicker.open && sessionPicker.cls && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-purple-100 overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-r from-[#1E162B] via-[#4C1D95] to-[#7C3AED] text-white flex items-center justify-between gap-3">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 text-[#FCD34D] text-[10px] font-extrabold uppercase tracking-wider mb-1">
                  {sessionPicker.cls.level} • {sessionPicker.cls.sessionCount} buổi/tuần
                </span>
                <h3 className="text-lg font-black">
                  Chọn buổi tập — {sessionPicker.cls.name}
                </h3>
                <p className="text-xs text-purple-200 mt-0.5">
                  Chọn khung giờ &amp; thứ phù hợp nhất với lịch của bạn trong tuần.
                </p>
              </div>
              <button
                type="button"
                onClick={closeSessionPicker}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-xs font-bold cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
              {(sessionPicker.cls.sessions || []).map((s) => {
                const isSelected =
                  Number(sessionPicker.selectedScheduleId) === Number(s.scheduleId);
                return (
                  <button
                    key={s.scheduleId}
                    type="button"
                    onClick={() =>
                      setSessionPicker((prev) => ({
                        ...prev,
                        selectedScheduleId: s.scheduleId,
                      }))
                    }
                    className={`w-full text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected
                        ? "border-[#7C3AED] bg-[#F5F3FF] shadow-sm"
                        : "border-gray-200 bg-white hover:border-purple-300 hover:bg-[#FAF8FF]"
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED] text-white text-xs font-extrabold">
                          {s.dayOfWeek}
                        </span>
                        <span className="text-sm font-black text-gray-900">
                          {s.shortTime}
                        </span>
                        <span className="text-[11px] font-semibold text-gray-500">
                          • 60 phút
                        </span>
                      </div>
                      <p className="text-xs text-gray-700 font-semibold">
                        🧘 {s.trainer} • 🏠 {s.roomName}
                      </p>
                      <p className="text-[11px] text-gray-500 truncate">
                        📍 {s.roomDescription}
                      </p>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-1 ${
                        isSelected
                          ? "border-[#7C3AED] bg-[#7C3AED]"
                          : "border-gray-300 bg-white"
                      }`}
                    >
                      {isSelected && (
                        <span className="w-2 h-2 rounded-full bg-white" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="px-5 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={closeSessionPicker}
                className="px-4 py-2.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={sessionPicker.submitting || !sessionPicker.selectedScheduleId}
                onClick={() => {
                  const chosen = (sessionPicker.cls.sessions || []).find(
                    (x) =>
                      Number(x.scheduleId) ===
                      Number(sessionPicker.selectedScheduleId)
                  );
                  void submitClassRegistration(sessionPicker.cls, chosen || null);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs font-extrabold shadow-md shadow-purple-500/25 transition cursor-pointer"
              >
                {sessionPicker.submitting
                  ? "Đang đăng ký..."
                  : "Xác nhận đăng ký buổi này →"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Confirmation Modal (DACS standard) */}
      {confirmationModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-purple-100 overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#F59E0B] text-white">
              <h3 className="text-lg font-black uppercase tracking-wide">
                MÃ QR XÁC NHẬN ĐĂNG KÝ LỚP HỌC
              </h3>
              <p className="text-xs text-purple-100 mt-1">
                Đưa mã QR này cho Admin tại quầy để quét và xác nhận vào lớp / phòng tập.
              </p>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-[#F6F3FF] rounded-2xl p-4 border border-purple-100 space-y-1">
                <p className="text-xs font-bold text-[#7C3AED] uppercase">
                  Thông tin lớp đăng ký
                </p>
                <p className="text-lg font-extrabold text-gray-900">
                  {confirmationModal.roomName}
                </p>
                <p className="text-xs text-gray-600">
                  {confirmationModal.trainer} • {confirmationModal.time} (
                  {confirmationModal.schedule})
                </p>
                <p className="text-xs text-gray-500 pt-1">
                  Mã xác nhận:{" "}
                  <span className="font-mono font-bold text-gray-800">
                    {confirmationModal.code}
                  </span>
                </p>
              </div>

              {qrImageUrl && (
                <div className="flex justify-center">
                  <img
                    src={qrImageUrl}
                    alt="QR xác nhận thành viên"
                    className="w-56 h-56 rounded-2xl border border-purple-200 bg-white p-3 shadow-sm"
                  />
                </div>
              )}

              <p className="text-xs text-gray-500 text-center">
                Lớp học đã được lưu vào mục{" "}
                <Link
                  to="/user"
                  className="text-[#7C3AED] font-bold hover:underline"
                >
                  Lịch đã đặt của tài khoản hội viên
                </Link>
                .
              </p>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    closeConfirmationModal();
                    navigate("/user");
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#F3EEFF] text-[#6D28D9] font-bold text-xs hover:bg-purple-100 transition cursor-pointer"
                >
                  Xem lịch của tôi
                </button>
                <button
                  type="button"
                  onClick={closeConfirmationModal}
                  className="px-5 py-2.5 rounded-xl bg-[#7C3AED] text-white font-bold text-xs hover:bg-[#6D28D9] transition cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}

      {/* Hero Header */}
      <section className="bg-gradient-to-b from-[#1E162B] to-[#2E1C44] text-white py-14 px-6">
        <div className="max-w-7xl mx-auto text-center">
          <span className="inline-block px-4 py-1 rounded-full bg-white/10 text-[#F59E0B] text-xs font-extrabold uppercase tracking-widest mb-3">
            TẬP THEO PHONG CÁCH BẠN
          </span>
          <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight">
            LỚP HỌC &amp; PHÒNG TẬP{" "}
            <span className="text-[#8B5CF6]">THREE</span>
            <span className="text-[#F59E0B]">YOGA</span>
          </h1>
          <p className="text-purple-200 text-sm md:text-base max-w-2xl mx-auto mt-3">
            Đa dạng phong cách Yoga cùng HLV chuyên nghiệp. Chọn lớp phù hợp, xem
            trang thiết bị phòng tập và nhận mã QR xác nhận tham gia lớp ngay lập tức.
          </p>

          {user && (
            <div className="mt-6 inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-white/10 border border-white/15 text-xs">
              <span>
                Hội viên: <strong className="text-white">{user.username}</strong>
              </span>
              <span>•</span>
              {user.role === "admin" || user.role === "teacher" ? (
                <span className="text-sky-300 font-bold">
                  ✓ Tài khoản Quản trị / HLV — Toàn quyền đăng ký lớp học
                </span>
              ) : activeService ? (
                <span className="text-emerald-300 font-bold">
                  ✓ Đang kích hoạt gói {activeService.package_name} (Hạn: {activeService.end_date})
                </span>
              ) : latestService && latestService.status === "expired" ? (
                <Link
                  to="/service"
                  className="text-rose-300 font-bold hover:underline"
                >
                  ⚠️ Gói {latestService.package_name} đã hết hạn ({latestService.end_date}) — Gia hạn ngay để đặt lớp →
                </Link>
              ) : myBookingsCount === 0 ? (
                <span className="text-emerald-300 font-bold">
                  🎁 Bạn có 1 buổi học thử miễn phí — Chọn lớp để trải nghiệm ngay!
                </span>
              ) : (
                <Link
                  to="/service"
                  className="text-[#F59E0B] font-bold hover:underline"
                >
                  Đã dùng 1 buổi học thử — Đăng ký gói hội viên để đặt thêm lớp →
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 pt-10">
        {/* Search and Filter Bar */}
        <div className="bg-white rounded-2xl shadow-sm border border-purple-100 p-4 md:p-5 mb-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="w-full md:w-1/2">
            <input
              type="text"
              placeholder="Tìm kiếm theo tên lớp Yoga, HLV hoặc địa chỉ phòng tập..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#7C3AED] bg-gray-50/70"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
            {SCHEDULE_FILTERS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSelectedScheduleFilter(tab.key)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedScheduleFilter === tab.key
                    ? "bg-[#7C3AED] text-white shadow-md shadow-purple-500/20"
                    : "bg-[#F3EEFF] text-[#6D28D9] hover:bg-purple-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Classes List */}
        {loading ? (
          <div className="py-16 text-center text-gray-500">
            Đang tải danh sách lớp học và phòng tập...
          </div>
        ) : loadError ? (
          <div className="py-16 text-center bg-white rounded-3xl border border-rose-100 text-rose-500">
            {loadError}
          </div>
        ) : classesList.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-3xl border border-gray-100 text-gray-500">
            Hiện chưa có lớp học nào đang mở. Vui lòng quay lại sau.
          </div>
        ) : currentClasses.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-3xl border border-gray-100 text-gray-500">
            Không tìm thấy lớp học hoặc phòng tập phù hợp với từ khóa.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {currentClasses.map((cls) => (
              <div
                key={cls.id}
                className="bg-white rounded-3xl border border-purple-100/80 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col"
              >
                <div className="flex flex-col sm:flex-row">
                  {/* Image */}
                  <div className="sm:w-48 h-48 sm:h-auto overflow-hidden bg-purple-50 shrink-0 relative">
                    <img
                      src={cls.image}
                      alt={cls.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#181224]/80 backdrop-blur-sm text-white text-[11px] font-bold">
                      {cls.level}
                    </span>
                  </div>

                  {/* Info */}
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xl font-black text-gray-900">
                          {cls.name}
                        </h3>
                        <span className="px-3 py-1 rounded-full bg-[#F3EEFF] text-[#7C3AED] text-xs font-extrabold whitespace-nowrap">
                          {cls.sessionCount ? `${cls.sessionCount} buổi/tuần • ` : ""}
                          {cls.schedule}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1 mb-3">
                        {cls.tagline}
                      </p>

                      <div className="space-y-1.5 text-xs text-gray-600">
                        <p>
                          <strong className="text-gray-800">Huấn luyện viên:</strong>{" "}
                          {cls.trainer}
                        </p>
                        <p>
                          <strong className="text-gray-800">Khung giờ:</strong>{" "}
                          {cls.time}
                        </p>
                        <p>
                          <strong className="text-gray-800">Phòng tập:</strong>{" "}
                          {cls.description}
                        </p>
                      </div>
                    </div>

                    {/* Action buttons (DACS style: Đăng ký + Expandable Equipment list) */}
                    <div className="flex items-center gap-2.5 mt-5 pt-4 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => openSessionPicker(cls)}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-md shadow-purple-500/20 transition-all cursor-pointer"
                      >
                        {cls.sessions?.length > 1
                          ? `Chọn buổi & Đăng ký (${cls.sessions.length} ca) →`
                          : "Đăng ký lớp →"}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleExpand(cls.id)}
                        className="px-3.5 py-2.5 rounded-xl bg-[#F3EEFF] hover:bg-purple-100 text-[#6D28D9] text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                        title="Xem danh sách dụng cụ trong phòng tập"
                      >
                        <span>Dụng cụ</span>
                        <span
                          className={`inline-block transition-transform ${
                            expandedId === cls.id ? "rotate-180" : ""
                          }`}
                        >
                          ▼
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Equipment Table from DACS UserRoom */}
                {expandedId === cls.id && (
                  <div className="border-t border-purple-100 p-5 bg-[#FAF8FF]">
                    <h4 className="text-gray-900 text-xs font-extrabold uppercase tracking-wider mb-3">
                      Danh sách dụng cụ &amp; thiết bị hỗ trợ tại lớp
                    </h4>
                    {cls.equipments?.length ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-purple-200 text-gray-600">
                              <th className="py-2 px-3 text-left font-bold">
                                Tên dụng cụ
                              </th>
                              <th className="py-2 px-3 text-center font-bold">
                                Số lượng trang bị
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {cls.equipments.map((eq, i) => (
                              <tr
                                key={`${cls.id}-${eq.item_id || i}`}
                                className="border-b border-purple-100/60"
                              >
                                <td className="py-2.5 px-3 text-gray-800 font-medium">
                                  {eq.item_name}
                                </td>
                                <td className="py-2.5 px-3 text-center font-extrabold text-[#7C3AED]">
                                  {eq.quantity}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-xs text-gray-500">
                        Phòng tập đã trang bị sẵn thảm tập tiêu chuẩn.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-8">
            <Pagination2
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={(page) => {
                setCurrentPage(page);
                setExpandedId(null);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

