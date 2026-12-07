import { Outlet, useLocation } from "react-router-dom";
import Header from "./_Components/Header";
import Footer from "./_Components/Footer";
import ThreeAIChatBubble from "../../components/ThreeAIChatBubble";
import HealthOnboardingModal from "../../components/HealthOnboardingModal";

export default function Home() {
  const location = useLocation();
  // Khi đang ở trang Studio AI Huấn luyện viên độc lập (/ai-coach), ẩn Footer và bong bóng góc phải để không gian rộng thoáng tuyệt đối
  const isFullScreenAICoach =
    /^\/ai-coach\/?$/.test(location.pathname) ||
    /^\/user\/[^/]+\/ai\/?$/.test(location.pathname);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <div className="flex-1">
        <Outlet />
      </div>
      {!isFullScreenAICoach && <Footer />}
      {!isFullScreenAICoach && <ThreeAIChatBubble />}
      <HealthOnboardingModal />
    </div>
  );
}
