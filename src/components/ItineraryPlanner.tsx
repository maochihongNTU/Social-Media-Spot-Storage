'use client';

import React, { useState, useTransition } from 'react';
import type { ItineraryRecord, SavedPlaceRecord } from '@/app/actions';
import {
  getItineraries,
  createItinerary,
  deleteItinerary,
  addPlaceToItinerary,
  removePlaceFromItinerary,
} from '@/app/actions';

interface ItineraryPlannerProps {
  savedPlaces: SavedPlaceRecord[];
  initialItineraries?: ItineraryRecord[];
  onItineraryUpdate?: () => void;
}

export default function ItineraryPlanner({
  savedPlaces,
  initialItineraries = [],
  onItineraryUpdate,
}: ItineraryPlannerProps) {
  const [itineraries, setItineraries] = useState<ItineraryRecord[]>(initialItineraries);
  const [selectedItineraryId, setSelectedItineraryId] = useState<string | null>(
    initialItineraries[0]?.id || null
  );
  const [activeDay, setActiveDay] = useState<number>(1);
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newStartDate, setNewStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newEndDate, setNewEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().split('T')[0];
  });
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedPlaceIdToAdd, setSelectedPlaceIdToAdd] = useState<string>('');
  const [isPending, startTransition] = useTransition();

  const refreshItineraries = async () => {
    const list = await getItineraries();
    setItineraries(list);
    if (list.length > 0 && (!selectedItineraryId || !list.some((it) => it.id === selectedItineraryId))) {
      setSelectedItineraryId(list[0].id);
    }
    if (onItineraryUpdate) onItineraryUpdate();
  };

  const effectiveSelectedId = selectedItineraryId || (itineraries[0]?.id ?? null);
  const activeItinerary = itineraries.find((it) => it.id === effectiveSelectedId) || null;

  // Calculate days difference
  const calculateDays = (start: string, end: string) => {
    try {
      const s = new Date(start).getTime();
      const e = new Date(end).getTime();
      const diff = Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
      return Math.max(1, isNaN(diff) ? 1 : diff);
    } catch {
      return 1;
    }
  };

  const totalDays = activeItinerary
    ? calculateDays(activeItinerary.start_date, activeItinerary.end_date)
    : 1;

  const currentDayItems =
    activeItinerary?.items
      ?.filter((item) => item.day_number === activeDay)
      .sort((a, b) => a.order_index - b.order_index) || [];

  const handleCreateItinerary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    startTransition(async () => {
      try {
        const res = await createItinerary(newTitle, newStartDate, newEndDate);
        setIsCreating(false);
        setNewTitle('');
        await refreshItineraries();
        if (res.data?.id) {
          setSelectedItineraryId(res.data.id);
          setActiveDay(1);
        }
      } catch (err) {
        console.error('Failed to create itinerary:', err);
        alert('建立行程失敗，請稍後再試。');
      }
    });
  };

  const handleDeleteItinerary = (id: string, title: string) => {
    if (!window.confirm(`確定要刪除行程「${title}」嗎？`)) return;

    startTransition(async () => {
      try {
        await deleteItinerary(id);
        await refreshItineraries();
      } catch (err) {
        console.error('Failed to delete itinerary:', err);
      }
    });
  };

  const handleAddPlace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItineraryId || !selectedPlaceIdToAdd) return;

    startTransition(async () => {
      try {
        await addPlaceToItinerary(selectedItineraryId, selectedPlaceIdToAdd, activeDay);
        setShowAddModal(false);
        setSelectedPlaceIdToAdd('');
        await refreshItineraries();
      } catch (err) {
        console.error('Failed to add place:', err);
        alert('加入行程失敗，請稍後再試。');
      }
    });
  };

  const handleRemovePlace = (itemId: string) => {
    startTransition(async () => {
      try {
        await removePlaceFromItinerary(itemId);
        await refreshItineraries();
      } catch (err) {
        console.error('Failed to remove item:', err);
      }
    });
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Top Header & Itinerary Selector */}
      <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-lg">
            🗓️
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">旅遊行程規劃</h2>
            <p className="text-xs text-gray-500">將已收藏的地點依天數排定為完美旅行路線</p>
          </div>
        </div>

        <button
          onClick={() => setIsCreating(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm hover:shadow transition-all flex items-center gap-1.5 shrink-0"
        >
          <span>+</span>
          <span>建立新行程</span>
        </button>
      </div>

      {/* Create Modal Dialog */}
      {isCreating && (
        <div className="bg-gradient-to-br from-blue-50/80 to-indigo-50/80 p-6 rounded-3xl border border-blue-100 shadow-sm flex flex-col gap-4 animate-fade-in-up">
          <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
            <span>✨</span>
            <span>建立新旅遊行程</span>
          </h3>
          <form onSubmit={handleCreateItinerary} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-3">
              <label className="text-xs font-semibold text-gray-700 block mb-1">行程名稱</label>
              <input
                type="text"
                placeholder="例如：台南美食文化三日遊、東京秋季賞楓..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full p-3 bg-white border border-gray-200 rounded-xl text-[16px] sm:text-sm focus:ring-2 focus:ring-blue-500 placeholder:text-gray-400"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">出發日期</label>
              <input
                type="date"
                value={newStartDate}
                onChange={(e) => setNewStartDate(e.target.value)}
                className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-[16px] sm:text-sm focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">結束日期</label>
              <input
                type="date"
                value={newEndDate}
                onChange={(e) => setNewEndDate(e.target.value)}
                className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-[16px] sm:text-sm focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                disabled={isPending || !newTitle.trim()}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow-sm transition-all"
              >
                {isPending ? '建立中...' : '確認建立'}
              </button>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="bg-gray-100 hover:bg-gray-200 text-gray-600 font-semibold py-2.5 px-4 rounded-xl text-xs transition-all"
              >
                取消
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Content: Itinerary Selector or Empty State */}
      {itineraries.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center justify-center text-center gap-3">
          <div className="w-16 h-16 bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center text-2xl mb-1">
            🗺️
          </div>
          <h3 className="text-base font-bold text-gray-800">目前尚無旅遊行程</h3>
          <p className="text-sm text-gray-500 max-w-sm">
            點擊上方「建立新行程」按鈕，即可開始規劃您的專屬旅遊時間軸！
          </p>
          <button
            onClick={() => setIsCreating(true)}
            className="mt-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition-all"
          >
            立即建立第一個行程
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Itinerary Selector Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            {itineraries.map((it) => (
              <button
                key={it.id}
                onClick={() => {
                  setSelectedItineraryId(it.id);
                  setActiveDay(1);
                }}
                className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all border ${
                  selectedItineraryId === it.id
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                }`}
              >
                {it.title} ({it.start_date} ~ {it.end_date})
              </button>
            ))}
          </div>

          {activeItinerary && (
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 flex flex-col gap-6">
              {/* Itinerary Title & Meta */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
                <div>
                  <h3 className="text-xl font-extrabold text-gray-900">{activeItinerary.title}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    📅 日期：{activeItinerary.start_date} 至 {activeItinerary.end_date}（共 {totalDays} 天）
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteItinerary(activeItinerary.id, activeItinerary.title)}
                  className="text-xs text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-xl transition-colors self-start sm:self-auto"
                >
                  刪除此行程
                </button>
              </div>

              {/* Day Tabs */}
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3 overflow-x-auto scrollbar-none">
                {Array.from({ length: totalDays }).map((_, index) => {
                  const dayNum = index + 1;
                  const countForDay =
                    activeItinerary.items?.filter((i) => i.day_number === dayNum).length || 0;
                  return (
                    <button
                      key={dayNum}
                      onClick={() => setActiveDay(dayNum)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                        activeDay === dayNum
                          ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          : 'text-gray-500 hover:bg-gray-50'
                      }`}
                    >
                      <span>第 {dayNum} 天</span>
                      {countForDay > 0 && (
                        <span className="w-4 h-4 rounded-full bg-indigo-200 text-indigo-800 text-[10px] flex items-center justify-center font-bold">
                          {countForDay}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Day Timeline Items */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                    <span>🚩</span>
                    <span>第 {activeDay} 天景點時間軸</span>
                  </h4>
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-sm transition-all flex items-center gap-1"
                  >
                    <span>+</span>
                    <span>加入景點到第 {activeDay} 天</span>
                  </button>
                </div>

                {/* Add Place Dialog */}
                {showAddModal && (
                  <div className="p-4 bg-indigo-50/60 rounded-2xl border border-indigo-100 flex flex-col gap-3 animate-fade-in-up">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-900">從收藏庫選取景點加入：</span>
                      <button
                        onClick={() => setShowAddModal(false)}
                        className="text-xs text-gray-400 hover:text-gray-600"
                      >
                        ✕
                      </button>
                    </div>
                    {savedPlaces.length === 0 ? (
                      <p className="text-xs text-gray-500">
                        目前收藏庫沒有景點，請先至「貼文匯入」儲存景點！
                      </p>
                    ) : (
                      <form onSubmit={handleAddPlace} className="flex flex-col sm:flex-row gap-2">
                        <select
                          value={selectedPlaceIdToAdd}
                          onChange={(e) => setSelectedPlaceIdToAdd(e.target.value)}
                          className="flex-1 p-2.5 bg-white border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500"
                          required
                        >
                          <option value="">-- 請選擇要加入的地點 --</option>
                          {savedPlaces.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.place_name} ({p.formatted_address})
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          disabled={!selectedPlaceIdToAdd || isPending}
                          className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 text-white font-bold px-4 py-2 rounded-xl text-xs transition-all"
                        >
                          {isPending ? '加入中...' : '確認加入'}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* Timeline Items List */}
                {currentDayItems.length === 0 ? (
                  <div className="p-8 border border-dashed border-gray-200 rounded-2xl text-center flex flex-col items-center justify-center gap-2">
                    <span className="text-gray-400 text-sm">第 {activeDay} 天尚未安排任何景點</span>
                    <button
                      onClick={() => setShowAddModal(true)}
                      className="text-xs text-indigo-600 hover:underline font-medium"
                    >
                      + 點此將收藏景點加入第 {activeDay} 天
                    </button>
                  </div>
                ) : (
                  <div className="relative pl-6 flex flex-col gap-4 before:content-[''] before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-indigo-100">
                    {currentDayItems.map((item, index) => {
                      const place = item.place;
                      return (
                        <div key={item.id} className="relative flex items-start justify-between gap-3 group">
                          {/* Timeline dot */}
                          <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-extrabold shadow-sm">
                            {index + 1}
                          </div>

                          <div className="flex-1 bg-gray-50/70 p-4 rounded-2xl border border-gray-100 group-hover:bg-white group-hover:shadow-sm transition-all">
                            <div className="flex items-center justify-between gap-2">
                              <h5 className="font-bold text-gray-900 text-sm">{place?.place_name || '地點'}</h5>
                              {place?.rating ? (
                                <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                  ⭐ {place.rating.toFixed(1)}
                                </span>
                              ) : null}
                            </div>
                            <p className="text-xs text-gray-500 mt-1">{place?.formatted_address}</p>
                          </div>

                          <button
                            onClick={() => handleRemovePlace(item.id)}
                            className="text-gray-300 hover:text-red-500 p-2 transition-colors self-center"
                            title="從行程移除"
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
