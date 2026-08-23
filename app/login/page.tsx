import { LoginForm } from "@/components/login-form";
import { getAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const admin = await getAdmin();
  if (admin) redirect("/dashboard");
  return (
    <main className="login-page">
      <div className="login-box">
        <div style={{ fontSize:13, color:"#667085", fontWeight:700 }}>NHÀ MÁY XI MĂNG</div>
        <h1 style={{ margin:"8px 0 6px", fontSize:28 }}>DẦU XSC</h1>
        <p style={{ color:"#667085", marginTop:0 }}>Đăng nhập trang quản trị.</p>
        <LoginForm />
      </div>
    </main>
  );
}
