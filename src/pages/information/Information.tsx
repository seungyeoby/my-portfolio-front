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
        <h2 className="text-xl font-semibold mb-4">일본 여행 정보 사이트</h2>
         <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <li>
            <a
              href="https://www.japan.travel/ko/kr/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 hover:underline break-all"
            >
              https://www.japan.travel/ko/kr/
            </a>
          </li>
          <li>
            <a
              href="https://services.digital.go.jp/ko/visit-japan-web/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 hover:underline break-all"
            >
              https://services.digital.go.jp/ko/visit-japan-web/
            </a>
          </li>
          <li>
            <a
              href="https://www.japan.travel/en/plan/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 hover:underline break-all"
            >
              https://www.japan.travel/en/plan/
            </a>
          </li>
          <li>
            <a
              href="https://www.japan-guide.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 hover:underline break-all"
            >
              https://www.japan-guide.com/
            </a>
          </li>
        </ul>
      </section>

      {/* 환율 & 날씨 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* 환율 */}
        <div className="bg-white rounded-lg shadow p-6 flex flex-col items-center">
          <h3 className="text-lg font-semibold mb-4">환율</h3>
          <div className="w-full max-w-md">
            <ExchangeRate />
          </div>
        </div>

        {/* 날씨 */}
        <div className="bg-white rounded-lg shadow p-6 flex flex-col items-center">
          <h3 className="text-lg font-semibold mb-4">날씨</h3>
          <div className="w-full max-w-md">
            <WeatherCard />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Information;
