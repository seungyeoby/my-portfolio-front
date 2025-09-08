// src/components/Header.tsx
import  { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import { api } from "../../utils/axios";

interface User {
  nickname: string;
}

interface HeaderProps {
  onLogout?: () => void;
}

export default function Header({ onLogout }: HeaderProps) {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);

  // ─────────────────────────────────────────────────────────
  // 사용자 정보 조회 + 로그인/로그아웃 시 즉시 반영
  // ─────────────────────────────────────────────────────────
  useEffect(() => {
    const reload = async () => {
      try {
        const { data } = await api.get("/auth/me"); // withCredentials + Authorization 자동
        setUser(data?.nickname ? { nickname: data.nickname } : null);
      } catch {
        setUser(null);
      }
    };

    // 첫 로드
    reload();

    // 로그인/로그아웃 후 다른 곳에서 window.dispatchEvent(new Event('auth:changed'))
    const onAuthChanged = () => reload();
    window.addEventListener("auth:changed", onAuthChanged);
    return () => window.removeEventListener("auth:changed", onAuthChanged);
  }, []);

  // ─────────────────────────────────────────────────────────
  // 로그아웃
  // ─────────────────────────────────────────────────────────
  const handleLogout = async () => {
    try {
      await api.post("/auth/sign-out", {}); // 서버 세션/쿠키 정리
    } catch {
      // 실패하더라도 클라 토큰 제거 후 진행
    } finally {
      Cookies.remove("token", { path: "/" }); // 클라이언트 토큰 정리
      setUser(null);
      window.dispatchEvent(new Event("auth:changed")); // 헤더/페이지들에 로그인 상태 변경 알림
      navigate("/");
      onLogout?.();
    }
  };

  // ─────────────────────────────────────────────────────────
  // 드롭다운 & 모바일 메뉴 상태/바깥 클릭 닫기
  // ─────────────────────────────────────────────────────────
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
      if (mobileRef.current && !mobileRef.current.contains(e.target as Node)) {
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <header className="sticky top-0 left-0 w-full bg-header shadow z-50">
      <div className="max-w-[1320px] mx-auto flex items-center px-4 md:px-6 h-12">
        {/* 로고 */}
        <Link to="/" className="font-bold text-xl md:text-2xl font-cafe text-primary">
          Check.On
        </Link>

        {/* 데스크탑 메뉴 */}
        <nav className="hidden md:flex ml-12 items-center space-x-6 text-sm">
          <Link to="/checkList" className="text-white hover:opacity-80 transition">
            체크리스트
          </Link>
          <span className="text-white">|</span>
          <Link to="/information" className="text-white hover:opacity-80 transition">
            정보
          </Link>
          <span className="text-white">|</span>
          <Link to="/record" className="text-white hover:opacity-80 transition">
            찜 목록
          </Link>
          <span className="text-white">|</span>

          {/* 리뷰 드롭다운 */}
          <div ref={dropdownRef} className="relative">
            <button
              onClick={() => setIsOpen((o) => !o)}
              className="flex items-center gap-1 px-3 py-1 text-white hover:opacity-80 transition"
              aria-expanded={isOpen}
            >
              리뷰 <span className="text-xs">▼</span>
            </button>
            {isOpen && (
              <ul className="absolute top-full left-0 mt-2 w-[160px] bg-white text-black rounded shadow-md z-20">
                <li>
                  <Link
                    to="/shareCheckList"
                    className="block px-4 py-2 text-sm hover:bg-primary/10 transition"
                  >
                    체크리스트 공유
                  </Link>
                </li>
                <li>
                  <Link
                    to="/review"
                    className="block px-4 py-2 text-sm hover:bg-primary/10 transition"
                  >
                    준비물 후기 공유
                  </Link>
                </li>
              </ul>
            )}
          </div>
        </nav>

        {/* 모바일 햄버거 */}
        <div className="md:hidden ml-4" ref={mobileRef}>
          <button
            onClick={() => setMobileOpen((o) => !o)}
            className="p-2 focus:outline-none"
            aria-expanded={mobileOpen}
            aria-label="모바일 메뉴 열기"
          >
            <div className="w-6 h-0.5 bg-white mb-1" />
            <div className="w-6 h-0.5 bg-white mb-1" />
            <div className="w-6 h-0.5 bg-white" />
          </button>
          {mobileOpen && (
            <div className="absolute top-full left-0 right-0 bg-primary shadow-md mt-1 rounded-b-md">
              <div className="flex flex-col space-y-1 px-4 py-3 text-sm">
                <Link to="/checkList" className="text-white rounded px-2 py-1 hover:opacity-80 transition">
                  체크리스트
                </Link>
                <Link to="/information" className="text-white rounded px-2 py-1 hover:opacity-80 transition">
                  정보
                </Link>
                <Link to="/record" className="text-white rounded px-2 py-1 hover:opacity-80 transition">
                  찜 목록
                </Link>
                <div className="border-t border-white my-1" />
                <span className="text-white font-medium">리뷰</span>
                <Link to="/shareCheckList" className="text-white rounded px-2 py-1 hover:bg-primary/10 transition">
                  체크리스트 공유
                </Link>
                <Link to="/review" className="text-white rounded px-2 py-1 hover:bg-primary/10 transition">
                  준비물 후기 공유
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* 우측 로그인/마이페이지 */}
        <div className="ml-auto flex items-center gap-3 text-sm">
          {user ? (
            <>
              <Link to="/mypage" className="text-white underline hover:opacity-80 transition">
                {user.nickname}님 반갑습니다.
              </Link>
              <button onClick={handleLogout} className="ml-1 text-white hover:opacity-80 transition">
                로그아웃
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-white underline hover:opacity-80 transition">
                로그인
              </Link>
              <span className="mx-2 text-white">|</span>
              <Link to="/signup" className="text-white underline hover:opacity-80 transition">
                회원가입
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
