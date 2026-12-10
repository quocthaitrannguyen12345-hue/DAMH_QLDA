import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import Banner from "./Banner";

const STATS = [
  { value: "1.200+", label: "HỘI VIÊN ĐỒNG HÀNH" },
  { value: "40+", label: "LỚP HỌC MỖI TUẦN" },
  { value: "15+", label: "HLV CHUYÊN NGHIỆP" },
  { value: "24/7", label: "TRỢ LÝ AI HỖ TRỢ" },
];

const FEATURED_CLASSES = [
  {
    id: 1,
    name: "Hatha Yoga",
    tagline: "Nền tảng vững, dáng dẻo dai",
    trainer: "HLV Linh Nguyễn",
    time: "06:00 – 07:00 • 60 phút",
    schedule: "Thứ 2 - 4 - 6",
    image: "/images/about-page/about-intro-1.jpg",
    featured: false,
  },
  {
    id: 2,
    name: "Vinyasa Yoga",
    tagline: "Kết nối chuyển động & hơi thở",
    trainer: "HLV Minh Anh",
    time: "18:00 – 19:00 • 60 phút",
    schedule: "Thứ 3 - 5 - 7",
    image: "/images/about-page/mission-vision-1.jpg",
    featured: false,
  },
  {
    id: 3,
    name: "Yoga bay",
    tagline: "Thử thách mới, năng lượng mới",
    trainer: "HLV Thảo Trần",
    time: "17:30 – 18:30 • 60 phút",
    schedule: "Thứ 2 - 4 - 6",
    image: "/images/about-page/history-2.jpg",
    featured: true,
  },
  {
    id: 4,
    name: "Yin Yoga",
    tagline: "Phục hồi sâu, thư giãn thân tâm",
    trainer: "HLV Mai Phương",
    time: "19:30 – 20:30 • 60 phút",
    schedule: "Hàng ngày",
    image: "/images/about-page/mission-vision-3.jpg",
    featured: false,
  },
];

const PACKAGES = [
  {
    id: 1,
    tag: "HỘI VIÊN MỚI DỄ DÀNG",
    name: "Khởi đầu",
    price: "590.000đ",
    duration: "8 buổi / 30 ngày",
    popular: false,
    features: [
      "Đặt lớp Yoga cơ bản",
      "Đặt và hủy lớp trực tuyến",
      "Trợ lý AI hỗ trợ 24/7",
    ],
  },
  {
    id: 2,
    tag: "PHỔ BIẾN NHẤT",
    name: "Cân bằng",
    price: "990.000đ",
    duration: "16 buổi / 30 ngày",
    popular: true,
    features: [
      "Tất cả lớp Yoga & phục hồi",
      "Ưu tiên đặt lớp yêu thích",
      "Bảo lưu gói tối đa 7 ngày",
    ],
  },
  {
    id: 3,
    tag: "KHÔNG GIỚI HẠN",
    name: "Bứt phá",
    price: "1.490.000đ",
    duration: "Không giới hạn / 30 ngày",
    popular: false,
    features: [
      "Toàn bộ lớp, gồm Yoga bay",
      "01 buổi tư vấn cùng HLV",
      "Bảo lưu gói tối đa 14 ngày",
    ],
  },
];

const AI_QUICK_REPLIES = {
  default: {
    question: "Mình mới tập, nên chọn lớp và gói nào?",
    answer:
      "Bạn có thể bắt đầu với Hatha Yoga để làm quen tư thế và hơi thở. Gói Khởi đầu (8 buổi / 30 ngày) rất phù hợp nếu bạn muốn tập 2 buổi mỗi tuần.",
    followUp: "Bạn thích tập buổi sáng hay buổi tối?",
  },
  hatha: {
    question: "Xem lịch Hatha Yoga trong tuần",
    answer:
      "Lớp Hatha Yoga cùng HLV Linh Nguyễn diễn ra vào 06:00 – 07:00 sáng Thứ 2 - 4 - 6 hàng tuần (60 phút/buổi), rất lý tưởng để khởi đầu ngày mới.",
    followUp: "Bạn có muốn giữ chỗ buổi tập thử gần nhất không?",
  },
  compare: {
    question: "So sánh các gói hội viên THREEYOGA",
    answer:
      "• Khởi đầu (590k): 8 buổi/30 ngày cho người mới.\n• Cân bằng (990k - Phổ biến nhất): 16 buổi/30 ngày, ưu tiên đặt lớp & bảo lưu 7 ngày.\n• Bứt phá (1.490k): Không giới hạn số buổi, bao gồm cả Yoga bay & 1 buổi tư vấn HLV.",
    followUp: "Bạn dự định tập khoảng mấy buổi mỗi tuần?",
  },
};

export default function HomePage() {
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);
  const [aiMode, setAiMode] = useState("default");
  const [customInput, setCustomInput] = useState("");
  const [customChat, setCustomChat] = useState(null);

  const currentChat = customChat || AI_QUICK_REPLIES[aiMode];

  const handleAskAI = (e) => {
    e.preventDefault();
    if (!customInput.trim()) return;
    setCustomChat({
      question: customInput.trim(),
      answer:
        "THREE AI gợi ý bạn bắt đầu với gói Cân bằng (16 buổi / 30 ngày) kết hợp lớp Hatha Yoga và Yin Yoga để vừa tăng độ dẻo dai vừa phục hồi năng lượng.",
      followUp: "Nhấn 'Chat ngay' để trò chuyện chi tiết cùng THREE AI nhé!",
    });
    setCustomInput("");
  };

  return (
    <div className="bg-white text-gray-900">
      {/* 1. HERO BANNER */}
      <Banner />

      {/* 2. STATS BAR */}
      <section className="bg-[#F4EFFF] border-y border-purple-100 py-8">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center md:text-left">
            {STATS.map((item, idx) => (
              <div key={idx} className="flex flex-col items-center md:items-start">
                <span className="text-3xl md:text-4xl font-black text-[#6D28D9] tracking-tight">
                  {item.value}
                </span>
                <span className="text-[11px] md:text-xs font-bold text-gray-500 uppercase tracking-widest mt-1">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. FEATURED YOGA CLASSES */}
      <section className="py-16 md:py-20 max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <p className="text-[#7C3AED] text-xs font-extrabold uppercase tracking-widest mb-2">
              TẬP THEO PHONG CÁCH BẠN
            </p>
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 uppercase tracking-tight">
              LỚP YOGA NỔI BẬT
            </h2>
            <p className="text-gray-500 text-sm md:text-base mt-1">
              Đa dạng phong cách, đa dạng trải nghiệm. Luôn có một lớp học dành cho bạn.
            </p>
          </div>
          <NavLink
            to="/class"
            className="text-[#7C3AED] hover:text-[#5B21B6] text-sm font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <span>Xem tất cả lớp học</span>
            <span>→</span>
          </NavLink>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {FEATURED_CLASSES.map((cls) => (
            <div
              key={cls.id}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col"
            >
              <div className="h-44 overflow-hidden bg-purple-50">
                <img
                  src={cls.image}
                  alt={cls.name}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <h3 className="text-lg font-extrabold text-gray-900">{cls.name}</h3>
                <p className="text-xs text-gray-500 mt-0.5 mb-3">{cls.tagline}</p>

                <div className="text-xs text-gray-600 space-y-1 mb-5 mt-auto">
                  <p className="font-bold text-gray-800">{cls.trainer}</p>
                  <p>{cls.time}</p>
                  <p className="text-gray-500">{cls.schedule}</p>
                </div>

                <NavLink
                  to="/class"
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold text-center transition-all flex items-center justify-center gap-1.5 ${
                    cls.featured
                      ? "bg-[#7C3AED] text-white hover:bg-[#6D28D9] shadow-md shadow-purple-500/25"
                      : "bg-[#F3EEFF] text-[#6D28D9] hover:bg-[#7C3AED] hover:text-white"
                  }`}
                >
                  <span>Đăng ký lớp</span>
                  <span>→</span>
                </NavLink>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. MEMBERSHIP PACKAGES */}
      <section className="py-16 md:py-20 bg-[#F6F3FF]">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-[#7C3AED] text-xs font-extrabold uppercase tracking-widest mb-2">
              CHỌN GÓI CỦA BẠN
            </p>
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 uppercase tracking-tight">
              LINH HOẠT GÓI TẬP. BỨT PHÁ MỖI NGÀY.
            </h2>
            <p className="text-gray-500 text-sm md:text-base mt-2">
              Một gói hội viên, trọn quyền chủ động đặt lớp và theo dõi hành trình tập luyện.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7 items-stretch">
            {PACKAGES.map((pkg) => (
              <div
                key={pkg.id}
                className={`rounded-3xl p-7 flex flex-col justify-between transition-all duration-300 ${
                  pkg.popular
                    ? "bg-gradient-to-b from-[#6D28D9] to-[#581C87] text-white shadow-2xl shadow-purple-600/30 md:-translate-y-2"
                    : "bg-white text-gray-900 border border-purple-100 shadow-sm hover:shadow-lg"
                }`}
              >
                <div>
                  {/* Badge */}
                  <div
                    className={`w-full py-1.5 px-3 rounded-full text-[11px] font-extrabold uppercase tracking-wider text-center mb-6 ${
                      pkg.popular
                        ? "bg-[#F59E0B] text-gray-900"
                        : "bg-[#F3EEFF] text-[#7C3AED]"
                    }`}
                  >
                    {pkg.tag}
                  </div>

                  {/* Package Name & Price */}
                  <h3
                    className={`text-lg font-bold mb-2 ${
                      pkg.popular ? "text-purple-100" : "text-gray-700"
                    }`}
                  >
                    {pkg.name}
                  </h3>
                  <div className="text-3xl md:text-4xl font-black tracking-tight mb-1">
                    {pkg.price}
                  </div>
                  <p
                    className={`text-xs mb-6 pb-6 border-b ${
                      pkg.popular
                        ? "text-purple-200 border-purple-400/30"
                        : "text-gray-500 border-gray-100"
                    }`}
                  >
                    {pkg.duration}
                  </p>

                  {/* Feature list */}
                  <ul className="space-y-3 mb-8 text-xs md:text-sm">
                    {pkg.features.map((feat, i) => (
                      <li key={i} className="flex items-center gap-2.5">
                        <span
                          className={`font-bold ${
                            pkg.popular ? "text-[#F59E0B]" : "text-[#7C3AED]"
                          }`}
                        >
                          ✓
                        </span>
                        <span className={pkg.popular ? "text-purple-50" : "text-gray-600"}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <NavLink
                  to="/service"
                  className={`w-full py-3.5 px-5 rounded-xl font-bold text-xs md:text-sm text-center transition-all flex items-center justify-center gap-1.5 ${
                    pkg.popular
                      ? "bg-[#F59E0B] hover:bg-[#D97706] text-gray-900 shadow-lg"
                      : "bg-[#F3EEFF] hover:bg-[#7C3AED] text-[#6D28D9] hover:text-white"
                  }`}
                >
                  <span>Đăng ký gói</span>
                  <span>→</span>
                </NavLink>
              </div>
            ))}
          </div>

          <p className="text-center text-xs text-gray-400 mt-8">
            Giá đã bao gồm VAT • Thanh toán an toàn • Không tự động gia hạn
          </p>
        </div>
      </section>

      {/* 5. MEMBER SCHEDULE & DASHBOARD PREVIEW */}
      <section className="py-16 md:py-20 max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Column */}
          <div className="lg:col-span-5">
            <p className="text-[#7C3AED] text-xs font-extrabold uppercase tracking-widest mb-2">
              CHỦ ĐỘNG TRONG HÀNH TRÌNH
            </p>
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 uppercase leading-tight mb-4">
              GÓI TẬP, LỊCH HỌC.
              <br />
              TẤT CẢ TRONG MỘT.
            </h2>
            <p className="text-gray-500 text-sm md:text-base leading-relaxed mb-6">
              Không còn lo quên lịch hay hết buổi. Theo dõi gói hội viên và sắp xếp
              lịch tập chỉ trong vài thao tác.
            </p>

            <ul className="space-y-3 text-sm text-gray-700 font-medium mb-8">
              <li className="flex items-center gap-2.5">
                <span className="text-[#7C3AED] font-bold">✓</span>
                <span>Kiểm tra số buổi và ngày hết hạn</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="text-[#7C3AED] font-bold">✓</span>
                <span>Đặt lớp, đổi lịch và xem lịch sử tập</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="text-[#7C3AED] font-bold">✓</span>
                <span>Gia hạn gói nhanh, không gián đoạn</span>
              </li>
            </ul>

            <NavLink
              to={user ? "/user" : "/login"}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-sm shadow-lg shadow-purple-500/25 transition-all"
            >
              <span>Khám phá tài khoản hội viên</span>
              <span>→</span>
            </NavLink>
          </div>

          {/* Right Column: Interactive Member Card Mockup */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-gray-200/80 shadow-xl p-6 md:p-8">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#7C3AED]">
                  HỘI VIÊN THREEYOGA
                </span>
                <span className="text-xs text-gray-400">Đang hoạt động</span>
              </div>
              <h3 className="text-lg md:text-xl font-extrabold text-gray-900 mb-5">
                Chào {user?.username || "Minh Anh"}, sẵn sàng tập luyện!
              </h3>

              {/* Active package gradient banner */}
              <div className="rounded-2xl bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] text-white p-5 mb-6 shadow-md">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-purple-100">Gói Cân bằng</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-semibold">
                    • Đang hoạt động
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mt-2">
                  <div className="text-2xl md:text-3xl font-black">10 buổi còn lại</div>
                  <div className="w-full sm:w-48">
                    <div className="flex justify-between text-[11px] text-purple-100 mb-1">
                      <span>Đã tập 6 / 16 buổi</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-purple-950/40 overflow-hidden">
                      <div className="w-3/5 h-full bg-[#F59E0B] rounded-full" />
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-purple-200 mt-3">
                  Ngày hết hạn: 25/05/2026
                </p>
              </div>

              {/* Booked classes */}
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                  LỊCH ĐÃ ĐẶT
                </span>
                <NavLink
                  to="/service"
                  className="text-xs font-bold text-[#7C3AED] hover:underline"
                >
                  Đặt lớp mới →
                </NavLink>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-gray-50 border border-gray-100">
                  <div>
                    <p className="text-sm font-bold text-gray-900">
                      Hatha Yoga - HLV Linh Nguyễn
                    </p>
                    <p className="text-xs text-gray-500">Ngày mai • 06:00 – 07:00</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                    Đã xác nhận
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-gray-50 border border-gray-100">
                  <div>
                    <p className="text-sm font-bold text-gray-900">
                      Vinyasa Yoga - HLV Minh Anh
                    </p>
                    <p className="text-xs text-gray-500">Thứ Bảy • 18:00 – 19:00</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                    Đã xác nhận
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. THREE AI ASSISTANT SECTION */}
      <section id="three-ai-section" className="py-16 md:py-20 bg-[#F8F6FF]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Column: Chat Box Mockup */}
            <div className="lg:col-span-6">
              <div className="bg-white rounded-3xl border border-purple-100 shadow-xl overflow-hidden">
                {/* Chat Header */}
                <div className="bg-[#1E162B] text-white px-6 py-4 flex items-center gap-3">
                  <img
                    src="/images/logo/logo.png"
                    alt="THREE AI"
                    className="w-9 h-9 object-contain"
                  />
                  <div>
                    <h4 className="text-sm font-extrabold tracking-wide">THREE AI</h4>
                    <p className="text-[11px] text-gray-400">
                      Trợ lý tập luyện • Hỗ trợ 24/7
                    </p>
                  </div>
                </div>

                {/* Chat Body */}
                <div className="p-6 space-y-4">
                  {/* User message */}
                  <div className="flex justify-end">
                    <div className="bg-[#EDE9FE] text-[#5B21B6] font-semibold text-xs md:text-sm px-4 py-2.5 rounded-2xl rounded-tr-sm max-w-xs">
                      {currentChat.question}
                    </div>
                  </div>

                  {/* AI Reply */}
                  <div className="flex justify-start">
                    <div className="bg-gray-50 border border-gray-200/80 text-gray-700 text-xs md:text-sm p-4 rounded-2xl rounded-tl-sm space-y-2 leading-relaxed">
                      <p className="whitespace-pre-line">{currentChat.answer}</p>
                      <p className="text-[#7C3AED] font-bold">{currentChat.followUp}</p>
                    </div>
                  </div>

                  {/* Quick reply pills */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomChat(null);
                        setAiMode("hatha");
                      }}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#F3EEFF] text-[#6D28D9] hover:bg-[#7C3AED] hover:text-white transition-colors cursor-pointer"
                    >
                      Xem lịch Hatha
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomChat(null);
                        setAiMode("compare");
                      }}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#F3EEFF] text-[#6D28D9] hover:bg-[#7C3AED] hover:text-white transition-colors cursor-pointer"
                    >
                      So sánh các gói
                    </button>
                  </div>

                  {/* Input Bar */}
                  <form
                    onSubmit={handleAskAI}
                    className="flex items-center gap-2 pt-2 border-t border-gray-100"
                  >
                    <input
                      type="text"
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      placeholder="Nhập câu hỏi của bạn..."
                      className="flex-1 text-xs md:text-sm px-4 py-2.5 rounded-full bg-gray-50 border border-gray-200 focus:outline-none focus:border-[#7C3AED]"
                    />
                    <button
                      type="submit"
                      className="w-9 h-9 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white flex items-center justify-center text-xs font-bold shrink-0 cursor-pointer"
                      title="Gửi câu hỏi"
                    >
                      ➤
                    </button>
                  </form>
                </div>
              </div>
            </div>

            {/* Right Column: AI Description */}
            <div className="lg:col-span-6 lg:pl-6">
              <p className="text-[#7C3AED] text-xs font-extrabold uppercase tracking-widest mb-2">
                TƯ VẤN THÔNG MINH, KHÔNG CHỜ ĐỢI
              </p>
              <h2 className="text-2xl md:text-4xl font-black text-gray-900 uppercase leading-tight mb-4">
                CẦN GÌ, CỨ HỎI
                <br />
                THREE AI!
              </h2>
              <p className="text-gray-600 text-sm md:text-base leading-relaxed mb-5">
                Chọn lớp phù hợp, tìm gói vừa nhu cầu và giải đáp thắc mắc — THREE AI
                của THREEYOGA luôn sẵn sàng đồng hành cùng bạn.
              </p>
              <p className="text-xs font-bold text-[#7C3AED] mb-7">
                24/7 hỗ trợ • Tiếng Việt • Gợi ý theo nhu cầu
              </p>

              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent("open-three-ai"))
                }
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-sm shadow-lg shadow-purple-500/25 transition-all cursor-pointer"
              >
                <span>Chat ngay</span>
                <span>→</span>
              </button>

              <p className="text-[11px] text-gray-400 mt-4">
                Thông tin từ AI mang tính tham khảo và hỗ trợ tư vấn dịch vụ.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. BOTTOM GRADIENT CTA BANNER */}
      <section className="bg-gradient-to-r from-[#6D28D9] via-[#8B5CF6] to-[#C026D3] py-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-center md:text-left text-white">
            <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight">
              BẮT ĐẦU HÔM NAY, KHỎE HƠN MỖI NGÀY.
            </h2>
            <p className="text-purple-100 text-sm mt-1">
              Trải nghiệm lớp Yoga đầu tiên và tìm nhịp tập của riêng bạn.
            </p>
          </div>
          <NavLink
            to="/service"
            className="px-7 py-3.5 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-gray-900 font-extrabold text-sm shadow-lg hover:scale-105 transition-all shrink-0"
          >
            Đăng ký buổi tập thử →
          </NavLink>
        </div>
      </section>
    </div>
  );
}
