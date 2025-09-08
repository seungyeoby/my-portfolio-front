// src/hooks/useLocalChecklistDraft.ts
import { useCallback, useEffect, useMemo, useState } from 'react';

export type Bag = 'HAND' | 'HOLD';
export interface DraftItem {
  checklistItemId: number;
  itemId: number;
  label: string;
  bag: Bag;
  done: boolean; // 체크박스 표시
}

const keyOf = (checklistId: number, version = 'v1') =>
  `checkon:draft:checklist:${checklistId}:${version}`;

function mergeSeed(saved: DraftItem[], seed: DraftItem[]) {
  const map = new Map(saved.map(i => [i.checklistItemId, i]));
  return seed.map(s => (map.has(s.checklistItemId) ? { ...s, ...map.get(s.checklistItemId)! } : s));
}

export function useLocalChecklistDraft(
  checklistId: number,
  seed: DraftItem[],
  opts?: { version?: string; storage?: Storage } // storage를 sessionStorage로 바꿀 수도 있음
) {
  const storage = opts?.storage ?? window.localStorage;
  const storageKey = useMemo(() => keyOf(checklistId, opts?.version), [checklistId, opts?.version]);

  const [items, setItems] = useState<DraftItem[]>([]);

  // 최초 로드: 로컬 저장본이 있으면 복원, 없으면 seed 사용
  useEffect(() => {
    try {
      const raw = storage.getItem(storageKey);
      if (raw) {
        const saved: DraftItem[] = JSON.parse(raw);
        setItems(mergeSeed(saved, seed)); // 서버 목록이 바뀌어도 안전하게 머지
      } else {
        setItems(seed);
      }
    } catch {
      setItems(seed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]); // checklistId 바뀌면 새로 로드

  // 변경 시마다 자동 저장 (서버 호출 없음)
  useEffect(() => {
    if (items.length) storage.setItem(storageKey, JSON.stringify(items));
  }, [storageKey, storage, items]);

  const toggleDone = useCallback((id: number) => {
    setItems(prev => prev.map(it => (it.checklistItemId === id ? { ...it, done: !it.done } : it)));
  }, []);

  const setBag = useCallback((id: number, bag: Bag) => {
    setItems(prev => prev.map(it => (it.checklistItemId === id ? { ...it, bag } : it)));
  }, []);

  const resetToSeed = useCallback(() => setItems(seed), [seed]);
  const clearDraft = useCallback(() => storage.removeItem(storageKey), [storage, storageKey]);

  return { items, toggleDone, setBag, resetToSeed, clearDraft };
}
