import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { registerUserAsync } from "../../../../redux/authSlice";
import Notification from "../../../../components/Notification";
import {
  HiOutlineMail,
  HiOutlineLockClosed,
  HiOutlineEye,
  HiOutlineEyeOff,
  HiOutlineUser,
  HiOutlinePhone,
} from "react-icons/hi";

export default function RegisterPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const loading = useSelector((state) => state.auth.loading);

  const [formData, setFormData] = useState({
    email: "",
    fullName: "",
    username: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [notification, setNotification] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (notification?.type === "error") {
      setNotification(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTermsError(false);

    if (
      !formData.email.trim() ||
      !formData.username.trim() ||
      !formData.password ||
      !formData.confirmPassword
    ) {
      setNotification({
        message: "Vui lòng điền đầy đủ các trường bắt buộc (*)",
        type: "error",
      });
      return;
    }

    if (formData.username.trim().length < 3 || formData.username.trim().length > 50) {
      setNotification({
        message: "Tên người dùng phải từ 3 đến 50 ký tự",
        type: "error",
      });
      return;
    }

    if (formData.password.length < 6) {
      setNotification({
        message: "Mật khẩu phải có ít nhất 6 ký tự",
        type: "error",
      });
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setNotification({
        message: "Mật khẩu xác nhận không trùng khớp",
        type: "error",
      });
      return;
    }

    if (!agreeTerms) {
      setTermsError(true);
      setNotification({
        message: "Bạn hãy tích vào ô 'Tôi đồng ý với Điều khoản sử dụng và Chính sách bảo mật' bên dưới trước khi bấm Đăng ký nhé!",
        type: "error",
      });
      return;
    }

    const result = await dispatch(registerUserAsync(formData));

    if (result.type === registerUserAsync.fulfilled.type) {
      setNotification({
        message:
          "Đăng ký thành công! Đang chuyển vào trang chủ để cập nhật hồ sơ thể trạng...",
        type: "success",
      });

      const targetPath = result.payload?.user ? "/" : "/login";
      setTimeout(() => {
        navigate(targetPath);
      }, 900);
    } else {
      setNotification({
        message: result.payload || "Đăng ký thất bại",
        type: "error",
      });
    }
  };

  return (
    <div
      className="min-h-[calc(100vh-70px)] relative flex items-center justify-center py-12 px-4 sm:px-6 bg-cover bg-center overflow-hidden"
      style={{ backgroundImage: "url('/images/background/home-background.jpg')" }}
    >
      {/* Bright studio backdrop overlay matching Figma */}
      <div className="absolute inset-0 bg-white/55 backdrop-blur-[3px] pointer-events-none" />

      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}

      {/* Centered White Register Card */}
      <div className="relative z-10 w-full max-w-[780px] bg-white rounded-[24px] shadow-[0_25px_60px_rgba(15,23,42,0.14)] overflow-hidden px-7 py-9 sm:px-11 sm:py-10">
        {/* Top Purple-to-Amber Gradient Bar */}
        <div className="absolute top-0 left-0 right-0 h-[4px] bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#F59E0B]" />

        {/* Header */}
        <div className="text-center mb-6">
          <p className="text-[#7C3AED] text-[11px] font-extrabold uppercase tracking-[0.2em] mb-2">
            CHÀO MỪNG BẠN ĐẾN VỚI THREEYOGA
          </p>
          <h1 className="text-[#111827] text-3xl font-extrabold tracking-tight mb-1.5">
            Đăng ký
          </h1>
          <p className="text-[#6B7280] text-sm">
            Tạo tài khoản hội viên để đặt lớp và quản lý gói tập
          </p>
        </div>

        {notification && (
          <div
            className={`mb-5 px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold border ${
              notification.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-600"
            }`}
          >
            {notification.message}
          </div>
        )}

        {/* 2-Column Form matching Figma */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Row 1: EMAIL * | HỌ VÀ TÊN (không bắt buộc) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
            <div>
              <label
                htmlFor="register-email"
                className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-2"
              >
                EMAIL <span className="text-[#7C3AED]">*</span>
              </label>
              <div className="relative flex items-center">
                <HiOutlineMail className="absolute left-4 text-[#9CA3AF] text-lg pointer-events-none" />
                <input
                  id="register-email"
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Nhập địa chỉ email"
                  required
                  autoComplete="email"
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm placeholder-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#7C3AED] focus:ring-3 focus:ring-purple-500/10 transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="register-fullName"
                className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-2"
              >
                HỌ VÀ TÊN{" "}
                <span className="text-[#9CA3AF] font-normal normal-case">
                  (không bắt buộc)
                </span>
              </label>
              <div className="relative flex items-center">
                <HiOutlineUser className="absolute left-4 text-[#9CA3AF] text-lg pointer-events-none" />
                <input
                  id="register-fullName"
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder="Nhập họ và tên"
                  autoComplete="name"
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm placeholder-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#7C3AED] focus:ring-3 focus:ring-purple-500/10 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Row 2: TÊN NGƯỜI DÙNG * | SỐ ĐIỆN THOẠI (không bắt buộc) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
            <div>
              <label
                htmlFor="register-username"
                className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-2"
              >
                TÊN NGƯỜI DÙNG <span className="text-[#7C3AED]">*</span>
              </label>
              <div className="relative flex items-center">
                <HiOutlineUser className="absolute left-4 text-[#9CA3AF] text-lg pointer-events-none" />
                <input
                  id="register-username"
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  placeholder="Nhập tên người dùng"
                  required
                  autoComplete="username"
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm placeholder-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#7C3AED] focus:ring-3 focus:ring-purple-500/10 transition-all"
                />
              </div>
              <p className="text-[11px] text-[#9CA3AF] mt-1.5">
                Từ 3 đến 30 ký tự
              </p>
            </div>

            <div>
              <label
                htmlFor="register-phone"
                className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-2"
              >
                SỐ ĐIỆN THOẠI{" "}
                <span className="text-[#9CA3AF] font-normal normal-case">
                  (không bắt buộc)
                </span>
              </label>
              <div className="relative flex items-center">
                <HiOutlinePhone className="absolute left-4 text-[#9CA3AF] text-lg pointer-events-none" />
                <input
                  id="register-phone"
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="0xxx xxx xxx"
                  autoComplete="tel"
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm placeholder-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#7C3AED] focus:ring-3 focus:ring-purple-500/10 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Row 3: MẬT KHẨU * | XÁC NHẬN MẬT KHẨU * */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
            <div>
              <label
                htmlFor="register-password"
                className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-2"
              >
                MẬT KHẨU <span className="text-[#7C3AED]">*</span>
              </label>
              <div className="relative flex items-center">
                <HiOutlineLockClosed className="absolute left-4 text-[#9CA3AF] text-lg pointer-events-none" />
                <input
                  id="register-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Nhập mật khẩu"
                  required
                  autoComplete="new-password"
                  className="w-full pl-11 pr-11 py-3.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm placeholder-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#7C3AED] focus:ring-3 focus:ring-purple-500/10 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 text-[#6B7280] hover:text-[#7C3AED] p-1 transition cursor-pointer"
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? (
                    <HiOutlineEyeOff className="text-lg" />
                  ) : (
                    <HiOutlineEye className="text-lg" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-[#9CA3AF] mt-1.5">
                Tối thiểu 6 ký tự
              </p>
            </div>

            <div>
              <label
                htmlFor="register-confirm-password"
                className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-2"
              >
                XÁC NHẬN MẬT KHẨU <span className="text-[#7C3AED]">*</span>
              </label>
              <div className="relative flex items-center">
                <HiOutlineLockClosed className="absolute left-4 text-[#9CA3AF] text-lg pointer-events-none" />
                <input
                  id="register-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="Nhập lại mật khẩu"
                  required
                  autoComplete="new-password"
                  className="w-full pl-11 pr-11 py-3.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm placeholder-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#7C3AED] focus:ring-3 focus:ring-purple-500/10 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3.5 text-[#6B7280] hover:text-[#7C3AED] p-1 transition cursor-pointer"
                  aria-label={
                    showConfirmPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                  }
                >
                  {showConfirmPassword ? (
                    <HiOutlineEyeOff className="text-lg" />
                  ) : (
                    <HiOutlineEye className="text-lg" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Terms & Privacy Checkbox */}
          <div
            className={`pt-1 rounded-xl transition-all ${
              termsError
                ? "p-3 bg-red-50 border border-red-300"
                : ""
            }`}
          >
            <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm text-[#4B5563] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => {
                  setAgreeTerms(e.target.checked);
                  if (e.target.checked) {
                    setTermsError(false);
                    if (notification?.type === "error") setNotification(null);
                  }
                }}
                className={`w-4 h-4 rounded text-[#7C3AED] focus:ring-[#7C3AED] cursor-pointer ${
                  termsError ? "border-red-500 ring-2 ring-red-400" : "border-gray-300"
                }`}
              />
              <span>
                Tôi đồng ý với{" "}
                <span className="text-[#7C3AED] font-semibold hover:underline">
                  Điều khoản sử dụng
                </span>{" "}
                và{" "}
                <span className="text-[#7C3AED] font-semibold hover:underline">
                  Chính sách bảo mật
                </span>
              </span>
            </label>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:from-[#6D28D9] hover:to-[#7E22CE] disabled:opacity-60 text-white font-bold text-sm uppercase tracking-wider shadow-[0_10px_24px_rgba(124,58,237,0.3)] hover:shadow-[0_14px_28px_rgba(124,58,237,0.4)] transition-all cursor-pointer"
          >
            {loading ? "ĐANG ĐĂNG KÝ..." : "ĐĂNG KÝ"}
          </button>
        </form>

        {/* Footer Link */}
        <p className="text-center text-xs sm:text-sm text-[#6B7280] mt-6">
          Đã có tài khoản?{" "}
          <Link
            to="/login"
            className="text-[#7C3AED] font-bold hover:underline"
          >
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    </div>
  );
}
