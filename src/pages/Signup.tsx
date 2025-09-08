/* src/pages/Signup.tsx */
import React, { useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { AUTH_URL } from "../utils/api";

interface FormState {
  email: string;
  password: string;
  confirmPassword: string;
  nickname: string;
  birthYear: string;
  birthMonth: string;
  birthDay: string;
  gender: string;
  profilePhoto: string;
}

export default function Signup() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormState>({
    email: "",
    password: "",
    confirmPassword: "",
    nickname: "",
    birthYear: "",
    birthMonth: "",
    birthDay: "",
    gender: "NONSPECIFIED",
    profilePhoto: "",
  });
  const [error, setError] = useState<string>("");

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setError("");
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setForm((prev) => ({
        ...prev,
        profilePhoto: reader.result as string,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }
    if (
      !form.email ||
      !form.password ||
      !form.nickname ||
      !form.birthYear ||
      !form.birthMonth ||
      !form.birthDay
    ) {
      setError("모든 항목을 입력해주세요.");
      return;
    }

    const payload = {
      email: form.email,
      password: form.password,
      nickname: form.nickname,
      birthDate: `${form.birthYear}-${form.birthMonth.padStart(2, "0")}-${form.birthDay.padStart(2, "0")}`,
      gender: form.gender,
      authority: "USER",
    };

    try {
      await axios.post(
        `${AUTH_URL}/sign-up`,
        payload,
        {
          headers: { "Content-Type": "application/json" },
          withCredentials: true,
        }
      );
      alert("회원가입 성공! 로그인 페이지로 이동합니다.");
      navigate("/login");
    } catch (err: any) {
      if (err.response) {
        setError(err.response.data?.message || "회원가입에 실패했습니다.");
      } else {
        console.error("Signup error:", err);
        setError("서버 연결에 실패했습니다.");
      }
    }
  };

  return (
    <div className="flex items-center justify-center bg-[#FEFEFE] text-gray-800">
      <div className="w-full max-w-[500px] p-8 bg-white rounded-lg shadow-md mx-4">
        <h1 className="text-lg font-bold text-center mb-6">
          Check.On 회원가입
        </h1>
        <form onSubmit={handleSignup} className="space-y-6">
          {/* 프로필 이미지 */}
          <div className="flex justify-center">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer mb-1"
            >
              <img
                src={
                  form.profilePhoto ||
                  "https://cdn-icons-png.flaticon.com/512/847/847969.png"
                }
                alt="profile"
                className="w-40 h-40 rounded-full border-2 object-cover"
              />
            </div>
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleImageChange}
              className="hidden"
            />
          </div>

          {/* 이메일 */}
          <div>
            <label htmlFor="email" className="block mb-1 text-xs font-semibold">
              이메일
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="예) test123@check.com"
              className="w-full border-b-2 border-neutral-500 py-2 px-1 text-xs focus:outline-none"
              required
            />
          </div>

          {/* 비밀번호 */}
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
              required
            />
          </div>

          {/* 비밀번호 확인 */}
          <div>
            <label htmlFor="confirmPassword" className="block mb-1 text-xs font-semibold">
              비밀번호 확인
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              value={form.confirmPassword}
              onChange={handleChange}
              className="w-full border-b-2 border-neutral-500 py-2 px-1 text-xs focus:outline-none"
              required
            />
          </div>

          {/* 닉네임 */}
          <div>
            <label htmlFor="nickname" className="block mb-1 text-xs font-semibold">
              닉네임
            </label>
            <input
              id="nickname"
              name="nickname"
              type="text"
              value={form.nickname}
              onChange={handleChange}
              className="w-full border-b-2 border-neutral-500 py-2 px-1 text-xs focus:outline-none"
              required
            />
          </div>

          {/* 생년월일 */}
          <div>
            <label className="block mb-1 text-xs font-semibold">생년월일</label>
            <div className="flex gap-2">
              {['birthYear', 'birthMonth', 'birthDay'].map((field, idx) => (
                <select
                  key={field}
                  name={field}
                  value={(form as any)[field]}
                  onChange={handleChange}
                  className="flex-1 border-b-2 border-neutral-500 py-2 px-1 text-xs focus:outline-none"
                  required
                >
                  <option value="">{idx === 0 ? '년' : idx === 1 ? '월' : '일'}</option>
                  {Array.from({ length: idx === 0 ? 100 : idx === 1 ? 12 : 31 }).map((_, i) => {
                    const val = idx === 0 ? 2025 - i : i + 1;
                    return (
                      <option key={val} value={`${val}`}>
                        {val}
                      </option>
                    );
                  })}
                </select>
              ))}
            </div>
          </div>

          {/* 성별 */}
          <div>
            <label className="block mb-1 text-xs font-semibold">성별</label>
            <div className="flex gap-4 text-xs">
              {[
                { label: '남자', value: 'MALE' },
                { label: '여자', value: 'FEMALE' },
                { label: '선택 안함', value: 'NONSPECIFIED' },
              ].map((opt) => (
                <label key={opt.value} className="flex items-center gap-1">
                  <input
                    type="radio"
                    name="gender"
                    value={opt.value}
                    checked={form.gender === opt.value}
                    onChange={handleChange}
                    className="accent-blue-500"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-red-500 text-xs text-center">{error}</p>
          )}

          <button
            type="submit"
            className="w-full py-2 bg-blue-500 text-white font-bold rounded-lg hover:bg-blue-600 text-sm"
          >
            가입하기
          </button>

          <p className="text-center text-sm mt-4">
            이미 계정이 있으신가요?{" "}
            <Link to="/login" className="text-blue-500 hover:underline">
              로그인
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
