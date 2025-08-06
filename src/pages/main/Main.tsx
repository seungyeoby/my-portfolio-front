// src/components/Main.tsx
import React from 'react';
import SlideBar from '../../components/slideBar/SlideBar';
import { Link } from 'react-router-dom';
import ExchangeRate from '../../hooks/ExchangeRate';
import WeatherCard from '../../components/weather/WeatherCard';
import TopReviews from '../../components/ranking/TopReviews';

const Main: React.FC = () => {
  return (
    <div className="max-w-[1320px] mx-auto px-4 py-10 space-y-12">

      {/* 배너 */}
      <div>
        <SlideBar />
      </div>

      {/* 추천 물품 & 찜목록 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* 추천 물품 */}
        <div className="bg-white rounded-lg shadow p-6">
          <Link to="/Review" className="text-2xl font-bold hover:underline">
            추천 물품 ▸
          </Link>
          <div className="mt-4 min-h-[180px]">
            <TopReviews />
          </div>
        </div>

        {/* 찜목록 */}
        <div className="bg-white rounded-lg shadow p-6 ">
          <Link to="/Record" className="text-2xl font-bold hover:underline">
            찜목록 ▸
          </Link>
          <div className="mt-4 min-h-[180px]">
            {/* 실제 컨텐츠로 대체 */}
            <p className="text-gray-500">아직 찜한 목록이 없습니다.</p>
          </div>
        </div>
      </div>

      {/* 정보 섹션 */}
      <div className="bg-white rounded-lg shadow p-6">
        <Link to="/information" className="text-2xl font-bold hover:underline">
          정보 ▸
        </Link>
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* 환율 */}
          <div>
            <h4 className="text-lg font-medium mb-2">환율</h4>
            <div className="border rounded-md p-4 h-full min-h-[260px]">
              <ExchangeRate />
            </div>
          </div>
          {/* 날씨 */}
          <div>
            <h4 className="text-lg font-medium mb-2">날씨</h4>
            <div className="border rounded-md p-4 h-full min-h-[260px]">
              <WeatherCard />
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};

export default Main;
