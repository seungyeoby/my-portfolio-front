import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

type FontSize = 'sm' | 'md' | 'lg';
type Raw = any;

export interface ReviewItem {
  reviewId: number;
  title: string;
  content: string;
  image?: string | null;
  likes: number;
  createdAt: string; // ISO
  checklist?: {
    title?: string;
    checklist_id?: number;
  };
  item?: {
    itemLabel: string;
    itemCategory: {
      categoryId: number;
      categoryLabel: string;
    };
  };
}

type Props = {
  /** 값이 바뀔 때마다 목록을 다시 불러옵니다. (예: 리뷰 저장 후 ++로 트리거) */
  refreshKey?: number;
  /** ✅ 폰트 크기 옵션 (sm=12px, md=13px, lg=14px) */
  fontSize?: FontSize;
};

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';
const client = axios.create({ baseURL: API_BASE, withCredentials: true });

const formatDate = (iso?: string) => {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleDateString('ko-KR', {
      year: '2-digit',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    return iso;
  }
};

const norm = (r: Raw): ReviewItem | null => {
  if (!r) return null;

  const reviewId = Number(
    r.reviewId ?? r.itemReviewId ?? r.id ?? r.review_id
  );
  if (Number.isNaN(reviewId)) return null;

  const createdAt =
    r.createdAt ?? r.created_at ?? r.created ?? r.updatedAt ?? r.updated_at ?? '';

  const item = r.item
    ? {
        itemLabel: String(r.item.itemLabel ?? r.item.label ?? r.item.name ?? ''),
        itemCategory: {
          categoryId: Number(
            r.item.itemCategory?.categoryId ??
              r.item.itemCategory?.id ??
              0
          ),
          categoryLabel: String(
            r.item.itemCategory?.categoryLabel ??
              r.item.itemCategory?.label ??
              ''
          ),
        },
      }
    : undefined;

  const checklist =
    r.checklist || r.Checklist
      ? {
          title: String(r.checklist?.title ?? r.Checklist?.title ?? ''),
          checklist_id: Number(
            r.checklist?.checklist_id ??
              r.checklist?.checklistId ??
              r.Checklist?.checklistId ??
              r.Checklist?.checklist_id ??
              0
          ),
        }
      : undefined;

  return {
    reviewId,
    title: String(r.title ?? r.subject ?? '(제목 없음)'),
    content: String(r.content ?? r.text ?? ''),
    image: r.image ?? r.imageUrl ?? r.thumbnail ?? null,
    likes: Number(r.likes ?? r.likeCount ?? 0),
    createdAt: String(createdAt),
    item,
    checklist,
  };
};

const extractArray = (d: any): any[] => {
  if (!d) return [];
  if (Array.isArray(d)) return d;
  for (const k of ['reviews', 'data', 'rows', 'items', 'list', 'result']) {
    if (Array.isArray(d?.[k])) return d[k];
  }
  for (const k of ['reviews', 'data', 'result']) {
    const inner = extractArray(d?.[k]);
    if (inner.length) return inner;
  }
  return [];
};

export function MyReviews({ refreshKey = 0, fontSize = 'md' }: Props) {
  const navigate = useNavigate();
  const [data, setData] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

    const fetchReviews = async () => {
      setLoading(true);
      setError(null);

      const tryEndpoints = [
        '/my/items-reviews',
        '/item-reviews?mine=1',
        '/item-reviews',
      ];

      for (const ep of tryEndpoints) {
        try {
          const res = await client.get(ep);
          const src = extractArray(res.data);
          const list = (src.map(norm).filter(Boolean) as ReviewItem[]);

          if (alive) {
            setData(list);
            setLoading(false);
            setError(null);
          }
          return;
        } catch (e: any) {
          if (e?.response?.status === 404) continue;
          if (alive) {
            setError(e?.response?.data?.message || '불러오는 중 오류가 발생했습니다.');
            setLoading(false);
          }
          return;
        }
      }

      if (alive) {
        setData([]);
        setLoading(false);
      }
    };

    fetchReviews();
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  const sorted = useMemo(
    () => [...data].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    [data]
  );

  if (loading) return <div className={`py-6 text-center ${sizeCls[fontSize]}`}>불러오는 중...</div>;
  if (error)   return <div className={`py-6 text-center text-red-500 ${sizeCls[fontSize]}`}>에러: {error}</div>;
  if (sorted.length === 0)
    return <div className={`py-6 text-center ${sizeCls[fontSize]}`}>작성한 후기가 없습니다.</div>;

  return (
    <div className="overflow-x-auto">
      <table className={`w-full table-fixed border-collapse text-left ${sizeCls[fontSize]}`}>
        <colgroup>
          <col style={{ width: '25%' }} />
          <col style={{ width: '18%' }} />
          <col style={{ width: '18%' }} />
          <col style={{ width: '18%' }} />
          <col style={{ width: '16%' }} />
        </colgroup>
        <thead>
          <tr className="border-b text-gray-600">
            <th className={`py-2 px-2 ${headCls[fontSize]}`}>후기</th>
            <th className={`py-2 px-2 ${headCls[fontSize]}`}>카테고리</th>
            <th className={`py-2 px-2 ${headCls[fontSize]}`}>물품명</th>
            <th className={`py-2 px-2 ${headCls[fontSize]}`}>작성일</th>
            <th className={`py-2 px-2 ${headCls[fontSize]}`}>좋아요</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr
              key={r.reviewId}
              className="border-b hover:bg-gray-50 cursor-pointer"
              onClick={() => {
                const cid = r.checklist?.checklist_id;
                if (cid) {
                  navigate(`/shared-checklist/${cid}`, {
                    state: { checklistTitle: r.checklist?.title ?? '' },
                  });
                } else {
                  navigate(`/review/${r.reviewId}`, {
                    state: { review: r },
                  });
                }
              }}
            >
              <td className="py-2 px-2">
                <div className="font-medium truncate ">{r.title}</div>
              </td>
              <td className="py-2 px-2">{r.item ? r.item.itemCategory.categoryLabel : '-'}</td>
              <td className="py-2 px-2 text-[10px]">{r.item ? r.item.itemLabel : '-'}</td>
              <td className="py-2 px-2 text-[10px]">{formatDate(r.createdAt)}</td>
              <td className="py-2 px-2 text-center ">{r.likes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default MyReviews;
