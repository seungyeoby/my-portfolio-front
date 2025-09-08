// src/components/common/Footer.tsx
import React from "react";

type FooterProps = {
  name?: string;              // 기본: '염승엽'
  links?: { label: string; href: string }[];
  className?: string;
};

export default function Footer({
  name = "CheckOn",
  links = [
    { label: "소개", href: "/about" },
    { label: "이용약관", href: "/terms" },
    { label: "개인정보처리방침", href: "/privacy" },
    { label: "문의", href: "/contact" },
  ],
  className = "",
}: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className={`mt-16 border-t border-neutral-200 dark:border-neutral-800 ${className}`}>
      {/* 얇은 그라데이션 바 (선택) */}
      <div className="h-[2px] w-full bg-gradient-to-r from-red-500/70 via-rose-500/70 to-pink-500/70" />

      <div className="max-w-[1320px] mx-auto px-4 py-10">
        <div className="grid gap-8 md:grid-cols-3 items-start">
          {/* 브랜드 / 소개 */}
          <div>
            <div className="text-lg font-semibold tracking-tight">© {year} {name}</div>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
              여행과 체크리스트를 사랑하는 사람의 공간. 깔끔하고 가벼운 사용성을 지향합니다.
            </p>
          </div>

          {/* 빠른 링크 */}
          <nav aria-label="바로가기">
            <ul className="space-y-2">
              {links.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    className="text-sm text-neutral-700 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white transition-colors"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* 소셜 / 연락처 */}
          <div className="md:justify-self-end">
            <div className="text-sm font-medium mb-3">Follow</div>
            <div className="flex items-center gap-3">
              {/* 깃허브 */}
              <a aria-label="GitHub" href="#" className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:shadow-sm transition">
                <svg width="18" height="18" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path
                    d="M12 2C6.475 2 2 6.59 2 12.253c0 4.525 2.865 8.363 6.839 9.72.5.095.684-.22.684-.49 0-.243-.01-1.05-.015-1.905-2.782.615-3.37-1.208-3.37-1.208-.454-1.178-1.11-1.492-1.11-1.492-.908-.637.07-.624.07-.624 1.003.073 1.53 1.05 1.53 1.05.892 1.564 2.341 1.113 2.91.852.092-.666.35-1.113.636-1.37-2.22-.26-4.555-1.147-4.555-5.105 0-1.127.39-2.047 1.03-2.767-.103-.26-.447-1.307.098-2.724 0 0 .84-.273 2.75 1.056A9.34 9.34 0 0 1 12 6.845c.85.004 1.705.116 2.504.34 1.91-1.329 2.75-1.056 2.75-1.056.546 1.417.203 2.464.1 2.724.64.72 1.028 1.64 1.028 2.767 0 3.967-2.34 4.842-4.567 5.098.358.317.678.943.678 1.902 0 1.372-.012 2.477-.012 2.814 0 .273.18.59.69.49C19.14 20.61 22 16.78 22 12.253 22 6.59 17.523 2 12 2Z"
                    className="fill-neutral-700 dark:fill-neutral-300"
                  />
                </svg>
              </a>
              {/* 메일 */}
              <a aria-label="Email" href="mailto:you@example.com" className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:shadow-sm transition">
                <svg width="18" height="18" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4-8 5L4 8V6l8 5 8-5v2Z"
                        className="fill-neutral-700 dark:fill-neutral-300"/>
                </svg>
              </a>
              {/* X / Twitter */}
              <a aria-label="X" href="#" className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:shadow-sm transition">
                <svg width="18" height="18" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M13.5 10.7 20.8 2h-1.9l-6 7.1L8 2H2l7.7 11.1L2 22h1.9l6.4-7.6L16 22h6l-8.5-11.3ZM4.3 3.4h2.7l12.8 17.2h-2.7L4.3 3.4Z"
                        className="fill-neutral-700 dark:fill-neutral-300"/>
                </svg>
              </a>
            </div>

            <p className="mt-4 text-xs text-neutral-500 dark:text-neutral-500">
              © {year} {name}. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
