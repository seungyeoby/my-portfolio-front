import React from "react";
import { Link } from "react-router-dom";

import SlideBar from "../../components/slideBar/SlideBar";
import ExchangeRate from "../../hooks/ExchangeRate";
import WeatherCard from "../../components/weather/WeatherCard";
import TopReviews from "../../components/ranking/TopReviews";
import FavoritesPreview from "../../components/favorite/FavoritesPreview"; // ✅ 추가 경로 확인

const cardCls = "rounded-2xl border border-gray-200 bg-white shadow-sm";

const sectionTitle = (label: string, to?: string) => (
  <div className="flex items-center justify-between">
    {to ? (
      <Link
        to={to}
        className="text-xl md:text-2xl font-extrabold tracking-tight hover:underline"
      >
        {label} <span className="ml-1">▸</span>
      </Link>
    ) : (
      <h2 className="text-xl md:text-2xl font-extrabold tracking-tight">{label}</h2>
    )}
  </div>
);

const Main: React.FC = () => {
  return (
    <div className="max-w-[1320px] mx-auto px-4 py-8 md:py-10 space-y-10 md:space-y-12">
      {/* 배너 */}
      <section className={`${cardCls} overflow-hidden`}>
        <SlideBar />
      </section>

      {/* 추천 물품 + 찜 목록 */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
        {/* 추천 물품 */}
        <div className={` p-6 flex flex-col`}>
          {sectionTitle("추천 물품", "/review")}
          <div className="mt-4 flex-1 min-h-[220px]">
            <TopReviews />
          </div>
        </div>

        {/* 찜 목록 */}
        <div className={` p-6 flex flex-col`}>
          {sectionTitle("찜 목록", "/record")}
          <div className="mt-4 flex-1 min-h-[220px]">
            {/* ✅ 여기만 교체 */}
            <FavoritesPreview limit={5} />
          </div>
        </div>
      </section>

      {/* 정보 섹션 */}
      <section className={`${cardCls} p-6`}>
        {sectionTitle("정보", "/information")}

        {/* lg부터: 좌측 420px + 우측 남은 영역 */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[420px_minmax(0,1fr)] gap-6 md:gap-8 items-stretch">
          {/* 환율: 고정폭 */}
          <div className={` p-4 md:p-5`}>
            <h4 className="text-base md:text-lg font-semibold mb-3 md:mb-4">환율</h4>
            <div className="min-h-[260px]">
              <ExchangeRate />
            </div>
          </div>

          {/* 날씨: 남은 공간 전체, 슬라이더 안 보이게 클리핑 */}
          <div className={` p-4 md:p-5`}>
            <h4 className="text-base md:text-lg font-semibold mb-3 md:mb-4">날씨</h4>
            <div className="min-h-[260px] overflow-hidden rounded-md">
              <WeatherCard />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Main;
