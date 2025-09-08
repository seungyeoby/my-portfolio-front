// src/components/ranking/FavoritesPreview.tsx
import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import dayjs from "dayjs";
import { api } from "../../utils/axios";

type FavItem = {
  id: number;
  category: string;
  title: string;
  author: string;
  createdAt: string;
  likes: number;
};

type Props = {
  limit?: number;
  className?: string;
};

const FAV_LIST_PATH = "/favorite-item-reviews";

// (선택) 카테고리별 은은한 색상 매핑
const catTone: Record<string, string> = {
  필수품: "bg-amber-50 text-amber-700 border-amber-200",
  의류: "bg-blue-50 text-blue-700 border-blue-200",
  "세면 용품": "bg-teal-50 text-teal-700 border-teal-200",
  여권: "bg-purple-50 text-purple-700 border-purple-200",
};

function normalizeRows(payload: any): FavItem[] {
  const arr: any[] = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
    ? payload.data
    : [];

  return arr.map((f: any) => {
    const r = f.itemReview ?? f.review ?? {};
    const user = r.user ?? {};
    const item = r.item ?? {};
    const cat = item.itemCategory ?? {};
    const created = r.createdAt ?? f.createdAt ?? null;

    return {
      id: Number(r.reviewId ?? f.reviewId ?? f.id),
      category: String(cat.categoryLabel ?? f.categoryLabel ?? f.category ?? "기타"),
      title: String(item.itemLabel ?? r.title ?? f.title ?? ""),
      author: String(user.nickname ?? f.userNickname ?? f.author ?? "익명"),
      createdAt: created ? String(created) : "",
      likes: Number(r.likes ?? f.likesCount ?? f.likes ?? 0),
    };
  });
}

const FavoritesPreview: React.FC<Props> = ({ limit = 5, className = "" }) => {
  const navigate = useNavigate();
  const [rows, setRows] = useState<FavItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauthed, setUnauthed] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    setUnauthed(false);
    try {
      const { data } = await api.get(FAV_LIST_PATH);
      setRows(normalizeRows(data));
    } catch (e: any) {
      if (e?.response?.status === 401) setUnauthed(true);
      else setErr(e?.response?.data?.message || "찜 목록을 불러오는 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const h = () => load();
    window.addEventListener("auth:changed", h);
    return () => window.removeEventListener("auth:changed", h);
  }, [load]);

  if (loading) {
    return (
      <div className={`rounded-2xl border border-gray-200 bg-white shadow-sm p-4 ${className}`}>
        <ul className="divide-y divide-gray-100">
          {Array.from({ length: Math.min(3, limit) }).map((_, i) => (
            <li key={i} className="py-3 flex items-center gap-3 animate-pulse">
              <div className="w-8 h-6 rounded bg-gray-100" />
              <div className="flex-1">
                <div className="h-3 w-1/2 bg-gray-100 rounded mb-2" />
                <div className="h-3 w-1/3 bg-gray-100 rounded" />
              </div>
              <div className="w-10 h-3 bg-gray-100 rounded" />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (unauthed) {
    return (
      <div className={`rounded-2xl border border-gray-200 bg-white shadow-sm p-6 text-center ${className}`}>
        <p className="mb-3 text-sm text-gray-600">로그인하면 내 찜 목록을 볼 수 있어요.</p>
        <button onClick={() => navigate("/login")} className="px-3 py-1.5 rounded bg-blue-500 text-white text-sm">
          로그인 하러 가기
        </button>
      </div>
    );
  }

  if (err) {
    return (
      <div className={`rounded-2xl border border-gray-200 bg-white shadow-sm p-6 text-center ${className}`}>
        <p className="text-sm text-red-500">{err}</p>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className={`rounded-2xl border border-gray-200 bg-white shadow-sm p-6 text-center ${className}`}>
        <p className="text-sm text-gray-500">아직 찜한 목록이 없습니다.</p>
      </div>
    );
  }

  const list = rows.slice(0, limit);

  return (
    <div className={`rounded-2xl border border-gray-200 bg-white shadow-sm p-4 ${className}`}>
      {/* 헤더 */}
      <div className="px-2 pb-3 flex items-center justify-between">
        <h3 className="text-xl md:text-2xl font-extrabold tracking-tight">찜 목록</h3>
        <Link to="/record" className="text-sm text-blue-600 hover:underline">더 보기 ▸</Link>
      </div>

      {/* 리스트: 클릭 이동 없음 */}
      <ul className="divide-y divide-gray-100">
        {list.map((r) => (
          <li
            key={r.id}
            className="
              px-2 -mx-2 py-3
              grid grid-cols-[80px,1fr,60px] items-center gap-3
              hover:bg-gray-50 rounded
            "
          >
            {/* 카테고리 — 작은 칩 */}
            <span
              className={`
                justify-self-start inline-flex items-center h-6 px-2
                rounded-full text-[10px] font-medium border
                ${catTone[r.category] ?? "bg-gray-50 text-gray-700 border-gray-300"}
                max-w-[80px] truncate
              `}
              title={r.category}
            >
              {r.category || "기타"}
            </span>

            {/* 제목/작성자/날짜 */}
            <div className="min-w-0 leading-tight">
              <div className="font-medium truncate">{r.title}</div>
              <div className="text-xs text-gray-500 truncate mt-0.5">
                {r.author} · {r.createdAt ? dayjs(r.createdAt).format("YYYY.MM.DD") : ""}
              </div>
            </div>

            {/* 좋아요 */}
            <div className="justify-self-end inline-flex items-center gap-1 text-sm tabular-nums" aria-label="좋아요 수">
              <span className="font-semibold">{r.likes}</span>
              <span className="text-amber-500">♥</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default FavoritesPreview;
