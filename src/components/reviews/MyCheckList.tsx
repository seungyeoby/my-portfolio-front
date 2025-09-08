import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';

type FontSize = 'sm' | 'md' | 'lg';

type Props = {
  refreshKey?: number;          // 외부에서 ++ 해서 새로고침 트리거
  mineOnly?: boolean;           // 내 글만 보기
  userId?: number;              // (백업) 백엔드 mine 미지원 시 클라 필터에 사용
  detailPathBase?: string;      // 상세 페이지 베이스 경로 (기본: /shareCheckList)
  fontSize?: FontSize;          // ✅ 폰트 크기 옵션 (sm=12px, md=13px, lg=14px)
};

type Raw = any;

interface Row {
  id: number;
  checklist_id: number;
  user_id: number | null;
  nickname?: string;
  title: string;
  city: string;
  travel_type: string;
  travel_start: string;
  travel_end: string;
  created_at: string;
  likes: number;
  liked_by_me?: boolean;        // ✅ 내가 좋아요 눌렀는지
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';
const client = axios.create({ baseURL: API_BASE, withCredentials: true });

const fmt = (iso?: string) => {
  if (!iso) return '-';
  const src = iso.includes('T') ? iso : `${iso}T00:00:00`;
  const d = new Date(src);
  if (Number.isNaN(d.getTime())) return '-';
  const y = String(d.getFullYear()).slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
};

const norm = (r: Raw): Row | null => {
  if (!r) return null;

  const id = Number(r.id ?? r.checklistId ?? r.sharedChecklistId ?? r.shared_id ?? r.sharedId);
  const checklistId = Number(r.checklistId ?? r.checklist_id ?? r.idOfChecklist ?? id);
  if (Number.isNaN(id) && Number.isNaN(checklistId)) return null;
  const finalId = Number.isNaN(id) ? checklistId : id;

  return {
    id: finalId,
    checklist_id: Number.isNaN(checklistId) ? 0 : checklistId,
    user_id:
      r.user_id != null ? Number(r.user_id)
      : (r.userId != null ? Number(r.userId) : null),
    nickname: r.nickname ?? r.nickName ?? r.user?.nickname,
    title: String(r.title ?? ''),
    city: String(r.city ?? r.cityName ?? r.cities?.[0]?.cityName ?? ''),
    travel_type: String(r.travel_type ?? r.travelType ?? ''),
    travel_start: String(r.travel_start ?? r.travelStart ?? ''),
    travel_end: String(r.travel_end ?? r.travelEnd ?? ''),
    created_at: String(r.created_at ?? r.createdAt ?? r.created ?? ''),
    likes: Number(r.likes ?? r.likeCount ?? 0),
    liked_by_me: Boolean(r.liked_by_me ?? r.likedByMe ?? r.isLiked ?? r.liked), // ✅ 다양한 키 수용
  };
};

export const MyCheckList: React.FC<Props> = ({
  refreshKey = 0,
  mineOnly,
  userId,
  detailPathBase = '/shareCheckList',
  fontSize = 'md',
}) => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Set<number>>(new Set()); // ✅ 중복 클릭 방지
  const navigate = useNavigate();

  // 폰트 클래스 맵
  const sizeCls: Record<FontSize, string> = {
    sm: 'text-[12px]',
    md: 'text-[13px]',
    lg: 'text-[14px]',
  };
  const headCls: Record<FontSize, string> = {
    sm: 'text-[12px]',
    md: 'text-[13px]',
    lg: 'text-[14px]',
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        const url = mineOnly ? '/my/shared-checklists' : '/shared-checklists';
        const { data } = await client.get(url);

        const src =
          (Array.isArray(data?.data) && data.data) ||
          (Array.isArray(data?.sharedChecklists) && data.sharedChecklists) ||
          (Array.isArray(data) && data) ||
          [];

        let list = (src.map(norm).filter(Boolean) as Row[]);
        if (mineOnly && userId) {
          list = list.filter(r => r.user_id === userId || r.user_id == null);
        }

        if (!alive) return;
        setRows(list);
      } catch {
        if (!alive) return;
        setRows([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [refreshKey, mineOnly, userId]);

  const goDetail = (r: Row) => {
    const destId = r.checklist_id || r.id;
    if (!destId) return;
    navigate(`${detailPathBase}/${destId}`);
  };

  // ✅ 좋아요 토글 (낙관적 업데이트)
  const toggleLike = async (r: Row) => {
    const targetId = r.checklist_id || r.id;
    if (!targetId) return;
    if (saving.has(targetId)) return; // 중복 요청 방지

    // 낙관적 UI 업데이트
    const nextLiked = !r.liked_by_me;
    setRows(prev =>
      prev.map(x =>
        (x.checklist_id || x.id) === targetId
          ? {
              ...x,
              liked_by_me: nextLiked,
              likes: Math.max(0, x.likes + (nextLiked ? 1 : -1)),
            }
          : x
      )
    );

    const next = new Set(saving);
    next.add(targetId);
    setSaving(next);

    try {
      const likeUrl = `/shared-checklists/${targetId}/like`; // ← 필요시 엔드포인트만 바꾸세요
      if (nextLiked) {
        await client.post(likeUrl);
      } else {
        await client.delete(likeUrl);
      }
    } catch (err: any) {
      // 실패 → 롤백
      setRows(prev =>
        prev.map(x =>
          (x.checklist_id || x.id) === targetId
            ? {
                ...x,
                liked_by_me: r.liked_by_me,
                likes: r.likes,
              }
            : x
        )
      );
      if (err?.response?.status === 401) {
        alert('로그인이 필요합니다.');
        navigate('/login');
      } else {
        alert('좋아요 처리에 실패했습니다.');
      }
    } finally {
      setSaving(s => {
        const copy = new Set(s);
        copy.delete(targetId);
        return copy;
      });
    }
  };

  // 좋아요 버튼 (SVG 하트)
  const HeartBtn = ({ active, disabled }: { active?: boolean; disabled?: boolean }) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      className={`w-4 h-4 inline-block ${disabled ? 'opacity-50' : ''}`}
      aria-hidden="true"
    >
      <path
        d="M12 21s-6.7-4.35-9.33-7A5.67 5.67 0 0 1 12 5.67 5.67 5.67 0 0 1 21.33 14c-2.63 2.65-9.33 7-9.33 7Z"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );

  if (loading) return <div className={`py-6 text-center text-gray-500 ${sizeCls[fontSize]}`}>불러오는 중...</div>;
  if (rows.length === 0) return <div className={`py-6 text-center text-gray-500 ${sizeCls[fontSize]}`}>공유한 체크리스트가 없습니다.</div>;

  return (
    <div className="overflow-x-auto">
      <table className={`w-full ${sizeCls[fontSize]}`}>
        <thead>
          <tr className="text-left text-gray-600 border-b">
            <th className={`py-2 pr-3 ${headCls[fontSize]}`}>제목</th>
            <th className={`py-2 pr-3 ${headCls[fontSize]}`}>기간</th>
            <th className={`py-2 pr-3 ${headCls[fontSize]}`}>공유일</th>
            <th className={`py-2 pr-1 text-right ${headCls[fontSize]}`}>좋아요</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const targetId = r.checklist_id || r.id;
            const isSaving = saving.has(targetId);
            return (
              <tr
                key={r.id || r.checklist_id}
                className="border-b last:border-b-0 cursor-pointer hover:bg-gray-50"
                onClick={() => goDetail(r)}
                role="link"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') goDetail(r); }}
                title="상세로 이동"
              >
                <td className="py-2 pr-3 truncate">
                  <Link
                    to={`${detailPathBase}/${targetId}`}
                    onClick={(e) => e.stopPropagation()}
                    className="underline decoration-gray-300 hover:decoration-transparent"
                  >
                    {r.title || '제목 없음'}
                  </Link>
                </td>
                <td className="py-2 pr-3 whitespace-nowrap">{fmt(r.travel_start)} ~ {fmt(r.travel_end)}</td>
                <td className="py-2 pr-3 whitespace-nowrap">{fmt(r.created_at)}</td>
                <td className="py-2 pr-1 text-right">
                  <button
                    type="button"
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded
                                hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-200
                                ${r.liked_by_me ? 'text-rose-500' : 'text-gray-500'}`}
                    onClick={(e) => { e.stopPropagation(); toggleLike(r); }}
                    disabled={isSaving}
                    aria-pressed={!!r.liked_by_me}
                    aria-label={r.liked_by_me ? '좋아요 취소' : '좋아요'}
                    title={r.liked_by_me ? '좋아요 취소' : '좋아요'}
                  >
                    <HeartBtn active={r.liked_by_me} disabled={isSaving} />
                    <span className="tabular-nums">{r.likes}</span>
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default MyCheckList;
