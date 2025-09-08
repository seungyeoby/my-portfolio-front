// src/pages/Information.tsx
import React from 'react';
import ExchangeRate from '../../hooks/ExchangeRate';
import WeatherCard from '../../components/weather/WeatherCard';
import JapanNoticeCard from '../../components/japanNotice/JapanNotice';

const Information: React.FC = () => {
  return (
    <div className="max-w-[1320px] mx-auto px-4 md:px-0 py-10 space-y-12">
      <h1 className="text-3xl font-bold text-center">Information</h1>

      {/* 일본 유의사항 */}
      <section className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">일본 유의사항</h2>
        <JapanNoticeCard />
      </section>

      {/* 여행 정보 링크 */}
      <section className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-semibold mb-4">일본 여행 정보 사이트</h2>
         <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <li>
            <a
              href="https://www.japan.travel/ko/kr/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 hover:underline break-all text-sm"
            >
              재팬 트레블 : https://www.japan.travel/ko/kr/
            </a>
          </li>
          <li>
            <a
              href="https://services.digital.go.jp/ko/visit-japan-web/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 hover:underline break-all text-sm"
            >
             비짓재팬 : https://services.digital.go.jp/ko/visit-japan-web/
            </a>
          </li>
          <li>
            <a
              href="https://www.hanatour.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 hover:underline break-all text-sm"
            >
             하나투어 : https://www.hanatour.com/
            </a>
          </li>
          <li>
            <a
              href="https://www.agoda.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 hover:underline break-all text-sm"
            >
             아고다 : https://www.agoda.com/
            </a>
          </li>
        </ul>
      </section>

      {/* 환율 & 날씨 */}
      <div className="grid grid-cols-1 lg:grid-cols-[420px_minmax(0,1fr)] gap-8">
        {/* 환율: 고정폭(420px) 사이드 카드 */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
          <h3 className="text-xl font-extrabold mb-4">환율</h3>
          {/* 폭 제한/가운데 정렬 제거 → 컴포넌트가 칸을 가득 채움 */}
          <div className="w-full">
            <ExchangeRate />
          </div>
        </div>

        {/* 날씨: 남은 공간 전체 */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
          <h3 className="text-xl font-extrabold mb-4">날씨</h3>
          {/* 슬라이더/그래프가 넘치지 않게 클리핑 */}
          <div className="w-full overflow-hidden rounded-md">
            <WeatherCard />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Information;
