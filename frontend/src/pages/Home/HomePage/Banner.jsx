import { useEffect } from "react";
import AOS from "aos";
import "aos/dist/aos.css";
import { NavLink } from "react-router-dom";

export default function Banner() {
  useEffect(() => {
    AOS.init({
      duration: 900,
      once: true,
    });
  }, []);

  const openThreeAI = () => {
    window.dispatchEvent(new CustomEvent("open-three-ai"));
  };

  return (
    <section className="relative min-h-[540px] md:min-h-[600px] flex items-center py-20 bg-[#FAF8FF] overflow-hidden">
      {/* Background image */}
      <div className="absolute inset-0 z-0">
        <img
          src="/images/background/home-background.jpg"
          alt="THREEYOGA Studio"
          className="w-full h-full object-cover object-center"
        />
      </div>

      {/* Left-to-right light overlay matching Figma */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="w-full h-full bg-gradient-to-r from-white via-white/90 to-white/10" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-6 w-full">
        <div className="max-w-xl" data-aos="fade-up">
          {/* Eyebrow */}
          <p className="text-[#7C3AED] text-xs md:text-sm mb-3 tracking-[0.18em] font-extrabold uppercase">
            CHÀO MỪNG ĐẾN VỚI
          </p>

          {/* Logo + THREEYOGA Title */}
          <div className="flex items-center gap-3.5 mb-5">
            <img
              src="/images/logo/logo.png"
              alt="THREEYOGA"
              className="w-14 h-14 md:w-16 md:h-16 object-contain"
            />
            <h1 className="text-4xl md:text-6xl font-black leading-none tracking-tight">
              <span className="text-[#7C3AED]">THREE</span>
              <span className="text-[#F59E0B]">YOGA</span>
            </h1>
          </div>

          {/* Description */}
          <p className="text-gray-700 text-base md:text-lg leading-relaxed mb-8 font-medium">
            Khám phá lớp Yoga đa dạng cùng HLV chuyên nghiệp, gói hội viên linh
            hoạt và trợ lý AI hỗ trợ 24/7. Đăng ký dễ dàng, chủ động lịch tập —
            sẵn sàng bứt phá mỗi ngày!
          </p>

          {/* Buttons */}
          <div className="flex gap-4 flex-wrap">
            <NavLink
              to="/service"
              className="px-7 py-3.5 rounded-full font-bold text-white text-sm md:text-base bg-[#7C3AED] hover:bg-[#6D28D9] shadow-lg shadow-purple-500/30 hover:scale-105 transition-all duration-300"
            >
              Bắt đầu ngay
            </NavLink>

            <NavLink
              to="/about"
              className="px-7 py-3.5 rounded-full font-semibold text-sm md:text-base bg-white/90 border border-gray-300 text-gray-800 hover:bg-gray-900 hover:text-white hover:border-gray-900 transition-all duration-300"
            >
              Tìm hiểu thêm
            </NavLink>
          </div>
        </div>
      </div>

      {/* Hero CTA pill to open THREE AI chat bubble */}
      <button
        type="button"
        onClick={openThreeAI}
        className="hidden"
        aria-hidden="true"
      />
    </section>
  );
}
