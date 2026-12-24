import React, { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import api from "../../../API/api";
import Notification from "../../../components/Notification";

const EMPTY_FAQ = {
  id: null,
  category: "Phòng tập & Giờ mở cửa",
  question: "",
  keywords: "",
  answer: "",
  action_label: "",
  action_path: "/service",
  sort_order: 10,
  is_active: 1,
};

const STATUS_BADGE = {
  waiting_staff: {
    label: "Chờ nhân viên",
    cls: "bg-amber-100 text-amber-800 border border-amber-300",
  },
  staff_handling: {
    label: "Đang hỗ trợ",
    cls: "bg-sky-100 text-sky-800 border border-sky-300",
  },
  bot_active: {
    label: "AI tự động",
    cls: "bg-emerald-100 text-emerald-800 border border-emerald-200",
  },
  closed: {
    label: "Đã hoàn tất",
    cls: "bg-gray-100 text-gray-600 border border-gray-200",
  },
};

export default function ChatbotManagement() {
  const adminUser = useSelector((state) => state.auth.user);

  const [activeTab, setActiveTab] = useState("inbox");
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  const [stats, setStats] = useState({
    totalConversations: 0,
    waitingStaff: 0,
    staffHandling: 0,
    botActive: 0,
    closedCount: 0,
    totalMessages: 0,
    totalFaqs: 0,
    activeFaqs: 0,
  });

  const [conversations, setConversations] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedConvId, setSelectedConvId] = useState(null);
  const [selectedConv, setSelectedConv] = useState(null);
  const [convMessages, setConvMessages] = useState([]);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const [faqs, setFaqs] = useState([]);
  const [faqSearch, setFaqSearch] = useState("");
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [faqForm, setFaqForm] = useState(EMPTY_FAQ);
  const [savingFaq, setSavingFaq] = useState(false);

  const [settings, setSettings] = useState({
    bot_name: "THREE AI • TRỢ LÝ ẢO",
    welcome_message: "",
    custom_prompt_note: "",
    auto_handoff_enabled: "1",
    gemini_configured: false,
    gemini_model: "gemini-2.5-flash",
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const notify = (message, type = "success") =>
    setNotification({ message, type });

  const loadOverview = useCallback(async (preserveSelection = true) => {
    try {
      const res = await api.get("ChatbotAdminController.php", {
        params: { action: "overview" },
      });
      if (res.data?.success) {
        setStats(res.data.stats || {});
        const convList = res.data.conversations || [];
        setConversations(convList);
        setFaqs(res.data.faqs || []);
        if (res.data.settings) {
          setSettings((prev) => ({ ...prev, ...res.data.settings }));
        }
        if (convList.length > 0) {
          setSelectedConvId((prevId) => {
            if (
              preserveSelection &&
              prevId &&
              convList.some((c) => Number(c.id) === Number(prevId))
            ) {
              return prevId;
            }
            return Number(convList[0].id);
          });
        }
      }
    } catch {
      notify("Không thể tải dữ liệu quản trị Chatbot", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadConversationDetail = useCallback(async (cid) => {
    if (!cid) return;
    try {
      const res = await api.get("ChatbotAdminController.php", {
        params: { action: "messages", conversation_id: cid },
      });
      if (res.data?.success) {
        setSelectedConv(res.data.conversation || null);
        setConvMessages(res.data.messages || []);
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  useEffect(() => {
    if (selectedConvId) {
      void loadConversationDetail(selectedConvId);
    }
  }, [selectedConvId, loadConversationDetail]);

  useEffect(() => {
    if (activeTab !== "inbox") return undefined;
    const timer = setInterval(() => {
      void loadOverview(true);
      if (selectedConvId) {
        void loadConversationDetail(selectedConvId);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [activeTab, loadConversationDetail, loadOverview, selectedConvId]);

  const handleSendStaffReply = async (e) => {
    e.preventDefault();
    if (!selectedConvId || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      const staffName =
        adminUser?.full_name ||
        adminUser?.username ||
        "Quản trị viên THREEYOGA";
      const res = await api.post("ChatbotAdminController.php", {
        action: "staffReply",
        conversationId: selectedConvId,
        staffName,
        message: replyText.trim(),
      });
      if (res.data?.success) {
        setReplyText("");
        notify("Đã gửi phản hồi trực tiếp cho khách hàng!");
        await loadConversationDetail(selectedConvId);
        await loadOverview(true);
      } else {
        notify(res.data?.message || "Gửi phản hồi thất bại", "error");
      }
    } catch {
      notify("Lỗi kết nối khi gửi phản hồi", "error");
    } finally {
      setSendingReply(false);
    }
  };

  const handleChangeConvStatus = async (newStatus) => {
    if (!selectedConvId) return;
    try {
      const res = await api.post("ChatbotAdminController.php", {
        action: "updateConversationStatus",
        conversationId: selectedConvId,
        status: newStatus,
      });
      if (res.data?.success) {
        notify(
          newStatus === "bot_active"
            ? "Đã chuyển phiên chat về lại cho Trợ lý AI"
            : "Đã đóng phiên hỗ trợ",
        );
        await loadConversationDetail(selectedConvId);
        await loadOverview(true);
      }
    } catch {
      notify("Không thể cập nhật trạng thái hội thoại", "error");
    }
  };

  const openAddFaq = () => {
    setFaqForm({ ...EMPTY_FAQ, sort_order: faqs.length + 1 });
    setShowFaqModal(true);
  };

  const openEditFaq = (item) => {
    setFaqForm({
      id: Number(item.id),
      category: item.category || "Chung",
      question: item.question || "",
      keywords: item.keywords || "",
      answer: item.answer || "",
      action_label: item.action_label || "",
      action_path: item.action_path || "/service",
      sort_order: Number(item.sort_order || 10),
      is_active: Number(item.is_active) === 1 ? 1 : 0,
    });
    setShowFaqModal(true);
  };

  const handleSaveFaq = async (e) => {
    e.preventDefault();
    if (!faqForm.question.trim() || !faqForm.answer.trim()) {
      notify("Vui lòng nhập Câu hỏi và Câu trả lời FAQ", "error");
      return;
    }
    setSavingFaq(true);
    try {
      const res = await api.post("ChatbotAdminController.php", {
        action: "saveFaq",
        ...faqForm,
      });
      if (res.data?.success) {
        notify(res.data.message || "Đã lưu câu hỏi FAQ");
        setShowFaqModal(false);
        await loadOverview(true);
      } else {
        notify(res.data?.message || "Lưu FAQ thất bại", "error");
      }
    } catch {
      notify("Lỗi kết nối khi lưu FAQ", "error");
    } finally {
      setSavingFaq(false);
    }
  };

  const handleToggleFaq = async (id) => {
    try {
      const res = await api.post("ChatbotAdminController.php", {
        action: "toggleFaq",
        id,
      });
      if (res.data?.success) {
        notify("Đã cập nhật trạng thái hiển thị FAQ");
        await loadOverview(true);
      }
    } catch {
      notify("Lỗi khi đổi trạng thái FAQ", "error");
    }
  };

  const handleDeleteFaq = async (id) => {
    if (!window.confirm("Bạn có chắc muốn xóa câu hỏi thường gặp này?")) return;
    try {
      const res = await api.post("ChatbotAdminController.php", {
        action: "deleteFaq",
        id,
      });
      if (res.data?.success) {
        notify("Đã xóa câu hỏi FAQ");
        await loadOverview(true);
      }
    } catch {
      notify("Không thể xóa câu hỏi FAQ", "error");
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await api.post("ChatbotAdminController.php", {
        action: "saveSettings",
        bot_name: settings.bot_name,
        welcome_message: settings.welcome_message,
        custom_prompt_note: settings.custom_prompt_note,
        auto_handoff_enabled: settings.auto_handoff_enabled,
      });
      if (res.data?.success) {
        notify("Đã lưu cấu hình Chatbot & System Prompt!");
        if (res.data.settings) {
          setSettings((prev) => ({ ...prev, ...res.data.settings }));
        }
      }
    } catch {
      notify("Lỗi kết nối khi lưu cấu hình", "error");
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredConversations = conversations.filter((c) =>
    statusFilter === "all" ? true : c.status === statusFilter,
  );

  const filteredFaqs = faqs.filter((f) => {
    if (!faqSearch.trim()) return true;
    const kw = faqSearch.toLowerCase();
    return (
      (f.question || "").toLowerCase().includes(kw) ||
      (f.category || "").toLowerCase().includes(kw) ||
      (f.keywords || "").toLowerCase().includes(kw)
    );
  });

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-gray-900">
            Quản trị Trợ lý ảo &amp; Chatbot THREE AI
          </h1>
          <p className="text-sm text-gray-500">
            Tiếp nhận hội thoại khách hàng cần nhân viên hỗ trợ, quản lý kho tri
            thức FAQ và cấu hình System Prompt
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview(true)}
          className="px-4 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#6D28D9] text-xs font-extrabold border border-purple-200 transition cursor-pointer self-start sm:self-auto"
        >
          ↻ Làm mới dữ liệu
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 shadow-2xs">
          <p className="text-xs font-bold text-amber-700 uppercase">
            Chờ nhân viên tiếp nhận
          </p>
          <p className="text-3xl font-black text-amber-900 mt-1">
            {stats.waitingStaff || 0}
          </p>
          <p className="text-xs text-amber-700 mt-1">
            Phiên yêu cầu tư vấn trực tiếp
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 shadow-2xs">
          <p className="text-xs font-bold text-sky-700 uppercase">
            Nhân viên đang hỗ trợ
          </p>
          <p className="text-3xl font-black text-sky-900 mt-1">
            {stats.staffHandling || 0}
          </p>
          <p className="text-xs text-sky-700 mt-1">
            Đang trao đổi trực tiếp với khách
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 shadow-2xs">
          <p className="text-xs font-bold text-[#6D28D9] uppercase">
            Tổng phiên &amp; Tin nhắn
          </p>
          <p className="text-3xl font-black text-gray-900 mt-1">
            {stats.totalConversations || 0}
            <span className="text-sm font-bold text-purple-600 ml-2">
              ({stats.totalMessages || 0} tin)
            </span>
          </p>
          <p className="text-xs text-purple-700 mt-1">
            AI đang tự động: {stats.botActive || 0} phiên
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-2xs">
          <p className="text-xs font-bold text-emerald-700 uppercase">
            Kho tri thức FAQ
          </p>
          <p className="text-3xl font-black text-emerald-900 mt-1">
            {stats.activeFaqs || 0}
            <span className="text-sm font-bold text-emerald-600 ml-1">
              / {stats.totalFaqs || 0}
            </span>
          </p>
          <p className="text-xs text-emerald-700 mt-1">
            Chủ đề câu hỏi thường gặp đang bật
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("inbox")}
          className={`px-4 py-2 rounded-xl text-sm font-extrabold transition cursor-pointer ${
            activeTab === "inbox"
              ? "bg-[#7C3AED] text-white shadow-sm"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          💬 Hội thoại &amp; Hỗ trợ trực tiếp
          {(stats.waitingStaff || 0) > 0 && (
            <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-400 text-gray-950 text-xs font-black">
              {stats.waitingStaff}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("faqs")}
          className={`px-4 py-2 rounded-xl text-sm font-extrabold transition cursor-pointer ${
            activeTab === "faqs"
              ? "bg-[#7C3AED] text-white shadow-sm"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          📚 Quản lý Câu hỏi thường gặp ({faqs.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`px-4 py-2 rounded-xl text-sm font-extrabold transition cursor-pointer ${
            activeTab === "settings"
              ? "bg-[#7C3AED] text-white shadow-sm"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          ⚙️ Cấu hình Prompt &amp; Trợ lý AI
        </button>
      </div>

      {loading ? (
        <div className="p-10 text-center text-gray-500 font-semibold">
          Đang tải dữ liệu quản trị Chatbot...
        </div>
      ) : null}

      {!loading && activeTab === "inbox" && (
        <div className="flex flex-col lg:flex-row gap-5 w-full items-stretch">
          <div className="w-full lg:w-[340px] xl:w-[380px] shrink-0 bg-white rounded-2xl border border-gray-200 shadow-xs flex flex-col h-[580px] overflow-hidden">
            <div className="p-3.5 border-b border-gray-100 space-y-2.5">
              <h3 className="text-sm font-black text-gray-900">
                Danh sách phiên hội thoại
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: "all", label: "Tất cả" },
                  { key: "waiting_staff", label: "Chờ NV" },
                  { key: "staff_handling", label: "Đang hỗ trợ" },
                  { key: "bot_active", label: "AI tự động" },
                  { key: "closed", label: "Đã đóng" },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                      statusFilter === f.key
                        ? "bg-[#7C3AED] text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
              {filteredConversations.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-400">
                  Chưa có phiên hội thoại nào thuộc bộ lọc này.
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const badge =
                    STATUS_BADGE[conv.status] || STATUS_BADGE.bot_active;
                  const isSelected = Number(conv.id) === Number(selectedConvId);
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => setSelectedConvId(Number(conv.id))}
                      className={`w-full text-left p-3.5 transition cursor-pointer ${
                        isSelected
                          ? "bg-purple-50/90 border-l-4 border-[#7C3AED]"
                          : "hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-black text-gray-900 truncate">
                          #{conv.id} • {conv.customer_name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 whitespace-nowrap ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 truncate">
                        {conv.last_message || "Chưa có nội dung tin nhắn"}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1.5">
                        <span>{conv.message_count || 0} tin nhắn</span>
                        <span>{conv.updated_at}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0 bg-white rounded-2xl border border-gray-200 shadow-xs flex flex-col h-[580px] overflow-hidden">
            {selectedConv ? (
              <>
                <div className="px-5 py-3.5 bg-[#1E162B] text-white flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-black truncate">
                        Phiên #{selectedConv.id} — {selectedConv.customer_name}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 whitespace-nowrap ${
                          (
                            STATUS_BADGE[selectedConv.status] ||
                            STATUS_BADGE.bot_active
                          ).cls
                        }`}
                      >
                        {
                          (
                            STATUS_BADGE[selectedConv.status] ||
                            STATUS_BADGE.bot_active
                          ).label
                        }
                      </span>
                    </div>
                    <p className="text-xs text-purple-200 mt-0.5 break-words">
                      {selectedConv.customer_email
                        ? `Email: ${selectedConv.customer_email}`
                        : `Session: ${selectedConv.session_key}`}
                      {selectedConv.handoff_reason
                        ? ` • Yêu cầu: "${selectedConv.handoff_reason}"`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {selectedConv.status !== "bot_active" && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleChangeConvStatus("bot_active")
                        }
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer whitespace-nowrap"
                      >
                        🤖 Trả về cho AI
                      </button>
                    )}
                    {selectedConv.status !== "closed" && (
                      <button
                        type="button"
                        onClick={() => void handleChangeConvStatus("closed")}
                        className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition cursor-pointer whitespace-nowrap"
                      >
                        ✓ Đóng phiên
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF8FF]">
                  {convMessages.map((m) =>
                    m.sender === "system" ? (
                      <div key={m.id} className="flex justify-center">
                        <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs max-w-[88%] whitespace-pre-line break-words">
                          {m.message}
                        </div>
                      </div>
                    ) : m.sender === "user" ? (
                      <div key={m.id} className="flex justify-start">
                        <div className="bg-white border border-gray-200 text-gray-900 px-4 py-2.5 rounded-2xl rounded-tl-sm max-w-[78%] shadow-2xs break-words">
                          <span className="block text-[10px] font-extrabold text-[#7C3AED] mb-0.5">
                            👤 Khách hàng ({selectedConv.customer_name})
                          </span>
                          <p className="text-xs sm:text-sm whitespace-pre-line">
                            {m.message}
                          </p>
                          <span className="block text-[10px] text-gray-400 mt-1">
                            {m.formatted_time}
                          </span>
                        </div>
                      </div>
                    ) : m.sender === "staff" ? (
                      <div key={m.id} className="flex justify-end">
                        <div className="bg-sky-600 text-white px-4 py-2.5 rounded-2xl rounded-tr-sm max-w-[78%] shadow-xs break-words">
                          <span className="block text-[10px] font-extrabold text-sky-100 mb-0.5">
                            👩‍💼 Nhân viên: {m.sender_name || "Tư vấn viên"}
                          </span>
                          <p className="text-xs sm:text-sm whitespace-pre-line">
                            {m.message}
                          </p>
                          <span className="block text-[10px] text-sky-200 text-right mt-1">
                            {m.formatted_time}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div key={m.id} className="flex justify-end">
                        <div className="bg-[#EDE9FE] text-[#4C1D95] border border-purple-200 px-4 py-2.5 rounded-2xl rounded-tr-sm max-w-[78%] break-words">
                          <span className="block text-[10px] font-extrabold text-[#6D28D9] mb-0.5">
                            🤖 THREE AI (Tự động)
                          </span>
                          <p className="text-xs whitespace-pre-line">
                            {m.message}
                          </p>
                          <span className="block text-[10px] text-purple-400 text-right mt-1">
                            {m.formatted_time}
                          </span>
                        </div>
                      </div>
                    ),
                  )}
                </div>

                <form
                  onSubmit={handleSendStaffReply}
                  className="p-3.5 bg-white border-t border-gray-200 flex items-center gap-2.5"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Nhập tin nhắn phản hồi trực tiếp của Nhân viên tư vấn cho khách hàng..."
                    className="flex-1 min-w-0 text-sm px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-300 focus:outline-none focus:border-[#7C3AED]"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold transition cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {sendingReply ? "Đang gửi..." : "Gửi phản hồi →"}
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-gray-400">
                Chọn một phiên hội thoại ở cột bên trái để xem chi tiết &amp;
                phản hồi.
              </div>
            )}
          </div>
        </div>
      )}

      {!loading && activeTab === "faqs" && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              value={faqSearch}
              onChange={(e) => setFaqSearch(e.target.value)}
              placeholder="Tìm kiếm câu hỏi FAQ, danh mục hoặc từ khóa..."
              className="w-full sm:w-96 px-4 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#7C3AED]"
            />
            <button
              type="button"
              onClick={openAddFaq}
              className="px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs sm:text-sm font-extrabold transition cursor-pointer shrink-0"
            >
              + Thêm câu hỏi FAQ mới
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase text-gray-500 bg-gray-50">
                  <th className="py-3 px-3">Danh mục</th>
                  <th className="py-3 px-3">Câu hỏi &amp; Từ khóa nhận diện</th>
                  <th className="py-3 px-3">Trạng thái</th>
                  <th className="py-3 px-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredFaqs.map((item) => (
                  <tr key={item.id} className="hover:bg-purple-50/30">
                    <td className="py-3 px-3 align-top">
                      <span className="inline-block px-2.5 py-1 rounded-full bg-purple-100 text-[#6D28D9] text-xs font-bold">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-3 px-3 align-top max-w-xl">
                      <p className="font-bold text-gray-900">{item.question}</p>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                        {item.answer}
                      </p>
                      <p className="text-[11px] text-purple-600 mt-1">
                        Từ khóa: {item.keywords}
                      </p>
                    </td>
                    <td className="py-3 px-3 align-top">
                      <button
                        type="button"
                        onClick={() => void handleToggleFaq(item.id)}
                        className={`px-2.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                          Number(item.is_active) === 1
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-gray-200 text-gray-600"
                        }`}
                      >
                        {Number(item.is_active) === 1
                          ? "● Đang hiển thị"
                          : "○ Đang ẩn"}
                      </button>
                    </td>
                    <td className="py-3 px-3 align-top text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditFaq(item)}
                        className="px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-bold cursor-pointer"
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteFaq(item.id)}
                        className="px-3 py-1 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 text-xs font-bold cursor-pointer"
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && activeTab === "settings" && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white rounded-2xl border border-gray-200 shadow-xs p-6 space-y-5 max-w-3xl"
        >
          <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[#6D28D9] uppercase">
                Trạng thái Động cơ AI (LLM Engine)
              </p>
              <p className="text-sm font-black text-gray-900 mt-0.5">
                {settings.gemini_configured
                  ? `Đã kết nối Google Gemini (${settings.gemini_model})`
                  : `Đang chạy THREE AI Knowledge Engine + CSDL Thực tế (Sẵn sàng nhận khóa ${settings.gemini_model} trong .env)`}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
              ● Hoạt động 24/7
            </span>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-gray-700 uppercase mb-1">
              Tên hiển thị trên Header Widget Chatbot
            </label>
            <input
              type="text"
              value={settings.bot_name}
              onChange={(e) =>
                setSettings((s) => ({ ...s, bot_name: e.target.value }))
              }
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-gray-700 uppercase mb-1">
              Lời chào mở đầu mặc định
            </label>
            <textarea
              rows={3}
              value={settings.welcome_message}
              onChange={(e) =>
                setSettings((s) => ({ ...s, welcome_message: e.target.value }))
              }
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-gray-700 uppercase mb-1">
              Chỉ dẫn bổ sung vào System Prompt cho AI (Ưu đãi / Quy định mới)
            </label>
            <textarea
              rows={4}
              value={settings.custom_prompt_note}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  custom_prompt_note: e.target.value,
                }))
              }
              placeholder="Ví dụ: Tháng 12 tặng kèm 1 bình giữ nhiệt cho hội viên đăng ký Gói Bứt phá tại quầy..."
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-extrabold transition cursor-pointer"
            >
              {savingSettings ? "Đang lưu..." : "Lưu cấu hình Chatbot"}
            </button>
          </div>
        </form>
      )}

      {showFaqModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-gray-900">
                {faqForm.id ? "Chỉnh sửa câu hỏi FAQ" : "Thêm câu hỏi FAQ mới"}
              </h3>
              <button
                type="button"
                onClick={() => setShowFaqModal(false)}
                className="text-gray-400 hover:text-gray-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveFaq} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Danh mục chủ đề
                  </label>
                  <input
                    type="text"
                    value={faqForm.category}
                    onChange={(e) =>
                      setFaqForm((f) => ({ ...f, category: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Thứ tự ưu tiên
                  </label>
                  <input
                    type="number"
                    value={faqForm.sort_order}
                    onChange={(e) =>
                      setFaqForm((f) => ({
                        ...f,
                        sort_order: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Câu hỏi thường gặp *
                </label>
                <input
                  type="text"
                  value={faqForm.question}
                  onChange={(e) =>
                    setFaqForm((f) => ({ ...f, question: e.target.value }))
                  }
                  placeholder="Ví dụ: Phòng tập có hỗ trợ thảm Yoga miễn phí không?"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Các từ khóa nhận diện (ngăn cách bằng dấu phẩy)
                </label>
                <input
                  type="text"
                  value={faqForm.keywords}
                  onChange={(e) =>
                    setFaqForm((f) => ({ ...f, keywords: e.target.value }))
                  }
                  placeholder="thảm miễn phí, mượn thảm, thuê thảm"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nội dung câu trả lời *
                </label>
                <textarea
                  rows={4}
                  value={faqForm.answer}
                  onChange={(e) =>
                    setFaqForm((f) => ({ ...f, answer: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Nhãn nút điều hướng (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={faqForm.action_label}
                    onChange={(e) =>
                      setFaqForm((f) => ({
                        ...f,
                        action_label: e.target.value,
                      }))
                    }
                    placeholder="Xem Gói hội viên →"
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Đường dẫn nút (vd: /service, /class)
                  </label>
                  <input
                    type="text"
                    value={faqForm.action_path}
                    onChange={(e) =>
                      setFaqForm((f) => ({ ...f, action_path: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFaqModal(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingFaq}
                  className="px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-extrabold cursor-pointer"
                >
                  {savingFaq ? "Đang lưu..." : "Lưu câu hỏi FAQ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
