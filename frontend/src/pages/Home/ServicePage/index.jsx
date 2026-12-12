import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import api from "../../../API/api";
import ServicePay from "./ServicePay";
import "./ServicePage.css";

// Thiết kế (icon, màu, quyền lợi) của 3 gói mặc định, theo id gói trong database.
// Tên, giá, thời hạn, số buổi lấy từ API getPackages (QW-49).
const PLAN_TEMPLATES = [
  {
    key: "normal",
    dbId: 1,
    duration_days: 30,
    icon: "🧘‍♀️",
    name: "HỘI VIÊN MỚI DỄ DÀNG",
    title: "Gói Khởi đầu",
    desc: "8 buổi / 30 ngày — Lý tưởng để bắt đầu hành trình Yoga của bạn.",
    price: "590.000",
    cardClass: "",
    iconClass: "svc-card-icon--normal",
    checkClass: "svc-feature-check--normal",
    btnClass: "svc-btn--normal",
    btnLabel: "Đăng ký gói →",
    badge: null,
    features: [
      { text: "8 buổi tập trong vòng 30 ngày", isNew: false },
      { text: "Đặt lớp Yoga cơ bản (Hatha, Yin Yoga)", isNew: false },
      { text: "Đặt và hủy lớp trực tuyến chủ động", isNew: false },
      { text: "Trợ lý THREE AI hỗ trợ 24/7", isNew: false },
      { text: "Thảm tập & tủ đồ cá nhân miễn phí", isNew: false },
    ],
  },
  {
    key: "pro",
    dbId: 2,
    duration_days: 30,
    icon: "✨",
    name: "CÂN BẰNG THÂN TÂM",
    title: "Gói Cân bằng",
    desc: "16 buổi / 30 ngày — Dành cho hội viên duy trì nhịp tập đều đặn.",
    price: "990.000",
    cardClass: "svc-card--featured",
    iconClass: "svc-card-icon--pro",
    checkClass: "svc-feature-check--pro",
    btnClass: "svc-btn--pro",
    btnLabel: "Đăng ký gói →",
    badge: { label: "Phổ biến nhất", cls: "svc-badge--popular" },
    features: [
      { text: "16 buổi tập trong vòng 30 ngày", isNew: false },
      { text: "Tất cả lớp Yoga & phục hồi (Hatha, Vinyasa, Yin)", isNew: true },
      { text: "Ưu tiên đặt lớp yêu thích", isNew: true },
      { text: "Bảo lưu gói tối đa 7 ngày", isNew: true },
      { text: "Đặt và hủy lớp trực tuyến chủ động", isNew: false },
      { text: "Trợ lý THREE AI hỗ trợ 24/7", isNew: false },
    ],
  },
  {
    key: "vip",
    dbId: 3,
    duration_days: 30,
    icon: "👑",
    name: "KHÔNG GIỚI HẠN",
    title: "Gói Bứt phá",
    desc: "Không giới hạn / 30 ngày — Trải nghiệm trọn vẹn mọi lớp học tại THREEYOGA.",
    price: "1.490.000",
    cardClass: "svc-card--vip",
    iconClass: "svc-card-icon--vip",
    checkClass: "svc-feature-check--vip",
    btnClass: "svc-btn--vip",
    btnLabel: "Đăng ký gói →",
    badge: { label: "Không giới hạn", cls: "svc-badge--vip" },
    features: [
      { text: "Không giới hạn số buổi tập / 30 ngày", isNew: true },
      { text: "Toàn bộ lớp học, bao gồm cả Yoga bay", isNew: true },
      { text: "01 buổi tư vấn lộ trình 1:1 cùng HLV", isNew: true },
      { text: "Bảo lưu gói tối đa 14 ngày", isNew: true },
      { text: "Ưu tiên đặt lớp & giữ chỗ tự động", isNew: false },
      { text: "Sử dụng THREE AI phân tích lộ trình cá nhân hóa", isNew: false },
    ],
  },
];

const UNLIMITED_SESSIONS = 999;

// Mẫu cho gói mới do admin thêm (chưa có thiết kế riêng)
const GENERIC_TEMPLATE = {
  icon: "🌿",
  name: "GÓI HỘI VIÊN",
  cardClass: "",
  iconClass: "svc-card-icon--normal",
  checkClass: "svc-feature-check--normal",
  btnClass: "svc-btn--normal",
  btnLabel: "Đăng ký gói →",
  badge: null,
  features: [
    { text: "Đặt và hủy lớp trực tuyến chủ động", isNew: false },
    { text: "Trợ lý THREE AI hỗ trợ 24/7", isNew: false },
  ],
};

// Ghép dữ liệu gói từ database với thiết kế hiển thị
function buildPlan(pkg) {
  const id = Number(pkg.id);
  const template = PLAN_TEMPLATES.find((t) => t.dbId === id);
  const days = Number(pkg.duration_days) || 30;
  const sessions = Number(pkg.sessions) || 0;
  const unlimited = sessions >= UNLIMITED_SESSIONS;
  const sessionText = unlimited ? "Không giới hạn" : `${sessions} buổi`;
  const sessionFeature = unlimited
    ? `Không giới hạn số buổi tập / ${days} ngày`
    : `${sessions} buổi tập trong vòng ${days} ngày`;
  const tagline = template ? template.desc.split("—")[1]?.trim() : "";

  const base = template || GENERIC_TEMPLATE;
  // Bỏ dòng số buổi cũ trong danh sách quyền lợi, thay bằng số buổi từ database
  const otherFeatures = (base.features || []).filter(
    (f) => !/buổi tập/i.test(f.text)
  );

  return {
    ...base,
    key: template ? template.key : `pkg-${id}`,
    dbId: id,
    duration_days: days,
    title: `Gói ${pkg.name}`,
    desc: tagline ? `${sessionText} / ${days} ngày — ${tagline}` : `${sessionText} / ${days} ngày`,
    price: Number(pkg.price || 0).toLocaleString("vi-VN"),
    period: days === 30 ? "/ tháng" : `/ ${days} ngày`,
    features: [{ text: sessionFeature, isNew: false }, ...otherFeatures],
  };
}

export default function ServicePage() {
  const navigate    = useNavigate();
  const user        = useSelector((state) => state.auth.user);

  const [activeService,    setActiveService]    = useState(null);  // {package_id, package_name, ...}
  const [showPayModal,     setShowPayModal]     = useState(false);
  const [selectedPlan,     setSelectedPlan]     = useState(null);
  const [showSwitchAlert,  setShowSwitchAlert]  = useState(false);
  const [pendingPlan,      setPendingPlan]      = useState(null);
  // QW-49: danh sách gói lấy từ database (chỉ gói đang hiển thị); mặc định dùng 3 gói mẫu
  const [plans,            setPlans]            = useState(PLAN_TEMPLATES);

  useEffect(() => {
    api
      .get("ServiceController.php", { params: { action: "getPackages", activeOnly: "1" } })
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.packages)) {
          setPlans(res.data.packages.map(buildPlan));
        }
      })
      .catch(() => {
        // Không tải được → giữ 3 gói mẫu
      });
  }, []);

  // Fetch user's active service
  useEffect(() => {
    if (!user?.id) return;
    api
      .get("ServiceController.php", { params: { action: "getUserService", userId: user.id } })
      .then((res) => {
        if (res.data?.success) setActiveService(res.data.service);
      })
      .catch(() => {});
  }, [user]);

  function handleRegister(plan) {
    if (!user) {
      navigate("/login");
      return;
    }

    // Đang dùng đúng gói này -> mở modal gia hạn cộng dồn ngày (QW-47)
    if (activeService && Number(activeService.package_id) === plan.dbId) {
      setSelectedPlan(plan);
      setShowPayModal(true);
      return;
    }

    if (activeService && Number(activeService.package_id) !== plan.dbId) {
      // Đổi sang gói khác -> hỏi xác nhận trước, vẫn bảo lưu cộng dồn ngày còn lại
      setPendingPlan(plan);
      setShowSwitchAlert(true);
    } else {
      setSelectedPlan(plan);
      setShowPayModal(true);
    }
  }

  function confirmSwitch() {
    setShowSwitchAlert(false);
    setSelectedPlan(pendingPlan);
    setPendingPlan(null);
    setShowPayModal(true);
  }

  return (
    <div className="svc-page">
      {/* ---- Hero ---- */}
      <section className="svc-hero">
        <div className="svc-hero-bg" />
        <div className="svc-hero-blob svc-hero-blob-1" />
        <div className="svc-hero-blob svc-hero-blob-2" />
        <div className="svc-hero-blob svc-hero-blob-3" />

        <div className="svc-hero-content">
          <span className="svc-hero-eyebrow">CHỌN GÓI CỦA BẠN</span>
          <h1 className="svc-hero-title">
            Linh hoạt gói tập cùng <br />
            <span className="highlight-red">THREE</span><span className="highlight-orange">YOGA</span>
          </h1>
          <p className="svc-hero-desc">
            Một gói hội viên, trọn quyền chủ động đặt lớp và theo dõi hành trình tập luyện —
            cùng trợ lý THREE AI đồng hành 24/7.
          </p>

          {/* Stats */}
          <div className="svc-stats">
            <div className="svc-stat-item">
              <span className="svc-stat-num">1.200<span>+</span></span>
              <span className="svc-stat-label">Hội viên đồng hành</span>
            </div>
            <div className="svc-stat-item">
              <span className="svc-stat-num">40<span>+</span></span>
              <span className="svc-stat-label">Lớp học mỗi tuần</span>
            </div>
            <div className="svc-stat-item">
              <span className="svc-stat-num">15<span>+</span></span>
              <span className="svc-stat-label">HLV chuyên nghiệp</span>
            </div>
          </div>
        </div>
      </section>

      {/* ---- Pricing ---- */}
      <section className="svc-section">
        <div className="svc-section-header">
          <span className="svc-section-tag">Gói thành viên</span>
          <h2 className="svc-section-title">Lựa chọn gói phù hợp với bạn</h2>
          <p className="svc-section-subtitle">
            Tất cả các gói đều bao gồm quyền truy cập toàn bộ hệ thống chi nhánh —
            không giới hạn thời gian, không ràng buộc dài hạn.
          </p>
        </div>

        <div className="svc-pricing-grid">
          {plans.map((plan) => (
            <div key={plan.key} className={`svc-card ${plan.cardClass}`}>
              {/* Badge */}
              {plan.badge && (
                <span className={`svc-badge ${plan.badge.cls}`}>{plan.badge.label}</span>
              )}

              {/* Icon */}
              <div className={`svc-card-icon ${plan.iconClass}`}>
                {plan.icon}
              </div>

              {/* Name & description */}
              <p className="svc-plan-name">{plan.name}</p>
              <h3 className="svc-plan-title">{plan.title}</h3>
              <p className="svc-plan-desc">{plan.desc}</p>

              {/* Price */}
              <div className="svc-price-block">
                <div className="svc-price">
                  <span className="svc-price-amount">{plan.price}</span>
                  <span className="svc-price-currency">VNĐ</span>
                  <span className="svc-price-period">{plan.period || "/ tháng"}</span>
                </div>
              </div>

              {/* Features */}
              <ul className="svc-features">
                {plan.features.map((f, i) => (
                  <li
                    key={i}
                    className={`svc-feature-item${f.isNew ? " svc-feature-item--new" : ""}`}
                  >
                    <span className={`svc-feature-check ${plan.checkClass}`}>✓</span>
                    <span className="svc-feature-text">{f.text}</span>
                  </li>
                ))}
              </ul>

              {/* Register / Renew button */}
              {activeService && Number(activeService.package_id) === plan.dbId ? (
                <button
                  className={`svc-btn ${plan.btnClass}`}
                  type="button"
                  onClick={() => handleRegister(plan)}
                >
                  ↻ Gia hạn gói (+{plan.duration_days} ngày)
                </button>
              ) : (
                <button
                  className={`svc-btn ${plan.btnClass}`}
                  type="button"
                  onClick={() => handleRegister(plan)}
                >
                  {plan.btnLabel}
                </button>
              )}
            </div>
          ))}
        </div>

        <p className="svc-note">
          Cần tư vấn thêm? &nbsp;
          <a href="#contact">Liên hệ với chúng tôi</a> — đội ngũ THREEYOGA luôn sẵn sàng hỗ trợ.
        </p>
      </section>

      {/* ─── Switch-plan confirmation ─── */}
      {showSwitchAlert && pendingPlan && (
        <div className="svc-overlay" onClick={() => setShowSwitchAlert(false)}>
          <div className="svc-alert-modal" onClick={(e) => e.stopPropagation()}>
            <div className="svc-alert-icon">⚠️</div>
            <h3 className="svc-alert-title">Thay đổi gói đăng ký</h3>
            <p className="svc-alert-body">
              Bạn đang có gói <strong>{activeService?.package_name}</strong> (hạn đến{" "}
              <strong>{activeService?.end_date}</strong>). Khi đăng ký gói{" "}
              <strong>{pendingPlan.title}</strong>, thời hạn mới sẽ được{" "}
              <strong>cộng dồn thêm {pendingPlan.duration_days} ngày</strong> vào ngày hết hạn hiện tại. Bạn có muốn tiếp tục?
            </p>
            <div className="svc-alert-actions">
              <button className="svc-alert-btn-cancel" onClick={() => setShowSwitchAlert(false)}>
                Hủy
              </button>
              <button className="svc-alert-btn-confirm" onClick={confirmSwitch}>
                Tiếp tục
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── ServicePay modal ─── */}
      <ServicePay
        isOpen={showPayModal}
        onClose={() => setShowPayModal(false)}
        plan={selectedPlan}
        userInfo={user}
        activeService={activeService}
      />
    </div>
  );
}
