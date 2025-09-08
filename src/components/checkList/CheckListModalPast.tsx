// src/components/checkList/CheckListModalPast.tsx
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useLayoutEffect,
  useCallback,
} from 'react';

/* ======================= Types ======================= */
type SelectType = '기내' | '위탁';

interface Item {
  uid: string;               // ✅ 항상 존재하는 고유키 (레이블+인덱스 등으로 생성)
  name: string;
  category: SelectType;      // 읽기 전용 표시용
  active: boolean;           // 사용하진 않지만 draft 호환 위해 유지
  review: boolean;           // ✅ 리뷰 선택만 가능
  itemId?: number;
  checklistItemId?: number;
}

interface CheckListModalProps {
  checklistId: number;       // 내 체크리스트 ID
  allowReview?: boolean;     // ✅ 지난 여행만 리뷰 허용 (기본 true)
  onStepSaved?: () => void;  // ✅ 한 스텝 저장/진행 시 호출(옵션)
  onAllDone?: () => void;    // ✅ 모든 리뷰 완료 시 호출(옵션)
}

/** ---- API 스펙 타입 ---- */
type PackingBag = 'HAND' | 'HOLD';

type ScrollDivRef =
  | React.MutableRefObject<HTMLDivElement | null>
  | React.RefObject<HTMLDivElement | null>;


interface ApiItemRes {
  checklistItemId: number;
  itemId: number;
  itemLabel: string;
  packingBag: PackingBag;
}
interface ChecklistPayload {
  checklistId: number;
  title: string;
  travelType: string;
  city: string;
  travelStart: string; // ISO
  travelEnd: string;   // ISO
  createdAt: string;   // ISO
  itemRes: ApiItemRes[];
}
interface ChecklistApiResponse {
  checklist: ChecklistPayload;
}

/* ======================= Utils ======================= */
const BASE =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  'http://localhost:4000';

const DRAFT_VERSION = 'v3-review-only';
const draftKey = (id: number) => `checkon:draft:checklist:${id}:${DRAFT_VERSION}`;

const makeKey = (it: Item) => {
  if (it.checklistItemId && it.checklistItemId > 0) return `ci:${it.checklistItemId}`;
  if (it.itemId && it.itemId > 0) return `i:${it.itemId}`;
  return `u:${it.uid}`;
};

function yymmdd(iso: string) {
  try {
    const d = new Date(iso.includes('T') ? iso : `${iso}T00:00:00`);
    const y = String(d.getFullYear()).slice(-2);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}.${m}.${day}`;
  } catch {
    return iso;
  }
}

/* === 스크롤 위치 기억/복구 훅 (Active와 동일 로직) === */
function useStickyScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const last = useRef(0);
  const remember = useCallback(() => {
    last.current = ref.current?.scrollTop ?? 0;
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = last.current;
  });
  return { ref, remember };
}

/** 쿠키에서 token=... 을 뽑아 Authorization 헤더에 붙임(있으면) */
function getBearerFromCookie(): string | null {
  try {
    const cookie = document.cookie || '';
    const m = cookie.split(';').map((s) => s.trim()).find((s) => s.startsWith('token='));
    if (!m) return null;
    const val = decodeURIComponent(m.split('=')[1] || '');
    return val ? `Bearer ${val}` : null;
  } catch {
    return null;
  }
}

/** fetch 래퍼: JSON 응답 파싱 + 에러/상태 반환 */
async function getJSON<T>(path: string): Promise<{ status: number; data: T | null; rawText?: string }> {
  const url = new URL(path, BASE).toString();
  const headers: HeadersInit = { Accept: 'application/json' };
  const bearer = getBearerFromCookie();
  if (bearer) headers['Authorization'] = bearer;

  const res = await fetch(url, { method: 'GET', credentials: 'include', headers });

  let data: any = null;
  let rawText: string | undefined;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    try { data = await res.json(); } catch {}
  } else {
    rawText = await res.text();
  }
  return { status: res.status, data, rawText };
}

/** 응답에서 checklist 객체를 픽 (이름/배열 키 보강) */
function pickChecklist(payload: any): ChecklistPayload | null {
  const obj =
    payload?.checklist ?? payload?.data?.checklist ?? payload?.data ?? payload;

  if (!obj || typeof obj !== 'object') return null;

  const itemsRaw =
    obj.checklistItems ?? obj.itemRes ?? obj.items ?? obj.item_list ?? obj.itemList ?? [];

  const pickStr = (...xs: any[]) => {
    for (const v of xs) {
      if (typeof v === 'string') {
        const t = v.trim();
        if (t && t !== 'undefined' && t !== 'null') return t;
      }
    }
    return '';
  };

  const normalizedItems: ApiItemRes[] = Array.isArray(itemsRaw)
    ? itemsRaw.map((r: any, idx: number) => {
        let itemLabel = pickStr(
          r.itemLabel, r.item_label, r.label, r.name, r.title,
          r.item?.itemName, r.item?.name, r.item?.item_name, r.item?.label, r.item?.title,
        );
        if (!itemLabel && r.item && typeof r.item === 'object') {
          for (const v of Object.values(r.item)) {
            if (typeof v === 'string' && v.trim()) { itemLabel = v.trim(); break; }
          }
        }

        const bagRaw = String(
          r.packingBag ?? r.packing_bag ?? r.bag ?? r.bagType ?? r.bag_type ?? ''
        ).toUpperCase() as PackingBag;

        return {
          checklistItemId: Number(r.checklistItemId ?? r.checklist_item_id ?? r.id ?? idx + 1),
          itemId: Number(r.itemId ?? r.item_id ?? r.item?.itemId ?? r.item?.id ?? 0),
          itemLabel,
          packingBag: bagRaw === 'HAND' ? 'HAND' : 'HOLD',
        };
      })
    : [];

  const meta: ChecklistPayload = {
    checklistId: Number(obj.checklistId ?? obj.checklist_id ?? obj.id ?? 0),
    title: String(obj.title ?? ''),
    travelType: String(obj.travelType ?? obj.travel_type ?? ''),
    city: String(obj.city ?? obj.cityName ?? obj.cities?.[0]?.cityName ?? ''),
    travelStart: String(obj.travelStart ?? obj.travel_start ?? obj.travelStartDate ?? ''),
    travelEnd: String(obj.travelEnd ?? obj.travel_end ?? obj.travelEndDate ?? ''),
    createdAt: String(obj.createdAt ?? obj.created_at ?? ''),
    itemRes: normalizedItems,
  };

  return meta;
}

/** 화면 표시용으로 변환 (uid 포함, 카테고리/체크는 읽기 전용) */
function toItems(meta: ChecklistPayload | null): Item[] {
  if (!meta) return [];
  return (meta.itemRes || []).map((r, idx) => ({
    uid: `${r.itemLabel || ''}#${idx}`,
    name: (r.itemLabel || '').trim(),
    category: r.packingBag === 'HAND' ? '기내' : '위탁', // 읽기 전용
    active: true,   // 체크/가방 이동은 이 컴포넌트에서 사용하지 않음
    review: false,  // ✅ 리뷰 선택만 조작
    itemId: r.itemId,
    checklistItemId: r.checklistItemId,
  }));
}

/* ======================= Local draft (리뷰 선택만 저장) ======================= */
type DraftRow = { key: string; review: boolean };
type DraftPayload = { at: number; items: DraftRow[] };

function loadDraft(id: number): DraftPayload | null {
  try {
    const raw = localStorage.getItem(draftKey(id));
    return raw ? (JSON.parse(raw) as DraftPayload) : null;
  } catch { return null; }
}
function saveDraft(id: number, items: Item[]) {
  const payload: DraftPayload = {
    at: Date.now(),
    items: items.map((it) => ({ key: makeKey(it), review: it.review })),
  };
  try { localStorage.setItem(draftKey(id), JSON.stringify(payload)); } catch (e) { console.warn(e); }
}
function clearDraft(id: number) {
  try { localStorage.removeItem(draftKey(id)); } catch {}
}
function applyDraft(seed: Item[], draft: DraftPayload | null): Item[] {
  if (!draft) return seed;
  const map = new Map(draft.items.map((d) => [d.key, d.review]));
  return seed.map((s) => (map.has(makeKey(s)) ? { ...s, review: !!map.get(makeKey(s)) } : s));
}

/* ======================= Component ======================= */
export default function CheckListModalPast({
  checklistId,
  allowReview = true,
  onStepSaved,
  onAllDone,
}: CheckListModalProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [meta, setMeta] = useState<ChecklistPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 서버 seed 기억(표시 초기화용)
  const serverSeedRef = useRef<Item[]>([]);
  const skipNextAutoSaveRef = useRef(false);

  // ✅ 스크롤 고정 훅(기내/위탁 각각)
  const cabin = useStickyScroll<HTMLDivElement>();
  const hold  = useStickyScroll<HTMLDivElement>();
  const rememberAllScroll = () => { cabin.remember(); hold.remember(); };

  // 리뷰 모달 상태
  const [isReviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewItems, setReviewItems] = useState<Item[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [reviewTexts, setReviewTexts] = useState<string[]>([]);
  const [reviewImages, setReviewImages] = useState<(File | null)[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const progressPct = reviewItems.length ? ((currentIdx + 1) / reviewItems.length) * 100 : 0;

  // ✅ 내 체크리스트 고정 경로
  const path = useMemo(() => `/my/checklists/${checklistId}`, [checklistId]);

  /* -------- 데이터 로드 + 드래프트 적용 -------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setError(null);

      try {
        const { status, data, rawText } = await getJSON<ChecklistApiResponse>(path);
        if (!alive) return;

        if (status === 401) { setError('로그인이 필요합니다.'); setMeta(null); setItems([]); return; }
        if (status === 403) { setError('접근 권한이 없습니다.'); setMeta(null); setItems([]); return; }
        if (status === 404) { setError('체크리스트를 찾을 수 없습니다.'); setMeta(null); setItems([]); return; }

        if (!data) {
          console.warn('[CheckListModalPast] JSON 아님. raw:', rawText?.slice(0, 120));
          setError('응답 포맷을 해석할 수 없습니다.');
          setMeta(null);
          setItems([]);
          return;
        }

        const normalized = pickChecklist(data);
        if (!normalized) { setError('응답 포맷을 해석할 수 없습니다.'); setMeta(null); setItems([]); return; }

        setMeta(normalized);

        const seed = toItems(normalized);
        serverSeedRef.current = seed;

        const merged = applyDraft(seed, loadDraft(checklistId));
        setItems(merged);
      } catch (err: any) {
        if (!alive) return;
        setError(err?.message || '불러오는 중 오류가 발생했습니다.');
        setMeta(null);
        setItems([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [path, checklistId]);

  /* -------- 변경 시마다 draft 자동 저장 -------- */
  useEffect(() => {
    if (!items.length) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    saveDraft(checklistId, items);
  }, [items, checklistId]);

  /* -------- 리뷰 선택만 토글 -------- */
  const toggleReviewByKey = (key: string) => {
    if (!allowReview) return;
    rememberAllScroll(); // ✅ 토글 전 스크롤 위치 저장
    setItems(prev =>
      prev.map(it => (makeKey(it) === key ? { ...it, review: !it.review } : it))
    );
  };

  /* -------- 리뷰 작성 모달 -------- */
  const handleOpenReview = () => {
    if (!allowReview) return;
    const selected = items.filter((it) => it.review);
    if (!selected.length) return;
    setReviewItems(selected);
    setReviewTexts(Array(selected.length).fill(''));
    setReviewImages(Array(selected.length).fill(null));
    setPreviewUrls(Array(selected.length).fill(''));
    setCurrentIdx(0);
    setReviewModalOpen(true);
  };
  const handleCloseReview = () => setReviewModalOpen(false);

  const updateText = (text: string) => {
    setReviewTexts((prev) => {
      const copy = [...prev];
      copy[currentIdx] = text;
      return copy;
    });
  };
  const handleImageChange = (file: File, idx: number) => {
    const url = URL.createObjectURL(file);
    setPreviewUrls((p) => { const c = [...p]; c[idx] = url; return c; });
    setReviewImages((p) => { const c = [...p]; c[idx] = file; return c; });
  };

  const handleNext = () => {
    if ((reviewTexts[currentIdx] || '').trim().length < 10) return;
    // 한 스텝 진행 콜백
    onStepSaved?.();

    if (currentIdx < reviewItems.length - 1) {
      setCurrentIdx((i) => i + 1);
    } else {
      setReviewModalOpen(false);
      // 전체 완료 콜백
      onAllDone?.();
    }
  };

  useEffect(() => {
    if (reviewItems.length) {
      setReviewTexts((prev) => (prev.length === reviewItems.length ? prev : Array(reviewItems.length).fill('')));
      setReviewImages((prev) => (prev.length === reviewItems.length ? prev : Array(reviewItems.length).fill(null)));
      setPreviewUrls((prev) => (prev.length === reviewItems.length ? prev : Array(reviewItems.length).fill('')));
    }
  }, [reviewItems]);

  const inCabinItems = items.filter((it) => it.category === '기내');
  const holdItems    = items.filter((it) => it.category === '위탁');

  /* -------- 섹션 UI (읽기 전용 + 리뷰선택만) -------- */
  const Section = ({
     title,
     list,
     scrollRef,
    }: {
      title: SelectType;
      list: Item[];
      scrollRef: ScrollDivRef; 
      }) => {
    return (
      <section className="bg-white border border-gray-200 rounded-xl h-full min-h-0 flex flex-col">
        <div className="bg-gray-50 px-5 py-3 text-center font-semibold text-gray-700 border-b border-gray-200 shrink-0">
          {title === '기내' ? '기내용' : '위탁 수하물'}
        </div>

        <div className={`px-5 py-3 border-b border-gray-200 grid grid-cols-[1fr,110px] gap-4 items-center text-[13px] text-gray-500 shrink-0`}>
          <div className="text-left">물품 이름</div>
          {allowReview && <div className="text-center">후기 선택</div>}
        </div>

        <div
          ref={scrollRef} // ✅ 스크롤 컨테이너 연결
          className="flex-1 min-h-0 overflow-y-auto divide-y divide-gray-100 scrollbar-hide"
          style={{ overscrollBehavior: 'contain' }}
        >
          {loading && !list.length && <div className="px-5 py-6 text-sm text-gray-400">불러오는 중…</div>}
          {!loading && !list.length && !error && <div className="px-5 py-6 text-sm text-gray-400">항목이 없습니다.</div>}
          {error && !list.length && <div className="px-5 py-6 text-sm text-red-500">{error}</div>}

          {list.map((it) => {
            const key = makeKey(it);
            return (
              <div key={key} className="px-5 py-3.5 grid grid-cols-[1fr,110px] gap-4 items-center">
                {/* 물품명(읽기전용) */}
                <div className="text-gray-800">{it.name}</div>

                {/* 후기 선택만 가능 */}
                {allowReview && (
                  <div className="flex justify-center">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-red-500"
                      checked={it.review}
                      onChange={() => toggleReviewByKey(key)}
                      aria-label={`${it.name} 후기 선택`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="w-[900px] max-w-[92vw] h-[82vh] min-h-[620px] overflow-hidden flex flex-col">
      {/* 상단 메타(제목/기간/도시) + Draft 액션 */}
      <div className="px-6 pt-3 pb-2">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h1 className="text-2xl font-extrabold">{meta?.title ?? ''}</h1>
            <span className="text-[11px] rounded-full px-2 py-[2px] border text-gray-500">내 목록</span>
          </div>
          <div className="text-xs text-gray-500 space-x-2">
            {/* 표시 초기화 → 서버 seed로 복귀 + 즉시 저장 */}
            <button
              className="underline underline-offset-2 hover:text-gray-700"
              onClick={() => {
                const seed = serverSeedRef.current;
                setItems(seed);
                saveDraft(checklistId, seed);
              }}
              title="서버에서 받은 원본으로 되돌리기"
            >
              표시 초기화
            </button>
            <span>·</span>
            {/* 임시저장 삭제 → 로컬 삭제 + 다음 자동저장 1회 스킵 */}
            <button
              className="underline underline-offset-2 hover:text-gray-700"
              onClick={() => {
                clearDraft(checklistId);
                skipNextAutoSaveRef.current = true;
                setItems(serverSeedRef.current);
              }}
              title="로컬 임시저장 삭제"
            >
              임시저장 삭제
            </button>
          </div>
        </div>
        {meta && (
          <p className="text-sm text-gray-500 mt-1">
            {yymmdd(meta.travelStart)} ~ {yymmdd(meta.travelEnd)} · {meta.city}
          </p>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-rows-[320px,1fr] gap-4 px-6">
        <Section title="기내" list={inCabinItems} scrollRef={cabin.ref} />
        <Section title="위탁" list={holdItems}  scrollRef={hold.ref} />
      </div>

      {/* 하단 액션: 지난 여행일 때만 노출 */}
      {allowReview && (
        <div className="bg-white border-t border-gray-200 px-6 py-4 shrink-0">
          <div className="text-right">
            <button
              onClick={handleOpenReview}
              className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition"
            >
              후기 작성하러 가기
            </button>
          </div>
        </div>
      )}

      {/* 리뷰 모달 */}
      {allowReview && isReviewModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]" onClick={handleCloseReview}>
          <div
            className="bg-white w-full max-w-4xl mx-4 p-6 rounded-lg shadow-lg relative max-h-[90vh] overflow-y-auto scrollbar-hide"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={handleCloseReview}
              className="absolute top-4 right-4 text-gray-500 hover:text-gray-800"
              aria-label="닫기"
            >
              ✕
            </button>

            {/* 헤더: 여행 제목 + 진행률 */}
            <div className="mb-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold leading-tight">Review</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    {(meta?.title ?? '').trim() || '내 여행'} — {currentIdx + 1} of {reviewItems.length || 0}
                  </p>
                </div>
                <div className="hidden sm:flex items-center gap-2">
                  {meta && (
                    <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600">
                      {yymmdd(meta.travelStart)} ~ {yymmdd(meta.travelEnd)}
                    </span>
                  )}
                  {reviewItems[currentIdx] && (
                    <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600">
                      {reviewItems[currentIdx].category}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-gray-100">
                <div
                  className="h-full rounded-full bg-red-500 transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* 본문 */}
            {reviewItems.length > 0 && (
              <>
                <p className="font-semibold mb-2">{reviewItems[currentIdx].name}</p>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr,0.9fr] gap-6 mb-6">
                  {/* 이미지 업로드 */}
                  <div className="relative border border-gray-300 rounded-lg h-72 bg-gray-100 flex items-center justify-center text-gray-400 overflow-hidden">
                    {previewUrls[currentIdx] ? (
                      <>
                        <img src={previewUrls[currentIdx]} alt="preview" className="object-cover w-full h-full" />
                        <button
                          onClick={() => {
                            setPreviewUrls((p) => { const c = [...p]; c[currentIdx] = ''; return c; });
                            setReviewImages((p) => { const c = [...p]; c[currentIdx] = null; return c; });
                          }}
                          className="absolute top-2 right-2 bg-black/60 text-white rounded-full px-2 py-1 text-xs"
                        >
                          삭제
                        </button>
                      </>
                    ) : (
                      <label className="flex flex-col items-center justify-center w-full h-full cursor-pointer px-4">
                        <div className="text-center">
                          <div className="mb-1 font-medium">사진을 넣어주세요</div>
                          <div className="text-xs text-gray-500">클릭해서 업로드</div>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleImageChange(f, currentIdx);
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {/* 텍스트 */}
                  <div>
                    <div className="flex sm:hidden items-center gap-2 mb-2">
                      {meta && (
                        <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600">
                          {yymmdd(meta.travelStart)} ~ {yymmdd(meta.travelEnd)}
                        </span>
                      )}
                      {reviewItems[currentIdx] && (
                        <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600">
                          {reviewItems[currentIdx].category}
                        </span>
                      )}
                    </div>

                    <textarea
                      value={reviewTexts[currentIdx] || ''}
                      onChange={(e) => updateText(e.target.value)}
                      placeholder="리뷰를 작성해 주세요 (최소 10자)"
                      className="w-full h-72 p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
                    />
                    {(reviewTexts[currentIdx] || '').trim().length < 10 && (
                      <div className="text-xs text-red-500 mt-1">
                        최소 10자 이상 입력해 주세요. ({(reviewTexts[currentIdx] || '').length}/10)
                      </div>
                    )}
                  </div>
                </div>

                <hr className="border-gray-200 mb-4" />

                <div className="text-right space-x-2">
                  <button onClick={handleCloseReview} className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300 transition">
                    취소
                  </button>
                  <button
                    onClick={handleNext}
                    disabled={(reviewTexts[currentIdx] || '').trim().length < 10}
                    className={`px-4 py-2 rounded transition disabled:opacity-50 ${
                      currentIdx < reviewItems.length - 1
                        ? 'bg-red-500 text-white hover:bg-red-600'
                        : 'bg-green-600 text-white hover:bg-green-700'
                    }`}
                  >
                    {currentIdx < reviewItems.length - 1 ? '다음' : '완료'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}
