"use client";

import { useState } from "react";
import { Eye, EyeOff, House, LockKeyhole, LogIn, UserRound } from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";

export function LoginForm({ sessionEnded = false }: { sessionEnded?: boolean }) {
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [modal, setModal] = useState<{open:boolean; tone:"success"|"error"; title:string; description:string}>({
    open:false, tone:"error", title:"", description:"",
  });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    try {
      const fd = new FormData(e.currentTarget);
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          username: String(fd.get("username") || "").trim(),
          password: String(fd.get("password") || ""),
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await res.json().catch(() => ({})) : {};

      if (!res.ok) {
        setModal({
          open:true,
          tone:"error",
          title:"Đăng nhập không thành công",
          description:data.error || `Không thể đăng nhập (HTTP ${res.status}).`,
        });
        return;
      }

      setModal({
        open:true,
        tone:"success",
        title:"Đăng nhập thành công",
        description:"Phiên quản trị đã được xác thực. Bấm tiếp tục để vào trang tổng quan.",
      });
    } catch (err) {
      console.error("[login-form]", err);
      setModal({
        open:true,
        tone:"error",
        title:"Không kết nối được máy chủ",
        description:"Vui lòng kiểm tra kết nối mạng và thử lại.",
      });
    } finally {
      setLoading(false);
    }
  }

  const loginSucceeded = modal.open && modal.tone === "success";

  return (
    <>
      <form onSubmit={submit} className="lg-body">
        {sessionEnded ? <p className="login-ended" role="status">Phiên đăng nhập đã hết. Trên máy tính, mỗi lần đăng nhập dùng được 12 giờ, mời bạn đăng nhập lại.</p> : null}
        <label className="lg-field">
          <span>Tài khoản</span>
          <div className="lg-input">
            <UserRound className="lg-lead" size={20} />
            <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Nhập tài khoản" required autoFocus />
          </div>
        </label>
        <label className="lg-field">
          <span>Mật khẩu</span>
          <div className="lg-input">
            <LockKeyhole className="lg-lead" size={20} />
            <input className="has-toggle" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Nhập mật khẩu" required />
            <button className="lg-toggle" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </label>
        <button className="lg-submit" disabled={loading}>
          <LogIn size={20} /> {loading ? "Đang kiểm tra..." : "Đăng nhập"}
        </button>
        <p className="lg-note">Nhập tài khoản và mật khẩu đã được cấp. Quên mật khẩu, liên hệ quản trị viên.</p>
        <a href="https://nmbp.company" className="login-home"><House size={20} aria-hidden="true" /> Về trang chủ</a>
      </form>

      <ActionModal
        open={modal.open}
        tone={modal.tone}
        title={modal.title}
        description={modal.description}
        onClose={() => {
          if (loginSucceeded) window.location.assign("/dashboard");
          else setModal(m => ({...m, open:false}));
        }}
        closeLabel={loginSucceeded ? "Vào trang quản trị" : "Đóng"}
      />
    </>
  );
}
