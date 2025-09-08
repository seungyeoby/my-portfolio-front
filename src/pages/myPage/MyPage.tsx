// src/pages/mypage/MyPage.tsx
/**
 * My Page (체크리스트/후기 허브)
 * ------------------------------------------------------------
 * 목적
 *  - 사용자 프로필/세션 동기화
 *  - 내 체크리스트 목록(진행/예정, 지난 여행) 통합 표시
 *  - 로컬 우선(Local-first) 진행도 반영 후 서버 하이드레이션
 *  - 공유/후기 관리 섹션, 접근성(A11y), 스켈레톤 로딩, 에러/401 대응
 *
 * 핵심 설계
 *  1) Local-first → Server-hydrate:
 *     - 로컬 드래프트/스냅샷으로 즉시성 제공
 *     - 이후 상세 API로 서버 기준 진행도를 덮어써 일관성 확보
 *  2) 느슨한 스키마 방어:
 *     - 다양한 응답 키를 normalize(어댑터 계층)로 일관 모델로 변환
 *  3) 배치 하이드레이션:
 *     - 상세 GET을 배치(4개)로 나눠 호출해 초기 부하/지연 완화
 *  4) 에러/세션 만료:
 *     - Axios 401 인터셉터로 쿠키/스토리지 정리 후 /login 이동
 *  5) UX:
 *     - 스켈레톤, 모달 A11y(ESC 닫기/aria), 버튼 중복 방지, 이미지 폴백
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Cookies from 'js-cookie';
import axios from 'axios';

import CheckListModalActive from '../../components/checkList/CheckListModalActive';
import CheckListModalPast from '../../components/checkList/CheckListModalPast';

import { ReadinessBadge, ScheduleBadge } from '../../components/TravelStatusBadge';
import { MyCheckList } from '../../components/reviews/MyCheckList';
import MyReviews from '../../components/reviews/MyReviews';

/** 도메인 모델: 카드 단위로 리스트에 표시할 최소 필드만 사용 */
interface ChecklistCard {
  checklist_id: number;
  user_id: number;
  title: string;
  travel_start: string;
  travel_end: string;
  travel_type: string;
  city: string;
  created_at: string;
  items: { checked: boolean }[]; // 진행도 계산에 사용
}

/** API 베이스 및 공용 Axios 클라이언트 */
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';
const client = axios.create({ baseURL: API_BASE, withCredentials: true });

/** 기본 아바타(이미지 로딩 실패/미지정 대비) */
const DEFAULT_AVATAR = 'https://cdn-icons-png.flaticon.com/512/847/847969.png';

/* ------------------ URL 유틸 ------------------
 * - 백엔드가 '/uploads/...' 또는 'uploads/...'를 돌려줄 수 있어 절대화 필요
 * - 이미 절대 URL이면 그대로, 아니면 API_BASE를 붙여 안전 절대 경로로 변환
 */
const resolveUrl = (s?: string | null) => {
  if (!s) return undefined;
  if (/^https?:\/\//i.test(s)) return s;         // 절대 URL
  const cleaned = String(s).replace(/^\/+/, '');  // 좌측 슬래시 정리
  return `${API_BASE}/${cleaned}`;
};

/* ------------------ 날짜 유틸 ------------------
 * 날짜 오프바이원(타임존) 이슈를 피하기 위해 'YYYY-MM-DD'는 로컬 자정 기준으로 파싱
 * 서버가 다양한 포맷을 줄 수 있으니 안전하게 처리
 */
const parseDateOnly = (s?: string | null): Date | null => {
  if (!s) return null;
  const head = String(s).split(/[T\s]/)[0]; // 'YYYY-MM-DD'
  const [y, m, d] = head.split('-').map(Number);
  if (y && m && d) return new Date(y, m - 1, d); // 로컬 기준
  const dt = new Date(s);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const formatShortDate = (iso: string) => {
  const dt = parseDateOnly(iso);
  if (!dt) return '-';
  const y = String(dt.getFullYear()).slice(-2);
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
};

function isPast(endIso: string) {
  const end = parseDateOnly(endIso);
  if (!end) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return end < today;
}

/* ------------------ 서버 → 카드 정규화 ------------------
 * 다양한 키(snake/camel/대체키)를 한 도메인 모델로 변환
 * 백엔드 응답이 변해도 프론트 영향 최소화(어댑터 계층)
 */
function normalizeChecklist(raw: any): ChecklistCard | null {
  if (!raw) return null;
  const id = Number(raw.checklist_id ?? raw.checklistId ?? raw.id);
  if (Number.isNaN(id)) return null;

  return {
    checklist_id: id,
    user_id: Number(raw.user_id ?? raw.userId ?? 0),
    title: String(raw.title ?? ''),
    travel_start: String(
      raw.travel_start ?? raw.travelStart ?? raw.travel_start_date ?? ''
    ),
    travel_end: String(
      raw.travel_end ?? raw.travelEnd ?? raw.travel_end_date ?? ''
    ),
    travel_type: String(raw.travel_type ?? raw.travelType ?? ''),
    city: String(raw.city ?? raw.cityName ?? raw.cities?.[0]?.cityName ?? ''),
    created_at: String(raw.created_at ?? raw.createdAt ?? ''),
    items: Array.isArray(raw.items)
      ? raw.items.map((it: any) => ({
          // 서버가 명시적 완료 플래그를 줄 때만 사용
          checked: Boolean(it.checked ?? it.isChecked ?? it.done),
        }))
      : [],
  };
}

/* ------------------ 로컬 보정 키/헬퍼 ------------------
 * Local-first 전략: 초기에 로컬 드래프트/스냅샷 근거로 진행도를 그려줌
 * 이후 상세 API 하이드레이션으로 서버 기준으로 정정(덮어쓰기)
 */
const ACTIVE_DRAFT_VERSION = 'v1';
const activeDraftKey = (id: number) => `checkon:draft:active:${id}:${ACTIVE_DRAFT_VERSION}`;
const progressKey = (id: number) => `checkon:lastProgress:${id}`;

/** 드래프트 구조에서 active(담아야 함/미완료) → checked(완료)로 반전해 사용 */
const deriveCheckedArrayFromLocalDraft = (id: number): { checked: boolean }[] => {
  try {
    const raw = localStorage.getItem(activeDraftKey(id));
    if (!raw) return [];
    const draft = JSON.parse(raw) as { items?: { active?: boolean }[] };
    if (!draft?.items) return [];
    // active=true(아직 필요)=미완료 → checked=false
    // active=false(완료/제외)=완료 → checked=true
    return draft.items.map((it) => ({
      checked: typeof it.active === 'boolean' ? !it.active : false,
    }));
  } catch {
    return [];
  }
};

/** 서버 정보가 없을 때, 합성된 total/done으로 진행도 막대만 보이게 만들기 */
const loadProgressSnapshot = (id: number): { total: number; done: number } | null => {
  try {
    const raw = localStorage.getItem(progressKey(id));
    if (!raw) return null;
    const { total, done } = JSON.parse(raw) || {};
    if (typeof total === 'number' && typeof done === 'number') return { total, done };
    return null;
  } catch {
    return null;
  }
};

/** 상세 응답에서(아이템 배열이 다양한 키로 올 수 있음) 완료 플래그를 안전 추출 */
const deriveCheckedArrayFromDetail = (data: any): { checked: boolean }[] => {
  const root = data?.checklist ?? data?.data?.checklist ?? data?.data ?? data;
  const arr =
    root?.itemRes ??
    root?.items ??
    root?.checklistItems ??
    root?.item_list ??
    root?.itemList ??
    [];
  if (!Array.isArray(arr)) return [];

  const explicitKeys = ['checked', 'isChecked', 'done', 'is_done', 'is_done_flag'];
  const serverHasExplicit = arr.some((r: any) => explicitKeys.some((k) => k in r));
  if (!serverHasExplicit) return []; // 명시 키가 없다면 로컬/스냅샷 유지

  return arr.map((r: any) => {
    const itemObj = r?.item ?? {};
    const flags = [
      r?.checked, r?.isChecked, r?.done, r?.is_done, r?.is_done_flag,
      itemObj?.checked, itemObj?.isChecked, itemObj?.done,
    ];
    const checked = flags.some((v) => v === true);
    return { checked };
  });
};

/** 모달 → 리스트로 진행 상황 브로드캐스트 시에 사용되는 페이로드 */
type ProgressDetail = {
  checklistId: number;
  items: { checked?: boolean; active?: boolean }[];
  total: number;
  done: number;
};

// (선택) TypeScript에서 커스텀 이벤트 타입 확장
declare global {
  interface WindowEventMap {
    'checklist-progress': CustomEvent<ProgressDetail>;
  }
}

const MyPage: React.FC = () => {
  const navigate = useNavigate();

  /** 세션 동기화: 쿠키/로컬스토리지 초기값 읽기 */
  const [userId, setUserId] = useState<number>(() =>
    Number(Cookies.get('userId') || localStorage.getItem('userId') || 0)
  );
  const [username, setUsername] = useState<string>(() =>
    Cookies.get('nickname') ||
    Cookies.get('nickName') ||
    localStorage.getItem('nickname') ||
    localStorage.getItem('nickName') ||
    '손님'
  );

  /** 프로필 이미지(기본 아바타로 시작 → /my에서 확정) */
  const [profilePhoto, setProfilePhoto] = useState<string>(DEFAULT_AVATAR);

  /** 리스트/로딩/모달 상태들 */
  const [checklists, setChecklists] = useState<ChecklistCard[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [current, setCurrent] = useState<ChecklistCard | null>(null);
  const [isPastModal, setIsPastModal] = useState(false);

  /** 공유/후기 새로고침 트리거 */
  const [sharingId, setSharingId] = useState<number | null>(null);
  const [sharedRefreshKey, setSharedRefreshKey] = useState(0);
  const [reviewsRefreshKey, setReviewsRefreshKey] = useState(0);

  /* ---------- Axios 401 인터셉터 ----------
   * 세션 만료/권한 없음 발생 시 사용자 데이터를 정리하고 로그인 화면으로 이동
   */
  useEffect(() => {
    const id = client.interceptors.response.use(
      (res) => res,
      (err) => {
        if (err?.response?.status === 401) {
          localStorage.clear();
          Cookies.remove('userId', { path: '/' });   // path 통일 중요
          Cookies.remove('nickname', { path: '/' });
          navigate('/login');
        }
        return Promise.reject(err);
      }
    );
    return () => client.interceptors.response.eject(id);
  }, [navigate]);

  /* ---------- 인증 동기화 ----------
   * /auth/sign-out 호출 성공/실패 관계없이 프론트 상태는 정리
   */
  const handleLogout = useCallback(async () => {
    try {
      await client.post('/auth/sign-out');
    } finally {
      localStorage.clear();
      Cookies.remove('userId', { path: '/' });
      Cookies.remove('nickname', { path: '/' });
      alert('로그아웃 되었습니다.');
      navigate('/');
    }
  }, [navigate]);

  /* ---------- /auth/me: 닉네임/ID/프로필 후보 동기화 ----------
   * 초기 마운트 시 1회
   */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await client.get('/auth/me');
        const nick =
          data?.data?.nickname ??
          data?.data?.nickName ??
          data?.nickname ??
          data?.nickName ??
          data?.user?.nickname ??
          data?.user?.nickName ??
          '';
        const id =
          data?.data?.userId ??
          data?.userId ??
          data?.user?.id ??
          data?.id ??
          null;

        // 일부 백엔드에선 /auth/me에 프로필이 있을 수 있음
        const p0 =
          data?.data?.profilePhoto ??
          data?.profilePhoto ??
          data?.user?.profilePhoto ??
          null;

        if (cancelled) return;
        if (nick) {
          setUsername(nick);
          Cookies.set('nickname', nick, { sameSite: 'lax', path: '/' });
          localStorage.setItem('nickname', nick);
        }
        if (id) {
          setUserId(Number(id));
          Cookies.set('userId', String(id), { sameSite: 'lax', path: '/' });
          localStorage.setItem('userId', String(id));
        }
        if (p0) {
          setProfilePhoto(resolveUrl(p0) || DEFAULT_AVATAR);
        }
      } catch {
        // 무시: 비로그인/에러여도 페이지는 랜더링됨
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------- /my: 확정 프로필 수신 ----------
   * publicPersonalInfo / data.publicUserInfo 등 다양한 키를 지원
   */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await client.get('/my');
        const body = res.data;
        const u =
          body?.publicPersonalInfo ??
          body?.data?.publicUserInfo ??
          body?.data ??
          body;
        const photo = resolveUrl(u?.profilePhoto);
        if (!cancelled && photo) setProfilePhoto(photo);
      } catch {
        // 무시(기본 아바타 유지)
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  /* ---------- 내 체크리스트 목록 로드 ----------
   * 다양한 백엔드 래핑을 extractArray가 찾아서 배열로 뽑아내고, normalize로 통일
   */
  useEffect(() => {
    let alive = true;

    /** 백엔드 응답 포맷 다양성 대응: 가장 가능성 높은 키부터 탐색 */
    const extractArray = (d: any): any[] => {
      if (!d) return [];
      if (Array.isArray(d)) return d;
      // 우선순위: checklists > items > rows > result > list > data
      if ('checklists' in (d || {})) {
        const inner = extractArray(d.checklists);
        if (inner.length) return inner;
      }
      if ('items' in (d || {})) {
        const inner = extractArray(d.items);
        if (inner.length) return inner;
      }
      for (const k of ['rows', 'result', 'list', 'data']) {
        if (k in (d || {})) {
          const inner = extractArray(d[k]);
          if (inner.length) return inner;
        }
      }
      return [];
    };

    (async () => {
      setLoading(true);
      try {
        const resp = await client.get('/my/checklists');
        const data = resp?.data;
        const src = extractArray(data);
        const normalized = src.map(normalizeChecklist).filter(Boolean) as ChecklistCard[];
        if (!alive) return;
        setChecklists(normalized);
      } catch {
        if (!alive) return;
        setChecklists([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [userId]);

  /* ---------- (1) Local-first 보정 ----------
   * 로컬 드래프트/스냅샷을 한 번만 적용 (ref로 중복 방지)
   */
  const appliedLocalRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    const targets = checklists.filter((c) => !appliedLocalRef.current.has(c.checklist_id));
    if (!targets.length) return;

    let changed = false;
    const next = checklists.map((c) => {
      if (appliedLocalRef.current.has(c.checklist_id)) return c;

      // 1순위: 드래프트
      const fromDraft = deriveCheckedArrayFromLocalDraft(c.checklist_id);
      if (fromDraft.length) {
        appliedLocalRef.current.add(c.checklist_id);
        changed = true;
        return { ...c, items: fromDraft };
      }

      // 2순위: 스냅샷(total/done)
      const snap = loadProgressSnapshot(c.checklist_id);
      if (snap && snap.total > 0) {
        const synthetic = Array.from({ length: snap.total }, (_, i) => ({ checked: i < snap.done }));
        appliedLocalRef.current.add(c.checklist_id);
        changed = true;
        return { ...c, items: synthetic };
      }

      return c;
    });

    if (changed) setChecklists(next);
  }, [checklists]);

  /* ---------- (2) 상세 하이드레이션(배치) ----------
   * Local-first로 보여준 진행도를 서버 정보로 덮어쓰기
   * 한 번 하이드레이트된 항목은 ref로 재호출 방지
   */
  const hydratedRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    const targets = checklists.filter((c) => !hydratedRef.current.has(c.checklist_id));
    if (!targets.length) return;

    let cancelled = false;
    (async () => {
      const BATCH = 4; // 서버/네트워크 상황에 따라 조정 가능
      for (let i = 0; i < targets.length; i += BATCH) {
        const slice = targets.slice(i, i + BATCH);
        const results = await Promise.all(
          slice.map(async (c) => {
            try {
              const { data } = await client.get(`/my/checklists/${c.checklist_id}`);
              const items = deriveCheckedArrayFromDetail(data);
              return { id: c.checklist_id, items };
            } catch {
              return { id: c.checklist_id, items: [] as { checked: boolean }[] };
            }
          })
        );
        if (cancelled) return;

        setChecklists((prev) =>
          prev.map((c) => {
            const found = results.find((r) => r.id === c.checklist_id);
            if (found && found.items.length) {
              return { ...c, items: found.items };
            }
            return c;
          })
        );

        slice.forEach((t) => hydratedRef.current.add(t.checklist_id));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [checklists]);

  /* ---------- (3) 모달 진행 이벤트 ----------
   * 모달 안에서 아이템 변경 시(listener) → 리스트 즉시 반영
   */
  useEffect(() => {
    const onProgress = (e: CustomEvent<ProgressDetail>) => {
      const { checklistId, items } = e.detail || {};
      if (!checklistId || !items) return;

      const normalized = items.map((it: any) => ({
        checked: it.checked ?? (typeof it.active === 'boolean' ? !it.active : false),
      }));

      setChecklists((prev) =>
        prev.map((c) => (c.checklist_id === checklistId ? { ...c, items: normalized } : c))
      );
    };

    window.addEventListener('checklist-progress', onProgress as EventListener);
    return () => window.removeEventListener('checklist-progress', onProgress as EventListener);
  }, []);

  /* ---------- 리스트 분기 ----------
   * travel_end 기준으로 진행/예정 vs 지난 여행 분류
   */
  const { activeList, pastList } = useMemo(() => {
    const active: ChecklistCard[] = [];
    const past: ChecklistCard[] = [];
    for (const c of checklists) (isPast(c.travel_end) ? past : active).push(c);
    return { activeList: active, pastList: past };
  }, [checklists]);

  /* ---------- 모달 열고 닫기/ESC ----------
   * 모달 A11y(aria-* 역할) 및 ESC 닫기 지원
   */
  const openModal = (card: ChecklistCard, past: boolean) => {
    setCurrent(card);
    setIsPastModal(past);
    setModalOpen(true);
  };
  const closeModal = () => {
    setModalOpen(false);
    setCurrent(null);
  };
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  /* ---------- 공유하기 ----------
   * 중복 클릭 방지(sharingId) + 서버 메시지/상태코드 맞춤 안내
   */
  const onClickShare = async (card: ChecklistCard) => {
    if (sharingId) return;
    setSharingId(card.checklist_id);
    try {
      await client.post(`/shared-checklists/${card.checklist_id}`);
      setSharedRefreshKey((k) => k + 1);
      alert('체크리스트가 공유되었어요!');
    } catch (e: any) {
      const status = e?.response?.status;
      const serverMsg = e?.response?.data?.message;
      const msg =
        status === 409
          ? '이미 공유된 체크리스트입니다.'
          : `체크리스트 공유 실패${status ? ` (HTTP ${status})` : ''}${serverMsg ? `: ${serverMsg}` : ''}`;
      alert(msg);
    } finally {
      setSharingId(null);
    }
  };

  /* ======================= UI =======================
   * - 스켈레톤 로딩
   * - 접근성(aria)
   * - 이미지 폴백
   * - 버튼 중복 방지
   */
  return (
    <div className="mx-auto px-5 sm:px-6 lg:px-8 max-w-[1180px] xl:max-w-[1280px]">
      {/* 헤더 */}
      <div className="flex items-center justify-between mt-6 mb-4">
        <div>
          <h1 className="text-[26px] font-bold">My Page</h1>
          <p className="text-sm text-gray-500 mt-1">나의 여행 체크리스트와 후기, 공유 내역을 한 곳에서</p>
        </div>
        <button
          onClick={() => navigate('/checkList')}
          className="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-md text-sm"
        >
          새 체크리스트 만들기
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        {/* 프로필 */}
        <aside className="border border-gray-400 bg-white rounded-xl p-4 lg:self-start">
          <div className="flex flex-col items-center">
            {/* 프로필 사진: 실패 시 기본 아바타로 폴백 */}
            <img
              src={profilePhoto || DEFAULT_AVATAR}
              alt="profile"
              className="w-[150px] h-[150px] rounded-full object-cover border mb-2 bg-gray-100"
              onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                e.currentTarget.src = DEFAULT_AVATAR;
              }}
            />

            <p className="text-xl font-semibold">{username}님</p>
            <p className="text-sm text-gray-500 mb-4">반갑습니다 👋</p>

            <Link
              to="/profile-edit"
              className="w-full text-center border border-gray-300 rounded-md py-2 text-sm hover:bg-gray-50"
            >
              회원정보 변경
            </Link>
            <button
              onClick={handleLogout}
              className="w-full mt-2 text-center border border-red-200 text-red-600 rounded-md py-2 text-sm hover:bg-red-50"
            >
              로그아웃
            </button>
          </div>
        </aside>

        {/* 콘텐츠 */}
        <main className="flex flex-col gap-6">
          {/* 진행/예정 */}
          <section className="border border-gray-400 bg-white rounded-2xl p-5">
            <div className="flex items-end justify-between mb-3">
              <h2 className="text-[20px] font-extrabold">체크리스트 (진행/예정)</h2>
              {!loading && <span className="text-xs text-gray-500">총 {activeList.length}개</span>}
            </div>

            {loading ? (
              // 스켈레톤
              <div className="grid gap-3 auto-rows-[118px]" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-full border border-gray-200 rounded-xl p-3 bg-white shadow-sm animate-pulse">
                    <div className="h-4 w-2/3 bg-gray-200 rounded" />
                    <div className="h-3 w-1/2 bg-gray-200 rounded mt-2" />
                    <div className="flex gap-2 mt-4">
                      <div className="h-6 w-20 bg-gray-200 rounded-full" />
                      <div className="h-6 w-20 bg-gray-200 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : activeList.length === 0 ? (
              <div className="text-center py-8 text-sm text-gray-500">진행/예정인 체크리스트가 없습니다.</div>
            ) : (
              <div className="max-h-[252px] overflow-y-auto pr-1 scrollbar-hide">
                <div
                  className="grid gap-3 auto-rows-[118px]"
                  style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}
                >
                  {activeList.map((card) => (
                    <button
                      key={card.checklist_id}
                      onClick={() => openModal(card, false)}
                      className="h-full text-left border border-gray-200 hover:border-gray-300 rounded-xl p-3 bg-white shadow-sm hover:shadow-md transition"
                    >
                      <p className="font-medium truncate">{card.title || '제목 없음'}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {formatShortDate(card.travel_start)} ~ {formatShortDate(card.travel_end)}
                      </p>
                      <div className="flex items-center gap-2 mt-2.5">
                        <ReadinessBadge checklist={card.items} />
                        <ScheduleBadge travelStart={card.travel_start} travelEnd={card.travel_end} imminentDays={2} />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 지난 여행 */}
          <section className="border border-gray-400 bg-white rounded-2xl p-5">
            <div className="flex items-end justify-between mb-3">
              <h2 className="text-[20px] font-extrabold">지난 여행</h2>
              {!loading && <span className="text-xs text-gray-500">총 {pastList.length}개</span>}
            </div>

            {loading ? (
              // 스켈레톤
              <div className="grid gap-3 auto-rows-[118px]" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-full border border-gray-200 rounded-xl p-3 bg-white shadow-sm animate-pulse">
                    <div className="h-4 w-2/3 bg-gray-200 rounded" />
                    <div className="h-3 w-1/2 bg-gray-200 rounded mt-2" />
                    <div className="flex gap-2 mt-4">
                      <div className="h-6 w-16 bg-gray-200 rounded" />
                      <div className="h-6 w-20 bg-gray-200 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : pastList.length === 0 ? (
              <div className="text-center py-8 text-sm text-gray-500">지난 여행 기록이 없습니다.</div>
            ) : (
              <div className="max-h-[252px] overflow-y-auto pr-1 scrollbar-hide">
                <div
                  className="grid gap-3 auto-rows-[118px]"
                  style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}
                >
                  {pastList.map((card) => (
                    <div key={card.checklist_id} className="h-full border border-gray-200 rounded-xl p-3 bg-white shadow-sm">
                      <p className="font-medium truncate">{card.title || '제목 없음'}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {formatShortDate(card.travel_start)} ~ {formatShortDate(card.travel_end)}
                      </p>

                      <div className="flex items-center justify-between mt-2.5">
                        <div className="flex gap-2">
                          <button
                            onClick={() => openModal(card, true)}
                            className="text-xs px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50 transition"
                          >
                            리뷰 쓰기
                          </button>

                          <button
                            onClick={() => onClickShare(card)}
                            disabled={sharingId === card.checklist_id}
                            className="text-xs px-2 py-1 rounded-md bg-red-500 text-white hover:bg-red-600 disabled:opacity-60 transition"
                          >
                            {sharingId === card.checklist_id ? '공유 중…' : '공유하기'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 공유 / 후기 관리 */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-[20px]">
            <div className="border border-gray-400 bg-white rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[18px] font-extrabold">체크리스트 공유</h3>
                <Link to="/shareCheckList" className="text-xs text-gray-500 hover:text-gray-700 underline">전체 보기</Link>
              </div>
              <div className="max-h-[300px] overflow-auto pr-1 scrollbar-hide">
                <MyCheckList refreshKey={sharedRefreshKey} mineOnly detailPathBase="/checklists"/>
              </div>
            </div>

            <div className="border border-gray-400 bg-white rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[18px] font-extrabold">후기 관리</h3>
                <Link to="/review" className="text-xs text-gray-500 hover:text-gray-700 underline">전체 보기</Link>
              </div>
              <div className="max-h-[300px] overflow-auto pr-1 scrollbar-hide">
                <MyReviews refreshKey={reviewsRefreshKey} />
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* 상세 모달 */}
      {modalOpen && current && (
        <div
          className="fixed inset-0 bg-black/40 flex justify-center items-start pt-20 z-50"
          onClick={closeModal}
          aria-hidden="true"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isPastModal ? '지난 체크리스트 상세' : '체크리스트 상세'}
            className="bg-white rounded-xl shadow-xl p-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={closeModal}
              className="absolute top-4 right-4 text-gray-500 hover:text-gray-800"
              aria-label="닫기"
            >
              ✕
            </button>
            {isPastModal ? (
              <CheckListModalPast
                checklistId={current.checklist_id}
                onStepSaved={() => setReviewsRefreshKey((k) => k + 1)}
                onAllDone={() => {
                  setReviewsRefreshKey((k) => k + 1);
                  closeModal();
                }}
              />
            ) : (
              <CheckListModalActive checklistId={current.checklist_id} />
            )}
          </div>
        </div>
      )}

      {/* 스크롤바 숨김(디자인 톤 유지) */}
      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
};

export default MyPage;
