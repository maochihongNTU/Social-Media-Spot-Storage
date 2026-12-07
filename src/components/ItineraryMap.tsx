'use client';

import React, { useState } from 'react';
import type { SavedPlaceRecord } from '@/app/actions';

interface PlaceLike {
  id: string;
  place_name: string;
  lat: number;
  lng: number;
  formatted_address?: string;
  rating?: number | null;
  google_place_id?: string;
}

interface ItineraryMapProps {
  savedPlaces?: PlaceLike[] | SavedPlaceRecord[];
  onAddToItinerary?: (place: PlaceLike | SavedPlaceRecord) => void;
}

export default function ItineraryMap({
  savedPlaces = [],
  onAddToItinerary,
}: ItineraryMapProps) {
  const [selectedPlace, setSelectedPlace] = useState<PlaceLike | null>(
    savedPlaces.length > 0 ? (savedPlaces[0] as PlaceLike) : null
  );
  const [filterQuery, setFilterQuery] = useState('');

  const places = (savedPlaces as PlaceLike[]).filter((p) => {
    if (!filterQuery.trim()) return true;
    return (
      p.place_name.toLowerCase().includes(filterQuery.toLowerCase()) ||
      (p.formatted_address && p.formatted_address.toLowerCase().includes(filterQuery.toLowerCase()))
    );
  });

  const selectedLat = selectedPlace?.lat ?? 23.97565;
  const selectedLng = selectedPlace?.lng ?? 120.97388;

  // OpenStreetMap embed URL
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${selectedLng - 0.03}%2C${selectedLat - 0.02}%2C${selectedLng + 0.03}%2C${selectedLat + 0.02}&layer=mapnik&marker=${selectedLat}%2C${selectedLng}`;

  return (
    <div className="w-full flex flex-col gap-5">
      {/* Top Map Header */}
      <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold text-lg">
            🗺️
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">地圖探索與導航</h2>
            <p className="text-xs text-gray-500">視覺化瀏覽所有景點位置與即時導航路徑</p>
          </div>
        </div>

        {/* Search within map */}
        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="地圖景點快速篩選..."
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 bg-gray-50 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:bg-white transition-all"
          />
          <span className="absolute left-2.5 top-2.5 text-xs text-gray-400">🔍</span>
        </div>
      </div>

      {places.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl border border-gray-100 shadow-sm text-center flex flex-col items-center justify-center gap-2">
          <div className="w-14 h-14 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center text-xl mb-1">
            📍
          </div>
          <h3 className="text-sm font-bold text-gray-800">目前地圖上無標記地點</h3>
          <p className="text-xs text-gray-500 max-w-xs">
            請至「貼文匯入」儲存社群景點，系統將自動於地圖標定座標！
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Map View Area */}
          <div
            data-testid="map-container"
            className="lg:col-span-2 bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex flex-col relative h-[420px]"
          >
            {/* Embedded interactive map */}
            <iframe
              title="OpenStreetMap"
              src={osmEmbedUrl}
              className="w-full h-full border-0"
              loading="lazy"
            />

            {/* Float Info Card over Map */}
            {selectedPlace && (
              <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-gray-200/80 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in-up">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base">📍</span>
                    <h4 className="font-bold text-gray-900 text-sm">{selectedPlace.place_name}</h4>
                    {selectedPlace.rating ? (
                      <span className="text-xs font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        ⭐ {selectedPlace.rating.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                  {selectedPlace.formatted_address && (
                    <p className="text-xs text-gray-500 mt-1 line-clamp-1">
                      {selectedPlace.formatted_address}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${selectedPlace.lat},${selectedPlace.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold px-3 py-2 rounded-xl text-xs transition-colors flex items-center gap-1"
                  >
                    <span>開啟導航</span>
                    <span>↗</span>
                  </a>
                  <button
                    onClick={() => {
                      if (onAddToItinerary) onAddToItinerary(selectedPlace);
                    }}
                    className="bg-teal-600 hover:bg-teal-700 text-white font-bold px-3.5 py-2 rounded-xl text-xs shadow-sm transition-all"
                  >
                    加入行程
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Place Markers List on Sidebar */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4 flex flex-col gap-3 h-[420px]">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2 px-1">
              <span className="text-xs font-bold text-gray-700">景點清單 ({places.length})</span>
              <span className="text-[10px] text-gray-400">點擊查看地圖定位</span>
            </div>

            <div className="flex flex-col gap-2 overflow-y-auto pr-1">
              {places.map((place) => {
                const isSelected = selectedPlace?.id === place.id;
                return (
                  <div
                    key={place.id}
                    onClick={() => setSelectedPlace(place)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-teal-50/70 border-teal-300 shadow-sm'
                        : 'bg-gray-50/50 hover:bg-gray-50 border-gray-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`text-sm ${isSelected ? 'scale-110' : 'opacity-70'} transition-transform`}>
                        {isSelected ? '🎯' : '📍'}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-gray-900 truncate">
                          {place.place_name}
                        </div>
                        {place.formatted_address && (
                          <div className="text-[10px] text-gray-500 truncate">
                            {place.formatted_address}
                          </div>
                        )}
                      </div>
                    </div>

                    {place.rating ? (
                      <span className="text-[10px] font-bold text-amber-700 shrink-0">
                        ★ {place.rating.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
