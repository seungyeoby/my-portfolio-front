// src/components/makeChecklist/MakeCheckList.tsx
import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import ModifyCheckList, { type Item as EditorItem } from './ModifyCheckList';
import { useChecklistCreator } from '../../hooks/useChecklistCreator';
import { useRecommendItems } from '../../hooks/useRecommendItems';
import { Stepper } from './steps/Stepper';
import { CityStep } from './steps/CityStep';
import { DateStep } from './steps/DateStep';
import { CompanionStep } from './steps/CompanionStep';
import { PurposeStep } from './steps/PurposeStep';
import { JPorPStep } from './steps/JPorPStep';
import { TransportStep } from './steps/TransportStep';
import { ActivitiesStep } from './steps/ActivitiesStep';
import { MinimalStep } from './steps/MinimalStep';
import { ExchangeStep } from './steps/ExchangeStep';
import { ItemsStep } from './steps/ItemsStep';
import type { ApiCategory } from './steps/ItemsStep';

type Message = { sender: 'bot' | 'user'; text: string };

// 화면에서 사용하는 선택 아이템
type UISelected = {
  itemId: number;
  categoryLabel: string;
  itemLabel: string;
  source: 'api';
};
type StepSelectedItem = { id?: number; text: string; category: string; source: 'api' };

const PURPOSE_OPTIONS = ['힐링', '액티비티', '비즈니스', '문화탐방', '캠핑'];
const TRANSPORT_OPTIONS = ['렌트', '대중교통'];
const ACTIVITY_OPTIONS = ['등산', '바다 수영', '맛집 탐방', '유적지 탐방'];
const COMPANION_OPTIONS = ['유아', '미성년자', '노인', '반려 동물'];

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

function formatYMD(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

// 목적 → 백엔드 TravelType enum으로 매핑
function toTravelType(purpose: string): 'ACTIVITY' | 'RECREATION' | 'EXPLORATION' | 'BUSINESS' {
  switch (purpose) {
    case '액티비티':
      return 'ACTIVITY';
    case '힐링':
      return 'RECREATION';
    case '문화탐방':
      return 'EXPLORATION';
    case '비즈니스':
      return 'BUSINESS';
    case '캠핑':
      return 'ACTIVITY';
    default:
      return 'ACTIVITY';
  }
}

export default function MakeCheckList() {
  const navigate = useNavigate();
  const location = useLocation();

  /* ───────────────────────────────── 0) 로그인 가드 ───────────────────────────────── */
  const [authChecking, setAuthChecking] = useState(true);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        // httpOnly 쿠키 인증 지원: credentials: 'include'
        // 토큰이 있으면 부가적으로 Authorization 헤더를 붙임(있으면 사용, 없어도 OK)
        const token =
          localStorage.getItem('token') ||
          localStorage.getItem('jwt') ||
          '';

        const res = await fetch(`${API_BASE}/auth/me`, {
          method: 'GET',
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        if (res.status === 401) {
          alert('로그인이 필요합니다.');
          navigate('/login', {
            replace: true,
            state: { from: { pathname: location.pathname } },
          });
          return;
        }
        // 200/204/403/404/기타는 통과 (오탐 방지)
      } catch (e) {
        // 네트워크 오류도 통과 (서비스 다운 시 작성 자체는 가능하도록)
        console.warn('[auth check skipped]', e);
      } finally {
        if (alive) setAuthChecking(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [navigate, location.pathname]);

  /* ───────────────────────────────── 1) 스텝 & 메시지 ─────────────────────────────── */
  const [step, setStep] = useState<
    | 'city'
    | 'date'
    | 'companion'
    | 'purpose'
    | 'jp'
    | 'transport'
    | 'activities'
    | 'minimal'
    | 'exchange'
    | 'items'
    | 'done'
  >('city');

  const [messages, setMessages] = useState<Message[]>([
    { sender: 'bot', text: '여행할 도시를 입력해주세요.' },
  ]);
  const addMsg = (m: Message) =>
    setMessages((prev) => {
      if (
        prev.length &&
        prev[prev.length - 1].text === m.text &&
        prev[prev.length - 1].sender === m.sender
      ) {
        return prev;
      }
      return [...prev, m];
    });

  /* ───────────────────────────────── 2) 생성 훅 ──────────────────────────────────── */
  const { cities, citiesLoading, citiesError, creating, createError } = useChecklistCreator();

  /* ───────────────────────────────── 3) 사용자 선택값 ───────────────────────────── */
  const [city, setCity] = useState<{ cityId: number; cityName: string } | null>(null);
  const [departureDate, setDepartureDate] = useState<Date>();
  const [arrivalDate, setArrivalDate] = useState<Date>();
  const [purpose, setPurpose] = useState('');
  const [jpType, setJpType] = useState<'J' | 'P' | ''>('');
  const [transport, setTransport] = useState('');
  const [activities, setActivities] = useState<string[]>([]);
  const [minimalPack, setMinimalPack] = useState<boolean | null>(null);
  const [exchange, setExchange] = useState<boolean | null>(null);
  const [companions, setCompanions] = useState<string[]>([]);
  const userTouchedRef = useRef(false);

  /* ───────────────────────────────── 4) 선택 아이템 ─────────────────────────────── */
  const [selectedItems, setSelectedItems] = useState<UISelected[]>([]);

  /* ───────────────────────────────── 5) 에디터 모드 ─────────────────────────────── */
  const [showEditor, setShowEditor] = useState(false);
  const [editorData, setEditorData] = useState<{
    title: string;
    startDate: string;
    endDate: string;
    items: EditorItem[];
  } | null>(null);

  /* ───────────────────────────────── 6) 추천 훅 ─────────────────────────────────── */
  const {
    raw: apiRecommendedRaw,
    catalog: apiCatalog,
    loading: recommendLoading,
    recommendedIds,
    error: recommendError,
    markUserTouched,
  } = useRecommendItems({
    travelStart: departureDate ? formatYMD(departureDate) : '',
    travelEnd: arrivalDate ? formatYMD(arrivalDate) : '',
    purpose,
    transport,
    activities,
    minimalPack,
    exchange,
    companions,
    jpType,
    step,
    jwt: localStorage.getItem('jwt') || '',
  });

  // 화면에 보여줄 카테고리(추천 없으면 카탈로그로 폴백)
  const categoriesForUI: ApiCategory[] = useMemo(
    () =>
      (apiRecommendedRaw.length ? apiRecommendedRaw : apiCatalog)
        .map((c) => ({
          categoryLabel: c.categoryLabel || '기타',
          items: c.items
            .map((i) => ({
              itemId: Number((i as any).itemId),
              itemLabel: String((i as any).itemLabel ?? ''),
            }))
            .filter((i) => Number.isFinite(i.itemId) && i.itemLabel.length > 0),
        }))
        .filter((c) => c.items.length > 0),
    [apiRecommendedRaw, apiCatalog]
  );

  // label → id 보조 탐색(추천 목록에서만)
  const resolveItemId = useCallback(
    (categoryLabel: string, itemLabel: string): number | undefined => {
      for (const c of apiRecommendedRaw) {
        if (c.categoryLabel === categoryLabel) {
          const f = c.items.find((i) => i.itemLabel === itemLabel);
          if (f) return f.itemId;
        }
      }
      return undefined;
    },
    [apiRecommendedRaw]
  );

  // 추천 초기 선택(사용자 조작 전 1회)
  useEffect(() => {
    if (userTouchedRef.current) return;

    if (apiRecommendedRaw.length > 0) {
      const mapped: UISelected[] = apiRecommendedRaw.flatMap((cat) =>
        cat.items.map((it) => ({
          categoryLabel: cat.categoryLabel,
          itemId: it.itemId,
          itemLabel: it.itemLabel,
          source: 'api',
        }))
      );
      setSelectedItems(mapped);
      return;
    }

    if (recommendedIds.size > 0 && apiCatalog.length > 0) {
      const mappedFromIds: UISelected[] = apiCatalog.flatMap((cat) =>
        cat.items
          .filter((it) => recommendedIds.has(Number((it as any).itemId)))
          .map((it) => ({
            categoryLabel: cat.categoryLabel,
            itemId: Number((it as any).itemId),
            itemLabel: String((it as any).itemLabel),
            source: 'api',
          }))
      );
      setSelectedItems(mappedFromIds);
      return;
    }

    setSelectedItems([]);
  }, [apiRecommendedRaw, recommendedIds, apiCatalog]);

  // 토글
  const toggleItem = (it: UISelected) => {
    markUserTouched();
    userTouchedRef.current = true;

    if (!it.itemId) {
      const id = resolveItemId(it.categoryLabel, it.itemLabel);
      if (id) it = { ...it, itemId: id };
    }
    if (!it.itemId) return;

    setSelectedItems((prev) => {
      const exists = prev.some((x) => x.itemId === it.itemId);
      return exists ? prev.filter((x) => x.itemId !== it.itemId) : [...prev, it];
    });
  };

  /* ───────────────────────────────── 핸들러 ─────────────────────────────────────── */
  const handleSelectCity = (c: { cityId: number; cityName: string }) => {
    setCity(c);
    addMsg({ sender: 'user', text: c.cityName });
    addMsg({ sender: 'bot', text: '출발/도착일을 선택해주세요.' });
    setStep('date');
  };

  const handleSelectDates = (d1?: Date, d2?: Date) => {
    if (d1) setDepartureDate(d1);
    if (d2 && (d1 || departureDate)) {
      setArrivalDate(d2);
      const s = formatYMD(d1 ?? (departureDate as Date));
      const e = formatYMD(d2);
      addMsg({ sender: 'user', text: `${s} ~ ${e}` });
      addMsg({ sender: 'bot', text: '동행인을 선택해주세요.' });
      setStep('companion');
    }
  };

  const toggleCompanion = (c: string) =>
    setCompanions((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const handleCompanionNext = () => {
    addMsg({ sender: 'user', text: companions.length ? companions.join(', ') : '없음' });
    addMsg({ sender: 'bot', text: '여행 목적을 선택해주세요.' });
    setStep('purpose');
  };

  const handlePurpose = (opt: string) => {
    setPurpose(opt);
    addMsg({ sender: 'user', text: opt });
    addMsg({ sender: 'bot', text: 'J(직접) 또는 P(추천)을 선택하세요.' });
    setStep('jp');
  };

  // 완료 → 에디터 데이터
  const finishItems = () => {
    if (jpType !== 'J' && selectedItems.length === 0) {
      alert('아이템을 하나 이상 선택해 주세요.');
      return;
    }

    const final = selectedItems;
    addMsg({ sender: 'user', text: final.map((x) => x.itemLabel).join(', ') });

    const title = `${city?.cityName || ''} ${purpose}`;
    const s = departureDate ? formatYMD(departureDate) : '';
    const e = arrivalDate ? formatYMD(arrivalDate) : '';

    // 에디터로 넘길 때 id 포함!
    const itemsArr: EditorItem[] = final.map((x) => ({
      id: x.itemId,
      category: x.categoryLabel,
      text: x.itemLabel,
      tag: '기타',
      checked: false,
    }));

    setEditorData({ title, startDate: s, endDate: e, items: itemsArr });
    setShowEditor(true);
  };

  const goToEditorEmpty = () => {
    const title = `${city?.cityName || ''} ${purpose}`;
    const s = departureDate ? formatYMD(departureDate) : '';
    const e = arrivalDate ? formatYMD(arrivalDate) : '';
    setEditorData({ title, startDate: s, endDate: e, items: [] });
    setShowEditor(true);
  };

  // 저장
  const handleSave = useCallback(
    async (data: { title: string; startDate: string; endDate: string; items: EditorItem[] }) => {
      if (!city) {
        alert('도시를 선택해주세요.');
        return;
      }

      // id → itemId 로 변환해서 전송
      const payloadItems = (data.items || [])
        .map((it) =>
          it.id
            ? { itemId: Number(it.id), packingBag: 'HAND' as const }
            : null
        )
        .filter(Boolean) as { itemId: number; packingBag: 'HAND' }[];

      const payload = {
        title: data.title,
        travelType: toTravelType(purpose),
        cityId: city.cityId,
        travelStart: `${data.startDate}T00:00:00.000Z`,
        travelEnd: `${data.endDate}T00:00:00.000Z`,
        items: payloadItems,
      };

      try {
        const res = await fetch(`${API_BASE}/my/checklists`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.message || `HTTP ${res.status}`);
        }
        alert('체크리스트 생성 완료');
        navigate('/mypage');
      } catch (err: any) {
        alert('생성 실패: ' + err.message);
      }
    },
    [city, purpose, navigate]
  );

  const isFinishDisabled =
    creating || recommendLoading || (jpType !== 'J' && selectedItems.length === 0);

  const itemsForStep: StepSelectedItem[] = useMemo(
    () =>
      selectedItems.map((x) => ({
        id: x.itemId,
        text: x.itemLabel,
        category: x.categoryLabel,
        source: 'api',
      })),
    [selectedItems]
  );

  /* ───────────────────────────────── 로딩 가드 UI ──────────────────────────────── */
  if (authChecking) {
    return (
      <div className="mx-auto my-12 max-w-[1000px]">
        <div className="bg-white p-8 rounded-xl shadow flex items-center justify-center text-sm text-gray-500">
          인증 상태 확인 중…
        </div>
      </div>
    );
  }

  /* ───────────────────────────────── 본 UI (스텝 플로우) ───────────────────────── */
  if (showEditor && editorData) {
    return (
      <ModifyCheckList
        initialTitle={editorData.title}
        initialStartDate={editorData.startDate}
        initialEndDate={editorData.endDate}
        initialItems={editorData.items}
        onSave={handleSave}
        recommendedCategories={categoriesForUI}
      />
    );
  }

  return (
    <div className="mx-auto my-8">
      <h3 className="text-3xl font-bold text-center mb-6">체크리스트 만들기</h3>
      <div className="bg-white p-6 rounded-xl shadow-lg max-w-[1000px] mx-auto">
        <Stepper current={step} />

        <div className="space-y-4 mb-6">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.sender === 'bot' ? 'justify-start' : 'justify-end'}`}>
              <div
                className={`px-4 py-2 rounded-lg whitespace-pre-wrap ${
                  m.sender === 'bot'
                    ? 'bg-gray-100 text-gray-800 text-sm'
                    : 'bg-red-500 text-white text-sm'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
        </div>

        {step === 'city' && (
          <CityStep
            cities={cities}
            selectedCity={city}
            onSelect={handleSelectCity}
            loading={citiesLoading}
            error={citiesError}
          />
        )}

        {step === 'date' && (
          <DateStep
            departureDate={departureDate}
            arrivalDate={arrivalDate}
            onSelectDeparture={(d) => handleSelectDates(d, arrivalDate)}
            onSelectArrival={(d) => handleSelectDates(departureDate, d)}
          />
        )}

        {step === 'companion' && (
          <CompanionStep
            companions={companions}
            options={COMPANION_OPTIONS}
            toggleCompanion={(c) =>
              setCompanions((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]))
            }
            onNext={handleCompanionNext}
          />
        )}

        {step === 'purpose' && (
          <PurposeStep purpose={purpose} options={PURPOSE_OPTIONS} onSelectPurpose={handlePurpose} />
        )}

        {step === 'jp' && (
          <JPorPStep
            jpType={jpType}
            onSelect={(t) => {
              setJpType(t);
              addMsg({ sender: 'user', text: t });
              if (t === 'J') {
                setMinimalPack(false);
                setExchange(false);
                goToEditorEmpty();
              } else {
                addMsg({ sender: 'bot', text: '교통수단을 선택해주세요.' });
                setStep('transport');
              }
            }}
          />
        )}

        {step === 'transport' && (
          <TransportStep
            transport={transport}
            options={TRANSPORT_OPTIONS}
            onSelectTransport={(opt) => {
              setTransport(opt);
              addMsg({ sender: 'user', text: opt });
              addMsg({ sender: 'bot', text: '활동을 선택해주세요.' });
              setStep('activities');
            }}
          />
        )}

        {step === 'activities' && (
          <ActivitiesStep
            activities={activities}
            options={ACTIVITY_OPTIONS}
            toggleActivity={(a) =>
              setActivities((p) => (p.includes(a) ? p.filter((x) => x !== a) : [...p, a]))
            }
            onNext={() => {
              addMsg({ sender: 'user', text: activities.join(', ') || '없음' });
              addMsg({ sender: 'bot', text: '짐을 최소화하시겠습니까?' });
              setStep('minimal');
            }}
          />
        )}

        {step === 'minimal' && (
          <MinimalStep
            minimalPack={minimalPack}
            onSelect={(yes) => {
              setMinimalPack(yes);
              addMsg({ sender: 'user', text: yes ? '예' : '아니요' });
              addMsg({ sender: 'bot', text: '환전이 필요하신가요?' });
              setStep('exchange');
            }}
          />
        )}

        {step === 'exchange' && (
          <ExchangeStep
            exchange={exchange}
            onSelect={(yes) => {
              setExchange(yes);
              addMsg({ sender: 'user', text: yes ? '예' : '아니요' });
              addMsg({ sender: 'bot', text: '추천 준비물을 선택해주세요.' });
              setStep('items');
            }}
          />
        )}

        {step === 'items' && (
          <ItemsStep
            categories={categoriesForUI}
            selectedItems={itemsForStep}
            toggleItem={(si) =>
              toggleItem({
                categoryLabel: si.category,
                itemLabel: si.text,
                itemId: si.id ?? 0,
                source: 'api',
              } as UISelected)
            }
            finishItems={finishItems}
            isFinishDisabled={isFinishDisabled}
            minimalPack={minimalPack}
          />
        )}

        {createError && <div className="text-red-500 mt-4">{createError.message}</div>}
        {recommendError && <div className="text-red-500 mt-2">{recommendError}</div>}
      </div>
    </div>
  );
}
