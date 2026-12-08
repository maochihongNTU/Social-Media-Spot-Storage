import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it, describe, vi, beforeEach } from 'vitest';
import Dashboard from './Dashboard';
import type { SavedPlaceRecord, ItineraryRecord } from '@/app/actions';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock('@/app/actions', () => ({
  getSavedPlaces: vi.fn().mockResolvedValue([]),
  getItineraries: vi.fn().mockResolvedValue([]),
  signOutAction: vi.fn().mockResolvedValue({ success: true }),
  analyzeSocialMediaPostAction: vi.fn().mockResolvedValue({ ok: true, places: [] }),
  processSocialMediaPost: vi.fn().mockResolvedValue([]),
  savePlaces: vi.fn().mockResolvedValue({ success: true }),
  deleteSavedPlace: vi.fn().mockResolvedValue({ success: true }),
  getShortcutTokenStatusAction: vi.fn().mockResolvedValue({
    hasToken: false,
    tokenPrefix: null,
    createdAt: null,
    lastUsedAt: null,
  }),
  rotateShortcutTokenAction: vi.fn().mockResolvedValue({
    ok: true,
    data: {
      rawToken: 'albo_sc_mocktoken',
      tokenPrefix: 'albo_sc_mockto...',
      createdAt: '2026-12-07T00:00:00.000Z',
    },
  }),
}));

const mockPlaces: SavedPlaceRecord[] = [
  {
    id: 'p1',
    user_id: 'u1',
    place_name: '安平古堡',
    formatted_address: '台南市安平區',
    lat: 23.0,
    lng: 120.1,
    google_place_id: 'g1',
    created_at: '2026-01-01T00:00:00.000Z',
  },
];

const mockItineraries: ItineraryRecord[] = [
  {
    id: 'it-1',
    user_id: 'u1',
    title: '台南三日遊',
    start_date: '2026-09-01',
    end_date: '2026-09-03',
    created_at: new Date().toISOString(),
    items: [],
  },
];

describe('Dashboard Component User Flows & Tab Switching', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.location.hash = '';
  });

  it('renders brand header, user email, and initial import tab view', () => {
    render(
      <Dashboard
        userEmail="test@example.com"
        initialPlaces={mockPlaces}
        initialItineraries={mockItineraries}
      />
    );

    expect(screen.getByText('ALBO Spots')).toBeInTheDocument();
    expect(screen.getByText('test@example.com')).toBeInTheDocument();
    expect(screen.getByTestId('panel-import')).toHaveClass('block');
    expect(screen.getByPlaceholderText(/貼文文字並貼在此處/i)).toBeInTheDocument();
  });

  it('switches between all 4 desktop tabs on button click preserving component state', () => {
    render(
      <Dashboard
        userEmail="test@example.com"
        initialPlaces={mockPlaces}
        initialItineraries={mockItineraries}
      />
    );

    // 1. Click Places tab
    const placesTab = screen.getByTestId('tab-places');
    fireEvent.click(placesTab);
    expect(screen.getByTestId('panel-places')).toHaveClass('block');
    expect(screen.getByTestId('panel-import')).toHaveClass('hidden');

    // 2. Click Itinerary tab
    const itineraryTab = screen.getByTestId('tab-itinerary');
    fireEvent.click(itineraryTab);
    expect(screen.getByTestId('panel-itinerary')).toHaveClass('block');
    expect(screen.getByTestId('panel-places')).toHaveClass('hidden');

    // 3. Click Map tab
    const mapTab = screen.getByTestId('tab-map');
    fireEvent.click(mapTab);
    expect(screen.getByTestId('panel-map')).toHaveClass('block');
    expect(screen.getByTestId('panel-itinerary')).toHaveClass('hidden');

    // 4. Click back to Import tab
    const importTab = screen.getByTestId('tab-import');
    fireEvent.click(importTab);
    expect(screen.getByTestId('panel-import')).toHaveClass('block');
    expect(screen.getByTestId('panel-map')).toHaveClass('hidden');
  });

  it('switches between all 4 tabs using mobile bottom navigation bar', () => {
    render(
      <Dashboard
        userEmail="test@example.com"
        initialPlaces={mockPlaces}
        initialItineraries={mockItineraries}
      />
    );

    // 1. Mobile Places tab
    const mobilePlacesBtn = screen.getByTestId('mobile-tab-places');
    fireEvent.click(mobilePlacesBtn);
    expect(screen.getByTestId('panel-places')).toHaveClass('block');
    expect(screen.getByTestId('panel-import')).toHaveClass('hidden');

    // 2. Mobile Itinerary tab
    const mobileItineraryBtn = screen.getByTestId('mobile-tab-itinerary');
    fireEvent.click(mobileItineraryBtn);
    expect(screen.getByTestId('panel-itinerary')).toHaveClass('block');

    // 3. Mobile Map tab
    const mobileMapBtn = screen.getByTestId('mobile-tab-map');
    fireEvent.click(mobileMapBtn);
    expect(screen.getByTestId('panel-map')).toHaveClass('block');

    // 4. Mobile Import tab
    const mobileImportBtn = screen.getByTestId('mobile-tab-import');
    fireEvent.click(mobileImportBtn);
    expect(screen.getByTestId('panel-import')).toHaveClass('block');
  });

  it('handles empty collections gracefully across all tabs', () => {
    render(
      <Dashboard
        userEmail="test@example.com"
        initialPlaces={[]}
        initialItineraries={[]}
      />
    );

    // Switch to empty places tab
    fireEvent.click(screen.getByTestId('tab-places'));
    expect(screen.getByText('目前尚無收藏的景點')).toBeInTheDocument();

    // Click quick return button in empty state
    const goImportBtn = screen.getByRole('button', { name: /立即去匯入景點/i });
    fireEvent.click(goImportBtn);
    expect(screen.getByTestId('panel-import')).toHaveClass('block');

    // Switch to empty itinerary tab
    fireEvent.click(screen.getByTestId('tab-itinerary'));
    expect(screen.getByText('目前尚無旅遊行程')).toBeInTheDocument();

    // Switch to empty map tab
    fireEvent.click(screen.getByTestId('tab-map'));
    expect(screen.getByText('目前地圖上無標記地點')).toBeInTheDocument();
  });
});
