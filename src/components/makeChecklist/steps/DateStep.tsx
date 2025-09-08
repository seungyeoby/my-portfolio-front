// src/components/makeChecklist/steps/DateStep.tsx
import React from 'react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';

export function DateStep({
  departureDate,
  arrivalDate,
  onSelectDeparture,
  onSelectArrival,
}: {
  departureDate?: Date;
  arrivalDate?: Date;
  onSelectDeparture: (d: Date | undefined) => void;
  onSelectArrival: (d: Date | undefined) => void;
}) {
  // 오늘 00:00으로 정규화
  const today = React.useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);

  // 출발일 캘린더: 오늘 이전 비활성
  const departDisabled = React.useMemo(() => [{ before: today }], [today]);

  // 도착일 캘린더: 출발일(없으면 오늘) 이전 비활성
  const minArrivalBase = departureDate ?? today;
  const arrivalDisabled = React.useMemo(
    () => [{ before: new Date(minArrivalBase.getFullYear(), minArrivalBase.getMonth(), minArrivalBase.getDate()) }],
    [minArrivalBase]
  );

  // 출발일 선택 핸들러: 도착일이 더 이르면 도착일을 비움
  const handleSelectDeparture = (d?: Date) => {
    if (!d) {
      onSelectDeparture(undefined);
      return;
    }
    const picked = new Date(d);
    picked.setHours(0, 0, 0, 0);
    if (picked < today) return; // 가드 (UI상 비활성이라 일반적으론 안 옴)

    onSelectDeparture(picked);
    if (arrivalDate) {
      const arr = new Date(arrivalDate);
      arr.setHours(0, 0, 0, 0);
      if (arr < picked) onSelectArrival(undefined);
    }
  };

  // 도착일 선택 핸들러: 출발일(또는 오늘) 이전이면 무시
  const handleSelectArrival = (d?: Date) => {
    if (!d) {
      onSelectArrival(undefined);
      return;
    }
    const picked = new Date(d);
    picked.setHours(0, 0, 0, 0);
    const min = new Date(minArrivalBase);
    min.setHours(0, 0, 0, 0);
    if (picked < min) return; // 가드

    onSelectArrival(picked);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div>
        <p className="mb-2 font-medium">출발일</p>
        <DayPicker
          mode="single"
          selected={departureDate}
          onSelect={handleSelectDeparture}
          disabled={departDisabled}
          defaultMonth={departureDate ?? today}
        />
      </div>
      <div>
        <p className="mb-2 font-medium">도착일</p>
        <DayPicker
          mode="single"
          selected={arrivalDate}
          onSelect={handleSelectArrival}
          disabled={arrivalDisabled}
          // 출발일을 선택했다면 같은 달로 열어주면 UX가 좋아요
          defaultMonth={departureDate ?? today}
        />
      </div>
    </div>
  );
}
