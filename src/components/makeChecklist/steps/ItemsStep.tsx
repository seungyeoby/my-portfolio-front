// src/components/makeChecklist/steps/ItemsStep.tsx
import React, { useMemo } from 'react';
import type { SelectedItem as BaseSelectedItem } from '../../../models/selection';

export type SelectedItem = BaseSelectedItem & { id?: number };
export type ApiItem = { itemId: any; itemLabel: string };
export type ApiCategory = { categoryLabel: string; items: ApiItem[] };

interface Props {
  categories: ApiCategory[];
  selectedItems: SelectedItem[];
  toggleItem: (item: SelectedItem) => void;
  finishItems: () => void;
  isFinishDisabled: boolean;
  minimalPack: boolean | null;
  sourceDefault?: 'api' | 'fallback';
}

/* ────────────────────────────────────────────────────────────
   유틸
   ──────────────────────────────────────────────────────────── */
   
const norm = (s?: string | null) => (s ?? '').toLowerCase().replace(/\s+/g, '');
const keyOf = (cat?: string | null, text?: string | null) => `${norm(cat)}::${norm(text)}`;

/** 문자열을 안정적인 숫자 id로 바꾸는 간단 해시 */
function hashToId(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i);
  return Math.abs(h | 0);
}

/** 공용 칩 버튼 */
function ChipButton({
  active,
  children,
  onClick,
  ...rest
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      aria-pressed={active}
      className={`rounded-full text-sm font-medium px-3 py-2 transition border outline-none
        ${active ? 'bg-red-500 text-white border-red-500' : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-100'}
        focus-visible:ring-2 focus-visible:ring-red-300`}
      style={{ minWidth: 80 }}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ────────────────────────────────────────────────────────────
   컴포넌트
   ──────────────────────────────────────────────────────────── */
export function ItemsStep({
  categories,
  selectedItems,
  toggleItem,
  finishItems,
  isFinishDisabled,
  minimalPack,
  sourceDefault = 'api',
}: Props) {
  // 서버 id가 문자열/UUID여도 안전하게 숫자 id로 정규화 + 라벨 없으면 제외
  const normalizedCategories = useMemo<ApiCategory[]>(() => {

    console.log('[ItemsStep] props.categories:', categories);
    return (categories ?? [])
      .map((c) => {
        const catLabel = c?.categoryLabel || '기타';
        const items = (c?.items ?? [])
          .map((raw: any) => {
            const label = String(raw?.itemLabel ?? '');
            const idRaw = raw?.itemId;
            // 숫자 변환, 실패 시 라벨+카테고리 해시로 대체
            const num = Number(idRaw);
            const id = Number.isFinite(num) ? num : hashToId(`${catLabel}::${label}`);
            return { itemId: id, itemLabel: label };
          })
          .filter((i) => i.itemLabel.length > 0); // 라벨 없는 항목 제거
        return { categoryLabel: catLabel, items };
      })
      .filter((c) => c.items.length > 0);
  }, [categories]);

  // 카테고리별 선택 수
  const countsByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const it of selectedItems) map[it.category] = (map[it.category] || 0) + 1;
    return map;
  }, [selectedItems]);

  // id로 선택 판단
  const selectedIdSet = useMemo(() => {
    return new Set((selectedItems.map((s) => s.id).filter((v) => typeof v === 'number') as number[]));
  }, [selectedItems]);

  // 카테고리+라벨 보조 판단
  const selectedKeySet = useMemo(() => {
    return new Set(selectedItems.map((si) => keyOf(si.category, si.text)));
  }, [selectedItems]);

  // (옵션) 미니멀 추천
  const minimalDefaults: SelectedItem[] = minimalPack
    ? [
        { text: '여권', category: '필수품', source: 'fallback' },
        { text: '충전기', category: '전자기기', source: 'fallback' },
        { text: '선크림', category: '화장품', source: 'fallback' },
      ]
    : [];

  // 비어있을 때 안내
  if (!normalizedCategories.length) {
    return (
      <div className="space-y-6">
        <div className="text-sm text-gray-500">표시할 추천 항목이 없어요.</div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={finishItems}
            disabled={isFinishDisabled}
            className="bg-red-500 text-white px-6 py-2 rounded-full disabled:opacity-50"
          >
            완료
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-4 flex-wrap">
        {normalizedCategories.map((cat) => {
          const catLabel = cat.categoryLabel;

          return (
            <div key={catLabel} className="flex-1 min-w-[220px]">
              <div className="font-semibold flex justify-between mb-2">
                <div>{catLabel}</div>
                <div className="text-sm text-gray-500">{countsByCategory[catLabel] || 0}</div>
              </div>

              <div className="flex flex-wrap gap-2">
                {cat.items.map((it) => {
                  const active =
                    selectedIdSet.has(it.itemId) ||
                    selectedKeySet.has(keyOf(catLabel, it.itemLabel));

                  return (
                    <ChipButton
                      key={`${catLabel}-${it.itemId}`}
                      active={active}
                      onClick={() =>
                        toggleItem({
                          id: it.itemId, // 숫자화/해시된 안정 id
                          text: it.itemLabel!,
                          category: catLabel,
                          source: sourceDefault,
                        })
                      }
                    >
                      {it.itemLabel}
                    </ChipButton>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {minimalPack && (
        <div>
          <div className="font-semibold mb-1">미니멀 핵심</div>
          <div className="flex flex-wrap gap-2">
            {minimalDefaults.map((it) => {
              const active = selectedKeySet.has(keyOf(it.category, it.text));
              return (
                <ChipButton
                  key={`${it.category}-${it.text}`}
                  active={active}
                  onClick={() => toggleItem(it)}
                >
                  {it.text}
                </ChipButton>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={finishItems}
          disabled={isFinishDisabled}
          className="bg-red-500 text-white px-6 py-2 rounded-full disabled:opacity-50"
        >
          완료
        </button>
      </div>
    </div>
  );
}

export default ItemsStep;
