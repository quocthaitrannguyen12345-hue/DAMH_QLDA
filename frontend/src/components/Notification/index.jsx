import { useEffect, useRef } from "react";

const Notification = ({ message, type = "success", onClose, duration = 3500, showIcon = true }) => {
  const isSuccess = type === "success";
  const isInfo = type === "info";
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const timer = setTimeout(() => {
      onCloseRef.current?.();
    }, duration);
    return () => clearTimeout(timer);
  }, [duration, message, type]);

  const bgClass = isSuccess
    ? "bg-emerald-600"
    : isInfo
    ? "bg-[#7C3AED]"
    : "bg-red-600";

  return (
    <div
      className={`fixed top-20 right-5 max-w-md px-5 py-3.5 rounded-2xl shadow-2xl text-white text-sm font-semibold animate-fadeIn z-[120] ${bgClass}`}
    >
      <span className="flex items-center gap-2.5">
        {showIcon && (isSuccess ? (
          <svg className="w-5 h-5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
        ) : (
          <svg className="w-5 h-5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
              clipRule="evenodd"
            />
          </svg>
        ))}
        <span>{message}</span>
      </span>
    </div>
  );
};

export default Notification;
