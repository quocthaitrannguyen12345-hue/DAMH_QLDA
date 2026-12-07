import React, { useState, useRef, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import { Link, Navigate } from "react-router-dom";
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlinePhotograph,
  HiOutlineClipboardCopy,
  HiOutlineCheck,
  HiOutlineRefresh,
  HiOutlineKey,
  HiOutlineMenuAlt2,
  HiOutlineSparkles,
  HiOutlineX,
} from "react-icons/hi";
import api from "../../../../API/api";

const SESSIONS_STORAGE_PREFIX = "threeyoga_pt_studio_sessions_v3_";

const FOCUS_MODES = [
  { key: "general", label: "Tất cả chủ đề", icon: "✦" },
  { key: "posture", label: "Chỉnh sửa tư thế", icon: "🧘" },
  { key: "nutrition", label: "Phân tích bữa ăn", icon: "🥗" },
  { key: "recovery", label: "Trị liệu đau mỏi", icon: "🩺" },
];

const VISUAL_STARTERS = [
  {
    badge: "Thị giác AI • Tư thế",
    icon: "📸",
    title: "Kiểm tra tư thế qua ảnh",
    desc: "Tải ảnh tập Yoga/Plank lên để AI kiểm tra định tuyến lưng, vai và khớp gối.",
    mode: "posture",
    triggerUpload: true,
    prompt:
      "Hãy quan sát ảnh tư thế tập này của mình, nhận xét các điểm định tuyến đúng/sai và hướng dẫn mình cách sửa để không bị đau khớp.",
  },
  {
    badge: "Thị giác AI • Dinh dưỡng",
    icon: "🥗",
    title: "Tính Calo qua ảnh bữa ăn",
    desc: "Chụp ảnh mâm cơm hoặc nhãn thực phẩm để ước tính Calo, Protein, Carb.",
    mode: "nutrition",
    triggerUpload: true,
    prompt:
      "Hãy phân tích các món trong bữa ăn này, ước tính lượng Calo, Đạm (Protein), Tinh bột, Chất béo và cho biết ăn trước hay sau buổi tập sẽ tốt hơn.",
  },
  {
    badge: "Phục hồi • Trị liệu",
    icon: "🩺",
    title: "Giảm đau lưng & cổ vai gáy",
    desc: "Phác đồ giãn cơ 15 phút an toàn cho người ngồi nhiều hoặc căng cơ sau tập.",
    mode: "recovery",
    triggerUpload: false,
    prompt:
      "Thiết kế giúp mình bài tập giãn cơ Yoga 15 phút tại nhà để giảm đau mỏi thắt lưng dưới và cổ vai gáy an toàn khi không có PT kèm.",
  },
  {
    badge: "Lộ trình • Cá nhân hóa",
    icon: "📅",
    title: "Giáo án tự tập 7 ngày",
    desc: "Kết hợp lịch lớp học tại THREEYOGA và bài tập bổ trợ tại nhà theo thể trạng.",
    mode: "general",
    triggerUpload: false,
    prompt:
      "Hãy lập giúp mình lịch tập luyện 7 ngày trong tuần kết hợp các lớp Yoga tại THREEYOGA và tự tập tại nhà sao cho cân bằng giữa đốt mỡ và phục hồi.",
  },
];

function createEmptySession() {
  return {
    id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: "Cuộc trò chuyện mới",
    updatedAt: new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    messages: [],
  };
}

// Nén ảnh nhẹ phía client trước khi gửi lên Gemini Vision (max 1024px)
function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không thể đọc file ảnh"));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Định dạng ảnh không hợp lệ"));
      img.onload = () => {
        const maxSide = 1024;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// Bộ hiển thị Markdown gọn đẹp cho câu trả lời chuyên môn của PT AI
function RichMarkdownMessage({ text }) {
  if (!text) return null;
  const lines = String(text).split("\n");

  const renderInline = (lineStr) => {
    const parts = lineStr.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={i} className="font-bold text-[#1E162B]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div className="space-y-2 text-[14.5px] leading-relaxed text-[#374151]">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }
        if (/^#{1,3}\s+/.test(trimmed)) {
          const headingText = trimmed.replace(/^#{1,3}\s+/, "");
          return (
            <h4
              key={idx}
              className="text-base font-extrabold text-[#5B21B6] pt-2 pb-0.5 flex items-center gap-2"
            >
              <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#7C3AED] to-[#F59E0B] inline-block shrink-0" />
              <span>{renderInline(headingText.replace(/\*\*/g, ""))}</span>
            </h4>
          );
        }
        if (/^[-•*]\s+/.test(trimmed)) {
          const itemText = trimmed.replace(/^[-•*]\s+/, "");
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="text-[#7C3AED] font-black mt-0.5 shrink-0">•</span>
              <div className="flex-1">{renderInline(itemText)}</div>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(trimmed)) {
          const match = trimmed.match(/^(\d+\.)\s+(.+)$/);
          if (match) {
            return (
              <div key={idx} className="flex items-start gap-2.5 pl-1">
                <span className="text-[#7C3AED] font-extrabold shrink-0">
                  {match[1]}
                </span>
                <div className="flex-1">{renderInline(match[2])}</div>
              </div>
            );
          }
        }
        return <p key={idx}>{renderInline(trimmed)}</p>;
      })}
    </div>
  );
}

export default function UserAI() {
  const user = useSelector((state) => state.auth.user);
  const storageKey = `${SESSIONS_STORAGE_PREFIX}${user?.id || "guest"}`;

  const [sessions, setSessions] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch {
      // Ignore
    }
    return [createEmptySession()];
  });

  const [activeSessionId, setActiveSessionId] = useState(
    () => sessions[0]?.id || ""
  );
  const [showHistorySidebar, setShowHistorySidebar] = useState(true);
  const [focusMode, setFocusMode] = useState("general");
  const [input, setInput] = useState("");
  const [attachedImage, setAttachedImage] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [customApiKey, setCustomApiKey] = useState(
    () => localStorage.getItem("threeyoga_gemini_api_key") || ""
  );

  const fileInputRef = useRef(null);
  const chatEndRef = useRef(null);
  const pendingPromptAfterUploadRef = useRef("");

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0],
    [sessions, activeSessionId]
  );

  const messages = activeSession?.messages || [];

  const userBmi = useMemo(() => {
    const h = parseFloat(user?.height);
    const w = parseFloat(user?.weight);
    if (!h || !w) return null;
    return (w / ((h / 100) * (h / 100))).toFixed(1);
  }, [user?.height, user?.weight]);

  const persistSessions = (nextSessions) => {
    setSessions(nextSessions);
    try {
      // Avoid storing huge base64 strings inside localStorage quota by stripping older image blobs if needed
      const compact = nextSessions.map((s) => ({
        ...s,
        messages: s.messages.map((m, idx, arr) => ({
          ...m,
          image: idx >= arr.length - 4 ? m.image : undefined,
        })),
      }));
      localStorage.setItem(storageKey, JSON.stringify(compact));
    } catch {
      // Ignore quota errors
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isTyping, activeSessionId]);

  const nowTime = () =>
    new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });

  const handleCreateNewSession = () => {
    const fresh = createEmptySession();
    persistSessions([fresh, ...sessions]);
    setActiveSessionId(fresh.id);
    setInput("");
    setAttachedImage(null);
  };

  const handleDeleteSession = (idToDelete, e) => {
    e.stopPropagation();
    const remaining = sessions.filter((s) => s.id !== idToDelete);
    if (remaining.length === 0) {
      const fresh = createEmptySession();
      persistSessions([fresh]);
      setActiveSessionId(fresh.id);
    } else {
      persistSessions(remaining);
      if (activeSessionId === idToDelete) {
        setActiveSessionId(remaining[0].id);
      }
    }
  };

  const handleImageSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setAttachedImage(dataUrl);
      if (pendingPromptAfterUploadRef.current) {
        setInput(pendingPromptAfterUploadRef.current);
        pendingPromptAfterUploadRef.current = "";
      }
    } catch {
      // Ignore invalid image
    }
    e.target.value = "";
  };

  const handlePasteClipboard = async (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          try {
            const dataUrl = await compressImageFile(file);
            setAttachedImage(dataUrl);
          } catch {
            // Ignore
          }
        }
        break;
      }
    }
  };

  const sendPrompt = async (promptText, imageToUse = attachedImage, baseMessages = messages) => {
    const trimmed = (promptText || "").trim();
    if ((!trimmed && !imageToUse) || isTyping) return;

    const userMsg = {
      sender: "user",
      text: trimmed || "Phân tích hình ảnh đính kèm giúp mình",
      image: imageToUse || null,
      time: nowTime(),
    };

    const updatedMsgs = [...baseMessages, userMsg];
    const autoTitle =
      baseMessages.length === 0
        ? (trimmed || "Phân tích hình ảnh").slice(0, 38)
        : activeSession.title;

    const nextSessionsAfterUser = sessions.map((s) =>
      s.id === activeSession.id
        ? { ...s, title: autoTitle, updatedAt: nowTime(), messages: updatedMsgs }
        : s
    );
    persistSessions(nextSessionsAfterUser);
    setInput("");
    setAttachedImage(null);
    setIsTyping(true);

    try {
      const res = await api.post("AIController.php", {
        botType: "pt_coach",
        userId: user?.id || 0,
        focusMode,
        message: trimmed,
        imageDataUrl: imageToUse || "",
        history: baseMessages
          .slice(-6)
          .map((m) => ({ sender: m.sender, text: m.text })),
        apiKey: customApiKey,
      });

      if (res.data?.success) {
        const botMsg = {
          sender: "bot",
          engine: res.data.engine || "THREE AI PT",
          text: res.data.reply,
          suggestions: Array.isArray(res.data.suggestions)
            ? res.data.suggestions
            : [],
          time: nowTime(),
        };
        persistSessions(
          nextSessionsAfterUser.map((s) =>
            s.id === activeSession.id
              ? { ...s, updatedAt: nowTime(), messages: [...updatedMsgs, botMsg] }
              : s
          )
        );
      } else {
        throw new Error("API error");
      }
    } catch {
      const errMsg = {
        sender: "bot",
        engine: "THREE AI PT",
        text: "Kết nối tới máy chủ AI đang gián đoạn tạm thời. Bạn vui lòng kiểm tra lại kết nối hoặc thử gửi lại câu hỏi nhé!",
        suggestions: ["Thử hỏi lại về bài tập giãn cơ lưng"],
        time: nowTime(),
      };
      persistSessions(
        nextSessionsAfterUser.map((s) =>
          s.id === activeSession.id
            ? { ...s, messages: [...updatedMsgs, errMsg] }
            : s
        )
      );
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    void sendPrompt(input, attachedImage, messages);
  };

  const handleRegenerateLast = () => {
    if (isTyping || messages.length < 2) return;
    // Find last user message
    let lastUserIdx = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender === "user") {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx === -1) return;
    const targetUserMsg = messages[lastUserIdx];
    const historyUpToBefore = messages.slice(0, lastUserIdx);
    void sendPrompt(targetUserMsg.text, targetUserMsg.image, historyUpToBefore);
  };

  const handleCopyText = (text, idx) => {
    navigator.clipboard?.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 1800);
  };

  const handleStarterCardClick = (card) => {
    setFocusMode(card.mode);
    if (card.triggerUpload) {
      pendingPromptAfterUploadRef.current = card.prompt;
      fileInputRef.current?.click();
    } else {
      void sendPrompt(card.prompt, null, messages);
    }
  };

  const userSlug = (user?.username || "")
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="h-[calc(100vh-69px)] w-full flex bg-[#F8F6FC] text-[#111827] overflow-hidden">
      {/* ===================================================================== */}
      {/* LEFT SIDEBAR: MULTI-SESSION CHAT HISTORY & REAL HEALTH BIO            */}
      {/* ===================================================================== */}
      {showHistorySidebar && (
        <aside className="hidden lg:flex w-72 bg-white border-r border-purple-100/90 flex-col shrink-0 h-full">
          {/* New Chat Button */}
          <div className="p-4 border-b border-purple-100/70">
            <button
              type="button"
              onClick={handleCreateNewSession}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:from-[#6D28D9] hover:to-[#7E22CE] text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-purple-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <HiOutlinePlus className="text-base" />
              <span>Cuộc trò chuyện mới</span>
            </button>
          </div>

          {/* Session List */}
          <div className="px-3 pt-3 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-gray-400">
            Lịch sử phiên tư vấn ({sessions.length})
          </div>
          <div className="flex-1 overflow-y-auto px-2.5 py-1.5 space-y-1">
            {sessions.map((sess) => {
              const isSelected = sess.id === activeSession?.id;
              return (
                <div
                  key={sess.id}
                  onClick={() => setActiveSessionId(sess.id)}
                  className={`group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs cursor-pointer transition-all ${
                    isSelected
                      ? "bg-[#F3EEFF] text-[#5B21B6] font-bold border border-purple-200/70"
                      : "text-gray-600 hover:bg-gray-50 font-medium"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{sess.title}</p>
                    <p className="text-[10px] text-gray-400 font-normal mt-0.5">
                      {sess.messages.length} tin nhắn • {sess.updatedAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteSession(sess.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition cursor-pointer"
                    title="Xóa phiên trò chuyện"
                  >
                    <HiOutlineTrash className="text-sm" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Real Member Health Summary Card */}
          <div className="p-3.5 m-3 rounded-2xl bg-gradient-to-br from-[#FAF8FF] to-[#F3EEFF] border border-purple-100">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                Hồ sơ thể trạng
              </span>
              {user ? (
                <Link
                  to={user.role === "admin" ? "/admin/profile" : userSlug ? `/user/${userSlug}` : "/user"}
                  className="text-[11px] font-bold text-[#F59E0B] hover:underline"
                >
                  Cập nhật →
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="text-[11px] font-bold text-[#7C3AED] hover:underline"
                >
                  Đăng nhập →
                </Link>
              )}
            </div>
            {!user ? (
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Đăng nhập tài khoản hội viên để AI tự động đồng bộ chiều cao, cân nặng &amp; mục tiêu tập luyện của bạn.
              </p>
            ) : user?.height && user?.weight ? (
              <div className="space-y-1 text-xs text-gray-700">
                <div className="flex items-center justify-between">
                  <span>Cao / Nặng:</span>
                  <strong className="text-gray-900">
                    {user.height}cm • {user.weight}kg
                  </strong>
                </div>
                {userBmi && (
                  <div className="flex items-center justify-between">
                    <span>Chỉ số BMI:</span>
                    <strong className="text-[#6D28D9]">{userBmi}</strong>
                  </div>
                )}
                {user.fitness_goal && (
                  <p className="text-[11px] text-gray-500 truncate pt-0.5">
                    🎯 {user.fitness_goal}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Bạn chưa lưu chiều cao &amp; cân nặng. Cập nhật để AI cá nhân hóa bài tập chính xác hơn.
              </p>
            )}
          </div>
        </aside>
      )}

      {/* ===================================================================== */}
      {/* MAIN STUDIO CANVAS                                                    */}
      {/* ===================================================================== */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* 1. TOP TOOLBAR */}
        <header className="h-15 px-4 sm:px-6 bg-white/85 backdrop-blur-md border-b border-purple-100/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowHistorySidebar((p) => !p)}
              className="hidden lg:flex w-9 h-9 rounded-xl bg-gray-50 hover:bg-[#F3EEFF] text-gray-600 hover:text-[#7C3AED] items-center justify-center transition cursor-pointer"
              title="Đóng/Mở lịch sử trò chuyện"
            >
              <HiOutlineMenuAlt2 className="text-lg" />
            </button>

            <div className="flex items-center gap-2.5">
              <img
                src="/images/logo/logo.png"
                alt="THREE AI PT"
                className="w-8 h-8 object-contain"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-black text-sm sm:text-base tracking-tight text-[#111827]">
                    THREE AI PT
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#F3EEFF] text-[#7C3AED] text-[10px] font-extrabold uppercase tracking-wider">
                    Gemini Vision &amp; Coach
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Focus Mode Selector Pills */}
          <div className="hidden xl:flex items-center gap-1.5 bg-[#F6F3FF] p-1 rounded-2xl border border-purple-100">
            {FOCUS_MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setFocusMode(m.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  focusMode === m.key
                    ? "bg-white text-[#6D28D9] shadow-xs"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                <span>{m.icon}</span>
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCreateNewSession}
              className="lg:hidden px-3 py-1.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold cursor-pointer"
            >
              + Mới
            </button>
            <button
              type="button"
              onClick={() => setShowKeyModal((p) => !p)}
              className="px-3 py-1.5 rounded-xl bg-gray-50 hover:bg-[#F3EEFF] border border-gray-200 hover:border-purple-200 text-gray-700 hover:text-[#6D28D9] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              title="Cấu hình Gemini API Key"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <HiOutlineKey className="text-sm" />
              <span className="hidden sm:inline">API Key</span>
            </button>
          </div>
        </header>

        {/* Optional API Key Drawer */}
        {showKeyModal && (
          <div className="px-6 py-3 bg-[#1E162B] text-white flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shrink-0">
            <p className="text-purple-200">
              <strong className="text-emerald-300">
                ● Hệ thống tự động đọc GEMINI_API_KEY trong backend/.env.
              </strong>{" "}
              Bạn cũng có thể nhập khóa riêng trên trình duyệt tại đây:
            </p>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="password"
                value={customApiKey}
                onChange={(e) => {
                  setCustomApiKey(e.target.value);
                  localStorage.setItem("threeyoga_gemini_api_key", e.target.value);
                }}
                placeholder="Dán GEMINI_API_KEY tùy chọn..."
                className="w-full sm:w-72 px-3 py-1.5 rounded-lg bg-white/10 border border-purple-500/40 text-white placeholder-purple-300/60 focus:outline-none focus:border-[#F59E0B]"
              />
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="px-3.5 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] font-bold cursor-pointer"
              >
                Xong
              </button>
            </div>
          </div>
        )}

        {/* 2. SCROLLABLE CONVERSATION AREA */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
          <div className="max-w-4xl mx-auto">
            {messages.length === 0 ? (
              /* EMPTY STATE HERO (Modern Gemini / ChatGPT Studio Welcome) */
              <div className="min-h-[58vh] flex flex-col items-center justify-center text-center py-8">
                <div className="relative mb-5">
                  <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#7C3AED]/25 to-[#F59E0B]/25 blur-xl" />
                  <img
                    src="/images/logo/logo.png"
                    alt="THREEYOGA Mascot"
                    className="relative w-20 h-20 object-contain drop-shadow-md"
                  />
                </div>

                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111827] mb-2">
                  Xin chào{" "}
                  <span className="bg-gradient-to-r from-[#7C3AED] to-[#F59E0B] bg-clip-text text-transparent">
                    {user?.full_name || user?.username || "bạn"}
                  </span>
                  , hôm nay mình tập gì?
                </h1>
                <p className="text-sm text-gray-500 max-w-xl mb-9">
                  Hỏi bất kỳ vấn đề nào về kỹ thuật Yoga/Gym, đau mỏi cơ khớp, hoặc{" "}
                  <strong className="text-[#7C3AED]">
                    tải ảnh tư thế tập / bữa ăn
                  </strong>{" "}
                  lên để huấn luyện viên AI phân tích trực tiếp.
                </p>

                {/* 4 Visual Smart Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-3xl text-left">
                  {VISUAL_STARTERS.map((card, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleStarterCardClick(card)}
                      className="group p-5 rounded-2xl bg-white hover:bg-[#FAF7FF] border border-purple-100 hover:border-[#8B5CF6] shadow-xs hover:shadow-md transition-all flex flex-col justify-between cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2.5">
                          <span className="text-2xl">{card.icon}</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F3EEFF] text-[#7C3AED] text-[10px] font-extrabold uppercase tracking-wider">
                            {card.badge}
                          </span>
                        </div>
                        <h3 className="font-extrabold text-sm text-[#111827] group-hover:text-[#6D28D9] mb-1">
                          {card.title}
                        </h3>
                        <p className="text-xs text-gray-500 leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                      <span className="text-[11px] font-bold text-[#7C3AED] mt-3 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                        {card.triggerUpload ? "Chọn ảnh để phân tích →" : "Bắt đầu tư vấn →"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* CONVERSATION MESSAGES STREAM */
              <div className="space-y-6 pb-4">
                {messages.map((msg, idx) =>
                  msg.sender === "user" ? (
                    <div key={idx} className="flex justify-end">
                      <div className="max-w-xl space-y-2 flex flex-col items-end">
                        {msg.image && (
                          <img
                            src={msg.image}
                            alt="Ảnh đính kèm"
                            className="max-h-60 rounded-2xl border-2 border-purple-200 shadow-sm object-cover"
                          />
                        )}
                        <div className="bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] text-white text-sm px-5 py-3.5 rounded-3xl rounded-tr-sm shadow-sm">
                          <p className="leading-relaxed whitespace-pre-line">
                            {msg.text}
                          </p>
                        </div>
                        <span className="text-[10px] text-gray-400 pr-1">
                          {msg.time}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div key={idx} className="flex items-start gap-3.5">
                      <div className="w-9 h-9 rounded-2xl bg-white border border-purple-100 shadow-xs flex items-center justify-center shrink-0 mt-0.5">
                        <img
                          src="/images/logo/logo.png"
                          alt="THREE AI PT"
                          className="w-6 h-6 object-contain"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-xs font-extrabold text-[#6D28D9]">
                            {msg.engine || "THREE AI PT"}
                          </span>
                          <span className="text-[11px] text-gray-400">
                            • {msg.time}
                          </span>
                        </div>

                        <div className="bg-white rounded-3xl rounded-tl-sm px-6 py-5 shadow-xs border border-purple-100/90">
                          <RichMarkdownMessage text={msg.text} />

                          {/* Action Toolbar under AI message */}
                          <div className="mt-4 pt-3 border-t border-gray-100 flex items-center gap-3 text-xs text-gray-400">
                            <button
                              type="button"
                              onClick={() => handleCopyText(msg.text, idx)}
                              className="inline-flex items-center gap-1 hover:text-[#7C3AED] font-semibold transition cursor-pointer"
                            >
                              {copiedIndex === idx ? (
                                <>
                                  <HiOutlineCheck className="text-emerald-600 text-sm" />
                                  <span className="text-emerald-600">Đã sao chép</span>
                                </>
                              ) : (
                                <>
                                  <HiOutlineClipboardCopy className="text-sm" />
                                  <span>Sao chép</span>
                                </>
                              )}
                            </button>

                            {idx === messages.length - 1 && (
                              <button
                                type="button"
                                onClick={handleRegenerateLast}
                                disabled={isTyping}
                                className="inline-flex items-center gap-1 hover:text-[#7C3AED] font-semibold transition cursor-pointer"
                              >
                                <HiOutlineRefresh className="text-sm" />
                                <span>Tạo lại</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Dynamic Follow-up Suggestion Chips on latest bot message */}
                        {idx === messages.length - 1 &&
                          !isTyping &&
                          Array.isArray(msg.suggestions) &&
                          msg.suggestions.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {msg.suggestions.map((sug, sIdx) => (
                                <button
                                  key={sIdx}
                                  type="button"
                                  onClick={() =>
                                    void sendPrompt(sug, null, messages)
                                  }
                                  className="px-3.5 py-1.5 rounded-full bg-white hover:bg-[#7C3AED] text-[#6D28D9] hover:text-white border border-purple-200 text-xs font-semibold shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                                >
                                  <HiOutlineSparkles className="text-xs shrink-0" />
                                  <span>{sug}</span>
                                </button>
                              ))}
                            </div>
                          )}
                      </div>
                    </div>
                  )
                )}

                {isTyping && (
                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-2xl bg-white border border-purple-100 shadow-xs flex items-center justify-center shrink-0">
                      <img
                        src="/images/logo/logo.png"
                        alt="THREE AI PT"
                        className="w-6 h-6 object-contain animate-pulse"
                      />
                    </div>
                    <div className="bg-white rounded-3xl rounded-tl-sm px-5 py-3.5 border border-purple-100 shadow-xs flex items-center gap-2 text-xs font-bold text-[#7C3AED]">
                      <span className="w-2 h-2 rounded-full bg-[#7C3AED] animate-bounce" />
                      <span
                        className="w-2 h-2 rounded-full bg-[#A855F7] animate-bounce"
                        style={{ animationDelay: "150ms" }}
                      />
                      <span
                        className="w-2 h-2 rounded-full bg-[#F59E0B] animate-bounce"
                        style={{ animationDelay: "300ms" }}
                      />
                      <span className="ml-1">
                        THREE AI PT đang phân tích chuyên môn...
                      </span>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* 3. FLOATING MULTIMODAL COMPOSER DOCK */}
        <div className="px-4 sm:px-8 pb-4 pt-2 bg-gradient-to-t from-[#F8F6FC] via-[#F8F6FC] to-transparent shrink-0">
          <form
            onSubmit={handleSubmit}
            className="max-w-4xl mx-auto bg-white rounded-3xl border border-purple-200/90 focus-within:border-[#7C3AED] shadow-[0_12px_36px_rgba(109,40,217,0.08)] p-2.5 transition-all"
          >
            {/* Attached Image Preview */}
            {attachedImage && (
              <div className="px-3 pt-2 pb-3 flex items-center gap-3 border-b border-gray-100 mb-2">
                <div className="relative inline-block">
                  <img
                    src={attachedImage}
                    alt="Preview"
                    className="h-16 w-16 rounded-xl object-cover border border-purple-200"
                  />
                  <button
                    type="button"
                    onClick={() => setAttachedImage(null)}
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-gray-900 text-white flex items-center justify-center text-xs hover:bg-red-500 transition cursor-pointer"
                    title="Gỡ ảnh"
                  >
                    <HiOutlineX />
                  </button>
                </div>
                <div className="text-xs text-gray-500">
                  <p className="font-bold text-[#6D28D9]">
                    Đã đính kèm ảnh phân tích
                  </p>
                  <p>Nhấn gửi để Gemini Vision nhận diện tư thế hoặc bữa ăn.</p>
                </div>
              </div>
            )}

            <div className="flex items-end gap-2">
              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageSelect}
                className="hidden"
              />

              {/* Upload Image Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-10 h-10 rounded-2xl bg-[#F6F3FF] hover:bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center text-xl shrink-0 transition cursor-pointer"
                title="Tải ảnh tư thế tập hoặc bữa ăn (hoặc Ctrl+V để dán ảnh)"
              >
                <HiOutlinePhotograph />
              </button>

              {/* Auto-growing Textarea */}
              <textarea
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
                }}
                onPaste={handlePasteClipboard}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.target.style.height = "auto";
                    void sendPrompt(input, attachedImage, messages);
                  }
                }}
                placeholder="Hỏi kỹ thuật Yoga, chế độ ăn, hoặc dán ảnh (Ctrl+V) để AI phân tích..."
                className="flex-1 max-h-32 py-2.5 px-2 bg-transparent text-sm text-gray-800 placeholder-gray-400 focus:outline-none resize-none leading-relaxed"
              />

              {/* Send Button */}
              <button
                type="submit"
                disabled={isTyping || (!input.trim() && !attachedImage)}
                className="h-10 px-5 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:from-[#6D28D9] hover:to-[#7E22CE] disabled:opacity-40 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-purple-500/25 transition-all shrink-0 cursor-pointer"
              >
                Gửi ↑
              </button>
            </div>
          </form>

          <p className="text-[11px] text-gray-400 text-center mt-2">
            Hỗ trợ đính kèm hình ảnh • Nhấn Enter để gửi, Shift + Enter để xuống dòng.
          </p>
        </div>
      </div>
    </div>
  );
}
