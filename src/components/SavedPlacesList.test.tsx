import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { expect, it, describe, vi, beforeEach } from 'vitest';
import SavedPlacesList from './SavedPlacesList';
import type { SavedPlaceRecord } from '@/app/actions';

const { mockDeleteSavedPlace } = vi.hoisted(() => {
  const mockDeleteSavedPlace = vi.fn();
  return { mockDeleteSavedPlace };
});

vi.mock('@/app/actions', () => ({
  deleteSavedPlace: mockDeleteSavedPlace,
}));

const mockPlaces: SavedPlaceRecord[] = [
  {
    id: 'place-1',
    user_id: 'user-123',
    place_name: '安平古堡',
    formatted_address: '台南市安平區國勝路82號',
    lat: 23.001,
    lng: 120.16,
    google_place_id: 'g-1',
    rating: 4.5,
    source_text: '台南好玩景點推薦：安平古堡拍照超美！',
    opening_hours: {
      weekday_text: ['星期一: 08:30 – 17:30', '星期二: 08:30 – 17:30'],
    },
    created_at: new Date().toISOString(),
  },
  {
    id: 'place-2',
    user_id: 'user-123',
    place_name: '阿堂鹹粥',
    formatted_address: '台南市中西區西門路一段728號',
    lat: 22.98,
    lng: 120.19,
    google_place_id: 'g-2',
    rating: 4.2,
    source_text: '台南必吃早餐',
    created_at: new Date().toISOString(),
  },
];

describe('SavedPlacesList User Interactions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders list of saved places with ratings and addresses', () => {
    render(<SavedPlacesList places={mockPlaces} />);
    expect(screen.getByText('安平古堡')).toBeInTheDocument();
    expect(screen.getByText('阿堂鹹粥')).toBeInTheDocument();
    expect(screen.getByText(/共收藏 2 個精彩地點/i)).toBeInTheDocument();
    expect(screen.getByText('⭐ 4.5')).toBeInTheDocument();
  });

  it('filters places based on search term in real time', () => {
    render(<SavedPlacesList places={mockPlaces} />);
    const searchInput = screen.getByPlaceholderText(/搜尋景點名稱/i);

    fireEvent.change(searchInput, { target: { value: '鹹粥' } });
    expect(screen.queryByText('安平古堡')).not.toBeInTheDocument();
    expect(screen.getByText('阿堂鹹粥')).toBeInTheDocument();
  });

  it('toggles opening hours accordion when clicked', () => {
    render(<SavedPlacesList places={mockPlaces} />);
    const hoursToggleBtn = screen.getByText(/營業時間/i);
    fireEvent.click(hoursToggleBtn);

    expect(screen.getByText('星期一: 08:30 – 17:30')).toBeInTheDocument();
  });

  it('calls onSelectPlaceForItinerary callback when clicking add to itinerary', () => {
    const onSelectPlace = vi.fn();
    render(<SavedPlacesList places={mockPlaces} onSelectPlaceForItinerary={onSelectPlace} />);

    const addButtons = screen.getAllByText(/\+ 加入行程/i);
    fireEvent.click(addButtons[0]);

    expect(onSelectPlace).toHaveBeenCalledWith(mockPlaces[0]);
  });

  it('confirms and calls deleteSavedPlace when delete icon is clicked', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mockDeleteSavedPlace.mockResolvedValueOnce({ success: true });
    const onPlacesChange = vi.fn();

    render(<SavedPlacesList places={mockPlaces} onPlacesChange={onPlacesChange} />);

    const deleteButtons = screen.getAllByTitle('刪除景點');
    fireEvent.click(deleteButtons[0]);

    await waitFor(() => {
      expect(mockDeleteSavedPlace).toHaveBeenCalledWith('place-1');
      expect(onPlacesChange).toHaveBeenCalled();
    });
  });

  it('renders empty state and calls onGoToImport when clicking import trigger', () => {
    const onGoToImport = vi.fn();
    render(<SavedPlacesList places={[]} onGoToImport={onGoToImport} />);

    expect(screen.getByText('目前尚無收藏的景點')).toBeInTheDocument();
    const importBtn = screen.getByRole('button', { name: /立即去匯入景點/i });
    fireEvent.click(importBtn);

    expect(onGoToImport).toHaveBeenCalledTimes(1);
  });
});
