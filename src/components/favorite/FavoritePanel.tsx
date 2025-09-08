// src/components/favorite/FavoritePanel.tsx
import { Link, useNavigate } from "react-router-dom";
import { useFavorites } from "../../hooks/useFavorites";

type Props = {
  limit?: number;          // 몇 개만 미리보기로 보여줄지
  className?: string;
};

export default function FavoritePanel({ limit = 6, className = "" }: Props) {
  const navigate = useNavigate();
  const { posts, loading } = useFavorites();

  const sliced = posts.slice(0, limit);

  return (
    <section className={`bg-white rounded-2xl border p-6 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-extrabold">찜목록</h2>
        <Link
          to="/record"
          className="inline-flex items-center gap-1 text-black/80 hover:opacity-70"
          aria-label="전체보기"
        >
          전체보기 <span>▶</span>
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-gray-600">불러오는 중…</p>
      ) : sliced.length === 0 ? (
        <p className="text-sm text-gray-600">아직 찜한 목록이 없습니다.</p>
      ) : (
        <ul className="divide-y">
          {sliced.map((p) => (
            <li
              key={p.id}
              className="py-3 flex items-center justify-between hover:bg-gray-50 rounded px-2"
            >
              <div className="min-w-0 mr-2">
                <div className="text-[13px] text-gray-500">{p.category}</div>
                <div className="truncate font-medium">{p.title}</div>
              </div>
              <div className="text-right text-[12px] text-gray-500 shrink-0">
                <div>{p.author}</div>
                <div>❤ {p.likes}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
