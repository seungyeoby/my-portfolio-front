// src/pages/ReviewDetail.tsx
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import axios from 'axios';

type ReviewDetail = {
  reviewId?: number;
  userId?: number;
  itemId?: number;
  checklistId?: number;
  title?: string;
  content?: string;
  image?: string | null;
  likes?: number;
  createdAt?: string;
  deletedAt?: string | null;
  isLikedByMe?: boolean;
  user?: { nickname?: string; profilePhoto?: string | null } | null;
  item?: {
    itemId?: number;
    categoryId?: number;
    itemLabel?: string;
    clickCount?: number;
    itemCategory?: { categoryId?: number; categoryLabel?: string } | null;
  } | null;
  checklist?: { title?: string; travelStart?: string; travelEnd?: string } | null;
};

const BASE_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:4000';

const api = axios.create({ baseURL: BASE_URL, withCredentials: true });

// ───────────────── helpers
const joinUrl = (base: string, p: string) =>
  `${base.replace(/\/+$/, '')}/${p.replace(/^\/+/, '')}`;

/** 업로드 이미지(리뷰 이미지) URL을 절대경로로 변환 */
const toUploadImageUrl = (value?: string | null) => {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/uploads/')) return joinUrl(BASE_URL, value);
  if (value.startsWith('item-images/')) return joinUrl(BASE_URL, `/uploads/${value}`);
  return joinUrl(BASE_URL, `/uploads/item-images/${value}`);
};

/** 프로필 등 공개 정적 자원 URL을 절대경로로 변환 */
const toPublicUrl = (value?: string | null) => {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/uploads/')) return joinUrl(BASE_URL, value);
  if (value.startsWith('/images/')) return joinUrl(BASE_URL, value);
  return joinUrl(BASE_URL, `/uploads/profiles/${value}`);
};

// 토큰 자동 주입
api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers = config.headers ?? {};
      (config.headers as any).Authorization = `Bearer ${token}`;
    }
  } catch {}
  return config;
});

async function fetchReviewDetail(id: number) {
  const { data } = await api.get<ReviewDetail>(`/item-reviews/${id}`);
  return data;
}

// 현행 서버 라우트용 (최소 변경)
async function likeReview(reviewId: number) {
  const { data } = await api.post(`/favorite-item-reviews/${reviewId}`);
  return data as { liked?: boolean; likes?: number; message?: string };
}
async function unlikeReview(reviewId: number) {
  const { data } = await api.delete(`/favorite-item-reviews/${reviewId}`);
  return data as { liked?: boolean; likes?: number; message?: string };
}

// (선택) alias: PUT/DELETE /item-reviews/:id/like 사용하고 싶다면 이걸로 대체 가능
async function setLikeState(reviewId: number, desired: boolean) {
  const url = `/item-reviews/${reviewId}/like`;
  if (desired) {
    const { data } = await api.put(url);
    return data as { liked?: boolean; likes?: number };
  } else {
    const { data } = await api.delete(url);
    return data as { liked?: boolean; likes?: number };
  }
}

export default function ReviewDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [review, setReview] = useState<ReviewDetail | null>(null);
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [likePending, setLikePending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let alive = true;

    (async () => {
      setLoading(true);
      setErrMsg(null);
      try {
        const data = await fetchReviewDetail(Number(id));
        if (!alive) return;

        if (!data || Object.keys(data).length === 0) {
          setErrMsg('해당 리뷰를 찾을 수 없습니다.');
          setReview(null);
          return;
        }
        setReview(data);
        setLikes(Number(data.likes ?? 0));
        setLiked(Boolean(data.isLikedByMe));
      } catch (e: any) {
        const st = e?.response?.status;
        const msg = e?.response?.data?.message || e?.message || '';
        if (!alive) return;

        if (st === 401) {
          alert('로그인이 필요합니다.');
          navigate('/login');
          return;
        }
        if (st === 404) {
          setErrMsg('해당 리뷰를 찾을 수 없습니다. (404)');
        } else {
          setErrMsg(`오류: HTTP ${st ?? '??'}${msg ? ` - ${msg}` : ''}`);
        }
        setReview(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [id, navigate]);

  // 좋아요 (낙관적 업데이트 + 서버 동기화 + 롤백)
  const onToggleLike = async () => {
    if (!id || likePending) return;
    const reviewId = Number(id);

    const next = !liked; // 미리 계산
    setLiked(next);
    setLikes((v) => (next ? v + 1 : Math.max(0, v - 1)));
    setLikePending(true);

    try {
      // 현행 라우트 (POST/DELETE /favorite-item-reviews/:id)
      const resp = next ? await likeReview(reviewId) : await unlikeReview(reviewId);

      // (선택) alias를 사용하려면 위 두 줄 대신 아래 한 줄로 대체 가능
      // const resp = await setLikeState(reviewId, next);

      if (typeof resp?.liked === 'boolean') setLiked(Boolean(resp.liked));
      if (typeof resp?.likes === 'number') setLikes(Math.max(0, Number(resp.likes)));
    } catch (e: any) {
      // 실패 롤백
      setLiked(!next);
      setLikes((v) => (!next ? v + 1 : Math.max(0, v - 1)));

      const st = e?.response?.status;
      const msg = e?.response?.data?.message || e?.message || '';
      if (st === 401) {
        alert('로그인이 필요합니다.');
        navigate('/login');
        return;
      }
      if (st === 404) setErrMsg('해당 리뷰를 찾을 수 없습니다. (404)');
      else alert(`좋아요 처리 실패${msg ? `\n${msg}` : ''}`);
    } finally {
      setLikePending(false);
    }
  };

  if (loading) return <div className="p-10 text-center">불러오는 중…</div>;

  if (errMsg)
    return (
      <div className="min-h-screen bg-[#f4f9ff] flex items-center justify-center">
        <div className="text-sm text-red-500">{errMsg}</div>
      </div>
    );

  if (!review)
    return (
      <div className="min-h-screen bg-[#f4f9ff] flex items-center justify-center">
        <div className="text-sm text-gray-600">표시할 데이터가 없습니다.</div>
      </div>
    );

  const userNick = review.user?.nickname ?? '익명';
  const userPhotoUrl = toPublicUrl(review.user?.profilePhoto);
  const categoryLabel = review.item?.itemCategory?.categoryLabel ?? '-';
  const itemLabel = review.item?.itemLabel ?? '-';
  const clTitle = review.checklist?.title;
  const clStart = review.checklist?.travelStart;
  const clEnd = review.checklist?.travelEnd;
  const imageUrl = toUploadImageUrl(review.image);

  return (
    <div className="min-h-screen bg-[#f4f9ff]">
      <main className="max-w-5xl mx-auto p-6 md:p-10">
        <div className="bg-white border rounded-xl p-6 md:p-10 shadow space-y-6">
          {/* 제목 + 좋아요 */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">{review.title ?? ''}</h1>
              <p className="text-sm text-gray-500">
                {review.createdAt ? dayjs(review.createdAt).format('YYYY.MM.DD HH:mm') : ''}
              </p>
            </div>
            <button
              onClick={onToggleLike}
              disabled={likePending}
              className={`flex items-center gap-2 text-lg ${likePending ? 'opacity-60 pointer-events-none' : ''}`}
              aria-label="좋아요 토글"
              aria-pressed={liked}
              title={liked ? '좋아요 취소' : '좋아요'}
            >
              <span className={liked ? 'text-red-500 text-2xl' : 'text-gray-400 text-2xl'}>♥</span>
              <span>{likes}</span>
            </button>
          </div>

          {/* 작성자 */}
          <div className="flex items-center gap-2">
            {userPhotoUrl ? (
              <img
                src={userPhotoUrl}
                onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
                alt="작성자"
                className="w-8 h-8 rounded-full object-cover"
              />
            ) : null}
            <span className="text-sm">{userNick}</span>
          </div>

          {/* 체크리스트 정보 */}
          {clTitle && clStart && clEnd && (
            <div className="text-sm text-gray-600">
              <div className="flex gap-2">
                <span className="font-medium">{clTitle}</span>
                <span>
                  {dayjs(clStart).format('YYYY.MM.DD')} ~ {dayjs(clEnd).format('YYYY.MM.DD')}
                </span>
              </div>
            </div>
          )}

          {/* 아이템 메타 */}
          <div className="text-sm text-gray-600">
            <div className="flex gap-2">
              <span className="font-medium">카테고리:</span>
              <span>{categoryLabel}</span>
            </div>
            <div className="flex gap-2">
              <span className="font-medium">물품명:</span>
              <span>{itemLabel}</span>
            </div>
          </div>

          {/* 이미지 + 본문 */}
          <div className="space-y-4">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="리뷰 이미지"
                className="w-full max-h-[420px] object-cover rounded-xl border"
                onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
              />
            ) : (
              <div className="w-full h-[240px] bg-gray-100 rounded-xl border flex items-center justify-center text-sm text-gray-400">
                이미지 없음
              </div>
            )}

            <div className="bg-gray-50 p-4 rounded-xl text-sm leading-relaxed border">
              {review.content ?? ''}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
