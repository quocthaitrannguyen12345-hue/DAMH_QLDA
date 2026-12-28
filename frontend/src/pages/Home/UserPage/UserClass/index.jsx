import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import api from "../../../../API/api";
import Notification from "../../../../components/Notification";
import { fetchClassesFromDb } from "../../../../utils/classSchedules";

export default function UserClass() {
  const user = useSelector((state) => state.auth.user);
  const [classesList, setClassesList] = useState([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [classesError, setClassesError] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [notification, setNotification] = useState(null);
  const [confirmationModal, setConfirmationModal] = useState({
    open: false,
    roomId: "",
    roomName: "",
    schedule: "",
    time: "",
    code: "",
  });
  const [sessionPicker, setSessionPicker] = useState({
    open: false,
    cls: null,
    selectedScheduleId: null,
    submitting: false,
  });

  const storageKey = `threeyoga_bookings_${user?.id || "guest"}`;

  const [bookedClasses, setBookedClasses] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch {
      // Fallback
    }
    // QW-50: không hiển thị lịch mẫu, chỉ hiển thị lịch thật của hội viên
    return [];
  });

  // QW-94: danh sách lớp lấy từ CSDL (lịch admin xếp ở trang Phòng & Lịch), giống trang Lớp học.
  // Lớp bị ẩn không hiện ở đây; đổi tên HLV hay đổi lịch thì trang này cập nhật theo.
  useEffect(() => {
    fetchClassesFromDb(api).then(({ classes, error }) => {
      setClassesError(error);
      setClassesList(classes);
      setClassesLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    api
      .get("ClassBookingController.php", {
        params: { action: "getMyBookings", userId: user.id },
      })
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.bookings)) {
          const mapped = res.data.bookings.map((b) => ({
            bookingId: Number(b.id),
            id: Number(b.room_id),
            name: b.class_name,
            roomDbName: b.class_name,
            trainer: b.trainer || "HLV THREEYOGA",
            time: b.time_slot || "06:00 – 07:00",
            schedule: b.schedule || "Hàng tuần",
            code: b.booking_code,
          }));
          saveBookings(mapped);
        }
      })
      .catch(() => {
        // Keep localStorage fallback
      });
  }, [user?.id]);

  // QW-50 + QW-52: lấy gói đang dùng (hoặc gói đã hết hạn gần nhất) của hội viên
  const [activeService, setActiveService] = useState(null);
  const [latestService, setLatestService] = useState(null);
  useEffect(() => {
    if (!user?.id) return;
    api
      .get("ServiceController.php", { params: { action: "getUserService", userId: user.id } })
      .then((res) => {
        if (res.data?.success) {
          setActiveService(res.data.service || null);
          setLatestService(res.data.latestService || null);
        }
      })
      .catch(() => {
        // Giữ nguyên nếu không tải được
      });
  }, [user?.id]);

  const saveBookings = (nextList) => {
    setBookedClasses(nextList);
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextList));
    } catch {
      // Ignore
    }
  };

  // Same QR code generator as DACS UserRoom
  const generateMemberCode = (roomId) => {
    const timePart = Date.now().toString().slice(-6);
    const randomPart = Math.floor(1000 + Math.random() * 9000);
    return `MEM-${roomId}-${timePart}-${randomPart}`;
  };

  const isSameSessionRecord = (a, b) => {
    if (a?.bookingId && b?.bookingId) {
      return Number(a.bookingId) === Number(b.bookingId);
    }
    return (
      Number(a?.id) === Number(b?.id) &&
      String(a?.schedule || "").trim() === String(b?.schedule || "").trim() &&
      String(a?.time || "").trim() === String(b?.time || "").trim()
    );
  };

  const openSessionPicker = (cls) => {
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

    setSessionPicker((prev) => ({ ...prev, submitting: true }));

    let code = generateMemberCode(targetRoomId);
    let bookingId = null;
    if (user?.id) {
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
        if (res.data?.success === false) {
          setNotification({
            message:
              res.data.message ||
              "Không thể đăng ký buổi học. Vui lòng kiểm tra gói tập!",
            type: "error",
          });
          setSessionPicker((prev) => ({ ...prev, submitting: false }));
          return;
        }
        if (res.data?.bookingCode) {
          code = res.data.bookingCode;
        }
        if (res.data?.bookingId) {
          bookingId = Number(res.data.bookingId);
        }
        if (res.data?.alreadyRegistered) {
          setNotification({
            message: "Bạn đã đăng ký buổi học này rồi!",
            type: "info",
          });
        } else if (res.data?.success) {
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
        // Fallback to localStorage only if backend is unreachable
      }
    }

    closeSessionPicker();

    const record = {
      bookingId,
      id: targetRoomId,
      name: targetRoomDbName,
      roomDbName: targetRoomDbName,
      trainer: targetTrainer,
      time: targetTime,
      schedule: targetSchedule,
      code,
    };

    const next = [record, ...bookedClasses.filter((b) => !isSameSessionRecord(b, record))];
    saveBookings(next);

    setConfirmationModal({
      open: true,
      roomId: targetRoomId,
      roomName: targetRoomDbName,
      schedule: targetSchedule,
      time: targetTime,
      code,
    });
  };

  const handleShowExistingQr = (booking) => {
    setConfirmationModal({
      open: true,
      roomId: booking.id,
      roomName: booking.roomDbName || booking.name,
      schedule: booking.schedule || "",
      time: booking.time || "",
      code: booking.code || generateMemberCode(booking.id),
    });
  };

  const handleCancelBooking = async (bookingItem) => {
    if (user?.id) {
      try {
        await api.post("ClassBookingController.php", {
          action: "cancel",
          userId: user.id,
          bookingId: bookingItem.bookingId || 0,
          roomId: bookingItem.id,
          schedule: bookingItem.schedule || "",
          timeSlot: bookingItem.time || "",
        });
      } catch {
        // Fallback to localStorage update
      }
    }
    saveBookings(bookedClasses.filter((b) => !isSameSessionRecord(b, bookingItem)));
    setNotification({
      message: "Đã hủy lịch đăng ký buổi học.",
      type: "success",
    });
  };

  const qrValue = confirmationModal.code
    ? `MEMBER_CONFIRM|ROOM_ID=${confirmationModal.roomId || ""}|ROOM=${confirmationModal.roomName}|USER_ID=${user?.id || ""}|USER=${encodeURIComponent(user?.username || "")}|EMAIL=${encodeURIComponent(user?.email || "")}|CODE=${confirmationModal.code}`
    : "";
  const qrImageUrl = qrValue
    ? `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(qrValue)}`
    : "";

  // QW-50: số liệu lấy từ gói thật (getUserService) và lịch đã đặt thật (getMyBookings)
  // QW-49: số buổi lấy từ backend (sessions, remaining_sessions); 999 = không giới hạn
  const packageSessions = Number(activeService?.sessions) || 0;
  const totalSessions = activeService && packageSessions < 999 ? packageSessions : null;
  const remainingSessions =
    totalSessions && activeService?.remaining_sessions != null
      ? Number(activeService.remaining_sessions)
      : null;
  const bookedCount = bookedClasses.length;
  const usedSessions = remainingSessions != null ? Math.max(0, totalSessions - remainingSessions) : 0;
  const progressPercent = totalSessions
    ? Math.min(100, Math.round((usedSessions / totalSessions) * 100))
    : 100;
  const displayService = activeService || latestService;
  const isExpiredService = !activeService && latestService?.status === "expired";
  const expiryText = displayService?.end_date
    ? String(displayService.end_date).slice(0, 10).split("-").reverse().join("/")
    : "-";

  return (
    <div className="space-y-8">
      {/* Modal Chọn Buổi Tập Trong Tuần (QW-140) */}
      {sessionPicker.open && sessionPicker.cls && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-purple-100 overflow-hidden text-gray-900">
            <div className="px-6 py-4 bg-gradient-to-r from-[#4C1D95] to-[#7C3AED] text-white flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold">
                  Chọn buổi tập — {sessionPicker.cls.name}
                </h3>
                <p className="text-xs text-purple-100 mt-0.5">
                  Mỗi buổi học sẽ có một mã QR check-in riêng biệt.
                </p>
              </div>
              <button
                type="button"
                onClick={closeSessionPicker}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-2.5 max-h-[60vh] overflow-y-auto">
              {(sessionPicker.cls.sessions || []).map((session) => {
                const isSelected = sessionPicker.selectedScheduleId === session.scheduleId;
                return (
                  <button
                    key={session.scheduleId}
                    type="button"
                    onClick={() =>
                      setSessionPicker((prev) => ({
                        ...prev,
                        selectedScheduleId: session.scheduleId,
                      }))
                    }
                    className={`w-full text-left p-3.5 rounded-xl border-2 transition cursor-pointer ${
                      isSelected
                        ? "border-[#7C3AED] bg-purple-50/70"
                        : "border-gray-200 hover:border-purple-300 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold">
                        {session.dayOfWeek}
                      </span>
                      <span className="text-sm font-bold text-gray-900">
                        {session.timeLabel}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mt-1.5">
                      {session.trainer} • {session.roomDbName}
                    </p>
                  </button>
                );
              })}
            </div>
            <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={closeSessionPicker}
                className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-100 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={sessionPicker.submitting}
                onClick={() => {
                  const chosen =
                    (sessionPicker.cls.sessions || []).find(
                      (s) => s.scheduleId === sessionPicker.selectedScheduleId,
                    ) || sessionPicker.cls.sessions?.[0];
                  void submitClassRegistration(sessionPicker.cls, chosen);
                }}
                className="px-5 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {sessionPicker.submitting ? "Đang đăng ký..." : "Xác nhận & Lấy QR"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Confirmation Modal (DACS standard) */}
      {confirmationModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-gray-200 overflow-hidden text-gray-900">
            <div className="px-6 py-4 bg-gradient-to-r from-[#6D28D9] to-[#F59E0B] text-white">
              <h3 className="text-lg font-bold">MÃ XÁC NHẬN THÀNH VIÊN &amp; LỚP HỌC</h3>
              <p className="text-sm opacity-90 mt-1">
                Đưa mã QR này cho Admin để quét và xác nhận vào lớp / phòng tập.
              </p>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-sm text-gray-500">Lớp / Phòng đăng ký</p>
                <p className="text-lg font-bold text-gray-900">
                  {confirmationModal.roomName}
                </p>
                {(confirmationModal.schedule || confirmationModal.time) && (
                  <p className="text-xs font-semibold text-[#7C3AED] mt-1">
                    Buổi học: {confirmationModal.schedule} • {confirmationModal.time}
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-1">
                  Mã code: <span className="font-mono font-bold">{confirmationModal.code}</span>
                </p>
              </div>

              {qrImageUrl && (
                <div className="flex justify-center">
                  <img
                    src={qrImageUrl}
                    alt="QR xác nhận thành viên"
                    className="w-56 h-56 rounded-lg border border-gray-200 bg-white p-2"
                  />
                </div>
              )}

              <p className="text-sm text-gray-500 text-center">
                Vui lòng đưa mã QR này cho Admin tại mục Xác nhận thành viên để check-in.
              </p>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    setConfirmationModal({
                      open: false,
                      roomId: "",
                      roomName: "",
                      schedule: "",
                      time: "",
                      code: "",
                    })
                  }
                  className="px-5 py-2 rounded-lg bg-[#7C3AED] text-white font-semibold hover:bg-[#6D28D9] transition cursor-pointer"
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

      {/* 1. Member Package & Schedule Card */}
      <div className="bg-white rounded-3xl border border-purple-100 shadow-xl p-6 md:p-8 text-gray-900">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-extrabold uppercase tracking-widest text-[#7C3AED]">
            HỘI VIÊN THREEYOGA
          </span>
          <span className="text-xs text-emerald-600 font-semibold">
            ● Đang hoạt động
          </span>
        </div>
        <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 mb-5">
          Chào {user?.username || "Minh Anh"}, sẵn sàng tập luyện!
        </h2>

        <div className="rounded-2xl bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] text-white p-6 mb-7 shadow-lg">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-bold text-purple-100 uppercase tracking-wider">
              {displayService ? `Gói ${displayService.package_name}` : "Gói hội viên"}
            </span>
            <span
              className={`px-3 py-0.5 rounded-full text-[11px] font-semibold ${
                isExpiredService ? "bg-rose-500/80 text-white" : "bg-white/20"
              }`}
            >
              {isExpiredService ? "• Đã hết hạn" : activeService ? "• Đang hoạt động" : "• Chưa đăng ký"}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mt-2">
            <div className="text-3xl md:text-4xl font-black">
              {remainingSessions != null ? `${remainingSessions} buổi còn lại` : `${bookedCount} lớp đã đăng ký`}
            </div>
            <div className="w-full sm:w-56">
              <div className="flex justify-between text-xs text-purple-100 mb-1.5">
                <span>
                  {totalSessions ? `Đã tập ${usedSessions} / ${totalSessions} buổi` : "Không giới hạn số buổi"}
                </span>
                <span>{progressPercent}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-purple-950/40 overflow-hidden">
                <div
                  className="h-full bg-[#F59E0B] rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t border-white/15 text-xs text-purple-100">
            <span>Ngày hết hạn: {expiryText}</span>
            <Link
              to="/service"
              className="font-bold text-[#FCD34D] hover:underline"
            >
              Gia hạn / Nâng cấp gói →
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
            LỊCH ĐÃ ĐẶT ({bookedClasses.length})
          </span>
          <a
            href="#register-yoga-classes"
            className="text-xs font-bold text-[#7C3AED] hover:underline"
          >
            Đăng ký lớp mới ↓
          </a>
        </div>

        {bookedClasses.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-gray-500 text-sm">
            Bạn chưa đặt lịch lớp nào. Hãy bấm &ldquo;Đăng ký&rdquo; ở danh sách lớp bên dưới để nhận mã QR!
          </div>
        ) : (
          <div className="space-y-3">
            {bookedClasses.map((item) => (
              <div
                key={item.bookingId || `${item.id}-${item.schedule}-${item.time}-${item.code}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gray-50 border border-gray-100"
              >
                <div>
                  <p className="text-sm md:text-base font-bold text-gray-900">
                    {item.name} - {item.trainer}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {item.schedule} • {item.time}
                  </p>
                  {item.code && (
                    <p className="text-[11px] font-mono text-[#7C3AED] font-semibold mt-0.5">
                      Mã QR: {item.code}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleShowExistingQr(item)}
                    className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] transition cursor-pointer"
                  >
                    Mã QR Check-in
                  </button>
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                    Đã xác nhận
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCancelBooking(item)}
                    className="text-xs text-red-500 hover:text-red-700 font-semibold cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Register Classes list with DACS QR & Expandable Equipments */}
      <div
        id="register-yoga-classes"
        className="bg-white rounded-3xl border border-gray-200 shadow-lg p-6 md:p-8 text-gray-900"
      >
        <p className="text-[#7C3AED] text-xs font-extrabold uppercase tracking-widest mb-1">
          ĐĂNG KÝ LỚP &amp; NHẬN MÃ QR XÁC NHẬN
        </p>
        <h3 className="text-xl font-black text-gray-900 uppercase mb-6">
          DANH SÁCH LỚP HỌC YOGA
        </h3>

        {classesLoading && (
          <p className="text-sm text-gray-500 py-6 text-center">Đang tải danh sách lớp...</p>
        )}
        {!classesLoading && classesError && (
          <p className="text-sm text-red-600 py-6 text-center">{classesError}</p>
        )}
        {!classesLoading && !classesError && classesList.length === 0 && (
          <p className="text-sm text-gray-500 py-6 text-center">
            Hiện chưa có lớp nào đang mở. Vui lòng quay lại sau!
          </p>
        )}

        <div className="space-y-4">
          {classesList.map((cls) => (
            <div
              key={cls.id}
              className="bg-gray-50 border border-gray-200 rounded-2xl overflow-hidden"
            >
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-gray-100/80 transition">
                <div>
                  <div className="flex items-center gap-2.5">
                    <p className="text-gray-900 font-extrabold text-lg">
                      {cls.name}
                    </p>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F3EEFF] text-[#7C3AED] text-xs font-bold">
                      {cls.schedule}
                    </span>
                  </div>
                  <p className="text-gray-600 text-xs mt-1">
                    {cls.trainer} • {cls.time}
                  </p>
                  <p className="text-gray-500 text-xs mt-0.5">
                    Địa chỉ / Phòng: {cls.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openSessionPicker(cls)}
                    className="px-4 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] transition cursor-pointer"
                  >
                    {cls.sessions?.length > 1 ? "Chọn buổi & Lấy QR" : "Đăng ký & Lấy QR"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId((prev) => (prev === cls.id ? null : cls.id))
                    }
                    className="w-9 h-9 rounded-xl bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-sm transition cursor-pointer"
                    title="Xem danh sách dụng cụ"
                  >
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

              {expandedId === cls.id && (
                <div className="border-t border-gray-200 p-5 bg-white">
                  <h4 className="text-gray-900 text-xs font-bold uppercase mb-3">
                    Danh sách dụng cụ trang bị tại lớp
                  </h4>
                  {cls.equipments?.length ? (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="px-3 py-2 text-left text-gray-700 font-semibold">
                            Tên dụng cụ
                          </th>
                          <th className="px-3 py-2 text-center text-gray-700 font-semibold">
                            Số lượng
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {cls.equipments.map((eq, i) => (
                          <tr
                            key={`${cls.id}-${eq.item_id || i}`}
                            className="border-b border-gray-100"
                          >
                            <td className="px-3 py-2.5 text-gray-900">
                              {eq.item_name}
                            </td>
                            <td className="px-3 py-2.5 text-center font-bold text-[#7C3AED]">
                              {eq.quantity}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-xs text-gray-500">
                      Phòng này chưa có dụng cụ.
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}