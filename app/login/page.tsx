import { Droplet } from "lucide-react";
import { LoginForm } from "@/components/login-form";
import { getAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const admin = await getAdmin();
  if (admin) redirect("/dashboard");

  return (
    <main className="login-page">
      <section className="login-brand-panel" aria-label="Nhận diện thương hiệu">
        <img className="login-brand-logo" src="/brand-lion.png" alt="Biểu trưng Nhà máy Xi măng Bình Phước" />
        <div className="login-brand-kicker">NHÀ MÁY XI MĂNG BÌNH PHƯỚC</div>
        <div className="login-brand-workshop">Xưởng sửa chữa</div>
        <h1 className="login-brand-title">DẦU XSC</h1>
        <div className="login-brand-subtitle">Đăng nhập trang quản trị</div>
        <img className="login-heritage" src="/brand-1964.png" alt="Thương hiệu xi măng đầu tiên từ 1964" />
      </section>

      <section className="login-main">
        <div className="login-box">
          <div className="login-box-head">
            <div className="login-drop"><Droplet size={30} strokeWidth={2.2} /></div>
            <div>
              <h2 className="login-box-title">DẦU XSC</h2>
              <p className="login-box-subtitle">HỆ THỐNG THEO DÕI NHẬN DẦU · XƯỞNG SỬA CHỮA</p>
            </div>
          </div>
          <LoginForm />
        </div>
        <div className="login-foot">
          <span>Hệ thống nội bộ · Chỉ dành cho người được ủy quyền</span>
          <span>© 2026 Nhà máy Xi măng Bình Phước</span>
        </div>
      </section>
    </main>
  );
}
