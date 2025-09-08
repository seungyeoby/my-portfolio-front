// src/components/ranking/TopReviews.tsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

interface ReviewSummary {
  review_id: number;
  category: string;
  author: string;
  created_at: string; // ISO
  likes: number;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";
const client = axios.create({ baseURL: API_BASE, withCredentials: true });

const fmtDate = (iso?: string) => {
  if (!iso) return "-";
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
};

const toReviewSummary = (r: any): ReviewSummary | null => {
  if (!r) return null;

  const reviewId = Number(r.reviewId ?? r.review_id);
  if (Number.isNaN(reviewId)) return null;

  const category =
    r.item?.itemCategory?.categoryLabel ??
    r.category ??
    r.itemCategoryLabel ??
    "-";

  const author =
    r.publicUserInfo?.nickname ??
    r.user?.nickname ??
    r.author ??
    "익명";

  const created = String(r.createdAt ?? r.created_at ?? r.created ?? "") || "";
  const likes = Number(r.likes ?? 0);

  return { review_id: reviewId, category, author, created_at: created, likes };
};

export default function TopReviews() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<ReviewSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        const res = await client.get("/item-reviews");
        const arr =
          (Array.isArray(res.data?.data) && res.data.data) ||
          (Array.isArray(res.data?.reviews) && res.data.reviews) ||
          (Array.isArray(res.data) && res.data) ||
          [];
        const mapped = (arr.map(toReviewSummary).filter(Boolean) as ReviewSummary[])
          .sort((a, b) => b.likes - a.likes)
          .slice(0, 5);
        setRows(mapped);
      } catch (e: any) {
        setErr(e?.response?.data?.message || e?.message || "추천 후기 불러오기 실패");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="p-4 text-sm text-gray-500">로딩 중…</div>;
  if (err) return <div className="p-4 text-sm text-red-500">에러: {err}</div>;
  if (rows.length === 0) return <div className="p-4 text-sm text-gray-500">추천 후기 정보가 없습니다.</div>;

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b flex items-center justify-between">
        <h2 className="text-xl md:text-2xl font-extrabold tracking-tight">Ranking</h2>
        <span className="text-sm text-gray-500">좋아요 순 랭킹 Top 5</span>
      </div>

      {/* 좁은 화면에서 가로 스크롤 허용 */}
      <div className="overflow-x-auto">
        <table className="w-full table-auto">
          {/* 고정 폭 설정: 좋아요 칼럼 우측 패딩을 충분히 줘서 라인에 붙지 않게 */}
          <colgroup>
            <col className="w-[72px] min-w-[72px]" />  {/* 순위 */}
            <col className="w-[160px]" />               {/* 카테고리 */}
            <col className="w-[140px]" />               {/* 작성자 */}
            <col className="w-[120px]" />               {/* 작성일 */}
            <col className="w-[110px]" />               {/* 추천수 */}
          </colgroup>

          <thead>
            <tr className="text-left text-sm font-semibold border-b text-gray-700">
              <th className="px-4 py-3 whitespace-nowrap">순위</th>
              <th className="px-4 py-3 whitespace-nowrap">카테고리</th>
              <th className="px-4 py-3 whitespace-nowrap">작성자</th>
              <th className="px-4 py-3 whitespace-nowrap">작성일</th>
              <th className="px-4 pr-6 md:pr-8 py-3 text-right whitespace-nowrap">추천수</th>
            </tr>
          </thead>

          <tbody>
            {rows.map((r, idx) => (
              <tr
                key={r.review_id}
                className="border-b hover:bg-gray-50 cursor-pointer"
                onClick={() => navigate(`/review/${r.review_id}`)}
              >
                {/* 순위 */}
                <td className="px-4 py-4 align-top whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <div className="text-lg font-bold">{idx + 1}</div>
                    {idx === 0 && (
                      <div className="text-xs bg-amber-200 text-amber-900 px-2 py-0.5 rounded">
                        Best
                      </div>
                    )}
                  </div>
                </td>

                {/* 카테고리 / 작성자 / 작성일 */}
                <td className="px-4 py-4 whitespace-nowrap">{r.category}</td>
                <td className="px-4 py-4 whitespace-nowrap">{r.author}</td>
                <td className="px-4 py-4 whitespace-nowrap">{fmtDate(r.created_at)}</td>

                {/* 추천수: 오른쪽 패딩 넉넉하게 + 숫자/아이콘 간격 살짝 더 확보 */}
                <td className="px-4 pr-6 md:pr-8 py-4 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-semibold tabular-nums">{r.likes}</span>
                    <span className="text-amber-500">♥</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
