// src/hooks/useFavorites.ts
import { useCallback, useEffect, useState } from "react";
import { api } from "../utils/axios"; // withCredentials 설정된 공용 axios

export type FavoritePost = {
  id: number;
  category: string;
  title: string;
  author: string;
  createdAt: string;
  likes: number;
};

function normalizeRows(payload: any): FavoritePost[] {
  const arr: any[] = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
    ? payload.data
    : [];

  return arr.map((r: any) => ({
    id: Number(r.reviewId ?? r.id),
    category: String(r.categoryLabel ?? r.category ?? ""),
    title: String(r.itemLabel ?? r.title ?? ""),
    author: String(r.userNickname ?? r.author ?? ""),
    createdAt: r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "",
    likes: Number(r.likesCount ?? r.likes ?? 0),
  }));
}

export function useFavorites() {
  const [posts, setPosts] = useState<FavoritePost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/favorites/favorite-reviews");
      setPosts(normalizeRows(data));
    } catch (err: any) {
      setError(err?.response?.data?.message || "찜 목록 조회에 실패했습니다.");
      // 401은 페이지 쪽에서 처리하도록 남겨둠
    } finally {
      setLoading(false);
    }
  }, []);

  const removeMany = useCallback(async (ids: number[]) => {
    await Promise.all(ids.map((id) => api.delete(`/favorites/item-reviews/${id}`)));
    setPosts((prev) => prev.filter((p) => !ids.includes(p.id)));
  }, []);

  // 최초 로드
  useEffect(() => {
    reload();
  }, [reload]);

  // 로그인/로그아웃 즉시 갱신
  useEffect(() => {
    const h = () => reload();
    window.addEventListener("auth:changed", h);
    return () => window.removeEventListener("auth:changed", h);
  }, [reload]);

  return { posts, loading, error, reload, removeMany };
}
