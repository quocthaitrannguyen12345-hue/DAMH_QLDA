import React, { useState, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { updateUserAsync } from "../../redux/authSlice";

export default function HealthOnboardingModal() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const updateLoading = useSelector((state) => state.auth.updateLoading);

  const [dismissedSession, setDismissedSession] = useState(() => {
    if (!user?.id) return false;
    return sessionStorage.getItem(`skip_onboarding_${user.id}`) === "1";
  });

  const [form, setForm] = useState({
    height: user?.height || "",
    weight: user?.weight || "",
    gender: user?.gender || "Nữ",
    experienceLevel: user?.experience_level || "Người mới bắt đầu",
    fitnessGoal: user?.fitness_goal || "Dẻo dai & Cân bằng thân tâm",
  });
  const [errorMsg, setErrorMsg] = useState("");

  // Calculate live BMI preview
  const bmiInfo = useMemo(() => {
    const h = parseFloat(form.height);
    const w = parseFloat(form.weight);
    if (!h || !w || h < 80 || h > 250 || w < 20 || w > 250) return null;
    const bmi = (w / ((h / 100) * (h / 100))).toFixed(1);
    const val = parseFloat(bmi);
    let label = "Cân đối";
    if (val < 18.5) label = "Thiếu cân";
    else if (val >= 23 && val < 25) label = "Thừa cân nhẹ";
    else if (val >= 25) label = "Thừa cân";
    return { bmi, label };
  }, [form.height, form.weight]);

  // Only show for regular members ('user') who haven't completed onboarding yet
  const shouldShow =
    user &&
    user.role === "user" &&
    Number(user.profile_completed || 0) === 0 &&
    !user.height &&
    !user.weight &&
    !dismissedSession;

  if (!shouldShow) return null;

  const handleSkip = () => {
    sessionStorage.setItem(`skip_onboarding_${user.id}`, "1");
    setDismissedSession(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const h = parseFloat(form.height);
    const w = parseFloat(form.weight);
    if (!h || h < 100 || h > 230 || !w || w < 25 || w > 220) {
      setErrorMsg("Vui lòng nhập chiều cao (100–230 cm) và cân nặng (25–220 kg) hợp lệ.");
      return;
    }

    const token = localStorage.getItem("authToken") || `user_${user.id}`;
    const res = await dispatch(
      updateUserAsync({
        userId: user.id,
        height: h,
        weight: w,
        gender: form.gender,
        experienceLevel: form.experienceLevel,
        fitnessGoal: form.fitnessGoal,
        profileCompleted: 1,
        token,
      })
    );

    if (res.type !== updateUserAsync.fulfilled.type) {
      setErrorMsg(res.payload || "Không thể lưu hồ sơ, vui lòng thử lại.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-[560px] bg-white rounded-[24px] shadow-2xl relative overflow-hidden px-7 py-8 sm:px-9 sm:py-9 animate-fadeIn">
        {/* Top Purple-to-Amber Gradient Bar matching Figma */}
        <div className="absolute top-0 left-0 right-0 h-[4px] bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#F59E0B]" />

        {/* Header */}
        <div className="text-center mb-6">
          <p className="text-[#7C3AED] text-[11px] font-extrabold uppercase tracking-[0.2em] mb-1.5">
            BƯỚC KHỞI ĐẦU TẠI THREEYOGA
          </p>
          <h2 className="text-[#111827] text-2xl font-extrabold tracking-tight">
            Cập nhật hồ sơ thể trạng
          </h2>
          <p className="text-[#6B7280] text-xs sm:text-sm mt-1">
            Chào <strong>{user.full_name || user.username}</strong>! Hãy nhập vài chỉ số cơ bản để{" "}
            <span className="text-[#7C3AED] font-semibold">THREE AI PT</span> gợi ý bài tập chuẩn xác cho riêng bạn.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-semibold text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4">
          {/* Height & Weight */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-1.5">
                CHIỀU CAO (CM) <span className="text-[#7C3AED]">*</span>
              </label>
              <input
                type="number"
                step="0.5"
                placeholder="VD: 165"
                value={form.height}
                onChange={(e) => setForm((p) => ({ ...p, height: e.target.value }))}
                required
                className="w-full px-4 py-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm focus:outline-none focus:bg-white focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-1.5">
                CÂN NẶNG (KG) <span className="text-[#7C3AED]">*</span>
              </label>
              <input
                type="number"
                step="0.5"
                placeholder="VD: 55"
                value={form.weight}
                onChange={(e) => setForm((p) => ({ ...p, weight: e.target.value }))}
                required
                className="w-full px-4 py-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm focus:outline-none focus:bg-white focus:border-[#7C3AED]"
              />
            </div>
          </div>

          {/* Live BMI Badge */}
          {bmiInfo && (
            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#F6F3FF] border border-purple-100 text-xs">
              <span className="text-gray-600 font-medium">Chỉ số cơ thể (BMI) ước tính:</span>
              <span className="font-extrabold text-[#7C3AED]">
                {bmiInfo.bmi} — {bmiInfo.label}
              </span>
            </div>
          )}

          {/* Gender & Experience Level */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-1.5">
                GIỚI TÍNH
              </label>
              <select
                value={form.gender}
                onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm focus:outline-none focus:bg-white focus:border-[#7C3AED]"
              >
                <option value="Nữ">Nữ</option>
                <option value="Nam">Nam</option>
                <option value="Khác">Khác</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-1.5">
                TRÌNH ĐỘ HIỆN TẠI
              </label>
              <select
                value={form.experienceLevel}
                onChange={(e) =>
                  setForm((p) => ({ ...p, experienceLevel: e.target.value }))
                }
                className="w-full px-4 py-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm focus:outline-none focus:bg-white focus:border-[#7C3AED]"
              >
                <option value="Người mới bắt đầu">Người mới bắt đầu</option>
                <option value="Trung cấp (đã tập 3-6 tháng)">Trung cấp (3–6 tháng)</option>
                <option value="Nâng cao">Nâng cao</option>
              </select>
            </div>
          </div>

          {/* Goal */}
          <div>
            <label className="block text-[11px] font-bold text-[#374151] uppercase tracking-wider mb-1.5">
              MỤC TIÊU TẬP LUYỆN CHÍNH
            </label>
            <select
              value={form.fitnessGoal}
              onChange={(e) =>
                setForm((p) => ({ ...p, fitnessGoal: e.target.value }))
              }
              className="w-full px-4 py-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827] text-sm focus:outline-none focus:bg-white focus:border-[#7C3AED]"
            >
              <option value="Dẻo dai & Cân bằng thân tâm">
                Dẻo dai &amp; Cân bằng thân tâm
              </option>
              <option value="Giảm mỡ & Săn chắc vóc dáng">
                Giảm mỡ &amp; Săn chắc vóc dáng
              </option>
              <option value="Trị liệu đau mỏi lưng & Cổ vai gáy">
                Trị liệu đau mỏi lưng &amp; Cổ vai gáy
              </option>
              <option value="Tăng sức bền & Thể lực">
                Tăng sức bền &amp; Thể lực
              </option>
            </select>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSkip}
              className="w-full sm:w-auto px-5 py-3 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-xs font-semibold transition cursor-pointer"
            >
              Cập nhật sau
            </button>
            <button
              type="submit"
              disabled={updateLoading}
              className="flex-1 w-full py-3 px-6 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:from-[#6D28D9] hover:to-[#7E22CE] disabled:opacity-60 text-white font-bold text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-purple-500/25 transition cursor-pointer"
            >
              {updateLoading ? "ĐANG LƯU..." : "LƯU HỒ SƠ & BẮT ĐẦU →"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

