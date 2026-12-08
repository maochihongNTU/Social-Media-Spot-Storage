'use client';

import React, { useState, useEffect } from 'react';
import type { SavedPlaceRecord, ItineraryRecord } from '@/app/actions';
import { getSavedPlaces, getItineraries } from '@/app/actions';
import IngestionForm from './IngestionForm';
import SavedPlacesList from './SavedPlacesList';
import ItineraryPlanner from './ItineraryPlanner';
import ItineraryMap from './ItineraryMap';
import UserNav from './UserNav';
import IosShortcutModal from './IosShortcutModal';

interface DashboardProps {
  userEmail: string;
  initialPlaces: SavedPlaceRecord[];
  initialItineraries: ItineraryRecord[];
}

export type TabType = 'import' | 'places' | 'itinerary' | 'map';

export default function Dashboard({
  userEmail,
  initialPlaces,
  initialItineraries,
}: DashboardProps) {
  const [activeTab, setActiveTab] = useState<TabType>('import');
  const [places, setPlaces] = useState<SavedPlaceRecord[]>(initialPlaces);
  const [itineraries, setItineraries] = useState<ItineraryRecord[]>(initialItineraries);

  // Sync activeTab with URL hash on mount and when hash changes
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '') as TabType;
      if (['import', 'places', 'itinerary', 'map'].includes(hash)) {
        setActiveTab(hash);
      }
    };

    if (window.location.hash) {
      handleHashChange();
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.location.hash = tab;
    }
  };

  const refreshData = async () => {
    try {
      const [updatedPlaces, updatedItineraries] = await Promise.all([
        getSavedPlaces(),
        getItineraries(),
      ]);
      setPlaces(updatedPlaces);
      setItineraries(updatedItineraries);
    } catch (err) {
      console.error('Failed to refresh dashboard data:', err);
    }
  };

  const handleSelectPlaceForItinerary = () => {
    handleTabChange('itinerary');
  };

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-6 pb-28 sm:pb-8">
      {/* Top Header */}
      <header className="flex items-center justify-between gap-4 bg-white/80 backdrop-blur-xl p-4 sm:px-6 rounded-3xl border border-gray-200/70 shadow-sm sticky top-2 z-40">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white text-xl font-black shadow-md shadow-blue-500/20 shrink-0">
            A
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black text-gray-900 tracking-tight">ALBO Spots</h1>
              <span className="bg-blue-100 text-blue-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full hidden sm:inline-block">
                AI Travel
              </span>
            </div>
            <p className="text-xs text-gray-500 hidden sm:block">社群貼文景點萃取與行程助手</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <IosShortcutModal variant="button" isAuthenticated={true} />
          <UserNav email={userEmail} />
        </div>
      </header>

      {/* Desktop Tabs Bar (Hidden on Mobile) */}
      <div className="hidden sm:flex relative z-10 items-center justify-start gap-2 bg-gray-200/70 p-1.5 rounded-2xl backdrop-blur-sm self-start overflow-x-auto max-w-full border border-gray-200/50">
        <button
          type="button"
          data-testid="tab-import"
          onClick={() => handleTabChange('import')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none active:scale-95 ${
            activeTab === 'import'
              ? 'bg-white text-blue-600 shadow-md ring-1 ring-black/5 scale-100'
              : 'text-gray-600 hover:text-gray-900 hover:bg-white/60'
          }`}
        >
          <span className="text-sm">📥</span>
          <span>貼文匯入</span>
        </button>

        <button
          type="button"
          data-testid="tab-places"
          onClick={() => handleTabChange('places')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none active:scale-95 ${
            activeTab === 'places'
              ? 'bg-white text-blue-600 shadow-md ring-1 ring-black/5 scale-100'
              : 'text-gray-600 hover:text-gray-900 hover:bg-white/60'
          }`}
        >
          <span className="text-sm">📍</span>
          <span>景點收藏庫</span>
          {places.length > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'places' ? 'bg-blue-100 text-blue-700' : 'bg-gray-300 text-gray-700'
              }`}
            >
              {places.length}
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="tab-itinerary"
          onClick={() => handleTabChange('itinerary')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none active:scale-95 ${
            activeTab === 'itinerary'
              ? 'bg-white text-blue-600 shadow-md ring-1 ring-black/5 scale-100'
              : 'text-gray-600 hover:text-gray-900 hover:bg-white/60'
          }`}
        >
          <span className="text-sm">🗓️</span>
          <span>行程規劃</span>
          {itineraries.length > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'itinerary' ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-300 text-gray-700'
              }`}
            >
              {itineraries.length}
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="tab-map"
          onClick={() => handleTabChange('map')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none active:scale-95 ${
            activeTab === 'map'
              ? 'bg-white text-blue-600 shadow-md ring-1 ring-black/5 scale-100'
              : 'text-gray-600 hover:text-gray-900 hover:bg-white/60'
          }`}
        >
          <span className="text-sm">🗺️</span>
          <span>地圖探索</span>
        </button>
      </div>

      {/* Tab Panels with State Preservation (CSS Display Toggle) */}
      <main className="w-full">
        <div className={activeTab === 'import' ? 'block' : 'hidden'} data-testid="panel-import">
          <div className="flex flex-col items-center gap-6 animate-fade-in-up">
            <div className="text-center max-w-md mt-1">
              <h2 className="text-xl sm:text-2xl font-black text-gray-900">貼上社群貼文或截圖</h2>
              <p className="text-xs text-gray-500 mt-1">
                貼上 Instagram、Threads、FB 或截圖，AI 自動搜尋座標與營業時間
              </p>
            </div>
            <IngestionForm
              onPlacesSaved={async () => {
                await refreshData();
              }}
            />
          </div>
        </div>

        <div className={activeTab === 'places' ? 'block' : 'hidden'} data-testid="panel-places">
          <div className="animate-fade-in-up">
            <SavedPlacesList
              places={places}
              onPlacesChange={refreshData}
              onSelectPlaceForItinerary={handleSelectPlaceForItinerary}
              onGoToImport={() => handleTabChange('import')}
            />
          </div>
        </div>

        <div className={activeTab === 'itinerary' ? 'block' : 'hidden'} data-testid="panel-itinerary">
          <div className="animate-fade-in-up">
            <ItineraryPlanner
              savedPlaces={places}
              initialItineraries={itineraries}
              onItineraryUpdate={refreshData}
            />
          </div>
        </div>

        <div className={activeTab === 'map' ? 'block' : 'hidden'} data-testid="panel-map">
          <div className="animate-fade-in-up">
            <ItineraryMap
              savedPlaces={places}
              onAddToItinerary={() => {
                handleTabChange('itinerary');
              }}
            />
          </div>
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (iPhone Optimized with Safe Area) */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-2xl border-t border-gray-200/80 px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] flex items-center justify-around">
        <button
          type="button"
          data-testid="mobile-tab-import"
          onClick={() => handleTabChange('import')}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all active:scale-90 cursor-pointer select-none ${
            activeTab === 'import' ? 'text-blue-600 font-extrabold scale-105' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <span className="text-xl leading-none">📥</span>
          <span className="text-[11px]">貼文匯入</span>
        </button>

        <button
          type="button"
          data-testid="mobile-tab-places"
          onClick={() => handleTabChange('places')}
          className={`relative flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all active:scale-90 cursor-pointer select-none ${
            activeTab === 'places' ? 'text-blue-600 font-extrabold scale-105' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <span className="text-xl leading-none">📍</span>
          <span className="text-[11px]">景點庫</span>
          {places.length > 0 && (
            <span className="absolute top-0 right-1.5 min-w-4 h-4 px-1 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center">
              {places.length}
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="mobile-tab-itinerary"
          onClick={() => handleTabChange('itinerary')}
          className={`relative flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all active:scale-90 cursor-pointer select-none ${
            activeTab === 'itinerary' ? 'text-blue-600 font-extrabold scale-105' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <span className="text-xl leading-none">🗓️</span>
          <span className="text-[11px]">行程規劃</span>
          {itineraries.length > 0 && (
            <span className="absolute top-0 right-1.5 min-w-4 h-4 px-1 rounded-full bg-indigo-600 text-white text-[9px] font-black flex items-center justify-center">
              {itineraries.length}
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="mobile-tab-map"
          onClick={() => handleTabChange('map')}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all active:scale-90 cursor-pointer select-none ${
            activeTab === 'map' ? 'text-blue-600 font-extrabold scale-105' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <span className="text-xl leading-none">🗺️</span>
          <span className="text-[11px]">地圖探索</span>
        </button>
      </nav>
    </div>
  );
}
