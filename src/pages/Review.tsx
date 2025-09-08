// src/pages/Review.tsx
import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

interface ReviewSummary {
  review_id: number;
  category: string;
  title: string;
  author: string;
  created_at: string; // ISO
  likes: number;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";
const client = axios.create({ baseURL: API_BASE, withCredentials: true });

const fmtDate = (iso?: string) => {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}.${m}.${day}`;
  } catch {
    return iso!;
  }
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

  const title = String(r.title ?? "");
  const author =
    r.publicUserInfo?.nickname ??
    r.user?.nickname ??
    r.author ??
    "익명";

  const created = String(r.createdAt ?? r.created_at ?? r.created ?? "") || "";
  const likes = Number(r.likes ?? 0);

  return {
    review_id: reviewId,
    category,
    title,
    author,
    created_at: created,
    likes,
  };
};

export default function Review() {
  const [posts, setPosts] = useState<ReviewSummary[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortType, setSortType] = useState<"likes" | "latest">("likes");

  const postsPerPage = 20;
  const categories = [
    "의류","세면 용품","화장품","아기 용품","소모품",
    "필수품","출력물","비상약","전자기기","애완 용품","기타"
  ];

  useEffect(() => {
    (async () => {
      try {
        const res = await client.get("/item-reviews");
        const arr =
          (Array.isArray(res.data?.data) && res.data.data) ||
          (Array.isArray(res.data?.reviews) && res.data.reviews) ||
          (Array.isArray(res.data) && res.data) ||
          [];

        const mapped = (arr.map(toReviewSummary).filter(Boolean) as ReviewSummary[]);
        setPosts(mapped);
      } catch (err) {
        console.error("후기 목록 불러오기 실패:", err);
        setPosts([]);
      }
    })();
  }, []);

  const filtered = useMemo(
    () => (selectedCategory ? posts.filter(p => p.category === selectedCategory) : posts),
    [posts, selectedCategory]
  );

  const sorted = useMemo(() => {
    const list = [...filtered];
    if (sortType === "likes") return list.sort((a, b) => b.likes - a.likes);
    return list.sort(
      (a, b) => new Date(b.created_at).valueOf() - new Date(a.created_at).valueOf()
    );
  }, [filtered, sortType]);

  const totalPages = Math.ceil(sorted.length / postsPerPage) || 1;
  const currentPosts = sorted.slice(
    (currentPage - 1) * postsPerPage,
    currentPage * postsPerPage
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FEFEFE]">
      <main className="flex-1 px-4 py-10">
        <div className="w-full max-w-[1040px] mx-auto">
          <h1 className="text-4xl font-bold text-center mb-6">준비물 후기 공유</h1>

          {/* 필터/정렬 */}
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <label className="text-base font-medium">카테고리:</label>
              <select
                value={selectedCategory ?? ""}
                onChange={(e) => {
                  const v = e.target.value;
                  setSelectedCategory(v || null);
                  setCurrentPage(1);
                }}
                className="border border-gray-400 rounded px-3 py-1 text-sm"
              >
                <option value="">전체</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-base font-medium">정렬:</label>
              <select
                value={sortType}
                onChange={(e) => setSortType(e.target.value as any)}
                className="border border-gray-400 rounded px-3 py-1 text-sm"
              >
                <option value="likes">추천순</option>
                <option value="latest">최신순</option>
              </select>
            </div>
          </div>

          {/* 목록 (ChecklistShare와 동일한 룩) */}
          <table className="w-full text-sm border-t border-b border-gray-400">
            <thead>
              <tr className="border-b border-gray-300 text-center">
                <th className="w-16 py-3">No</th>
                <th className="w-40">카테고리</th>
                <th className="text-left">제목</th>
                <th className="w-40">글쓴이</th>
                <th className="w-40">작성일</th>
                <th className="w-24 text-right pr-4">추천수</th>
              </tr>
            </thead>
            <tbody>
              {currentPosts.map((post, idx) => (
                <tr key={post.review_id} className="border-t border-gray-200 hover:bg-gray-50 text-center">
                  <td className="py-3">
                    {(currentPage - 1) * postsPerPage + idx + 1}
                  </td>
                  <td>{post.category}</td>
                  <td className="text-left">
                    <Link to={`/review/${post.review_id}`} className="text-blue-600 hover:underline">
                      {post.title}
                    </Link>
                  </td>
                  <td>{post.author}</td>
                  <td>{fmtDate(post.created_at)}</td>
                  <td className="text-right pr-4">{post.likes}</td>
                </tr>
              ))}
              {currentPosts.length < postsPerPage &&
                Array.from({ length: postsPerPage - currentPosts.length }).map((_, i) => (
                  <tr key={`empty-${i}`} className="h-12">
                    <td colSpan={6}>&nbsp;</td>
                  </tr>
                ))}
            </tbody>
          </table>

          {/* 페이지네이션 */}
          <div className="flex justify-center mt-10 gap-2 text-sm">
            <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1}>{'<<'}</button>
            <button onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1}>{'<'}</button>
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentPage(i + 1)}
                className={`px-3 py-1 rounded ${currentPage === i + 1 ? "font-bold underline" : ""}`}
              >
                {i + 1}
              </button>
            ))}
            <button onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages}>{'>'}</button>
            <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages}>{'>>'}</button>
          </div>
        </div>
      </main>
    </div>
  );
}
