// src/pages/Record.tsx
import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../utils/axios";

interface Post {
  id: number;
  category: string;
  title: string;   // 목록에서 "물품 이름"으로 표시
  author: string;
  createdAt: string;
  likes: number;
}

const FAV_LIST_PATH = "/favorite-item-reviews";   // GET 목록
const FAV_DELETE_PATH = "/favorite-item-reviews"; // DELETE /:reviewId

export default function Record() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState<Post[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const postsPerPage = 8;

  // 서버 응답을 안전하게 Post[]로 정규화
  const normalizeRows = (payload: any): Post[] => {
    const arr: any[] = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
      ? payload.data
      : [];

    // [{
    //   favoriteId, userId, reviewId, ...
    //   itemReview: {
    //     reviewId, createdAt, likes,
    //     user: { nickname },
    //     item: { itemLabel, itemCategory: { categoryLabel } }
    //   }
    // }]
    return arr.map((f: any) => {
      const r = f.itemReview ?? f.review ?? {};
      const user = r.user ?? {};
      const item = r.item ?? {};
      const cat = item.itemCategory ?? {};
      return {
        id: Number(r.reviewId ?? f.reviewId ?? f.id),
        category: String(cat.categoryLabel ?? f.categoryLabel ?? f.category ?? ""),
        title: String(item.itemLabel ?? r.title ?? f.title ?? ""),
        author: String(user.nickname ?? f.userNickname ?? f.author ?? ""),
        createdAt: r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "",
        likes: Number(r.likes ?? f.likesCount ?? f.likes ?? 0),
      };
    });
  };

  const loadFavorites = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(FAV_LIST_PATH);
      setPosts(normalizeRows(data));
    } catch (err: any) {
      // 옛 경로 폴백
      if (err?.response?.status === 404) {
        try {
          const { data } = await api.get("/favorites/favorite-reviews");
          setPosts(normalizeRows(data));
        } catch (err2: any) {
          if (err2?.response?.status === 401) {
            alert("로그인이 필요합니다.");
            navigate("/login", { replace: true, state: { from: { pathname: "/record" } } });
          } else {
            console.error(err2);
            alert(err2?.response?.data?.message || "찜 목록 조회에 실패했습니다.");
          }
        }
      } else if (err?.response?.status === 401) {
        alert("로그인이 필요합니다.");
        navigate("/login", { replace: true, state: { from: { pathname: "/record" } } });
      } else {
        console.error(err);
        alert(err?.response?.data?.message || "찜 목록 조회에 실패했습니다.");
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => { loadFavorites(); }, [loadFavorites]);

  // 로그인/로그아웃 직후 즉시 갱신 (Header 등에서 auth:changed 발행)
  useEffect(() => {
    const h = () => loadFavorites();
    window.addEventListener("auth:changed", h);
    return () => window.removeEventListener("auth:changed", h);
  }, [loadFavorites]);

  const totalPages = Math.ceil(posts.length / postsPerPage) || 1;
  const currentPosts = posts.slice(
    (currentPage - 1) * postsPerPage,
    currentPage * postsPerPage
  );

  const handleDelete = async () => {
    if (selectedIds.length === 0) {
      setSelectMode(false);
      return;
    }
    if (!confirm(`선택한 ${selectedIds.length}개를 해제할까요?`)) return;

    try {
      await Promise.all(selectedIds.map((id) => api.delete(`${FAV_DELETE_PATH}/${id}`)));
      setPosts((prev) => prev.filter((p) => !selectedIds.includes(p.id)));
      setSelectedIds([]);
      setSelectMode(false);
    } catch (err: any) {
      if (err?.response?.status === 401) {
        alert("로그인이 필요합니다.");
        navigate("/login", { replace: true, state: { from: { pathname: "/record" } } });
      } else if (err?.response?.status === 404) {
        await loadFavorites(); // 일부는 이미 해제되었을 수 있음 → 동기화
      } else {
        console.error(err);
        alert(err?.response?.data?.message || "삭제에 실패했습니다.");
      }
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="w-screen min-h-screen bg-white">
      <main className="px-4 py-10 max-w-[1000px] mx-auto">
        <h1 className="text-4xl font-bold text-center mb-6">내가 찜한 목록</h1>

        <div className="mb-4 flex items-center gap-2">
          <button
            onClick={() => {
              if (selectMode && selectedIds.length > 0) handleDelete();
              else {
                setSelectMode(!selectMode);
                setSelectedIds([]);
              }
            }}
            className={`px-4 py-1 text-white text-sm rounded ${selectMode ? "bg-red-500" : "bg-blue-500"}`}
          >
            {selectMode ? "선택 삭제" : "찜 삭제 모드"}
          </button>

          {selectMode && (
            <>
              <button
                onClick={() => setSelectedIds(posts.map((p) => p.id))}
                className="px-3 py-1 text-sm border rounded"
              >
                전체선택
              </button>
              <button
                onClick={() => setSelectedIds([])}
                className="px-3 py-1 text-sm border rounded"
              >
                선택해제
              </button>
            </>
          )}
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-gray-600">불러오는 중…</div>
        ) : posts.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-600">찜한 항목이 없습니다.</div>
        ) : (
          <>
            {/* 카테고리 폭을 넓혀 넘침 방지 — 필요 시 w-44/w-48로 더 늘릴 수 있음 */}
            <table className="w-full table-fixed text-sm border-t border-b border-gray-400">
              <colgroup>
                <col className="w-12" />    {/* No */}
                <col className="w-16" />    {/* 선택 */}
                <col className="w-40" />    {/* 카테고리 */}
                <col />                     {/* 물품 이름 */}
                <col className="w-36" />    {/* 글쓴이 */}
                <col className="w-24" />    {/* 추천수 */}
              </colgroup>

              <thead>
                <tr className="border-b border-gray-300 text-center">
                  <th className="py-2">No</th>
                  <th>{selectMode ? "선택" : ""}</th>
                  <th>카테고리</th>
                  <th className="text-center">물품 이름</th>
                  <th>글쓴이</th>
                  <th className="text-right pr-7">추천수</th>
                </tr>
              </thead>

              <tbody>
                {currentPosts.map((post, idx) => (
                  <tr
                    key={post.id}
                    className="border-t border-gray-200 hover:bg-gray-50" // ← 이동 없음(클릭 네비 제거)
                  >
                    <td className="py-2 text-center">
                      {(currentPage - 1) * postsPerPage + idx + 1}
                    </td>

                    <td className="text-center">
                      {selectMode && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(post.id)}
                          onChange={() => toggleSelect(post.id)}
                        />
                      )}
                    </td>

                    {/* 카테고리: 넘침 없이 그대로 표시 */}
                    <td className="text-center px-3 whitespace-nowrap" title={post.category}>
                      {post.category}
                    </td>

                    {/* 타이틀/작성자: 너무 길면 말줄임 */}
                    <td className="text-center px-3">
                      <span className="block truncate" title={post.title}>
                        {post.title}
                      </span>
                    </td>

                    <td className="text-center px-3">
                      <span className="block truncate" title={post.author}>
                        {post.author}
                      </span>
                    </td>

                    <td className="text-right pr-7">{post.likes}</td>
                  </tr>
                ))}

                {currentPosts.length < postsPerPage &&
                  Array.from({ length: postsPerPage - currentPosts.length }).map((_, i) => (
                    <tr key={`empty-${i}`} className="h-10">
                      <td colSpan={6}>&nbsp;</td>
                    </tr>
                  ))}
              </tbody>
            </table>

            <div className="flex justify-center mt-6 gap-2 text-sm">
              <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1}>
                {"<<"}
              </button>
              <button
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1}
              >
                {"<"}
              </button>
              {Array.from({ length: totalPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`px-2 py-1 rounded ${currentPage === i + 1 ? "font-bold underline" : ""}`}
                >
                  {i + 1}
                </button>
              ))}
              <button
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages}
              >
                {">"}
              </button>
              <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages}>
                {">>"}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
