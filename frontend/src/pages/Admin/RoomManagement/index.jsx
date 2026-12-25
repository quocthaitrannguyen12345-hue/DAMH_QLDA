import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../../API/api";
import Notification from "../../../components/Notification";
import Pagination2 from "../../../components/Pagination2";

const ITEMS_PER_PAGE = 5;
const DAYS_OF_WEEK = [
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
  "Chủ nhật",
];
const DAY_SHORT = {
  "Thứ 2": "T2",
  "Thứ 3": "T3",
  "Thứ 4": "T4",
  "Thứ 5": "T5",
  "Thứ 6": "T6",
  "Thứ 7": "T7",
  "Chủ nhật": "CN",
};
// QW-53: chọn nhanh nhiều thứ khi xếp lịch
const DAY_PRESETS = [
  { label: "2 - 4 - 6", days: ["Thứ 2", "Thứ 4", "Thứ 6"] },
  { label: "3 - 5 - 7", days: ["Thứ 3", "Thứ 5", "Thứ 7"] },
  { label: "Cả tuần", days: DAYS_OF_WEEK },
];

// QW-53: ô nhập giờ kiểu 24 giờ, gõ tay từng phần giờ và phút (HH:MM).
// Không dùng <input type="time"> vì trình duyệt tiếng Việt hiển thị SA/CH
// và dễ lưu nhầm 18:00 thành 06:00.
const pad2 = (n) => String(n).padStart(2, "0");
const clampNum = (text, max) => {
  const n = parseInt(text, 10);
  if (Number.isNaN(n)) return 0;
  return Math.min(Math.max(n, 0), max);
};

function TimeInput({ value, onChange, label }) {
  const [hh = "06", mm = "00"] = (value || "06:00").split(":");
  // Chữ đang gõ dở (vd "1" khi định gõ "18"); null = hiển thị giá trị đã lưu
  // Lưu cả trong ref để các phím gõ nhanh liên tiếp luôn đọc đúng giá trị mới nhất
  const [draftH, setDraftHState] = useState(null);
  const [draftM, setDraftMState] = useState(null);
  const draftHRef = useRef(null);
  const draftMRef = useRef(null);
  const setDraftH = (v) => {
    draftHRef.current = v;
    setDraftHState(v);
  };
  const setDraftM = (v) => {
    draftMRef.current = v;
    setDraftMState(v);
  };
  const minuteRef = useRef(null);

  const commitHour = (text) => {
    setDraftH(null);
    onChange(`${pad2(clampNum(text, 23))}:${mm}`);
  };
  const commitMinute = (text) => {
    setDraftM(null);
    onChange(`${hh}:${pad2(clampNum(text, 59))}`);
  };

  // Gõ số: ô vừa được chọn thì bắt đầu lại từ đầu (gõ "18" -> 18), không phụ thuộc vị trí con trỏ.
  // Gõ đủ 2 số, hoặc 1 số không thể là chữ số đầu (giờ > 2, phút > 5) thì lưu luôn.
  const typeHour = (text) => {
    if (text.length === 2 || (text.length === 1 && Number(text) > 2)) {
      commitHour(text);
      minuteRef.current?.focus(); // giờ xong thì nhảy sang ô phút
    } else {
      setDraftH(text);
    }
  };
  const typeMinute = (text) => {
    if (text.length === 2 || (text.length === 1 && Number(text) > 5)) {
      commitMinute(text);
    } else {
      setDraftM(text);
    }
  };

  // Xử lý phím cho một ô (giờ hoặc phút); chỉ chạy khi gõ phím, không chạy lúc render
  const handleSegmentKey = (e, draftRef, setDraft, typeFn, bump) => {
    if (/^\d$/.test(e.key)) {
      e.preventDefault();
      typeFn(((draftRef.current ?? "") + e.key).slice(-2));
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      setDraft("");
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      // Mũi tên lên / xuống để tăng / giảm
      e.preventDefault();
      bump(e.key === "ArrowUp" ? 1 : -1);
    }
  };
  const handleHourKey = (e) =>
    handleSegmentKey(e, draftHRef, setDraftH, typeHour, (step) =>
      onChange(`${pad2((Number(hh) + step + 24) % 24)}:${mm}`),
    );
  const handleMinuteKey = (e) =>
    handleSegmentKey(e, draftMRef, setDraftM, typeMinute, (step) =>
      onChange(`${hh}:${pad2((Number(mm) + step + 60) % 60)}`),
    );

  // Dự phòng cho bàn phím ảo (điện thoại) không gửi phím số qua onKeyDown
  const handleHourChange = (e) =>
    typeHour(e.target.value.replace(/\D/g, "").slice(-2));
  const handleMinuteChange = (e) =>
    typeMinute(e.target.value.replace(/\D/g, "").slice(-2));

  const finishHour = () => {
    if (draftHRef.current) commitHour(draftHRef.current);
    else setDraftH(null);
  };
  const finishMinute = () => {
    if (draftMRef.current) commitMinute(draftMRef.current);
    else setDraftM(null);
  };

  const segmentClass =
    "bg-transparent text-center text-white text-sm font-semibold tabular-nums rounded focus:outline-none focus:bg-yellow-500 focus:text-gray-900";
  // Ghi đè padding/viền mặc định của CSS Flowbite cho ô input, để luôn thấy đủ 2 chữ số
  const segmentStyle = {
    width: "2.75rem",
    padding: "0.25rem 0",
    border: "none",
    boxShadow: "none",
  };

  return (
    <div className="w-full flex items-center gap-0.5 px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 focus-within:ring-2 focus-within:ring-yellow-500">
      <input
        type="text"
        inputMode="numeric"
        aria-label={`${label} - giờ (0-23)`}
        value={draftH ?? hh}
        onFocus={() => setDraftH(null)}
        onChange={handleHourChange}
        onKeyDown={handleHourKey}
        onBlur={finishHour}
        maxLength={2}
        className={segmentClass}
        style={segmentStyle}
      />
      <span className="text-gray-300 font-bold">:</span>
      <input
        ref={minuteRef}
        type="text"
        inputMode="numeric"
        aria-label={`${label} - phút (0-59)`}
        value={draftM ?? mm}
        onFocus={() => setDraftM(null)}
        onChange={handleMinuteChange}
        onKeyDown={handleMinuteKey}
        onBlur={finishMinute}
        maxLength={2}
        className={segmentClass}
        style={segmentStyle}
      />
      <span className="ml-auto text-[11px] text-gray-400">24 giờ</span>
    </div>
  );
}

export default function RoomManagement() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [search, setSearch] = useState("");
  const [expandedRooms, setExpandedRooms] = useState({});
  const [currentPage, setCurrentPage] = useState(1);

  // QW-54: State quản lý xếp lịch lớp học
  const [schedules, setSchedules] = useState([]);
  const [editingScheduleId, setEditingScheduleId] = useState(null);
  const [scheduleError, setScheduleError] = useState("");
  const [submittingSchedule, setSubmittingSchedule] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    className: "",
    roomId: "",
    trainerName: "",
    daysOfWeek: ["Thứ 2"],
    startTime: "06:00",
    endTime: "07:00",
  });

  // Thêm mới: chọn được nhiều thứ. Đang sửa một buổi: chỉ chọn 1 thứ.
  const toggleScheduleDay = (day) => {
    setScheduleForm((prev) => {
      if (editingScheduleId) return { ...prev, daysOfWeek: [day] };
      const has = prev.daysOfWeek.includes(day);
      const next = has
        ? prev.daysOfWeek.filter((d) => d !== day)
        : [...prev.daysOfWeek, day];
      return {
        ...prev,
        daysOfWeek: DAYS_OF_WEEK.filter((d) => next.includes(d)),
      };
    });
  };

  // QW-55: danh sách HLV (tài khoản role = teacher) cho ô chọn HLV
  const [trainers, setTrainers] = useState([]);
  useEffect(() => {
    api
      .get("UserController.php", {
        params: { action: "getTrainers" },
        headers: {
          Authorization: `Bearer ${localStorage.getItem("authToken") || "temp-token"}`,
        },
      })
      .then((res) => {
        if (res.data?.success) setTrainers(res.data.trainers || []);
      })
      .catch(() => {
        // Không tải được thì vẫn cho gõ tay tên HLV
      });
  }, []);
  const trainerNames = trainers.map((t) => t.display_name);

  const fetchSchedules = async () => {
    try {
      const token = localStorage.getItem("authToken") || "temp-token";
      const res = await api.get("ClassScheduleController.php", {
        // includeHidden: lấy cả lớp đang ẩn để admin bật lại được (QW-53)
        params: { action: "getAll", includeHidden: 1 },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) {
        setSchedules(res.data.schedules || []);
      }
    } catch {
      // Bỏ qua nếu chưa có dữ liệu lịch
    }
  };

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const token = localStorage.getItem("authToken") || "temp-token";
        const response = await api.get("RoomController.php", {
          params: { action: "getAll" },
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.data.success) {
          const loadedRooms = response.data.rooms || [];
          setRooms(loadedRooms);
          if (loadedRooms.length > 0) {
            setScheduleForm((prev) => ({
              ...prev,
              roomId: prev.roomId || String(loadedRooms[0].id),
            }));
          }
        } else {
          setNotification({
            message: response.data.message || "Lỗi khi lấy danh sách phòng",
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

    fetchRooms();
    fetchSchedules();
  }, []);

  const handleDelete = async (roomId, roomName) => {
    if (
      !window.confirm(`Bạn có chắc chắn muốn xóa phòng "${roomName}" không?`)
    ) {
      return;
    }

    try {
      const token = localStorage.getItem("authToken") || "temp-token";
      const response = await api.post(
        "RoomController.php",
        {
          action: "delete",
          roomId,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (response.data.success) {
        setRooms((prev) => prev.filter((room) => room.id !== roomId));
        setNotification({
          message: response.data.message || "Xóa phòng thành công",
          type: "success",
        });
      } else {
        setNotification({
          message: response.data.message || "Lỗi khi xóa phòng",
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

  const resetScheduleForm = () => {
    setEditingScheduleId(null);
    setScheduleError("");
    setScheduleForm({
      className: "",
      roomId: rooms[0] ? String(rooms[0].id) : "",
      trainerName: "",
      daysOfWeek: ["Thứ 2"],
      startTime: "06:00",
      endTime: "07:00",
    });
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    setScheduleError("");
    if (scheduleForm.daysOfWeek.length === 0) {
      setScheduleError("Vui lòng chọn ít nhất một thứ trong tuần!");
      return;
    }
    setSubmittingSchedule(true);

    try {
      const token = localStorage.getItem("authToken") || "temp-token";
      const baseFields = {
        className: scheduleForm.className,
        roomId: Number(scheduleForm.roomId),
        trainerName: scheduleForm.trainerName,
        startTime: scheduleForm.startTime,
        endTime: scheduleForm.endTime,
      };
      const payload = editingScheduleId
        ? {
            action: "update",
            id: editingScheduleId,
            ...baseFields,
            dayOfWeek: scheduleForm.daysOfWeek[0],
          }
        : {
            action: "createMany",
            ...baseFields,
            daysOfWeek: scheduleForm.daysOfWeek,
          };

      const res = await api.post("ClassScheduleController.php", payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.data?.success) {
        setNotification({
          message: res.data.message || "Lưu lịch lớp học thành công!",
          type: "success",
        });
        resetScheduleForm();
        await fetchSchedules();
      } else {
        const msg = res.data?.message || "Không thể lưu lịch lớp học";
        setScheduleError(msg);
        setNotification({ message: msg, type: "error" });
      }
    } catch (error) {
      const msg = error.response?.data?.message || "Lỗi khi lưu lịch lớp học";
      setScheduleError(msg);
      setNotification({ message: msg, type: "error" });
    } finally {
      setSubmittingSchedule(false);
    }
  };

  const handleEditSchedule = (item) => {
    setEditingScheduleId(item.id);
    setScheduleError("");
    setScheduleForm({
      className: item.class_name,
      roomId: String(item.room_id),
      trainerName: item.trainer_name,
      daysOfWeek: [item.day_of_week],
      startTime: item.start_time,
      endTime: item.end_time,
    });
  };

  const handleDeleteSchedule = async (id, className) => {
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn xóa lịch lớp "${className}" không?`,
      )
    ) {
      return;
    }
    try {
      const token = localStorage.getItem("authToken") || "temp-token";
      const res = await api.post(
        "ClassScheduleController.php",
        { action: "delete", id },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.data?.success) {
        setNotification({
          message: res.data.message || "Đã xóa lịch lớp học",
          type: "success",
        });
        if (editingScheduleId === id) resetScheduleForm();
        await fetchSchedules();
      }
    } catch (error) {
      setNotification({
        message: error.response?.data?.message || "Lỗi khi xóa lịch",
        type: "error",
      });
    }
  };

  // QW-53: ẩn / hiện lớp trên trang Lớp học của hội viên (không xóa dữ liệu)
  const handleToggleScheduleStatus = async (item) => {
    const willHide = item.status === "active";
    try {
      const token = localStorage.getItem("authToken") || "temp-token";
      const res = await api.post(
        "ClassScheduleController.php",
        {
          action: "setStatus",
          id: item.id,
          status: willHide ? "cancelled" : "active",
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.data?.success) {
        setNotification({
          message:
            res.data.message ||
            (willHide ? "Đã ẩn lớp học" : "Đã hiện lớp học"),
          type: "success",
        });
        await fetchSchedules();
      } else {
        setNotification({
          message: res.data?.message || "Không thể đổi trạng thái lớp học",
          type: "error",
        });
      }
    } catch (error) {
      setNotification({
        message:
          error.response?.data?.message || "Lỗi khi đổi trạng thái lớp học",
        type: "error",
      });
    }
  };

  const toggleRoom = (roomId) => {
    setExpandedRooms((prev) => ({ ...prev, [roomId]: !prev[roomId] }));
  };

  const getItemImageUrl = (avatar) => {
    if (!avatar) return "/images/error/product.png";
    return avatar.startsWith("http") ? avatar : `/uploads/warehouse/${avatar}`;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (room) =>
        room.name?.toLowerCase().includes(q) || String(room.id).includes(q),
    );
  }, [rooms, search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const currentItems = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="text-white text-xl flex items-center gap-3">
          <svg
            className="animate-spin h-6 w-6 text-yellow-500"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v8z"
            />
          </svg>
          Đang tải dữ liệu...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      <div className="p-6">
        {notification && (
          <Notification
            message={notification.message}
            type={notification.type}
            onClose={() => setNotification(null)}
          />
        )}

        <h1 className="text-4xl font-bold text-white mb-1">
          <span className="text-red-500">QUẢN LÝ</span>
          <span className="text-yellow-500 ml-2">PHÒNG TẬP</span>
        </h1>
        <p className="text-sm text-gray-400 mb-6">
          Quản lý danh sách phòng tập, phân bổ dụng cụ và thông tin chi tiết
          từng phòng.
        </p>

        <div className="mb-5 bg-gray-800 rounded-xl border border-gray-700 p-4">
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-end">
            <div className="flex-1 min-w-0">
              <label className="block text-sm font-semibold text-gray-300 mb-1">
                Tìm kiếm theo tên hoặc ID phòng
              </label>
              <input
                type="text"
                placeholder="Nhập tên phòng hoặc ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full px-4 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              onClick={() => navigate("/admin/RoomManagement/dashboard/add")}
              className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-semibold transition whitespace-nowrap shadow"
            >
              + Thêm phòng
            </button>
          </div>
        </div>

        <p className="text-sm text-gray-400 mb-3">
          Hiển thị <strong>{filtered.length}</strong> / {rooms.length} bản ghi
        </p>

        {filtered.length === 0 ? (
          <div className="text-center text-gray-400 py-16 bg-gray-800 rounded-xl border border-gray-700">
            <p>Không có dữ liệu phù hợp.</p>
          </div>
        ) : (
          <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-gray-700 border-b border-gray-600">
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">
                    ID
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">
                    Tên phòng
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">
                    Tổng dụng cụ
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">
                    Danh sách dụng cụ
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentItems.map((room, idx) => (
                  <Fragment key={room.id}>
                    <tr
                      key={room.id}
                      className="border-b border-gray-700 hover:bg-gray-750 transition-colors"
                    >
                      <td className="px-5 py-3 text-gray-300">
                        {(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                      </td>
                      <td className="px-5 py-3 font-medium text-gray-200">
                        {room.name}
                      </td>
                      <td className="px-5 py-3 text-gray-300">
                        {room.equipment_quantity_total || 0}
                      </td>
                      <td className="px-5 py-3">
                        <button
                          onClick={() => toggleRoom(room.id)}
                          className="px-3 py-1.5 rounded-lg bg-slate-600 hover:bg-slate-700 text-white text-xs font-semibold transition"
                        >
                          {expandedRooms[room.id]
                            ? "Ẩn danh sách"
                            : `Xem dụng cụ (${room.equipments?.length || 0})`}
                        </button>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              navigate(
                                `/admin/RoomManagement/dashboard/detail/${room.id}`,
                              )
                            }
                            className="px-3 py-1.5 rounded-md bg-blue-600 text-white hover:bg-blue-700 transition text-xs"
                          >
                            Chi tiết
                          </button>
                          <button
                            onClick={() =>
                              navigate(
                                `/admin/RoomManagement/dashboard/edit/${room.id}`,
                              )
                            }
                            className="px-3 py-1.5 rounded-md bg-amber-500 text-white hover:bg-amber-600 transition text-xs"
                          >
                            Sửa
                          </button>
                          <button
                            onClick={() => handleDelete(room.id, room.name)}
                            className="px-3 py-1.5 rounded-md bg-red-600 text-white hover:bg-red-700 transition text-xs"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expandedRooms[room.id] && (
                      <tr className="border-b border-gray-700 bg-gray-900/30">
                        <td colSpan={5} className="px-5 py-4">
                          {room.equipments?.length ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {room.equipments.map((equipment) => (
                                <div
                                  key={`${room.id}-${equipment.item_id}`}
                                  className="flex items-center gap-3 rounded-lg border border-gray-700 bg-gray-800 px-4 py-3"
                                >
                                  <img
                                    src={getItemImageUrl(equipment.item_avatar)}
                                    alt={equipment.item_name}
                                    className="w-10 h-10 object-cover rounded"
                                    onError={(e) => {
                                      e.target.src =
                                        "/images/error/product.png";
                                    }}
                                  />
                                  <div className="flex-1 min-w-0">
                                    <p className="font-medium text-gray-200 truncate">
                                      {equipment.item_name}
                                    </p>
                                    <p className="text-xs text-gray-400">
                                      Số lượng: {equipment.quantity}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-sm text-gray-400">
                              Phòng này chưa có dụng cụ nào.
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-gray-700">
                <Pagination2
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                />
              </div>
            )}
          </div>
        )}

        {/* QW-54: Xếp lịch lớp học & Cảnh báo trùng phòng / huấn luyện viên */}
        <div className="mt-10 pt-8 border-t border-gray-700">
          <h2 className="text-2xl font-bold text-white mb-1">
            <span className="text-red-500">XẾP LỊCH</span>
            <span className="text-yellow-500 ml-2">LỚP HỌC YOGA</span>
          </h2>
          <p className="text-sm text-gray-400 mb-5">
            Phân bổ phòng tập, huấn luyện viên và khung giờ. Hệ thống tự động
            chặn và cảnh báo nếu trùng phòng hoặc trùng huấn luyện viên.
          </p>

          <form
            onSubmit={handleSaveSchedule}
            className="mb-6 bg-gray-800 rounded-xl border border-gray-700 p-5 space-y-4"
          >
            {scheduleError && (
              <div className="p-3.5 rounded-lg bg-red-900/50 border border-red-500 text-red-200 text-sm font-medium">
                ⚠️ {scheduleError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Tên lớp học *
                </label>
                <input
                  type="text"
                  placeholder="VD: Hatha Yoga sáng"
                  value={scheduleForm.className}
                  onChange={(e) =>
                    setScheduleForm({
                      ...scheduleForm,
                      className: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Phòng tập *
                </label>
                <select
                  value={scheduleForm.roomId}
                  onChange={(e) =>
                    setScheduleForm({ ...scheduleForm, roomId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
                  required
                >
                  <option value="">-- Chọn phòng tập --</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Huấn luyện viên *
                </label>
                {trainerNames.length > 0 ? (
                  <select
                    value={scheduleForm.trainerName}
                    onChange={(e) =>
                      setScheduleForm({
                        ...scheduleForm,
                        trainerName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    required
                  >
                    <option value="">-- Chọn huấn luyện viên --</option>
                    {trainerNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                    {/* Lịch cũ có HLV không còn trong danh sách: vẫn giữ tên để sửa */}
                    {scheduleForm.trainerName &&
                      !trainerNames.includes(scheduleForm.trainerName) && (
                        <option value={scheduleForm.trainerName}>
                          {scheduleForm.trainerName} (không còn là HLV)
                        </option>
                      )}
                  </select>
                ) : (
                  <>
                    <input
                      type="text"
                      placeholder="VD: HLV Linh Nguyễn"
                      value={scheduleForm.trainerName}
                      onChange={(e) =>
                        setScheduleForm({
                          ...scheduleForm,
                          trainerName: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      required
                    />
                    <p className="mt-1 text-[11px] text-gray-400">
                      Chưa có HLV nào. Thêm HLV ở trang “Huấn luyện viên” để chọn
                      từ danh sách.
                    </p>
                  </>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Thứ trong tuần *{" "}
                  <span className="font-normal text-gray-400">
                    {editingScheduleId
                      ? "(đang sửa 1 buổi: chọn 1 thứ)"
                      : "(chọn được nhiều thứ)"}
                  </span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS_OF_WEEK.map((d) => {
                    const selected = scheduleForm.daysOfWeek.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        title={d}
                        aria-pressed={selected}
                        onClick={() => toggleScheduleDay(d)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                          selected
                            ? "bg-yellow-500 border-yellow-500 text-gray-900"
                            : "bg-gray-700 border-gray-600 text-gray-300 hover:border-yellow-500"
                        }`}
                      >
                        {DAY_SHORT[d]}
                      </button>
                    );
                  })}
                </div>
                {!editingScheduleId && (
                  <div className="flex flex-wrap gap-2 mt-1.5 text-[11px]">
                    <span className="text-gray-400">Chọn nhanh:</span>
                    {DAY_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() =>
                          setScheduleForm((prev) => ({
                            ...prev,
                            daysOfWeek: [...p.days],
                          }))
                        }
                        className="text-yellow-400 hover:underline"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Giờ bắt đầu *
                </label>
                <TimeInput
                  label="Giờ bắt đầu"
                  value={scheduleForm.startTime}
                  onChange={(v) =>
                    setScheduleForm((prev) => ({ ...prev, startTime: v }))
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Giờ kết thúc *
                </label>
                <TimeInput
                  label="Giờ kết thúc"
                  value={scheduleForm.endTime}
                  onChange={(v) =>
                    setScheduleForm((prev) => ({ ...prev, endTime: v }))
                  }
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={submittingSchedule}
                className="px-5 py-2 rounded-lg bg-yellow-500 hover:bg-yellow-600 text-gray-900 text-sm font-bold transition disabled:opacity-50"
              >
                {submittingSchedule
                  ? "Đang kiểm tra..."
                  : editingScheduleId
                    ? "Cập nhật lịch lớp"
                    : "+ Lưu lịch lớp"}
              </button>
              {editingScheduleId && (
                <button
                  type="button"
                  onClick={resetScheduleForm}
                  className="px-4 py-2 rounded-lg bg-gray-600 hover:bg-gray-500 text-white text-sm font-semibold transition"
                >
                  Hủy sửa
                </button>
              )}
            </div>
          </form>

          <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-gray-700 border-b border-gray-600">
                  <th className="px-5 py-3 text-gray-300 font-semibold">
                    Tên lớp
                  </th>
                  <th className="px-5 py-3 text-gray-300 font-semibold">
                    Phòng tập
                  </th>
                  <th className="px-5 py-3 text-gray-300 font-semibold">
                    Huấn luyện viên
                  </th>
                  <th className="px-5 py-3 text-gray-300 font-semibold">
                    Lịch học
                  </th>
                  <th className="px-5 py-3 text-gray-300 font-semibold">
                    Trạng thái
                  </th>
                  <th className="px-5 py-3 text-gray-300 font-semibold">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {schedules.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-8 text-center text-gray-400"
                    >
                      Chưa có lịch lớp học nào được xếp.
                    </td>
                  </tr>
                ) : (
                  schedules.map((item) => (
                    <tr
                      key={item.id}
                      className={`border-b border-gray-700 hover:bg-gray-750 ${
                        item.status === "active" ? "" : "opacity-60"
                      }`}
                    >
                      <td className="px-5 py-3 font-semibold text-white">
                        {item.class_name}
                      </td>
                      <td className="px-5 py-3 text-gray-300">
                        {item.room_name || `Phòng #${item.room_id}`}
                      </td>
                      <td className="px-5 py-3 text-gray-300">
                        {item.trainer_name}
                      </td>
                      <td className="px-5 py-3 text-yellow-400 font-medium">
                        {item.day_of_week} • {item.start_time} - {item.end_time}
                      </td>
                      <td className="px-5 py-3">
                        {item.status === "active" ? (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-semibold">
                            Đang hiển thị
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-gray-600/40 text-gray-300 text-xs font-semibold">
                            Đang ẩn
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditSchedule(item)}
                            className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white text-xs"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleScheduleStatus(item)}
                            className={`px-3 py-1 rounded text-white text-xs ${
                              item.status === "active"
                                ? "bg-gray-600 hover:bg-gray-500"
                                : "bg-emerald-600 hover:bg-emerald-700"
                            }`}
                            title={
                              item.status === "active"
                                ? "Ẩn lớp khỏi trang Lớp học của hội viên"
                                : "Hiện lại lớp trên trang Lớp học"
                            }
                          >
                            {item.status === "active" ? "Ẩn" : "Hiện"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteSchedule(item.id, item.class_name)
                            }
                            className="px-3 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-xs"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
