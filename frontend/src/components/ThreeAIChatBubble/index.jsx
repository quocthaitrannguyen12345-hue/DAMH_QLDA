import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import api from "../../API/api";

const STORAGE_KEY = "threeyoga_sales_chatbot_v2";

const DEFAULT_MESSAGES = [
  {
    sender: "bot",
    text: "Chào bạn! Mình là Chatbot Tư vấn Gói tập & Cửa hàng THREEYOGA 🛍️\nBạn đang quan tâm đến Gói hội viên (590k / 990k / 1.490k), Lịch lớp Yoga hay muốn tìm mua Thảm tập, Phụ kiện & Thực phẩm bổ sung?",
    followUp: "Hãy chọn nhanh một danh mục bên dưới hoặc nhập tên sản phẩm bạn cần tìm nhé!",
    products: [],
    suggestedAction: { label: "Xem Gói hội viên →", path: "/service" },
    time: "Hôm nay",
  },
];

const QUICK_SALES_PROMPTS = [
  "So sánh 3 gói hội viên",
  "Mua Thảm tập & Phụ kiện Yoga",
  "Thực phẩm bổ sung Whey / BCAA",
  "Thiết bị & Tạ tập tại nhà",
  "Combo cho người mới bắt đầu",
  "Xem lịch 4 lớp Yoga",
];

export default function ThreeAIChatBubble() {
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);

  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch {
      // Fallback
    }
    return DEFAULT_MESSAGES;
  });

  const updateMessages = (updater) => {
    setMessages((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  useEffect(() => {
    const handleOpenEvent = (e) => {
      setIsOpen(true);
      if (e.detail?.prompt) {
        void sendQuestion(e.detail.prompt);
      }
    };
    window.addEventListener("open-three-ai", handleOpenEvent);
    return () => window.removeEventListener("open-three-ai", handleOpenEvent);
  }, []);

  useEffect(() => {
    if (isOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isTyping]);

  const getNowTime = () =>
    new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });

  const sendQuestion = async (questionText) => {
    const trimmed = (questionText || "").trim();
    if (!trimmed || isTyping) return;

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
        message: trimmed,
      });
      if (res.data?.success) {
        updateMessages((prev) => [
          ...prev,
          {
            sender: "bot",
            text: res.data.reply,
            followUp: res.data.followUp,
            products: res.data.products || [],
            suggestedAction: res.data.suggestedAction,
            time: getNowTime(),
          },
        ]);
      } else {
        throw new Error("Fallback");
      }
    } catch {
      updateMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "THREEYOGA hiện có 3 gói hội viên (Khởi đầu 590k, Cân bằng 990k, Bứt phá 1.490k) cùng cửa hàng Thảm tập, Phụ kiện Yoga và Whey Protein chính hãng.",
          followUp: "Bạn muốn xem bảng giá gói tập hay cửa hàng sản phẩm?",
          products: [],
          suggestedAction: { label: "Mở Cửa hàng Sản phẩm →", path: "/product" },
          time: getNowTime(),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input;
    setInput("");
    void sendQuestion(text);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* 1. SALES & PACKAGE CHATBOX POPUP */}
      {isOpen && (
        <div className="mb-3 w-[360px] sm:w-[420px] h-[560px] max-h-[84vh] bg-white rounded-3xl shadow-2xl border border-purple-200/90 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-[#1E162B] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="relative">
                <img
                  src="/images/logo/logo.png"
                  alt="THREE AI Shop"
                  className="w-10 h-10 rounded-full object-contain bg-white/10 p-1"
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#1E162B]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="text-sm font-black tracking-wide text-white">
                    THREE AI • TƯ VẤN &amp; SHOP
                  </h4>
                </div>
                <p className="text-[11px] text-purple-200">
                  Tư vấn gói tập, lịch lớp &amp; sản phẩm 24/7
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate("/ai-coach");
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FCD34D] text-[10px] font-extrabold transition cursor-pointer"
                  title="Chuyển sang AI Huấn luyện viên cá nhân (THREE AI PT)"
                >
                  ✦ AI PT →
                </button>
              )}
              <button
                type="button"
                onClick={() => updateMessages(DEFAULT_MESSAGES)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-purple-200 flex items-center justify-center text-xs transition cursor-pointer"
                title="Làm mới đoạn chat"
              >
                ↻
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-red-500/80 text-white flex items-center justify-center text-xs font-bold transition cursor-pointer"
                title="Thu gọn"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#FAF8FF]">
            {messages.map((msg, idx) =>
              msg.sender === "user" ? (
                <div key={idx} className="flex justify-end">
                  <div className="bg-[#EDE9FE] text-[#5B21B6] font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-2xl rounded-tr-sm max-w-[82%] shadow-xs">
                    <p>{msg.text}</p>
                    <span className="block text-[10px] text-purple-400 text-right mt-1">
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
                  <div className="max-w-[88%] space-y-2">
                    <div className="bg-white border border-purple-100 text-gray-700 text-xs sm:text-sm p-3.5 rounded-2xl rounded-tl-sm shadow-xs space-y-2 leading-relaxed">
                      <p className="whitespace-pre-line">{msg.text}</p>
                      {msg.followUp && (
                        <p className="text-[#7C3AED] font-bold text-xs">
                          {msg.followUp}
                        </p>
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
                <span>Đang tìm gói tập &amp; sản phẩm phù hợp...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Sales Prompts */}
          <div className="px-3.5 py-2.5 bg-white border-t border-purple-100/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {QUICK_SALES_PROMPTS.map((prompt, i) => (
              <button
                key={i}
                type="button"
                onClick={() => void sendQuestion(prompt)}
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#F3EEFF] text-[#6D28D9] hover:bg-[#7C3AED] hover:text-white whitespace-nowrap transition-colors shrink-0 cursor-pointer"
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
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về gói tập, thảm tập, tạ tay, Whey..."
              className="flex-1 text-xs sm:text-sm px-4 py-2.5 rounded-full bg-gray-50 border border-gray-200 focus:outline-none focus:border-[#7C3AED] text-gray-800"
            />
            <button
              type="submit"
              disabled={isTyping}
              className="w-9 h-9 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-md shadow-purple-500/25 transition cursor-pointer"
              title="Gửi tin nhắn"
            >
              ➤
            </button>
          </form>
        </div>
      )}

      {/* 2. FLOATING BUBBLE BUTTON */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="group flex items-center gap-2.5 px-5 py-3 rounded-full bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#9333EA] hover:from-[#5B21B6] hover:to-[#7E22CE] text-white font-extrabold text-xs sm:text-sm shadow-2xl shadow-purple-700/40 hover:scale-105 transition-all duration-300 cursor-pointer border border-purple-400/30"
      >
        <span className="text-[#FCD34D] text-base leading-none animate-pulse">
          ✦
        </span>
        <span className="tracking-wide">
          {isOpen ? "Đóng Chatbox" : "THREE AI"}
        </span>
      </button>
    </div>
  );
}
