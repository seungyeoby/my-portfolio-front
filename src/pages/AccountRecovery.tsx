// src/pages/AccountRecovery.tsx
import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { AUTH_URL } from "../utils/api";

type Tab = "find-id" | "reset-password";

interface FindForm {
  nickname: string;
  birthYear: string;
  birthMonth: string;
  birthDay: string;
}

interface ResetForm {
  email: string;
  nickname: string;
  birthYear: string;
  birthMonth: string;
  birthDay: string;
  password: string;
  confirmPassword: string;
}

export default function AccountRecovery() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const initialTab =
    params.get("type") === "reset-password" ? "reset-password" : "find-id";
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);

  const [findForm, setFindForm] = useState<FindForm>({
    nickname: "",
    birthYear: "",
    birthMonth: "",
    birthDay: "",
  });
  const [resetForm, setResetForm] = useState<ResetForm>({
    email: "",
    nickname: "",
    birthYear: "",
    birthMonth: "",
    birthDay: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const formatBirthDate = (y: string, m: string, d: string) =>
    `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;

  const handleFindSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const { nickname, birthYear, birthMonth, birthDay } = findForm;
    if (!nickname || !birthYear || !birthMonth || !birthDay) {
      setError("모든 항목을 입력해주세요.");
      return;
    }
    try {
      const res = await fetch(`${AUTH_URL}/find-id`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname,
          birthDate: formatBirthDate(birthYear, birthMonth, birthDay),
        }),
      });
      if (!res.ok) {
        const txt = await res.text();
        try {
          const j = JSON.parse(txt);
          setError(j.message || "아이디 찾기에 실패했습니다.");
        } catch {
          setError(txt || "아이디 찾기에 실패했습니다.");
        }
        return;
      }
      const data = await res.json();
      alert(`찾으신 아이디는 "${data.email}" 입니다.`);
    } catch {
      setError("서버 연결에 실패했습니다.");
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const {
      email,
      nickname,
      birthYear,
      birthMonth,
      birthDay,
      password,
      confirmPassword,
    } = resetForm;
    if (
      !email ||
      !nickname ||
      !birthYear ||
      !birthMonth ||
      !birthDay ||
      !password ||
      !confirmPassword
    ) {
      setError("모든 항목을 입력해주세요.");
      return;
    }
    if (password !== confirmPassword) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }
    try {
      const res = await fetch(`${AUTH_URL}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          nickname,
          birthDate: formatBirthDate(birthYear, birthMonth, birthDay),
          newPassword: password,
        }),
      });
      if (!res.ok) {
        const txt = await res.text();
        try {
          const j = JSON.parse(txt);
          setError(j.message || "비밀번호 변경에 실패했습니다.");
        } catch {
          setError(txt || "비밀번호 변경에 실패했습니다.");
        }
        return;
      }
      alert("비밀번호가 성공적으로 변경되었습니다.");
    } catch {
      setError("서버 연결에 실패했습니다.");
    }
  };

  const renderBirthSelects = (
    form: any,
    onChange: React.ChangeEventHandler<
      HTMLSelectElement | HTMLInputElement
    >
  ) => (
    <div className="flex gap-3">
      {["birthYear", "birthMonth", "birthDay"].map((field, idx) => (
        <select
          key={field}
          name={field}
          value={form[field]}
          onChange={onChange}
          className="flex-1 p-3 border-b border-neutral-300 bg-transparent text-text placeholder:text-text-muted focus:outline-none focus:border-primary transition"
          required
        >
          <option value="">
            {idx === 0 ? "년" : idx === 1 ? "월" : "일"}
          </option>
          {Array.from({
            length: idx === 0 ? 100 : idx === 1 ? 12 : 31,
          }).map((_, i) => {
            const val = idx === 0 ? 2025 - i : i + 1;
            return (
              <option key={val} value={String(val)}>
                {val}
              </option>
            );
          })}
        </select>
      ))}
    </div>
  );

  return (
    <div className="w-screen h-screen bg-surface flex items-center justify-center px-6 py-12 max-w-[500px] m-auto
    ">
      <div className="w-full max-w-[500px] bg-background rounded-2xl shadow-lg p-8 space-y-8">
        <h1 className="text-2xl font-bold text-text text-center">
          {activeTab === "find-id" ? "아이디 찾기" : "비밀번호 변경"}
        </h1>

        {/* Tabs */}
        <div className="flex border border-neutral-300 rounded-lg overflow-hidden">
          {(["find-id", "reset-password"] as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setError("");
              }}
              className={`flex-1 py-3 text-center text-sm ${
                activeTab === tab
                  ? "bg-background font-semibold"
                  : "bg-surface text-text-muted"
              }`}
            >
              {tab === "find-id" ? "아이디 찾기" : "비밀번호 변경"}
            </button>
          ))}
        </div>

        {error && (
          <p className="text-red-500 text-center font-medium">{error}</p>
        )}

        {/* Find-ID Form */}
        {activeTab === "find-id" && (
          <form onSubmit={handleFindSubmit} className="space-y-6">
            <div>
              <label className="block mb-2 text-xs font-medium">
                닉네임
              </label>
              <input
                name="nickname"
                value={findForm.nickname}
                onChange={(e) => {
                  setFindForm((f) => ({
                    ...f,
                    nickname: e.target.value,
                  }));
                  setError("");
                }}
                className="w-full p-3 border-b border-neutral-300 bg-transparent text-sm placeholder:text-sm-muted focus:outline-none focus:border-primary transition"
                placeholder="닉네임을 입력하세요"
                required
              />
            </div>
            <div>
              <label className="block mb-2 text-sm font-medium">
                생년월일
              </label>
              {renderBirthSelects(findForm, (e) => {
                const { name, value } = e.target;
                setFindForm((f) => ({ ...f, [name]: value }));
                setError("");
              })}
            </div>
            <button
              type="submit"
              className="w-full py-3 bg-primary text-inverted rounded-lg font-semibold hover:bg-primary/90 transition text-sm"
            >
              아이디 찾기
            </button>
          </form>
        )}

        {/* Reset-Password Form */}
        {activeTab === "reset-password" && (
          <form onSubmit={handleResetSubmit} className="space-y-6">
            <div>
              <label className="block mb-2 text-sm font-medium">
                이메일 (아이디)
              </label>
              <input
                name="email"
                type="email"
                value={resetForm.email}
                onChange={(e) => {
                  setResetForm((f) => ({ ...f, email: e.target.value }));
                  setError("");
                }}
                className="w-full p-3 border-b border-neutral-300 bg-transparent text-sm placeholder:text-sm-muted focus:outline-none focus:border-primary transition"
                placeholder="가입한 이메일을 입력하세요"
                required
              />
            </div>
            <div>
              <label className="block mb-2 text-sm font-medium">
                닉네임
              </label>
              <input
                name="nickname"
                value={resetForm.nickname}
                onChange={(e) => {
                  setResetForm((f) => ({
                    ...f,
                    nickname: e.target.value,
                  }));
                  setError("");
                }}
                className="w-full p-3 border-b border-neutral-300 bg-transparent text-sm placeholder:text-sm-muted focus:outline-none focus:border-primary transition"
                placeholder="닉네임을 입력하세요"
                required
              />
            </div>
            <div>
              <label className="block mb-2 text-sm font-medium">
                생년월일
              </label>
              {renderBirthSelects(resetForm, (e) => {
                const { name, value } = e.target;
                setResetForm((f) => ({ ...f, [name]: value }));
                setError("");
              })}
            </div>
            <div>
              <label className="block mb-2 text-sm font-medium">
                새 비밀번호
              </label>
              <input
                type="password"
                name="password"
                value={resetForm.password}
                onChange={(e) => {
                  setResetForm((f) => ({
                    ...f,
                    password: e.target.value,
                  }));
                  setError("");
                }}
                className="w-full p-3 border-b border-neutral-300 bg-transparent text-sm placeholder:text-text-muted focus:outline-none focus:border-primary transition"
                placeholder="새 비밀번호"
                required
              />
            </div>
            <div>
              <label className="block mb-2 text-sm font-medium">
                비밀번호 확인
              </label>
              <input
                type="password"
                name="confirmPassword"
                value={resetForm.confirmPassword}
                onChange={(e) => {
                  setResetForm((f) => ({
                    ...f,
                    confirmPassword: e.target.value,
                  }));
                  setError("");
                }}
                className="w-full p-3 border-b border-neutral-300 bg-transparent text-sm placeholder:text-text-muted focus:outline-none focus:border-primary transition"
                placeholder="다시 입력하세요"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 bg-primary text-inverted rounded-lg font-semibold hover:bg-primary/90 transition text-sm"
            >
              비밀번호 변경
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
