'use client';

import React, { useState } from 'react';
import type { SavedPlaceRecord } from '@/app/actions';
import { deleteSavedPlace } from '@/app/actions';

interface SavedPlacesListProps {
  places: SavedPlaceRecord[];
  onPlacesChange?: () => void;
  onSelectPlaceForItinerary?: (place: SavedPlaceRecord) => void;
  onGoToImport?: () => void;
}

export default function SavedPlacesList({
  places,
  onPlacesChange,
  onSelectPlaceForItinerary,
  onGoToImport,
}: SavedPlacesListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [expandedHoursId, setExpandedHoursId] = useState<string | null>(null);
  const [expandedSourceId, setExpandedSourceId] = useState<string | null>(null);

  const filteredPlaces = places.filter((place) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      place.place_name.toLowerCase().includes(term) ||
      place.formatted_address.toLowerCase().includes(term) ||
      (place.source_text && place.source_text.toLowerCase().includes(term))
    );
  });

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`確定要從收藏庫刪除「${name}」嗎？`)) {
      return;
    }

    setDeletingId(id);
    try {
      await deleteSavedPlace(id);
      if (onPlacesChange) {
        onPlacesChange();
      }
    } catch (err) {
      console.error('Failed to delete place:', err);
      alert('刪除失敗，請稍後再試。');
    } finally {
      setDeletingId(null);
    }
  };

  const toggleHours = (id: string) => {
    setExpandedHoursId(expandedHoursId === id ? null : id);
  };

  const toggleSource = (id: string) => {
    setExpandedSourceId(expandedSourceId === id ? null : id);
  };

  return (
    <div className="w-full flex flex-col gap-5">
      {/* Header & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-sm">
            📍
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">我的景點收藏庫</h2>
            <p className="text-xs text-gray-500">共收藏 {places.length} 個精彩地點</p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <input
            type="text"
            placeholder="搜尋景點名稱、地址或關鍵字..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-gray-50 text-[16px] sm:text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all placeholder:text-gray-400"
          />
          <svg
            className="w-4 h-4 text-gray-400 absolute left-3 top-3"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-2.5 text-xs text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Places List */}
      {filteredPlaces.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center justify-center text-center gap-3">
          <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center text-2xl mb-1">
            🏝️
          </div>
          <h3 className="text-base font-bold text-gray-800">
            {searchTerm ? '找不到符合關鍵字的景點' : '目前尚無收藏的景點'}
          </h3>
          <p className="text-sm text-gray-500 max-w-sm">
            {searchTerm
              ? '請嘗試使用其他搜尋關鍵字，或清除搜尋條件。'
              : '前往「貼文匯入」頁籤，貼上社群貼文立即自動萃取並儲存景點！'}
          </p>
          {!searchTerm && onGoToImport && (
            <button
              type="button"
              onClick={onGoToImport}
              className="mt-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition-all cursor-pointer"
            >
              📥 立即去匯入景點
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPlaces.map((place) => {
            const googleMapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              place.place_name
            )}&query_place_id=${place.google_place_id}`;

            const openingHoursObj = place.opening_hours as { weekday_text?: string[] } | null | undefined;
            const openingHoursArray =
              openingHoursObj &&
              typeof openingHoursObj === 'object' &&
              Array.isArray(openingHoursObj.weekday_text)
                ? openingHoursObj.weekday_text
                : null;

            return (
              <div
                key={place.id}
                className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4 group"
              >
                <div>
                  {/* Top: Name & Rating */}
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <h3 className="font-bold text-gray-900 text-base leading-snug group-hover:text-blue-600 transition-colors">
                      {place.place_name}
                    </h3>
                    {place.rating ? (
                      <span className="shrink-0 inline-flex items-center gap-1 bg-amber-50 text-amber-700 text-xs font-semibold px-2 py-0.5 rounded-md border border-amber-200">
                        ⭐ {place.rating.toFixed(1)}
                      </span>
                    ) : null}
                  </div>

                  {/* Address */}
                  <p className="text-xs text-gray-500 flex items-start gap-1 mb-3">
                    <span className="shrink-0 text-gray-400 mt-0.5">📍</span>
                    <span>{place.formatted_address}</span>
                  </p>

                  {/* Badges / Detail toggles */}
                  <div className="flex flex-wrap items-center gap-2">
                    {openingHoursArray && (
                      <button
                        onClick={() => toggleHours(place.id)}
                        className="text-xs bg-gray-50 text-gray-600 hover:bg-gray-100 px-2 py-1 rounded-lg border border-gray-200/60 transition-colors flex items-center gap-1"
                      >
                        🕒 營業時間 {expandedHoursId === place.id ? '▲' : '▼'}
                      </button>
                    )}

                    {place.source_text && (
                      <button
                        onClick={() => toggleSource(place.id)}
                        className="text-xs bg-gray-50 text-gray-600 hover:bg-gray-100 px-2 py-1 rounded-lg border border-gray-200/60 transition-colors flex items-center gap-1"
                      >
                        📝 貼文來源 {expandedSourceId === place.id ? '▲' : '▼'}
                      </button>
                    )}
                  </div>

                  {/* Collapsible Opening Hours */}
                  {expandedHoursId === place.id && openingHoursArray && (
                    <div className="mt-3 p-3 bg-gray-50 rounded-xl text-xs text-gray-600 border border-gray-200/70 space-y-1 animate-fade-in-up">
                      <div className="font-semibold text-gray-800 mb-1">營業時段：</div>
                      {openingHoursArray.map((line, idx) => (
                        <div key={idx} className="leading-tight">
                          {line}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Collapsible Source Text */}
                  {expandedSourceId === place.id && place.source_text && (
                    <div className="mt-3 p-3 bg-blue-50/50 rounded-xl text-xs text-gray-600 border border-blue-100 animate-fade-in-up">
                      <div className="font-semibold text-blue-900 mb-1">原始貼文摘要：</div>
                      <p className="whitespace-pre-wrap line-clamp-4">{place.source_text}</p>
                    </div>
                  )}
                </div>

                {/* Bottom Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs">
                  <a
                    href={googleMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium transition-colors"
                  >
                    <span>在 Google 地圖開啟</span>
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                      />
                    </svg>
                  </a>

                  <div className="flex items-center gap-2">
                    {onSelectPlaceForItinerary && (
                      <button
                        onClick={() => onSelectPlaceForItinerary(place)}
                        className="bg-blue-50 hover:bg-blue-100 text-blue-700 font-medium px-2.5 py-1 rounded-lg transition-colors"
                      >
                        + 加入行程
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(place.id, place.place_name)}
                      disabled={deletingId === place.id}
                      className="text-gray-400 hover:text-red-600 transition-colors p-1"
                      title="刪除景點"
                    >
                      {deletingId === place.id ? (
                        <span className="text-[10px]">刪除中</span>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
