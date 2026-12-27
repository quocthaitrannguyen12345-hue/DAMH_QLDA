// QW-53: danh sách lớp lấy từ CSDL (bảng class_schedules do admin xếp lịch).
// Bảng dưới đây chỉ là gợi ý hình ảnh, cấp độ và mô tả ngắn cho các lớp quen thuộc;
// tên lớp, HLV, thứ, giờ và phòng tập đều lấy từ CSDL.
export const CLASS_STYLE_PRESETS = [
  {
    key: "hatha",
    displayName: "Hatha Yoga",
    keywords: ["hatha"],
    tagline: "Nền tảng vững, dáng dẻo dai — phù hợp người mới bắt đầu",
    level: "Cơ bản",
    image: "/images/classes/hatha-yoga.webp",
  },
  {
    key: "vinyasa",
    displayName: "Vinyasa Yoga",
    keywords: ["vinyasa"],
    tagline: "Kết nối chuyển động & hơi thở — đốt calo, săn chắc vóc dáng",
    level: "Trung cấp",
    image: "/images/classes/vinyasa-yoga.webp",
  },
  {
    key: "aerial",
    displayName: "Yoga bay",
    keywords: ["bay", "aerial"],
    tagline: "Thử thách mới cùng võng lụa Aerial — giải phóng cột sống",
    level: "Nâng cao",
    image: "/images/classes/yoga-bay.webp",
  },
  {
    key: "yin",
    displayName: "Yin Yoga",
    keywords: ["yin"],
    tagline: "Phục hồi sâu, thư giãn thân tâm — giảm đau mỏi vai gáy",
    level: "Mọi cấp độ",
    image: "/images/classes/yin-yoga.webp",
  },
];

const DEFAULT_CLASS_IMAGES = CLASS_STYLE_PRESETS.map((p) => p.image);

export const DAY_ORDER = [
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
  "Chủ nhật",
];

const findPreset = (className) => {
  const name = (className || "").toLowerCase();
  return CLASS_STYLE_PRESETS.find((p) =>
    p.keywords.some((k) => name.includes(k)),
  );
};

// ["Thứ 2", "Thứ 4", "Thứ 6"] -> "Thứ 2 - 4 - 6"; đủ 7 ngày -> "Hàng ngày"
export const formatDays = (days) => {
  const sorted = [...new Set(days)].sort(
    (x, y) => DAY_ORDER.indexOf(x) - DAY_ORDER.indexOf(y),
  );
  if (sorted.length === DAY_ORDER.length) return "Hàng ngày";
  const weekdays = sorted
    .filter((d) => d.startsWith("Thứ "))
    .map((d) => d.replace("Thứ ", ""));
  const parts = [];
  if (weekdays.length) parts.push(`Thứ ${weekdays.join(" - ")}`);
  if (sorted.includes("Chủ nhật")) parts.push("Chủ nhật");
  return parts.join(" - ");
};

const durationMinutes = (start, end) => {
  const toMin = (t) => {
    const [h, m] = (t || "0:0").split(":").map(Number);
    return h * 60 + m;
  };
  return Math.max(0, toMin(end) - toMin(start));
};

// Gộp tất cả các ca cùng 1 kiểu lớp học thành ĐÚNG 1 THẺ bộ môn duy nhất;
// giữ danh sách chi tiết `sessions` để hội viên chọn đúng buổi tập trong tuần khi bấm Đăng ký.
export const buildClassesFromSchedules = (schedules, rooms) => {
  const roomById = new Map(rooms.map((r) => [Number(r.id), r]));
  const groups = new Map();

  schedules.forEach((sc) => {
    const preset = findPreset(sc.class_name);
    const groupKey = preset
      ? `style:${preset.key}`
      : `name:${(sc.class_name || "").trim().toLowerCase()}`;

    const room = roomById.get(Number(sc.room_id));
    const roomName = sc.room_name || room?.name || `Phòng #${sc.room_id}`;
    const roomDescription =
      room?.description || sc.room_description || roomName || "Trung tâm THREEYOGA";
    const mins = durationMinutes(sc.start_time, sc.end_time);

    const sessionItem = {
      scheduleId: Number(sc.id),
      className: sc.class_name,
      dayOfWeek: sc.day_of_week,
      startTime: sc.start_time,
      endTime: sc.end_time,
      timeLabel: `${sc.start_time} – ${sc.end_time} • ${mins} phút`,
      shortTime: `${sc.start_time} – ${sc.end_time}`,
      trainer: sc.trainer_name || "HLV THREEYOGA",
      roomId: Number(sc.room_id),
      roomName,
      roomDescription,
      roomDbName: roomName ? `${sc.class_name} (${roomName})` : sc.class_name,
    };

    if (!groups.has(groupKey)) {
      groups.set(groupKey, {
        preset,
        displayName: preset?.displayName || sc.class_name,
        first: sc,
        room,
        sessions: [],
      });
    }
    groups.get(groupKey).sessions.push(sessionItem);
  });

  return [...groups.values()].map(({ preset, displayName, first, room, sessions }, idx) => {
    const sortedSessions = [...sessions].sort((a, b) => {
      const dayDiff = DAY_ORDER.indexOf(a.dayOfWeek) - DAY_ORDER.indexOf(b.dayOfWeek);
      if (dayDiff !== 0) return dayDiff;
      return (a.startTime || "").localeCompare(b.startTime || "");
    });

    const days = [...new Set(sortedSessions.map((s) => s.dayOfWeek))];
    const trainers = [...new Set(sortedSessions.map((s) => s.trainer).filter(Boolean))];
    const uniqueTimes = [...new Set(sortedSessions.map((s) => s.shortTime))];
    const primaryRoom = room || roomById.get(Number(sortedSessions[0]?.roomId));
    const roomName = sortedSessions[0]?.roomName || primaryRoom?.name || "";

    return {
      id: `style-${preset?.key || first.id}`,
      roomId: Number(sortedSessions[0]?.roomId || first.room_id),
      name: displayName,
      roomDbName: roomName ? `${displayName} (${roomName})` : displayName,
      tagline: preset?.tagline || "Lớp Yoga cùng HLV THREEYOGA",
      trainer: trainers.join(", "),
      time:
        uniqueTimes.length <= 2
          ? `${uniqueTimes.join(" | ")} • 60 phút`
          : `${uniqueTimes[0]} (+${uniqueTimes.length - 1} khung giờ khác)`,
      days,
      schedule: formatDays(days),
      sessionCount: sortedSessions.length,
      sessions: sortedSessions,
      level: preset?.level || "Mọi cấp độ",
      image:
        preset?.image || DEFAULT_CLASS_IMAGES[idx % DEFAULT_CLASS_IMAGES.length],
      description:
        primaryRoom?.description ||
        first.room_description ||
        roomName ||
        "Trung tâm THREEYOGA",
      equipments: primaryRoom?.equipments || [],
    };
  });
};

// QW-94: tải lịch lớp đang hiển thị (class_schedules) + phòng tập (rooms, dụng cụ) rồi gộp thành thẻ lớp.
// Dùng chung cho trang Lớp học và trang Lịch đã đặt của hội viên.
// Trả về { classes, error }; error là chuỗi rỗng nếu tải thành công.
export const fetchClassesFromDb = async (api) => {
  const token = localStorage.getItem("authToken") || "temp-token";
  const [scheduleRes, roomRes] = await Promise.allSettled([
    api.get("ClassScheduleController.php", {
      params: { action: "getAll" },
      headers: { Authorization: `Bearer ${token}` },
    }),
    api.get("RoomController.php", {
      params: { action: "getAll" },
      headers: { Authorization: `Bearer ${token}` },
    }),
  ]);

  if (scheduleRes.status !== "fulfilled" || !scheduleRes.value.data?.success) {
    return {
      classes: [],
      error: "Không tải được danh sách lớp học. Vui lòng thử lại sau.",
    };
  }

  const schedules = scheduleRes.value.data.schedules || [];
  const rooms =
    roomRes.status === "fulfilled" && roomRes.value.data?.success
      ? roomRes.value.data.rooms || []
      : [];

  return { classes: buildClassesFromSchedules(schedules, rooms), error: "" };
};
