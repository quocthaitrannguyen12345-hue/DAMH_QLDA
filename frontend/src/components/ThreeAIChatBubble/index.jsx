import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import api from "../../API/api";

const STORAGE_KEY = "threeyoga_sales_chatbot_v2";
const SESSION_STORAGE_KEY = "threeyoga_chat_session_key";
const HANDOFF_STORAGE_KEY = "threeyoga_chat_handoff_state";

function createOrLoadSessionKey() {
  try {
    const existing = localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.length >= 10) return existing;
    const fresh =
      "ty_" + Date.now() + "_" + Math.random().toString(36).slice(2, 9);
    localStorage.setItem(SESSION_STORAGE_KEY, fresh);
    return fresh;
  } catch {
    return "ty_" + Date.now();
  }
}

const DEFAULT_MESSAGES = [
  {
    sender: "bot",
    text: "Chào bạn! Mình là Trợ lý AI Tư vấn của THREEYOGA 🧘‍♀️\nBạn đang quan tâm đến Gói hội viên (590k / 990k / 1.490k), Lịch lớp Yoga & chỗ trống, hay dụng cụ tập luyện?",
    followUp: "Chọn nhanh một gợi ý bên dưới hoặc đặt câu hỏi bất kỳ cho mình nhé!",
    classes: [],
    packages: [],
    products: [],
    suggestedAction: { label: "Xem Gói hội viên →", path: "/service" },
    time: "Hôm nay",
  },
];

const PAGE_QUICK_PROMPTS = {
  "/service": [
    "Tư vấn gói tập 3 buổi/tuần cho dân văn phòng",
    "Ngân sách dưới 1 triệu nên chọn gói nào?",
    "So sánh 3 gói hội viên",
    "Tư vấn gói giảm cân & săn chắc vóc dáng",
  ],
  "/class": [
    "Hôm nay có lớp Yoga nào còn chỗ trống?",
    "Tra cứu lịch lớp buổi tối sau giờ làm",
    "Lớp Hatha Yoga sáng Thứ 2 còn bao nhiêu chỗ?",
    "Xem tất cả lớp, lịch học & chỗ trống",
  ],
  "/product": [
    "Mua Thảm tập & Phụ kiện Yoga",
    "Combo cho người mới bắt đầu",
    "Thực phẩm bổ sung Whey / BCAA",
    "Thiết bị & Tạ tập tại nhà",
  ],
  default: [
    "Giờ mở cửa & địa chỉ phòng tập?",
    "Cách đặt lớp & điểm danh mã QR?",
    "Tư vấn gói tập phù hợp nhu cầu",
    "Gia hạn gói tập tính ngày thế nào?",
    "Người mới đi tập cần chuẩn bị gì?",
  ],
};

function getPromptsForPath(pathname) {
  if (pathname.startsWith("/service")) return PAGE_QUICK_PROMPTS["/service"];
  if (pathname.startsWith("/class")) return PAGE_QUICK_PROMPTS["/class"];
  if (pathname.startsWith("/product") || pathname.startsWith("/ProductDetail")) {
    return PAGE_QUICK_PROMPTS["/product"];
  }
  return PAGE_QUICK_PROMPTS.default;
}

export default function ThreeAIChatBubble() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector((state) => state.auth.user);

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [engineLabel, setEngineLabel] = useState("THREE AI • Online 24/7");
  const [dynamicSuggestions, setDynamicSuggestions] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [showFaqDrawer, setShowFaqDrawer] = useState(false);
  const [selectedFaqCat, setSelectedFaqCat] = useState("Tất cả");

  const [sessionKey, setSessionKey] = useState(() => createOrLoadSessionKey());
  const [handoffStatus, setHandoffStatus] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HANDOFF_STORAGE_KEY) || "null");
      return saved?.status || "bot_active";
    } catch {
      return "bot_active";
    }
  });
  const [assignedStaff, setAssignedStaff] = useState(null);
  const lastServerMsgIdRef = useRef(0);

  const chatEndRef = useRef(null);
  const inputRef = useRef(null);
  const isOpenRef = useRef(isOpen);

  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch {
      // Fallback
    }
    return DEFAULT_MESSAGES;
  });

  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) {
      setUnreadCount(0);
      setTimeout(() => inputRef.current?.focus(), 120);
      if (faqs.length === 0) {
        api
          .post("AIController.php", { action: "getFaqs" })
          .then((res) => {
            if (Array.isArray(res.data?.faqs)) {
              setFaqs(res.data.faqs);
            }
          })
          .catch(() => {});
      }
    }
  }, [isOpen, faqs.length]);

  const updateMessages = useCallback((updater) => {
    setMessages((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const getNowTime = () =>
    new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });

  const syncHandoffState = useCallback((statusVal) => {
    setHandoffStatus(statusVal);
    try {
      localStorage.setItem(
        HANDOFF_STORAGE_KEY,
        JSON.stringify({ status: statusVal })
      );
    } catch {
      // Ignore
    }
  }, []);

  // Tự động kiểm tra tin nhắn mới từ Nhân viên tư vấn khi đang ở chế độ Handoff (QW-60)
  useEffect(() => {
    if (!isOpen || handoffStatus === "bot_active") return undefined;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await api.post("AIController.php", {
          action: "pollHandoff",
          sessionKey,
          afterMessageId: lastServerMsgIdRef.current,
        });
        if (cancelled || !res.data?.success) return;

        if (res.data.assignedStaff) {
          setAssignedStaff(res.data.assignedStaff);
        }
        if (res.data.handoffStatus) {
          if (res.data.handoffStatus === "closed") {
            syncHandoffState("bot_active");
          } else if (res.data.handoffStatus !== handoffStatus) {
            syncHandoffState(res.data.handoffStatus);
          }
        }

        const incoming = Array.isArray(res.data.newMessages)
          ? res.data.newMessages
          : [];
        if (incoming.length > 0) {
          const maxId = Math.max(
            lastServerMsgIdRef.current,
            ...incoming.map((m) => Number(m.id) || 0)
          );
          lastServerMsgIdRef.current = maxId;

          updateMessages((prev) => {
            const existingIds = new Set(
              prev.filter((x) => x.serverMsgId).map((x) => Number(x.serverMsgId))
            );
            const toAppend = incoming
              .filter((m) => !existingIds.has(Number(m.id)))
              .map((m) => ({
                serverMsgId: Number(m.id),
                sender: m.sender === "staff" ? "staff" : "system",
                senderName: m.sender_name || "Nhân viên tư vấn",
                text: m.message,
                time: m.time || getNowTime(),
              }));
            return toAppend.length > 0 ? [...prev, ...toAppend] : prev;
          });
        }
      } catch {
        // Ignore polling errors
      }
    };

    void poll();
    const timer = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [handoffStatus, isOpen, sessionKey, syncHandoffState, updateMessages]);

  const handleRequestStaffHandoff = async () => {
    if (isTyping || handoffStatus !== "bot_active") return;
    setShowFaqDrawer(false);
    setIsTyping(true);
    try {
      const historyPayload = messagesRef.current
        .filter((m) => m.sender === "user" || m.sender === "bot")
        .slice(-10)
        .map((m) => ({ sender: m.sender, text: m.text }));

      const res = await api.post("AIController.php", {
        action: "requestHandoff",
        sessionKey,
        userId: user?.id || null,
        history: historyPayload,
      });

      if (res.data?.success) {
        if (res.data.lastMessageId) {
          lastServerMsgIdRef.current = Number(res.data.lastMessageId);
        }
        syncHandoffState(res.data.handoffStatus || "waiting_staff");
        updateMessages((prev) => [
          ...prev,
          {
            serverMsgId: Number(res.data.lastMessageId) || undefined,
            sender: "system",
            text:
              res.data.systemMessage ||
              "🎧 Đã chuyển hội thoại cho Nhân viên Tư vấn THREEYOGA.",
            time: getNowTime(),
          },
        ]);
      }
    } catch {
      // Ignore
    } finally {
      setIsTyping(false);
    }
  };

  const handleResumeBot = async () => {
    if (isTyping) return;
    setIsTyping(true);
    try {
      const res = await api.post("AIController.php", {
        action: "resumeBot",
        sessionKey,
        userId: user?.id || null,
      });
      if (res.data?.lastMessageId) {
        lastServerMsgIdRef.current = Number(res.data.lastMessageId);
      }
      syncHandoffState("bot_active");
      setAssignedStaff(null);
      updateMessages((prev) => [
        ...prev,
        {
          serverMsgId: Number(res.data?.lastMessageId) || undefined,
          sender: "system",
          text:
            res.data?.systemMessage ||
            "🤖 Bạn đã quay lại chế độ trò chuyện cùng Trợ lý ảo THREE AI.",
          time: getNowTime(),
        },
      ]);
    } catch {
      syncHandoffState("bot_active");
    } finally {
      setIsTyping(false);
    }
  };

  const sendQuestion = useCallback(
    async (questionText) => {
      const trimmed = (questionText || "").trim();
      if (!trimmed) return;

      const historyPayload = messagesRef.current
        .filter((m) => m.sender === "user" || m.sender === "bot")
        .slice(-10)
        .map((m) => ({
          sender: m.sender,
          text: m.text,
        }));

      const userMsg = {
        sender: "user",
        text: trimmed,
        time: getNowTime(),
      };
      updateMessages((prev) => [...prev, userMsg]);
      setIsTyping(true);

      try {
        const res = await api.post("AIController.php", {
          botType: "sales",
          sessionKey,
          userId: user?.id || null,
          currentPath: location.pathname,
          history: historyPayload,
          message: trimmed,
        });
        if (res.data?.success) {
          if (res.data.lastMessageId) {
            lastServerMsgIdRef.current = Math.max(
              lastServerMsgIdRef.current,
              Number(res.data.lastMessageId)
            );
          }

          // Trường hợp chuyển hội thoại sang nhân viên hoặc gửi tin nhắn trực tiếp cho nhân viên (QW-60)
          if (res.data.handoffMode) {
            syncHandoffState(res.data.handoffStatus || "waiting_staff");
            if (res.data.systemMessage) {
              updateMessages((prev) => [
                ...prev,
                {
                  serverMsgId: Number(res.data.lastMessageId) || undefined,
                  sender: "system",
                  text: res.data.systemMessage,
                  time: getNowTime(),
                },
              ]);
            }
            return;
          }

          if (res.data.engine) {
            setEngineLabel(
              res.data.usingGemini
                ? `Gemini AI • Online 24/7`
                : `THREE AI • Online 24/7`
            );
          }
          if (Array.isArray(res.data.suggestions) && res.data.suggestions.length > 0) {
            setDynamicSuggestions(res.data.suggestions);
          }
          updateMessages((prev) => [
            ...prev,
            {
              sender: "bot",
              text: res.data.reply,
              followUp: res.data.followUp,
              faqCategory: res.data.faqCategory || null,
              classes: res.data.classes || [],
              packages: res.data.packages || [],
              products: res.data.products || [],
              suggestedAction: res.data.suggestedAction,
              time: getNowTime(),
            },
          ]);
          if (!isOpenRef.current) {
            setUnreadCount((c) => c + 1);
          }
        } else {
          throw new Error("Fallback");
        }
      } catch {
        updateMessages((prev) => [
          ...prev,
          {
            sender: "bot",
            text: "THREEYOGA hiện có 3 gói hội viên (Khởi đầu 590k, Cân bằng 990k, Bứt phá 1.490k), lịch lớp Yoga hàng tuần cùng cửa hàng phụ kiện chính hãng.",
            followUp: "Bạn muốn xem bảng giá gói tập hay lịch lớp học?",
            products: [],
            suggestedAction: { label: "Xem Gói hội viên →", path: "/service" },
            time: getNowTime(),
          },
        ]);
      } finally {
        setIsTyping(false);
      }
    },
    [location.pathname, sessionKey, syncHandoffState, updateMessages, user?.id]
  );

  useEffect(() => {
    const handleOpenEvent = (e) => {
      setIsOpen(true);
      if (e.detail?.prompt) {
        void sendQuestion(e.detail.prompt);
      }
    };
    window.addEventListener("open-three-ai", handleOpenEvent);
    return () => window.removeEventListener("open-three-ai", handleOpenEvent);
  }, [sendQuestion]);

  useEffect(() => {
    if (isOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isTyping]);

  // Khi chuyển trang, ưu tiên gợi ý ngữ cảnh của trang mới nếu chưa có hội thoại sâu
  useEffect(() => {
    setDynamicSuggestions([]);
  }, [location.pathname]);

  const handleResetChat = () => {
    const freshSession =
      "ty_" + Date.now() + "_" + Math.random().toString(36).slice(2, 9);
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, freshSession);
    } catch {
      // Ignore
    }
    setSessionKey(freshSession);
    syncHandoffState("bot_active");
    setAssignedStaff(null);
    lastServerMsgIdRef.current = 0;
    setDynamicSuggestions([]);
    updateMessages(DEFAULT_MESSAGES);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || isTyping) return;
    const text = input;
    setInput("");
    void sendQuestion(text);
  };

  const activePrompts =
    dynamicSuggestions.length > 0
      ? dynamicSuggestions
      : getPromptsForPath(location.pathname);

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* 1. EMBEDDED CHATBOT POPUP WIDGET */}
      {isOpen && (
        <div
          className={`mb-3 bg-white rounded-3xl shadow-2xl border border-purple-200/90 flex flex-col overflow-hidden transition-all duration-200 ${
            isExpanded
              ? "w-[380px] sm:w-[500px] h-[660px] max-h-[88vh]"
              : "w-[360px] sm:w-[420px] h-[560px] max-h-[84vh]"
          }`}
        >
          {/* Header */}
          <div className="bg-[#1E162B] text-white px-4 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <img
                  src="/images/logo/logo.png"
                  alt="THREE AI"
                  className="w-10 h-10 rounded-full object-contain bg-white/10 p-1"
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#1E162B]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h4 className="text-sm font-black tracking-wide text-white truncate">
                    THREE AI • TRỢ LÝ ẢO
                  </h4>
                </div>
                <p
                  className={`text-[11px] font-semibold truncate ${
                    handoffStatus === "staff_handling"
                      ? "text-sky-300"
                      : handoffStatus === "waiting_staff"
                      ? "text-amber-300"
                      : "text-emerald-300"
                  }`}
                >
                  ●{" "}
                  {handoffStatus === "staff_handling"
                    ? `Nhân viên ${assignedStaff || "Tư vấn"} đang hỗ trợ`
                    : handoffStatus === "waiting_staff"
                    ? "Đang kết nối Nhân viên tư vấn..."
                    : engineLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate("/ai-coach");
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FCD34D] text-[10px] font-extrabold transition cursor-pointer"
                  title="Mở Studio AI Huấn luyện viên cá nhân"
                >
                  ✦ AI PT
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="hidden sm:flex w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-purple-200 items-center justify-center text-xs transition cursor-pointer"
                title={isExpanded ? "Thu nhỏ khung chat" : "Mở rộng khung chat"}
              >
                {isExpanded ? "⤡" : "⤢"}
              </button>
              <button
                type="button"
                onClick={handleResetChat}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-purple-200 flex items-center justify-center text-xs transition cursor-pointer"
                title="Làm mới đoạn hội thoại"
              >
                ↻
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-red-500/80 text-white flex items-center justify-center text-xs font-bold transition cursor-pointer"
                title="Thu gọn xuống góc màn hình"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Context Banner + FAQ Toggle + Staff Handoff Button (QW-58 & QW-60) */}
          <div className="px-3.5 py-1.5 bg-[#F3EEFF] border-b border-purple-100 flex items-center justify-between gap-1.5 text-[11px] text-[#5B21B6] shrink-0">
            <span className="font-semibold truncate">
              {user
                ? `Xin chào, ${user.full_name || user.username}`
                : "Tư vấn gói tập, lịch lớp & hỗ trợ"}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowFaqDrawer((prev) => !prev)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold transition cursor-pointer ${
                  showFaqDrawer
                    ? "bg-[#7C3AED] text-white"
                    : "bg-white text-[#6D28D9] border border-purple-200 hover:bg-[#7C3AED] hover:text-white"
                }`}
              >
                📚 FAQ {faqs.length > 0 ? `(${faqs.length})` : ""}
              </button>
              {handoffStatus === "bot_active" ? (
                <button
                  type="button"
                  disabled={isTyping}
                  onClick={() => void handleRequestStaffHandoff()}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition cursor-pointer"
                  title="Chuyển cuộc trò chuyện cho nhân viên tư vấn THREEYOGA"
                >
                  🎧 Gặp nhân viên
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isTyping}
                  onClick={() => void handleResumeBot()}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
                  title="Chuyển lại chế độ trả lời tự động bởi THREE AI"
                >
                  🤖 Quay lại AI
                </button>
              )}
            </div>
          </div>

          {/* Active Handoff Status Bar (QW-60) */}
          {handoffStatus !== "bot_active" && (
            <div
              className={`px-3.5 py-2 border-b text-[11px] flex items-center justify-between gap-2 shrink-0 ${
                handoffStatus === "staff_handling"
                  ? "bg-sky-50 border-sky-200 text-sky-800"
                  : "bg-amber-50 border-amber-200 text-amber-800"
              }`}
            >
              <span className="font-bold leading-tight">
                {handoffStatus === "staff_handling"
                  ? `👩‍💼 Nhân viên ${assignedStaff || "Tư vấn"} đang trực tiếp hỗ trợ bạn`
                  : "🎧 Đang chờ nhân viên tiếp nhận • Bot AI tạm dừng tự động trả lời"}
              </span>
            </div>
          )}

          {/* Collapsible FAQ Knowledge Drawer (QW-58) */}
          {showFaqDrawer && (
            <div className="bg-white border-b border-purple-200 px-3.5 py-2.5 max-h-56 overflow-y-auto shrink-0 space-y-2 shadow-inner">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-[#5B21B6]">
                  📚 Chọn nhanh câu hỏi thường gặp:
                </span>
                <button
                  type="button"
                  onClick={() => setShowFaqDrawer(false)}
                  className="text-[10px] text-gray-400 hover:text-gray-700 font-bold cursor-pointer"
                >
                  Đóng ✕
                </button>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                {["Tất cả", ...Array.from(new Set(faqs.map((f) => f.category)))].map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedFaqCat(cat)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${
                        selectedFaqCat === cat
                          ? "bg-[#7C3AED] text-white"
                          : "bg-purple-50 text-[#6D28D9] hover:bg-purple-100"
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>
              <div className="space-y-1.5">
                {faqs
                  .filter(
                    (f) => selectedFaqCat === "Tất cả" || f.category === selectedFaqCat
                  )
                  .map((faq) => (
                    <button
                      key={faq.id}
                      type="button"
                      onClick={() => {
                        setShowFaqDrawer(false);
                        void sendQuestion(faq.question);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl bg-[#FAF8FF] hover:bg-[#EDE9FE] border border-purple-100 text-xs font-semibold text-gray-800 hover:text-[#5B21B6] transition flex items-start justify-between gap-2 cursor-pointer"
                    >
                      <span className="leading-snug">{faq.question}</span>
                      <span className="text-[#7C3AED] text-xs font-black shrink-0">
                        →
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#FAF8FF]">
            {messages.map((msg, idx) =>
              msg.sender === "system" ? (
                <div key={idx} className="flex justify-center">
                  <div className="bg-amber-50 border border-amber-200 text-amber-900 text-[11px] sm:text-xs px-3.5 py-2.5 rounded-2xl max-w-[92%] shadow-2xs whitespace-pre-line leading-relaxed font-medium">
                    {msg.text}
                  </div>
                </div>
              ) : msg.sender === "user" ? (
                <div key={idx} className="flex justify-end">
                  <div className="bg-[#7C3AED] text-white font-medium text-xs sm:text-sm px-4 py-2.5 rounded-2xl rounded-tr-sm max-w-[82%] shadow-xs">
                    <p>{msg.text}</p>
                    <span className="block text-[10px] text-purple-200 text-right mt-1">
                      {msg.time}
                    </span>
                  </div>
                </div>
              ) : msg.sender === "staff" ? (
                <div key={idx} className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-sky-600 text-white text-xs font-black flex items-center justify-center shrink-0 mt-1">
                    NV
                  </div>
                  <div className="max-w-[88%] space-y-1">
                    <div className="bg-sky-50 border border-sky-200 text-gray-800 text-xs sm:text-sm p-3.5 rounded-2xl rounded-tl-sm shadow-xs space-y-1.5 leading-relaxed">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-extrabold">
                        👩‍💼 {msg.senderName || "Nhân viên tư vấn THREEYOGA"}
                      </span>
                      <p className="whitespace-pre-line">{msg.text}</p>
                    </div>
                    <span className="block text-[10px] text-gray-400 pl-1">
                      {msg.time}
                    </span>
                  </div>
                </div>
              ) : (
                <div key={idx} className="flex items-start gap-2.5">
                  <img
                    src="/images/logo/logo.png"
                    alt="THREE AI"
                    className="w-7 h-7 rounded-full object-contain bg-[#1E162B] p-1 shrink-0 mt-1"
                  />
                  <div className="max-w-[88%] space-y-1.5">
                    <div className="bg-white border border-purple-100 text-gray-700 text-xs sm:text-sm p-3.5 rounded-2xl rounded-tl-sm shadow-xs space-y-2 leading-relaxed">
                      {msg.faqCategory && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">
                          📘 Giải đáp FAQ • {msg.faqCategory}
                        </span>
                      )}
                      <p className="whitespace-pre-line">{msg.text}</p>
                      {msg.followUp && (
                        <p className="text-[#7C3AED] font-bold text-xs">
                          {msg.followUp}
                        </p>
                      )}

                      {/* Render Live Class Schedule & Remaining Slots Cards (QW-59) */}
                      {Array.isArray(msg.classes) && msg.classes.length > 0 && (
                        <div className="space-y-2 pt-1">
                          {msg.classes.map((cls) => {
                            const isFull = Number(cls.availableSlots) <= 0;
                            const isLow =
                              !isFull && Number(cls.availableSlots) <= 5;
                            const fillPct = Math.min(
                              100,
                              Math.round(
                                ((Number(cls.bookedCount) || 0) /
                                  Math.max(1, Number(cls.capacity) || 20)) *
                                  100
                              )
                            );
                            return (
                              <div
                                key={cls.id}
                                onClick={() => navigate(cls.path || "/class")}
                                className="p-3 rounded-2xl bg-[#FAF8FF] hover:bg-[#F3EEFF] border border-purple-200/80 transition cursor-pointer group space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-xs font-black text-gray-900 truncate group-hover:text-[#6D28D9]">
                                      {cls.className}
                                    </span>
                                    {cls.level && (
                                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-[#6D28D9] text-[9px] font-bold shrink-0">
                                        {cls.level}
                                      </span>
                                    )}
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                                      isFull
                                        ? "bg-red-100 text-red-700"
                                        : isLow
                                        ? "bg-amber-100 text-amber-700"
                                        : "bg-emerald-100 text-emerald-700"
                                    }`}
                                  >
                                    {isFull
                                      ? "Hết chỗ"
                                      : `● Còn ${cls.availableSlots}/${cls.capacity} chỗ`}
                                  </span>
                                </div>

                                <div className="text-[11px] text-gray-600 space-y-0.5">
                                  <p className="font-semibold text-[#5B21B6]">
                                    🕒 {cls.timeSlot} • {cls.schedule}
                                  </p>
                                  <p className="truncate">
                                    🧘 {cls.trainer} • 📍 {cls.roomName}
                                  </p>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                  <div className="flex-1 h-1.5 rounded-full bg-purple-100 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        isFull ? "bg-red-500" : "bg-[#7C3AED]"
                                      }`}
                                      style={{ width: `${Math.max(8, fillPct)}%` }}
                                    />
                                  </div>
                                  <span className="px-2.5 py-1 rounded-lg bg-[#7C3AED] group-hover:bg-[#5B21B6] text-white text-[10px] font-bold shrink-0">
                                    {isFull ? "Xem lớp" : "Đặt lớp →"}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Render Package Consultation Cards inside Chatbox (QW-57) */}
                      {Array.isArray(msg.packages) && msg.packages.length > 0 && (
                        <div className="space-y-2 pt-1">
                          {msg.packages.map((pkg) => (
                            <div
                              key={pkg.id}
                              onClick={() => navigate(pkg.path || "/service")}
                              className={`p-3 rounded-2xl border transition cursor-pointer group ${
                                pkg.recommended
                                  ? "bg-gradient-to-r from-[#F5F3FF] to-[#EDE9FE] border-[#7C3AED] ring-1 ring-[#7C3AED]/40 shadow-sm"
                                  : "bg-[#FAF8FF] hover:bg-[#F3EEFF] border-purple-100"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-xs font-black text-gray-900 truncate group-hover:text-[#6D28D9]">
                                    {pkg.name}
                                  </span>
                                  {pkg.recommended ? (
                                    <span className="px-2 py-0.5 rounded-full bg-[#7C3AED] text-[#FCD34D] text-[10px] font-extrabold shrink-0">
                                      ★ Đề xuất
                                    </span>
                                  ) : (
                                    pkg.badge && (
                                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-[#6D28D9] text-[9px] font-bold shrink-0">
                                        {pkg.badge}
                                      </span>
                                    )
                                  )}
                                </div>
                                <span className="text-xs font-black text-[#D97706] shrink-0">
                                  {pkg.price}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[#5B21B6]">
                                  {pkg.sessionsLabel} ({pkg.pricePerSession})
                                </span>
                                <span className="px-2.5 py-1 rounded-lg bg-[#7C3AED] group-hover:bg-[#5B21B6] text-white text-[10px] font-bold shrink-0">
                                  Đăng ký →
                                </span>
                              </div>
                              {pkg.suitability && (
                                <p className="text-[11px] text-gray-500 mt-1">
                                  {pkg.suitability}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Render Product Cards directly inside Chatbox */}
                      {Array.isArray(msg.products) && msg.products.length > 0 && (
                        <div className="space-y-2 pt-1">
                          {msg.products.map((prod) => (
                            <div
                              key={prod.id}
                              onClick={() => navigate(prod.path)}
                              className="flex items-center gap-3 p-2.5 rounded-xl bg-[#FAF8FF] hover:bg-[#F3EEFF] border border-purple-100 transition cursor-pointer group"
                            >
                              <img
                                src={prod.image}
                                alt={prod.name}
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = "/images/error/product.png";
                                }}
                                className="w-12 h-12 rounded-lg object-cover bg-white border border-gray-100 shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-extrabold text-gray-900 truncate group-hover:text-[#6D28D9]">
                                  {prod.name}
                                </p>
                                <p className="text-[11px] text-gray-500 truncate">
                                  {prod.description}
                                </p>
                                <p className="text-xs font-black text-[#F59E0B] mt-0.5">
                                  {prod.price}
                                </p>
                              </div>
                              <span className="px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white text-[10px] font-bold shrink-0">
                                Mua →
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {msg.suggestedAction && (
                        <button
                          type="button"
                          onClick={() => navigate(msg.suggestedAction.path)}
                          className="mt-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F3EEFF] hover:bg-[#7C3AED] text-[#6D28D9] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          {msg.suggestedAction.label}
                        </button>
                      )}
                    </div>
                    <span className="block text-[10px] text-gray-400 pl-1">
                      {msg.time}
                    </span>
                  </div>
                </div>
              )
            )}

            {isTyping && (
              <div className="flex items-center gap-2 text-xs text-[#7C3AED] font-semibold pl-2">
                <span className="animate-pulse">●</span>
                <span>THREE AI đang soạn câu trả lời...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Contextual Quick Prompts */}
          <div className="px-3.5 py-2 bg-white border-t border-purple-100/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {activePrompts.map((prompt, i) => (
              <button
                key={i}
                type="button"
                disabled={isTyping}
                onClick={() => void sendQuestion(prompt)}
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#F3EEFF] text-[#6D28D9] hover:bg-[#7C3AED] hover:text-white disabled:opacity-50 whitespace-nowrap transition-colors shrink-0 cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input Form */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-gray-100 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                handoffStatus !== "bot_active"
                  ? "Nhắn tin trực tiếp cho nhân viên hỗ trợ..."
                  : "Nhập câu hỏi về gói tập, lịch lớp, sản phẩm..."
              }
              className="flex-1 text-xs sm:text-sm px-4 py-2.5 rounded-full bg-gray-50 border border-gray-200 focus:outline-none focus:border-[#7C3AED] text-gray-800"
            />
            <button
              type="submit"
              disabled={isTyping || !input.trim()}
              className="w-9 h-9 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-md shadow-purple-500/25 transition cursor-pointer"
              title="Gửi tin nhắn"
            >
              ➤
            </button>
          </form>
        </div>
      )}

      {/* 2. FLOATING BUBBLE TRIGGER BUTTON */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative group flex items-center gap-2.5 px-5 py-3 rounded-full bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#9333EA] hover:from-[#5B21B6] hover:to-[#7E22CE] text-white font-extrabold text-xs sm:text-sm shadow-2xl shadow-purple-700/40 hover:scale-105 transition-all duration-300 cursor-pointer border border-purple-400/30"
      >
        <span className="text-[#FCD34D] text-base leading-none animate-pulse">
          ✦
        </span>
        <span className="tracking-wide">
          {isOpen ? "Thu gọn Chat" : "THREE AI"}
        </span>
        {!isOpen && unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1.5 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">
            {unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}
