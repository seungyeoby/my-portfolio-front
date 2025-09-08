import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';

/* ======================= Types ======================= */
type SelectType = '기내' | '위탁';

type PackingBag = 'HAND' | 'HOLD';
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
  travelStart: string;
  travelEnd: string;
  createdAt: string;
  itemRes: ApiItemRes[];
}
interface ChecklistApiResponse {
  checklist: ChecklistPayload;
}

/* ======================= Utils ======================= */
// 서버에서 쓰는 키 우선
const BASE =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  'http://localhost:4000';

/** 공유 보기용 엔드포인트: 서버 라우터와 일치 */
const VIEW_API_PREFIX = '/shared-checklists';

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

/** 응답에서 checklist 객체만 골라 정규화 (서버 스키마 반영) */
/** 응답에서 checklist 객체만 골라 정규화 (서버 스키마 반영 + 보강) */
function pickChecklist(payload: any): ChecklistPayload | null {
  const obj =
    payload?.checklist ?? payload?.data?.checklist ?? payload?.data ?? payload;

  if (!obj || typeof obj !== 'object') return null;

  // 서버는 보통 checklistItems 로 내려옴 → 우선순위 앞으로
  const itemsRaw =
    obj.checklistItems ??
    obj.itemRes ??
    obj.items ??
    obj.item_list ??
    obj.itemList ??
    [];

  // ✅ 공백/undefined/null 같은 값은 제외하고 첫 번째 유효 문자열을 고르는 헬퍼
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
    ? itemsRaw.map((r: any) => {
        // 이름 후보를 폭넓게 탐색
        let itemLabel = pickStr(
          r.itemLabel,
          r.item_label,
          r.label,
          r.name,
          r.title,
          r.item?.itemName,
          r.item?.name,
          r.item?.item_name,
          r.item?.label,
          r.item?.title,
        );

        // 최후의 보루: item 객체 안 첫 번째 문자열 필드
        if (!itemLabel && r.item && typeof r.item === 'object') {
          for (const v of Object.values(r.item)) {
            if (typeof v === 'string' && v.trim()) { itemLabel = v.trim(); break; }
          }
        }

        const bagRaw = String(
          r.packingBag ?? r.packing_bag ?? r.bag ?? r.bagType ?? r.bag_type ?? ''
        ).toUpperCase() as PackingBag;

        return {
          checklistItemId: Number(
            r.checklistItemId ?? r.checklist_item_id ?? r.id ?? r.checklistItemID ?? 0
          ),
          itemId: Number(r.itemId ?? r.item_id ?? r.item?.itemId ?? r.item?.id ?? 0),
          itemLabel,
          packingBag: bagRaw === 'HAND' ? 'HAND' : 'HOLD',
        };
      })
    : [];

  return {
    checklistId: Number(obj.checklistId ?? obj.checklist_id ?? obj.id ?? 0),
    title: String(obj.title ?? ''),
    travelType: String(obj.travelType ?? obj.travel_type ?? ''),
    city: String(obj.city ?? obj.cityName ?? obj.cities?.[0]?.cityName ?? ''),
    travelStart: String(obj.travelStart ?? obj.travel_start ?? obj.travelStartDate ?? ''),
    travelEnd: String(obj.travelEnd ?? obj.travel_end ?? obj.travelEndDate ?? ''),
    createdAt: String(obj.createdAt ?? obj.created_at ?? ''),
    itemRes: normalizedItems,
  };
}

/** 화면 표시용으로 변환 (읽기 전용) */
function toViewItems(meta: ChecklistPayload | null) {
  if (!meta) return [];
  return (meta.itemRes || []).map((r) => ({
    name: (r.itemLabel || '').trim(),            // ← 트림 추가
    category: (r.packingBag === 'HAND' ? '기내' : '위탁') as SelectType,
  }));
}

/* ======================= View-only Page ======================= */
export default function ChecklistView() {
  // 라우트: /checklists/:id 혹은 /checklists/:checklistId 등 어느 이름이든 대응
  const params = useParams();
  const checklistId = Number(
    (params as any).id ?? (params as any).checklistId ?? (params as any).cid
  );

  const [loading, setLoading] = useState(false);
  const [meta, setMeta] = useState<ChecklistPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const path = useMemo(() => `${VIEW_API_PREFIX}/${checklistId}`, [checklistId]);

  useEffect(() => {
    if (!checklistId || Number.isNaN(checklistId)) {
      setError('잘못된 경로입니다. (ID가 없습니다)');
      return;
    }

    let alive = true;
    (async () => {
      setLoading(true);
      setError(null);

      try {
        const { status, data, rawText } = await getJSON<ChecklistApiResponse>(path);
        if (!alive) return;

        if (status === 404) { setError('체크리스트를 찾을 수 없습니다.'); setMeta(null); return; }
        if (status === 403) { setError('열람 권한이 없습니다.'); setMeta(null); return; }
        if (!data) {
          console.warn('[ChecklistView] JSON 아님. raw:', rawText?.slice(0, 120));
          setError('응답 포맷을 해석할 수 없습니다.');
          setMeta(null);
          return;
        }

        const normalized = pickChecklist(data);
        if (!normalized) {
          setError('응답 포맷을 해석할 수 없습니다.');
          setMeta(null);
          return;
        }
        setMeta(normalized);
      } catch (err: any) {
        if (!alive) return;
        setError(err?.message || '불러오는 중 오류가 발생했습니다.');
        setMeta(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [path, checklistId]);

  const items = toViewItems(meta);
  const inCabin = items.filter((it) => it.category === '기내');
  const inHold = items.filter((it) => it.category === '위탁');

  return (
    <div className="max-w-[980px] mx-auto px-4 py-6">
      {/* 상단 메타 */}
      <div className="mb-5">
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-2xl font-extrabold">
            {meta?.title ?? (loading ? '불러오는 중…' : '체크리스트')}
          </h1>
          {/* 공유 목록 라우트 경로에 맞춰 수정 */}
          <Link to="/shareCheckList" className="text-sm text-gray-500 hover:text-gray-700 underline underline-offset-2">
            목록으로
          </Link>
        </div>
        {meta && (
          <p className="text-sm text-gray-500 mt-1">
            {yymmdd(meta.travelStart)} ~ {yymmdd(meta.travelEnd)} · {meta.city}
          </p>
        )}
      </div>

      {/* 에러/로딩 */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 mb-6">
          {error}
        </div>
      )}
      {loading && !meta && (
        <div className="text-gray-400 mb-6">불러오는 중…</div>
      )}

      {/* 본문: 보기 전용 섹션 2개 */}
      {meta && (
        <div className="grid md:grid-cols-2 gap-6">
          <SectionView title="기내" count={inCabin.length} list={inCabin} />
          <SectionView title="위탁" count={inHold.length} list={inHold} />
        </div>
      )}
    </div>
  );
}

/* ======================= Read-only Section ======================= */
function SectionView({
  title,
  count,
  list,
}: {
  title: SelectType;
  count: number;
  list: { name: string; category: SelectType }[];
}) {
  return (
    <section className="bg-white border border-gray-200 rounded-xl h-full flex flex-col overflow-hidden">
      <div className="bg-gray-50 px-5 py-3 text-center font-semibold text-gray-700 border-b border-gray-200">
        {title === '기내' ? '기내용' : '위탁 수하물'} <span className="text-gray-400 font-normal">({count})</span>
      </div>

      <div className="px-5 py-3 border-b border-gray-200 grid grid-cols-[1fr,110px] gap-4 items-center text-[13px] text-gray-500">
        <div className="text-left">물품 이름</div>
        <div className="text-center">구분</div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-gray-100 scrollbar-hide">
        {!list.length && (
          <div className="px-5 py-6 text-sm text-gray-400">항목이 없습니다.</div>
        )}
        {list.map((it, i) => (
          <div key={`${it.name}#${i}`} className="px-5 py-3.5 grid grid-cols-[1fr,110px] gap-4 items-center">
            <div className="text-gray-800">{it.name}</div>
            <div className="flex justify-center">
              <span
                className={`px-3.5 py-1.5 rounded-full text-sm ${
                  it.category === '기내'
                    ? 'bg-gray-200 text-gray-700'
                    : 'bg-red-100 text-red-600'
                }`}
              >
                {it.category}
              </span>
            </div>
          </div>
        ))}
      </div>

      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </section>
  );
}
