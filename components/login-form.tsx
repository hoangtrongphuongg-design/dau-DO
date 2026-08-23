"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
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
      const data = contentType.includes("application/json")
        ? await res.json().catch(() => ({}))
        : {};

      if (!res.ok) {
        setError(data.error || `Đăng nhập không thành công (HTTP ${res.status})`);
        return;
      }

      window.location.assign("/dashboard");
    } catch (err) {
      console.error("[login-form]", err);
      setError("Không kết nối được máy chủ. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 14, marginTop: 20 }}>
      <div>
        <label className="label">Tài khoản</label>
        <Input name="username" autoComplete="username" required />
      </div>
      <div>
        <label className="label">Mật khẩu</label>
        <Input name="password" type="password" autoComplete="current-password" required />
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      <Button disabled={loading}>{loading ? "Đang kiểm tra..." : "Đăng nhập"}</Button>
    </form>
  );
}
