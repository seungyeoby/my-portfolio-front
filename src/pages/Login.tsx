/* src/pages/Login.tsx */
import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import { api } from "../utils/axios";
import { AUTH_URL } from "../utils/api";

interface LoginForm {
  email: string;
  password: string;
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation() as any;
  const [form, setForm] = useState<LoginForm>({ email: "", password: "" });
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setForm((prev) => ({ ...prev, [id]: value }));
    setError("");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      setError("이메일과 비밀번호를 모두 입력해주세요.");
      return;
    }

    setLoading(true);
    try {
      // 서버는 토큰을 body로 내려주거나 Set-Cookie로 심어줄 수 있음
      const res = await api.post(`${AUTH_URL}/sign-in`, form, {
        withCredentials: true,
      });

      // 서버 응답 형태 대비: res.data.token 또는 res.data(문자열) 모두 처리
      const token: string =
        typeof res.data === "string"
          ? res.data
          : (res.data?.token as string) || "";

      // 클라이언트에서 쓰는 토큰 저장(둘 다 저장해서 페이지별 참조 차이 흡수)
      if (token) {
        Cookies.set("token", token, {
          expires: 7,
          path: "/",
          sameSite: "lax",
          secure: false, // HTTPS면 true 권장
        });
        localStorage.setItem("token", token);
        api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      }

      // 헤더/다른 페이지 즉시 반영
      window.dispatchEvent(new Event("auth:changed"));

      // 원래 가려던 곳으로 복귀(없으면 /mypage)
      const redirectTo =
        location.state?.from?.pathname ??
        new URLSearchParams(location.search).get("redirect") ??
        "/mypage";
      navigate(redirectTo, { replace: true });
    } catch (err: any) {
      if (err?.response) {
        const msg =
          err.response.data?.message ||
          err.response.data?.error ||
          "로그인에 실패했습니다.";
        setError(msg);
      } else {
        setError("서버 연결에 실패했습니다.");
        console.error("Login error:", err);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center bg-[#FEFEFE] text-gray-800 mt-[150px]">
      <div className="w-full max-w-[500px] p-8 bg-white rounded-lg shadow-md mx-4">
        <h1 className="text-lg font-bold text-center mb-6">
          Check.On에 로그인 하시겠습니까?
        </h1>

        <form onSubmit={handleLogin} className="space-y-6" noValidate>
          <div>
            <label htmlFor="email" className="block mb-1 text-xs font-semibold">
              아이디 (이메일)
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="예) test123@check.com"
              className="w-full border-b-2 border-neutral-500 py-2 px-1 text-xs focus:outline-none"
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="block mb-1 text-xs font-semibold">
              비밀번호
            </label>
            <input
              id="password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              className="w-full border-b-2 border-neutral-500 py-2 px-1 text-xs focus:outline-none"
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <p className="text-red-500 text-xs text-center" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-blue-500 text-white font-bold rounded-lg hover:bg-blue-600 text-sm disabled:opacity-50"
          >
            {loading ? "로그인 중..." : "로그인"}
          </button>
        </form>

        <div className="flex justify-center gap-4 text-xs text-gray-700 mt-4">
          <Link to="/signup" className="hover:underline">
            회원가입
          </Link>
          <span>|</span>
          <Link to="/account-recovery?type=find-id" className="hover:underline">
            아이디 찾기
          </Link>
          <span>|</span>
          <Link
            to="/account-recovery?type=reset-password"
            className="hover:underline"
          >
            비밀번호 변경
          </Link>
        </div>
      </div>
    </div>
  );
}
