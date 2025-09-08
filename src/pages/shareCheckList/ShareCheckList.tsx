// src/pages/shareCheckList/ChecklistShare.tsx
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";
const SHARED_PATH = "/shared-checklists";

type SortType = "recent" | "likes";

type Row = {
  checklistId: number;
  userId?: number;
  title: string;
  travelType: string;
  cityId?: number;
  travelStart: string;
  travelEnd: string;
  createdAt: string;
  likes?: number;
  cities?: { cityName?: string } | null;
  user?: { nickname?: string; profilePhoto?: string } | null;
};

const CITY_ID_TO_NAME: Record<number, string> = {
  1: "도쿄", 2: "교토", 3: "오사카", 4: "나라", 5: "나고야",
  6: "삿포로", 7: "하코다테", 8: "오타루", 9: "홋카이도",
  10: "오키나와", 11: "나하", 12: "후쿠오카", 13: "요코하마",
  14: "하코네", 15: "닛코", 16: "가나자와", 17: "다카야마",
  18: "히로시마", 19: "미야지마", 20: "후지산", 21: "미야코지마",
};

const categories = Object.values(CITY_ID_TO_NAME).sort((a, b) =>
  a.localeCompare(b, "ko")
);

const CITY_NAME_TO_ID: Record<string, number> = Object.fromEntries(
  Object.entries(CITY_ID_TO_NAME).map(([id, name]) => [name, Number(id)])
);

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
};

export default function ChecklistShare() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sortType, setSortType] = useState<SortType>("recent");
  const [currentPage, setCurrentPage] = useState(1);
  const postsPerPage = 20;

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        setLoading(true);
        setErr("");

        const qs = new URLSearchParams();
        qs.set("sort", sortType);
        // if (selectedCategory) {
        //   const cityId = CITY_NAME_TO_ID[selectedCategory];
        //   if (cityId) qs.set("cityId", String(cityId));
        // }

        const url = `${API_BASE}${SHARED_PATH}${qs.size ? `?${qs}` : ""}`;
        const res = await fetch(url, {
          credentials: "include",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error((await res.text()) || "목록 조회 실패");

        const payload = await res.json();
        const list: Row[] = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.checklists)
          ? payload.checklists
          : [];

        setRows(list);
      } catch (e: any) {
        if (e.name !== "AbortError") {
          console.error(e);
          setErr(e.message || "서버 오류가 발생했습니다.");
        }
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [sortType /*, selectedCategory*/]);

  const getCityName = (r: Row) =>
    r.cities?.cityName ?? (r.cityId ? CITY_ID_TO_NAME[r.cityId] ?? `#${r.cityId}` : "-");

  const filtered = useMemo(() => {
    if (!selectedCategory) return rows;
    return rows.filter((r) => getCityName(r) === selectedCategory);
  }, [rows, selectedCategory]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    if (sortType === "likes") {
      arr.sort(
        (a, b) =>
          (b.likes ?? 0) - (a.likes ?? 0) ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else {
      arr.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return arr;
  }, [filtered, sortType]);

  const totalPages = Math.ceil(sorted.length / postsPerPage) || 1;
  const currentPosts = useMemo(
    () => sorted.slice((currentPage - 1) * postsPerPage, currentPage * postsPerPage),
    [sorted, currentPage]
  );

  useEffect(() => setCurrentPage(1), [selectedCategory, sortType]);

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FEFEFE]">
        로딩 중...
      </div>
    );

  return (
    <div className="min-h-screen flex flex-col bg-[#FEFEFE]">
      <main className="flex-1 px-4 py-10">
        <div className="w-full max-w-[1040px] mx-auto">
          <h1 className="text-4xl font-bold text-center mb-6">체크리스트 공유</h1>

          {/* 컨트롤 */}
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <label className="text-base font-medium">여행지:</label>
              <select
                value={selectedCategory ?? ""}
                onChange={(e) => setSelectedCategory(e.target.value || null)}
                className="border border-gray-400 rounded px-3 py-1 text-sm"
              >
                <option value="">전체</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-base font-medium">정렬:</label>
              <select
                value={sortType}
                onChange={(e) => setSortType(e.target.value as SortType)}
                className="border border-gray-400 rounded px-3 py-1 text-sm"
              >
                <option value="recent">최신순</option>
                <option value="likes">추천순</option>
              </select>
            </div>
          </div>

          {/* 테이블 */}
          <table className="w-full text-sm border-t border-b border-gray-400">
            <thead>
              <tr className="border-b border-gray-300 text-center">
                <th className="w-16 py-3">No</th>
                <th className="w-40">여행지</th>
                <th className="text-left">제목</th>
                <th className="w-52">여행기간</th>
                <th className="w-40">생성일</th>
                <th className="w-20">추천</th>
              </tr>
            </thead>
            <tbody>
              {currentPosts.map((post, idx) => (
                <tr
                  key={post.checklistId}
                  className="border-t border-gray-2 00 hover:bg-gray-50 text-center"
                >
                  <td className="py-3">
                    {(currentPage - 1) * postsPerPage + idx + 1}
                  </td>
                  <td>{getCityName(post)}</td>
                  <td className="text-left">
                    <Link
                      to={`/shareCheckList/${post.checklistId}`}
                      className="text-blue-600 hover:underline"
                    >
                      {post.title}
                    </Link>
                  </td>
                  <td>{fmtDate(post.travelStart)} ~ {fmtDate(post.travelEnd)}</td>
                  <td>{fmtDate(post.createdAt)}</td>
                  <td>{post.likes ?? 0}</td>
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
                className={`px-3 py-1 rounded ${currentPage === i + 1 ? "font-bold underline" : ""}`}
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
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
            >
              {">>"}
            </button>
          </div>

          {err && <p className="text-center text-red-600 text-sm mt-4">{err}</p>}
        </div>
      </main>
    </div>
  );
}
