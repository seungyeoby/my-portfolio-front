// src/hooks/useRecommendItems.ts
import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';

/** UI에서 쓰는 카테고리/아이템 타입 */
export type RawCategory = {
  categoryLabel: string;
  items: { itemId: number; itemLabel: string }[];
};

interface Answer {
  travelStart: string;
  travelEnd: string;
  purpose: string;
  transport: string;
  activities: string[];
  minimalPack: boolean | null;
  exchange: boolean | null;
  companions: string[];
  jpType: 'J' | 'P' | '';
  step: string;
}

interface BackendItem {
  itemId?: number | string;
  id?: number | string;
  itemLabel?: string;
  name?: string;
  label?: string;
  categoryLabel?: string;
  category?: string;
  itemCategory?: { categoryLabel?: string };
}

interface UseRecommendItemsArgs extends Answer {
  jwt: string;
}

const DEBUG = false;

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000',
  timeout: 10000,
  withCredentials: true,
});

/** 서버 응답을 RawCategory[]로 정규화 */
function normalizeCategories(input: any): RawCategory[] {
  if (!input) return [];

  // case 1) { categories: [...] }
  if (Array.isArray(input?.categories)) {
    return (input.categories as any[]).map((c) => ({
      categoryLabel: c?.categoryLabel ?? c?.label ?? '기타',
      items: (c?.items ?? [])
        .map((i: any) => ({
          itemId: Number(i?.itemId ?? i?.id),
          itemLabel: i?.itemLabel ?? i?.name ?? i?.label ?? '',
        }))
        .filter((i: any) => Number.isFinite(i.itemId) && i.itemLabel),
    }));
  }

  // case 1.2) [ {categoryLabel, items:[...] }, ... ]
  if (Array.isArray(input) && input.length && Array.isArray((input as any)[0]?.items)) {
    return (input as any[]).map((c) => ({
      categoryLabel: c?.categoryLabel ?? c?.label ?? '기타',
      items: (c?.items ?? [])
        .map((i: any) => ({
          itemId: Number(i?.itemId ?? i?.id),
          itemLabel: i?.itemLabel ?? i?.name ?? i?.label ?? '',
        }))
        .filter((i: any) => Number.isFinite(i.itemId) && i.itemLabel),
    })).filter((c) => c.items.length > 0);
  }

  // case 1.5) { items: [...] } 래핑
  if (Array.isArray(input?.items)) {
    input = input.items;
  }

  // case 2) 평평한 리스트
  if (Array.isArray(input)) {
    const map: Record<string, RawCategory> = {};
    (input as BackendItem[]).forEach((it) => {
      const itemId = Number(it?.itemId ?? it?.id);
      const itemLabel = it?.itemLabel ?? it?.name ?? it?.label ?? '';
      const cat =
        it?.categoryLabel ??
        it?.category ??
        it?.itemCategory?.categoryLabel ??
        '기타';

      if (!Number.isFinite(itemId) || !itemLabel) return;
      if (!map[cat]) map[cat] = { categoryLabel: cat, items: [] };
      map[cat].items.push({ itemId, itemLabel });
    });
    return Object.values(map);
  }

  return [];
}

/** 한글 → 서버 enum 매핑 */
const PURPOSE_MAP: Record<string, string> = {
  '힐링': 'HEALING',
  '액티비티': 'ACTIVITY',
  '비즈니스': 'BUSINESS',
  '문화탐방': 'CULTURE',
  '캠핑': 'CAMPING',
};
const TRANSPORT_MAP: Record<string, string> = {
  '렌트': 'RENT',
  '대중교통': 'PUBLIC',
};
const ACTIVITY_MAP: Record<string, string> = {
  '등산': 'HIKING',
  '바다 수영': 'SWIM',
  '맛집 탐방': 'FOOD',
  '유적지 탐방': 'HERITAGE',
};
const COMPANION_MAP: Record<string, string> = {
  '유아': 'INFANT',
  '미성년자': 'TEEN',
  '노인': 'SENIOR',
  '반려 동물': 'PET',
};

export function useRecommendItems({
  travelStart,
  travelEnd,
  purpose,
  transport,
  activities,
  minimalPack,
  exchange,
  companions,
  jpType,
  step,
  jwt,
}: UseRecommendItemsArgs) {
  const [catalog, setCatalog] = useState<RawCategory[]>([]);
  const [recommendedIds, setRecommendedIds] = useState<Set<number>>(new Set());
  const [recommended, setRecommended] = useState<string[]>([]);
  const [raw, setRaw] = useState<RawCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const userTouchedRef = useRef(false);
  const lastPayloadRef = useRef<string>('');

  const catalogAbortRef = useRef<AbortController | null>(null);
  const recAbortRef = useRef<AbortController | null>(null);

  const markUserTouched = useCallback(() => {
    userTouchedRef.current = true;
  }, []);

  // 카탈로그 1회 로드
  useEffect(() => {
    catalogAbortRef.current?.abort();
    const ctrl = new AbortController();
    catalogAbortRef.current = ctrl;

    (async () => {
      try {
        const endpoint = import.meta.env.VITE_CATALOG_API_URL || '/items';
        const catRes = await api.get(endpoint, { signal: ctrl.signal });
        if (DEBUG) console.log('[CAT /items raw]', catRes.data);
        const catalogCats = normalizeCategories(catRes.data);
        if (DEBUG) console.log('[CAT normalized]', catalogCats);
        setCatalog(catalogCats);
      } catch (e: any) {
        if (e?.name === 'CanceledError' || axios.isCancel?.(e)) return;
        if (DEBUG) console.warn('[CAT error]', e);
      }
    })();

    return () => ctrl.abort();
  }, []);

  // 추천(아이템 단계에서, jpType 상관없이 로드하도록 변경하고 싶으면 조건 제거)
  useEffect(() => {
    if (step !== 'items') return; // ← J/P 모두 items 단계에서만 호출

    const payloadKey = JSON.stringify({
      travelStart,
      travelEnd,
      purpose,
      transport,
      activities,
      minimalPack,
      exchange,
      companions,
      jpType,
      step,
    });
    if (payloadKey === lastPayloadRef.current) return;
    lastPayloadRef.current = payloadKey;
    userTouchedRef.current = false;

    recAbortRef.current?.abort();
    const ctrl = new AbortController();
    recAbortRef.current = ctrl;

    (async () => {
      setLoading(true);
      setError(null);
      try {
        const endpoint = import.meta.env.VITE_RECOMMENDATION_API_URL || '/recommendations';
        const headers = jwt ? { Authorization: `Bearer ${jwt}` } : undefined;

        const recRes = await api.post(
          endpoint,
          {
            travelStart,
            travelEnd,
            purpose: PURPOSE_MAP[purpose] ?? purpose,
            transport: TRANSPORT_MAP[transport] ?? transport,
            activities: activities.map((a) => ACTIVITY_MAP[a] ?? a),
            minimalPack: minimalPack === null ? false : Boolean(minimalPack),
            exchange: exchange === null ? false : Boolean(exchange),
            companions: companions.map((c) => COMPANION_MAP[c] ?? c),
          },
          { signal: ctrl.signal, headers }
        );

        if (DEBUG) console.log('[REC /recommendations raw]', recRes.data);
        const recData = recRes.data;

        let categories: RawCategory[] = normalizeCategories(recData);

        // 서버가 recommendedIds만 준 경우: 카탈로그에서 필터
        if (!categories.length && Array.isArray(recData?.recommendedIds)) {
          const idSet = new Set<number>(recData.recommendedIds.map((v: any) => Number(v)));
          const filtered = catalog
            .map((c) => ({
              categoryLabel: c.categoryLabel,
              items: c.items.filter((i) => idSet.has(i.itemId)),
            }))
            .filter((c) => c.items.length > 0);
          categories = filtered;
          if (!userTouchedRef.current) setRecommendedIds(idSet);
        } else if (categories.length) {
          const ids = new Set<number>();
          const labels: string[] = [];
          categories.forEach((c) =>
            c.items.forEach((i) => {
              ids.add(i.itemId);
              labels.push(i.itemLabel);
            })
          );
          if (!userTouchedRef.current) {
            setRecommendedIds(ids);
            setRecommended(labels);
          }
        }

        setRaw(categories);
      } catch (e: any) {
        if (e?.name === 'CanceledError' || axios.isCancel?.(e)) return;
        if (DEBUG) console.warn('[REC error]', e);
        setError(e?.response?.data?.message || e?.message || '추천 로딩 실패');
        if (!userTouchedRef.current) {
          setRecommendedIds(new Set());
          setRaw([]);
        }
      } finally {
        setLoading(false);
      }
    })();

    return () => ctrl.abort();
  }, [
    travelStart,
    travelEnd,
    purpose,
    transport,
    JSON.stringify(activities),
    minimalPack,
    exchange,
    JSON.stringify(companions),
    jpType,
    step,
    jwt,
    catalog,
  ]);

  return { catalog, recommendedIds, recommended, raw, loading, error, markUserTouched };
}

// 기본 내보내기도 함께 제공(다른 파일에서 default import 쓴 경우 대비)
export default useRecommendItems;
