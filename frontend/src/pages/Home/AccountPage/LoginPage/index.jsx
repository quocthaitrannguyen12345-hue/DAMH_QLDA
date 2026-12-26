import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { loginUserAsync } from "../../../../redux/authSlice";
import api from "../../../../API/api";
import Notification from "../../../../components/Notification";
import {
  HiOutlineMail,
  HiOutlineLockClosed,
  HiOutlineEye,
  HiOutlineEyeOff,
  HiOutlineCalendar,
  HiOutlineChatAlt2,
} from "react-icons/hi";
import { TbYoga } from "react-icons/tb";

export default function LoginPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const loading = useSelector((state) => state.auth.loading);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [notification, setNotification] = useState(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotForm, setForgotForm] = useState({
    identifier: "",
    code: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [forgotLoading, setForgotLoading] = useState(false);

  const closeForgot = () => {
    setForgotOpen(false);
    setForgotStep(1);
    setForgotForm({ identifier: "", code: "", newPassword: "", confirmPassword: "" });
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setForgotLoading(true);
    try {
      const payload =
        forgotStep === 1
          ? { action: "forgotPassword", identifier: forgotForm.identifier }
          : {
              action: "resetPassword",
              identifier: forgotForm.identifier,
              code: forgotForm.code,
              newPassword: forgotForm.newPassword,
              confirmPassword: forgotForm.confirmPassword,
            };
      const response = await api.post("AuthController.php", payload);

      if (response.data?.success) {
        setNotification({ message: response.data.message, type: "success" });
        if (forgotStep === 1) {
          setForgotStep(2);
        } else {
          closeForgot();
        }
      } else {
        setNotification({
          message: response.data?.message || "Không thể đặt lại mật khẩu",
          type: "error",
        });
      }
    } catch (err) {
      setNotification({
        message: err.response?.data?.message || "Lỗi kết nối server",
        type: "error",
      });
    } finally {
      setForgotLoading(false);
    }
  };
  const handleSubmit = async (e) => {
    e.preventDefault();

    const result = await dispatch(loginUserAsync({ email, password }));

    if (result.type === loginUserAsync.fulfilled.type) {
      setNotification({
        message: "Đăng nhập thành công! Đang chuyển hướng...",
        type: "success",
      });

      const loggedUser = result.payload.user;
      const redirectPath =
        loggedUser.role === "admin"
          ? "/admin"
          : loggedUser.role === "teacher"
            ? "/teacher"
            : "/";

      setTimeout(() => {
        navigate(redirectPath);
      }, 1000);
    } else {
      setNotification({
        message: result.payload || "Đăng nhập thất bại",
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

      {/* Main 2-Column Container */}
      <div className="relative z-10 w-full max-w-[980px] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* LEFT PANEL — Frosted Glass THREEYOGA Intro Card */}
        <div className="lg:col-span-6 bg-white/65 backdrop-blur-md border border-white/80 rounded-[26px] p-8 sm:p-11 shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
          <img
            src="/images/logo/logo.png"
            alt="THREEYOGA Logo"
            className="w-20 h-20 object-contain mb-5 drop-shadow-sm"
          />

          <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-none">
            <span className="text-[#7C3AED]">THREE</span>
            <span className="text-[#F59E0B]">YOGA</span>
          </h2>

          <p className="text-[#111827] text-lg font-extrabold mt-2 mb-3">
            Cân bằng thân – tâm mỗi ngày
          </p>

          <p className="text-[#4B5563] text-sm leading-relaxed mb-8 max-w-md">
            Đăng nhập để đặt lớp, theo dõi gói tập và trò chuyện với trợ lý THREE AI.
          </p>

          {/* 3 Feature Highlights */}
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <span className="w-10 h-10 rounded-xl bg-white shadow-xs border border-purple-100/80 flex items-center justify-center text-[#7C3AED] text-xl shrink-0">
                <TbYoga />
              </span>
              <span className="text-[#1F2937] text-sm font-semibold">
                Lớp Yoga đa dạng cùng HLV chuyên nghiệp
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <span className="w-10 h-10 rounded-xl bg-white shadow-xs border border-purple-100/80 flex items-center justify-center text-[#7C3AED] text-lg shrink-0">
                <HiOutlineCalendar />
              </span>
              <span className="text-[#1F2937] text-sm font-semibold">
                Quản lý gói tập và lịch học dễ dàng
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <span className="w-10 h-10 rounded-xl bg-white shadow-xs border border-amber-100/80 flex items-center justify-center text-[#F59E0B] text-lg shrink-0">
                <HiOutlineChatAlt2 />
              </span>
              <span className="text-[#1F2937] text-sm font-semibold">
                Trợ lý THREE AI hỗ trợ 24/7
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL — Crisp White Login Form Card */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="w-full max-w-[450px] bg-white rounded-[24px] shadow-[0_25px_60px_rgba(15,23,42,0.14)] relative overflow-hidden px-7 py-9 sm:px-9 sm:py-10">
            {/* Top Purple-to-Amber Gradient Bar */}
            <div className="absolute top-0 left-0 right-0 h-[4px] bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#F59E0B]" />

            {/* Header */}
            <div className="text-center mb-6">
              <p className="text-[#7C3AED] text-[11px] font-extrabold uppercase tracking-[0.2em] mb-2">
                CHÀO MỪNG TRỞ LẠI
              </p>
              <h1 className="text-[#111827] text-3xl font-extrabold tracking-tight mb-1.5">
                Đăng nhập
              </h1>
              <p className="text-[#6B7280] text-sm">
                Nhập Email hoặc Tên người dùng của bạn
              </p>
            </div>

            {notification && (
              <div
                className={`mb-5 px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold border ${
                  notification.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : notification.type === "info"
                    ? "bg-purple-50 border-purple-200 text-[#6D28D9]"
                    : "bg-red-50 border-red-200 text-red-600"
                }`}
              >
                {notification.message}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Email or Username */}
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-2"
                >
                  EMAIL HOẶC TÊN NGƯỜI DÙNG
                </label>
                <div className="relative flex items-center">
                  <HiOutlineMail className="absolute left-4 text-[#9CA3AF] text-lg pointer-events-none" />
                  <input
                    id="login-email"
                    type="text"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (notification?.type === "error") setNotification(null);
                    }}
                    placeholder="Nhập địa chỉ email hoặc tên người dùng"
                    required
                    autoComplete="username"
                    className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm placeholder-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#7C3AED] focus:ring-3 focus:ring-purple-500/10 transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-2"
                >
                  MẬT KHẨU
                </label>
                <div className="relative flex items-center">
                  <HiOutlineLockClosed className="absolute left-4 text-[#9CA3AF] text-lg pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    required
                    autoComplete="current-password"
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
              </div>

              {/* Remember me & Forgot password */}
              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex items-center gap-2 text-xs text-[#4B5563] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-[#7C3AED] focus:ring-[#7C3AED] cursor-pointer"
                  />
                  <span>Ghi nhớ đăng nhập</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setForgotForm((prev) => ({
                      ...prev,
                      identifier: email || prev.identifier,
                    }));
                    setForgotOpen(true);
                  }}
                  className="text-xs font-semibold text-[#7C3AED] hover:underline cursor-pointer"
                >
                  Quên mật khẩu?
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:from-[#6D28D9] hover:to-[#7E22CE] disabled:opacity-60 text-white font-bold text-sm uppercase tracking-wider shadow-[0_10px_24px_rgba(124,58,237,0.3)] hover:shadow-[0_14px_28px_rgba(124,58,237,0.4)] transition-all cursor-pointer"
              >
                {loading ? "ĐANG ĐĂNG NHẬP..." : "ĐĂNG NHẬP"}
              </button>
            </form>

            {/* Footer Link */}
            <p className="text-center text-xs sm:text-sm text-[#6B7280] mt-6">
              Chưa có tài khoản?{" "}
              <Link
                to="/register"
                className="text-[#7C3AED] font-bold hover:underline"
              >
                Đăng ký ngay
              </Link>
            </p>
          </div>
        </div>
      </div>

      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-gray-100">
            <h3 className="text-lg font-bold text-[#111827]">Khôi phục mật khẩu</h3>
            <p className="text-xs text-[#6B7280] mt-1">
              {forgotStep === 1 ? "Nhập email hoặc tên đăng nhập, hệ thống sẽ gửi mã xác nhận 6 số tới email đăng ký." : "Nhập mã xác nhận đã gửi tới email và đặt mật khẩu mới."}
            </p>

            <form onSubmit={handleForgotSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-1">
                  Email / Tên đăng nhập
                </label>
                <input
                  type="text"
                  required
                  readOnly={forgotStep === 2}
                  value={forgotForm.identifier}
                  onChange={(e) =>
                    setForgotForm((prev) => ({ ...prev, identifier: e.target.value }))
                  }
                  placeholder="vd: email@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              {forgotStep === 2 && (
              <>
              <div>
                <label className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-1">
                  Mã xác nhận (6 số)
                </label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={forgotForm.code}
                  onChange={(e) =>
                    setForgotForm((prev) => ({ ...prev, code: e.target.value.replace(/\D/g, "") }))
                  }
                  placeholder="Nhập mã 6 số"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:border-[#7C3AED]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-1">
                  Mật khẩu mới (tối thiểu 6 ký tự)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={forgotForm.newPassword}
                  onChange={(e) =>
                    setForgotForm((prev) => ({ ...prev, newPassword: e.target.value }))
                  }
                  placeholder="Nhập mật khẩu mới"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-1">
                  Xác nhận mật khẩu mới
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={forgotForm.confirmPassword}
                  onChange={(e) =>
                    setForgotForm((prev) => ({
                      ...prev,
                      confirmPassword: e.target.value,
                    }))
                  }
                  placeholder="Nhập lại mật khẩu mới"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeForgot}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                >
                  {forgotLoading ? "Đang xử lý..." : forgotStep === 1 ? "Gửi mã xác nhận" : "Đặt lại mật khẩu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
