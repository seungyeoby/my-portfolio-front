// src/pages/ProfileEdit.tsx
import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
const DEFAULT_AVATAR = "https://cdn-icons-png.flaticon.com/512/847/847969.png";

const isHttpUrl = (s?: string) => typeof s === "string" && /^https?:\/\//i.test(s);

/** 간단 이미지 압축: 최대 폭 512px, JPEG q=0.85 */
async function compressImage(file: File, maxW = 512, quality = 0.85): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const img = new Image();
  const url = URL.createObjectURL(file);
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = rej;
    img.src = url;
  });
  const scale = Math.min(1, maxW / img.width);
  if (scale >= 1) {
    URL.revokeObjectURL(url);
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(url);

  const blob: Blob = await new Promise((res) =>
    canvas.toBlob((b) => res(b!), "image/jpeg", quality)!
  );
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

export default function ProfileEdit() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [nickname, setNickname] = useState("");
  const [profileImage, setProfileImage] = useState<string>(DEFAULT_AVATAR); // 미리보기
  const [selectedFile, setSelectedFile] = useState<File | null>(null);       // 업로드 대상
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // — 내 정보 조회
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/my`, { credentials: "include" });
        if (res.status === 401) {
          alert("로그인이 필요합니다.");
          navigate("/login");
          return;
        }
        if (!res.ok) throw new Error("내 정보 조회 실패");

        const body = await res.json();
        // 서버 응답 형태 모두 수용
        const user =
          body.publicPersonalInfo ??
          body.data?.publicUserInfo ??
          body.data ??
          body;
        setNickname(user.nickname ?? "");
        if (user.profilePhoto) setProfileImage(user.profilePhoto);
      } catch (err) {
        console.error(err);
        alert("내 정보를 불러올 수 없습니다.");
        navigate("/");
      } finally {
        setLoading(false);
      }
    })();
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, [navigate]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("이미지 파일만 업로드할 수 있습니다.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("이미지 용량이 너무 큽니다. (최대 8MB)");
      return;
    }
    setError("");

    const compressed = await compressImage(file, 512, 0.85);
    setSelectedFile(compressed);

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    const objUrl = URL.createObjectURL(compressed);
    previewUrlRef.current = objUrl;
    setProfileImage(objUrl);
  };

  // — 프로필 수정
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password && password !== confirmPassword) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }

    try {
      setSaving(true);

      let res: Response;

      if (selectedFile) {
        // ✅ 파일이 있으면 FormData로 직접 PATCH /my (multer 미들웨어가 처리)
        const fd = new FormData();
        fd.append("nickname", nickname);
        if (password) fd.append("password", password);
        // 서버의 upload 미들웨어가 받는 필드명과 일치해야 함 (보통 'profilePhoto' 또는 'file')
        fd.append("profilePhoto", selectedFile);

        res = await fetch(`${API_URL}/my`, {
          method: "PATCH",
          credentials: "include",
          body: fd, // Content-Type 자동 설정 (multipart/form-data)
        });
      } else {
        // ✅ 파일 없고 기본이미지/외부 URL로 바꾼 경우 → JSON으로 URL 전송
        const payload: Record<string, any> = { nickname };
        if (password) payload.password = password;
        if (isHttpUrl(profileImage)) payload.profilePhoto = profileImage; // 외부/기본 URL 저장

        res = await fetch(`${API_URL}/my`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        });
      }

      if (res.status === 401) {
        alert("세션이 만료되었습니다. 다시 로그인해주세요.");
        navigate("/login");
        return;
      }
      if (!res.ok) {
        const txt = await res.text();
        console.error("프로필 수정 실패:", txt);
        throw new Error("프로필 수정에 실패했습니다.");
      }

      alert("프로필이 성공적으로 수정되었습니다.");
      navigate("/mypage");
    } catch (err: any) {
      setError(err.message ?? "오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-gray-600 bg-[#FEFEFE]">
        로딩 중...
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center bg-[#FEFEFE] text-gray-800">
      <div className="w-full max-w-[500px] p-8 bg-white rounded-lg shadow-md mx-4">
        <h1 className="text-lg font-bold text-center mb-6">프로필 수정</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 프로필 이미지 */}
          <div className="flex flex-col items-center">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer mb-2"
              title="클릭하여 변경"
            >
              <img
                src={profileImage || DEFAULT_AVATAR}
                alt="profile"
                className="w-40 h-40 rounded-full border-2 object-cover"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1 bg-white border rounded text-xs"
              >
                사진 변경
              </button>
              <button
                type="button"
                onClick={() => {
                  if (previewUrlRef.current) {
                    URL.revokeObjectURL(previewUrlRef.current);
                    previewUrlRef.current = null;
                  }
                  setSelectedFile(null);
                  setProfileImage(DEFAULT_AVATAR);
                }}
                className="px-3 py-1 bg-white border rounded text-xs"
              >
                기본 이미지
              </button>
            </div>
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleImageChange}
              className="hidden"
            />
            <p className="text-[11px] text-gray-500 mt-2">
              JPG/PNG, 최대 8MB. 필요 시 자동으로 크기를 줄여 업로드합니다.
            </p>
          </div>

          {/* 닉네임 */}
          <div>
            <label htmlFor="nickname" className="block mb-1 text-xs font-semibold">
              닉네임
            </label>
            <input
              id="nickname"
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full border-b-2 border-neutral-500 py-2 px-1 text-xs focus:outline-none"
              required
            />
          </div>

          {/* 비밀번호 */}
          <div>
            <label htmlFor="password" className="block mb-1 text-xs font-semibold">
              비밀번호 변경 (선택)
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="6~13자리"
              minLength={6}
              maxLength={13}
              className="w-full border-b-2 border-neutral-500 py-2 px-1 text-xs focus:outline-none"
            />
          </div>

          {/* 비밀번호 확인 */}
          <div>
            <label htmlFor="confirmPassword" className="block mb-1 text-xs font-semibold">
              비밀번호 확인
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full border-b-2 border-neutral-500 py-2 px-1 text-xs focus:outline-none"
            />
            {confirmPassword && password !== confirmPassword && (
              <p className="text-yellow-600 text-xs mt-2">
                비밀번호가 일치하지 않습니다.
              </p>
            )}
          </div>

          {error && <p className="text-red-500 text-xs text-center">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2 bg-blue-500 text-white font-bold rounded-lg hover:bg-blue-600 text-sm disabled:opacity-60"
          >
            {saving ? "저장 중..." : "저장하기"}
          </button>

          <p className="text-center text-sm mt-4">
            변경하지 않으시나요?{" "}
            <button
              type="button"
              className="text-blue-500 hover:underline"
              onClick={() => navigate(-1)}
            >
              취소
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
