"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setLoading(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/admin/login", { method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({ username:fd.get("username"), password:fd.get("password") }) });
    const data = await res.json().catch(()=>({}));
    if (!res.ok) { setError(data.error || "Đăng nhập không thành công"); setLoading(false); return; }
    window.location.href = "/dashboard";
  }
  return <form onSubmit={submit} style={{ display:"grid", gap:14, marginTop:20 }}>
    <div><label className="label">Tài khoản</label><Input name="username" autoComplete="username" required /></div>
    <div><label className="label">Mật khẩu</label><Input name="password" type="password" autoComplete="current-password" required /></div>
    {error && <div className="alert alert-error">{error}</div>}
    <Button disabled={loading}>{loading ? "Đang kiểm tra..." : "Đăng nhập"}</Button>
  </form>;
}
