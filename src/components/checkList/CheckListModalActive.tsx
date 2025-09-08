// src/components/checkList/CheckListModalActive.tsx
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
type PackingBag = 'HAND' | 'HOLD';

type ScrollDivRef =
  | React.MutableRefObject<HTMLDivElement | null>
  | React.RefObject<HTMLDivElement | null>;

interface Item {
  name: string;
  category: SelectType;              // UI: '기내' | '위탁'
  active: boolean;                   // 남은 할 일 여부(= !done) — 체크되면 완료
  itemId?: number;
  checklistItemId?: number;
}

interface ApiItemRes {
  checklistItemId: number;
  itemId: number;
  itemLabel: string;
  packingBag: PackingBag;
  checked?: boolean;
  isChecked?: boolean;
  done?: boolean;
}

interface ChecklistPayload {
  checklistId: number;
  title: string;
  travelType: string;
  city: string;
  travelStart: string;
  travelEnd: string;
  createdAt: string;
  itemRes: ApiItemRes[];
}
interface ChecklistApiResponse {
  checklist: ChecklistPayload;
}

interface Props {
  checklistId: number;
}

/* ======================= Config & Utils ======================= */

// 스크롤 위치를 기억/복구하는 초간단 훅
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

const BASE =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  'http://localhost:4000';

// draft(localStorage) — 모달 재오픈 시에도 표시 유지
const DRAFT_VERSION = 'v1';
const draftKey = (id: number) => `checkon:draft:active:${id}:${DRAFT_VERSION}`;
// 키 생성(서버 id > itemId > fallback(name#index))
const keyFor = (it: Item, idx: number) =>
  it.checklistItemId != null
    ? `ci:${it.checklistItemId}`
    : it.itemId != null
    ? `i:${it.itemId}`
    : `n:${it.name}#${idx}`;

type DraftRow = { key: string; category: SelectType; active: boolean };
type DraftPayload = { at: number; items: DraftRow[] };

function loadDraft(id: number): DraftPayload | null {
  try {
    const raw = localStorage.getItem(draftKey(id));
    return raw ? (JSON.parse(raw) as DraftPayload) : null;
  } catch {
    return null;
  }
}
function saveDraft(id: number, items: Item[]) {
  const payload: DraftPayload = {
    at: Date.now(),
    items: items.map((it, idx) => ({
      key: keyFor(it, idx),
      category: it.category,
      active: it.active,
    })),
  };
  try {
    localStorage.setItem(draftKey(id), JSON.stringify(payload));
  } catch {}
}
// 서버 seed 위에 draft 머지
function applyDraft(seed: Item[], draft: DraftPayload | null): Item[] {
  if (!draft) return seed;
  const map = new Map(draft.items.map((d) => [d.key, d]));
  return seed.map((s, idx) => {
    const d = map.get(keyFor(s, idx));
    return d ? { ...s, category: d.category, active: d.active } : s;
  });
}

/* ---- 진행 스냅샷(카드 즉시 보정용) ---- */
const progressKey = (id: number) => `checkon:lastProgress:${id}`;
function saveProgressSnapshot(id: number, items: Item[]) {
  const total = items.length;
  const done = items.filter((it) => !it.active).length;
  try {
    localStorage.setItem(
      progressKey(id),
      JSON.stringify({ total, done, at: Date.now() })
    );
  } catch {}
}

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

function getBearerFromCookie(): string | null {
  try {
    const cookie = document.cookie || '';
    const m = cookie
      .split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith('token='));
    if (!m) return null;
    const val = decodeURIComponent(m.split('=')[1] || '');
    return val ? `Bearer ${val}` : null;
  } catch {
    return null;
  }
}

async function getJSON<T>(path: string) {
  const url = new URL(path, BASE).toString();
  const headers: HeadersInit = { Accept: 'application/json' };
  const b = getBearerFromCookie();
  if (b) headers['Authorization'] = b;
  const res = await fetch(url, { method: 'GET', credentials: 'include', headers });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
  return { status: res.status, data, rawText: data ? undefined : await res.text() };
}

function pickChecklist(payload: any): ChecklistPayload | null {
  const obj = payload?.checklist ?? payload?.data?.checklist ?? payload?.data ?? payload;
  if (!obj || typeof obj !== 'object') return null;

  const itemsRaw = obj.itemRes ?? obj.items ?? obj.item_list ?? obj.itemList ?? [];
  const normalizedItems: ApiItemRes[] = Array.isArray(itemsRaw)
    ? itemsRaw.map((r: any) => ({
        checklistItemId: Number(r.checklistItemId ?? r.checklist_item_id ?? r.id ?? 0),
        itemId: Number(r.itemId ?? r.item_id ?? 0),
        itemLabel: String(r.itemLabel ?? r.item_label ?? r.name ?? ''),
        packingBag: (r.packingBag ?? r.packing_bag) === 'HAND' ? 'HAND' : 'HOLD',
        checked: r.checked ?? r.isChecked ?? r.done ?? false,
      }))
    : [];

  return {
    checklistId: Number(obj.checklistId ?? obj.checklist_id ?? 0),
    title: String(obj.title ?? ''),
    travelType: String(obj.travelType ?? obj.travel_type ?? ''),
    city: String(obj.city ?? ''),
    travelStart: String(obj.travelStart ?? obj.travel_start ?? ''),
    travelEnd: String(obj.travelEnd ?? obj.travel_end ?? ''),
    createdAt: String(obj.createdAt ?? obj.created_at ?? ''),
    itemRes: normalizedItems,
  };
}

function toItems(meta: ChecklistPayload | null): Item[] {
  if (!meta) return [];
  return (meta.itemRes || []).map((r) => {
    const done = Boolean(r.checked ?? r.isChecked ?? r.done ?? false);
    return {
      name: r.itemLabel ?? '',
      category: r.packingBag === 'HAND' ? '기내' : '위탁',
      active: !done, // 남은 할 일 = true, 완료 = false
      itemId: r.itemId,
      checklistItemId: r.checklistItemId,
    };
  });
}

/* ======================= Component ======================= */
export default function CheckListModalActive({ checklistId }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [meta, setMeta] = useState<ChecklistPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 서버 스냅샷
  const [originalBagMap, setOriginalBagMap] = useState<Map<number, PackingBag>>(new Map());
  const [originalDoneMap, setOriginalDoneMap] = useState<Map<number, boolean>>(new Map());

  // 저장 상태 표시
  const [saving, setSaving] = useState(false);
  const [justSavedAt, setJustSavedAt] = useState<number | null>(null);

  // ✅ 스크롤 고정용 훅: 기내/위탁 리스트 각각 연결
  const cabin = useStickyScroll<HTMLDivElement>();
  const hold = useStickyScroll<HTMLDivElement>();
  const rememberAllScroll = () => {
    cabin.remember();
    hold.remember();
  };

  const path = useMemo(() => `/my/checklists/${checklistId}`, [checklistId]);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { status, data, rawText } = await getJSON<ChecklistApiResponse>(path);
        if (!alive) return;

        if (status === 401) {
          setError('로그인이 필요합니다.');
          setItems([]);
          setMeta(null);
          return;
        }
        if (status === 403) {
          setError('접근 권한이 없습니다.');
          setItems([]);
          setMeta(null);
          return;
        }
        if (status === 404) {
          setError('체크리스트를 찾을 수 없습니다.');
          setItems([]);
          setMeta(null);
          return;
        }
        if (!data) {
          console.warn('[resp raw]', rawText?.slice(0, 200));
          setError('응답 포맷 오류');
          setItems([]);
          setMeta(null);
          return;
        }

        const normalized = pickChecklist(data);
        if (!normalized) {
          setError('응답 포맷 오류');
          setItems([]);
          setMeta(null);
          return;
        }

        setMeta(normalized);
        // 서버 seed + draft 병합 → 표시 유지
        const ui = applyDraft(toItems(normalized), loadDraft(checklistId));
        setItems(ui);

        const bagMap = new Map<number, PackingBag>();
        const doneMap = new Map<number, boolean>();
        for (const r of normalized.itemRes) {
          if (r.checklistItemId) {
            bagMap.set(r.checklistItemId, r.packingBag);
            const done = Boolean(r.checked ?? r.isChecked ?? r.done ?? false);
            doneMap.set(r.checklistItemId, done);
          }
        }
        setOriginalBagMap(bagMap);
        setOriginalDoneMap(doneMap);
      } catch (e: any) {
        setError(e?.message || '불러오는 중 오류');
        setItems([]);
        setMeta(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [path, checklistId]);

  // 변경될 때마다 draft에도 저장 → 재오픈 시 반영
  useEffect(() => {
    if (items.length) saveDraft(checklistId, items);
  }, [items, checklistId]);

  // === 변경점 계산 ===
  const buildUpdates = () => {
    const packingBagUpdates: { checklistItemId?: number; itemId?: number; packingBag: PackingBag }[] =
      [];
    const completionUpdates: { checklistItemId?: number; itemId?: number; done: boolean }[] = [];
    const itemUpdates: { checklistItemId?: number; itemId?: number; packingBag: PackingBag; done: boolean }[] =
      [];

    for (const it of items) {
      const nowBag: PackingBag = it.category === '기내' ? 'HAND' : 'HOLD';
      const nowDone = !it.active;
      const id = it.checklistItemId;
      const hadId = !!id;
      const origBag = hadId ? originalBagMap.get(id!) : undefined;
      const origDone = hadId ? originalDoneMap.get(id!) : undefined;

      // 하나라도 바뀌었으면 내려보냄
      if (!hadId || origBag !== nowBag || origDone !== nowDone) {
        itemUpdates.push({ checklistItemId: id, itemId: it.itemId, packingBag: nowBag, done: nowDone });

        if (hadId && origBag !== undefined && origBag !== nowBag) {
          packingBagUpdates.push({ checklistItemId: id!, packingBag: nowBag });
        } else if (!hadId && it.itemId) {
          packingBagUpdates.push({ itemId: it.itemId, packingBag: nowBag });
        }

        if (hadId && origDone !== undefined && origDone !== nowDone) {
          completionUpdates.push({ checklistItemId: id!, done: nowDone });
        } else if (!hadId && it.itemId) {
          completionUpdates.push({ itemId: it.itemId, done: nowDone });
        }
      }
    }
    return { itemUpdates, packingBagUpdates, completionUpdates };
  };

  // === UI 조작 (수동 저장만) ===
  const handleCategoryChange = (id: number | undefined, newCat: SelectType) => {
    if (!id) return;
    rememberAllScroll(); // ✅ 스크롤 위치 기억
    setItems((prev) => prev.map((it) => (it.checklistItemId === id ? { ...it, category: newCat } : it)));
  };
  const toggleActive = (id: number | undefined) => {
    if (!id) return;
    rememberAllScroll(); // ✅ 스크롤 위치 기억
    setItems((prev) => prev.map((it) => (it.checklistItemId === id ? { ...it, active: !it.active } : it)));
  };

  // === 저장(가방 + 완료) — 버튼으로만 저장 ===
  const handleSave = async (isAuto = false) => {
    if (!meta) return;
    const { itemUpdates, packingBagUpdates, completionUpdates } = buildUpdates();

    // 수동 저장인데 바뀐 게 없으면 알림만 생략
    if (!itemUpdates.length && isAuto) return;

    setSaving(true);
    try {
      const url = new URL(`/my/checklists/${meta.checklistId}`, BASE).toString();
      const headers: HeadersInit = { 'Content-Type': 'application/json', Accept: 'application/json' };
      const b = getBearerFromCookie();
      if (b) headers['Authorization'] = b;

      const bodyObj = {
        itemUpdates,           // 권장
        packingBagUpdates,     // 호환
        completionUpdates,     // 호환
      };

      const res = await fetch(url, {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify(bodyObj),
      });

      const text = await res.text().catch(() => '');
      if (!res.ok) throw new Error(`저장 실패 (HTTP ${res.status}) ${text || ''}`);

      // 성공 → 스냅샷 갱신
      const newBagMap = new Map(originalBagMap);
      const newDoneMap = new Map(originalDoneMap);
      for (const u of itemUpdates) {
        const id = u.checklistItemId;
        if (id != null) {
          newBagMap.set(id, u.packingBag);
          newDoneMap.set(id, u.done);
        }
      }
      setOriginalBagMap(newBagMap);
      setOriginalDoneMap(newDoneMap);

      // ✅ 진행 스냅샷 로컬에 저장 (새로고침 직후 카드 보정에 사용)
      saveProgressSnapshot(meta.checklistId, items);

      // draft도 최신 표시로 유지
      saveDraft(meta.checklistId, items);
      setJustSavedAt(Date.now());

      // ✅ 즉시 카드 갱신을 위해 브로드캐스트(동일 상태여도 한 번 더 밀어줌)
      const detail = {
        checklistId: meta.checklistId,
        items: items.map((it) => ({ checked: !it.active })),
        total: items.length,
        done: items.filter((it) => !it.active).length,
      };
      window.dispatchEvent(new CustomEvent('checklist-progress', { detail }));

      if (!isAuto) alert('변경사항이 저장되었습니다.');
    } catch (e: any) {
      if (isAuto) console.warn('[save error]', e?.message || e);
      else alert(e?.message || '저장 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  // 진행 바
  const totalCount = items.length;
  const doneCount = items.filter((it) => !it.active).length;
  const progress = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

  // 섹션 데이터
  const inCabinItems = items.filter((it) => it.category === '기내');
  const holdItems = items.filter((it) => it.category === '위탁');

  // ✅ 진행상황 브로드캐스트(변화가 있을 때만)
  const lastSigRef = useRef<string>(''); // 마지막으로 보낸 시그니처
  useEffect(() => {
    if (!items || !items.length) return;

    const detail = {
      checklistId: meta?.checklistId ?? checklistId,
      items: items.map((it) => ({ checked: !it.active })),
      total: items.length,
      done: items.filter((it) => !it.active).length,
    };

    const sig = `${detail.total}:${detail.items.map((x) => (x.checked ? 1 : 0)).join('')}`;
    if (sig === lastSigRef.current) return; // 같은 상태면 재발행 금지
    lastSigRef.current = sig;

    window.dispatchEvent(new CustomEvent('checklist-progress', { detail }));
  }, [items, meta?.checklistId, checklistId]);

  /* ======================= UI ======================= */
  const Section = ({
    title,
    list,
    scrollRef,
  }: {
    title: SelectType;
    list: Item[];
    scrollRef: ScrollDivRef; // ✅
  }) => (
    <section className="bg-white border border-gray-200 rounded-xl h-full min-h-0 flex flex-col">
      <div className="bg-gray-50 px-5 py-3 text-center font-semibold text-gray-700 border-b">
        {title === '기내' ? '기내용' : '위탁 수하물'}
      </div>
      <div className="px-5 py-3 border-b grid grid-cols-[auto,1fr,220px] gap-4 items-center text-[13px] text-gray-500">
        <div />
        <div className="text-left">물품 이름</div>
        <div className="text-center">완료 / 가방이동</div>
      </div>
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto divide-y divide-gray-100 scrollbar-hide"
        style={{ overscrollBehavior: 'contain' }}
      >
        {loading && !list.length && (
          <div className="px-5 py-6 text-sm text-gray-400">불러오는 중…</div>
        )}
        {!loading && !list.length && !error && (
          <div className="px-5 py-6 text-sm text-gray-400">항목이 없습니다.</div>
        )}
        {error && !list.length && (
          <div className="px-5 py-6 text-sm text-red-500">{error}</div>
        )}
        {list.map((it) => (
          <div
            key={it.checklistItemId ?? it.itemId ?? it.name}
            className="px-5 py-3.5 grid grid-cols-[auto,1fr,220px] gap-4 items-center"
          >
            {/* 완료 체크 */}
            <input
              type="checkbox"
              className={`h-4 w-4 ${!it.active ? 'accent-green-600' : 'accent-gray-300'}`}
              checked={!it.active} // 완료 = 체크
              onChange={() => toggleActive(it.checklistItemId)}
              aria-label={`${it.name} 완료`}
              title={!it.active ? '준비 완료' : '미완료'}
            />
            <div className={it.active ? 'text-gray-800' : 'text-gray-400 line-through'}>
              {it.name}
            </div>
            {/* 가방 이동 */}
            <div className="flex justify-center gap-2">
              {(['기내', '위탁'] as SelectType[]).map((type) => {
                const selected = it.category === type;
                const base = 'px-3.5 py-1.5 rounded-full text-sm transition';
                const on = type === '기내' ? 'bg-gray-700 text-white' : 'bg-red-500 text-white';
                const off =
                  type === '기내'
                    ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    : 'bg-red-100 text-red-600 hover:bg-red-200';
                return (
                  <button
                    type="button"
                    key={type}
                    onClick={() => handleCategoryChange(it.checklistItemId, type)}
                    className={`${base} ${selected ? on : off}`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div className="w-[900px] max-w-[92vw] h-[82vh] min-h-[620px] overflow-hidden flex flex-col">
      {/* 상단 메타 + 진행률 + 저장상태 */}
      <div className="px-6 pt-3 pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-2">
              <h1 className="text-2xl font-extrabold">{meta?.title ?? ''}</h1>
              <span className="text-[11px] rounded-full px-2 py-[2px] border text-gray-500">내 목록</span>
            </div>
            {meta && (
              <p className="text-sm text-gray-500 mt-1">
                {yymmdd(meta.travelStart)} ~ {yymmdd(meta.travelEnd)} · {meta.city}
              </p>
            )}
          </div>

          <div className="text-right">
            <div className="text-xs text-gray-500">
              {saving ? '저장 중…' : justSavedAt ? '방금 저장됨 ✓' : '\u00A0'}
            </div>
            <div className="mt-1 text-xs text-gray-600">준비 {doneCount}/{totalCount}</div>
          </div>
        </div>

        {/* 진행 바 */}
        <div className="mt-2 h-1.5 rounded-full bg-gray-100">
          <div className="h-full rounded-full bg-green-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* 본문 */}
      <div className="flex-1 min-h-0 overflow-hidden grid grid-rows-[320px,1fr] gap-4 px-6">
        <Section title="기내" list={inCabinItems} scrollRef={cabin.ref} />
        <Section title="위탁" list={holdItems} scrollRef={hold.ref} />
      </div>

      {/* 하단 저장바 (수동 저장만) */}
      <div className="bg-white border-t border-gray-200 px-6 py-4 shrink-0">
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 disabled:opacity-60 transition"
          >
            {saving ? '저장 중…' : '변경 저장'}
          </button>
        </div>
      </div>

      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}
