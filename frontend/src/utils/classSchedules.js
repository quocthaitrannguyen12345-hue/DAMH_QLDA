// QW-53: danh sách lớp lấy từ CSDL (bảng class_schedules do admin xếp lịch).
// Bảng dưới đây chỉ là gợi ý hình ảnh, cấp độ và mô tả ngắn cho các lớp quen thuộc;
// tên lớp, HLV, thứ, giờ và phòng tập đều lấy từ CSDL.
export const CLASS_STYLE_PRESETS = [
  {
    keywords: ["hatha"],
    tagline: "Nền tảng vững, dáng dẻo dai",
    level: "Cơ bản",
    image: "/images/classes/hatha-yoga.webp",
  },
  {
    keywords: ["vinyasa"],
    tagline: "Kết nối chuyển động & hơi thở",
    level: "Trung cấp",
    image: "/images/classes/vinyasa-yoga.webp",
  },
  {
    keywords: ["bay", "aerial"],
    tagline: "Thử thách mới, năng lượng mới",
    level: "Nâng cao",
    image: "/images/classes/yoga-bay.webp",
  },
  {
    keywords: ["yin"],
    tagline: "Phục hồi sâu, thư giãn thân tâm",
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

// Gộp các buổi cùng lớp, cùng phòng, cùng HLV, cùng khung giờ thành một thẻ lớp
export const buildClassesFromSchedules = (schedules, rooms) => {
  const roomById = new Map(rooms.map((r) => [Number(r.id), r]));
  const groups = new Map();

  schedules.forEach((sc) => {
    const key = [
      (sc.class_name || "").trim().toLowerCase(),
      sc.room_id,
      (sc.trainer_name || "").trim().toLowerCase(),
      sc.start_time,
      sc.end_time,
    ].join("|");
    if (!groups.has(key)) groups.set(key, { first: sc, days: [] });
    groups.get(key).days.push(sc.day_of_week);
  });

  return [...groups.values()].map(({ first, days }, idx) => {
    const room = roomById.get(Number(first.room_id));
    const preset = findPreset(first.class_name);
    const roomName = first.room_name || room?.name || "";
    return {
      id: `class-${first.id}`,
      roomId: Number(first.room_id),
      name: first.class_name,
      roomDbName: roomName
        ? `${first.class_name} (${roomName})`
        : first.class_name,
      tagline: preset?.tagline || "Lớp Yoga cùng HLV THREEYOGA",
      trainer: first.trainer_name,
      time: `${first.start_time} – ${first.end_time} • ${durationMinutes(first.start_time, first.end_time)} phút`,
      days,
      schedule: formatDays(days),
      level: preset?.level || "Mọi cấp độ",
      image:
        preset?.image || DEFAULT_CLASS_IMAGES[idx % DEFAULT_CLASS_IMAGES.length],
      description:
        room?.description ||
        first.room_description ||
        roomName ||
        "THREEYOGA Center",
      equipments: room?.equipments || [],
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
