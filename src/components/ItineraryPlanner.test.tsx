import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { expect, it, describe, vi, beforeEach } from 'vitest';
import ItineraryPlanner from './ItineraryPlanner';
import type { SavedPlaceRecord, ItineraryRecord } from '@/app/actions';

const {
  mockCreateItinerary,
  mockAddPlaceToItinerary,
  mockRemovePlaceFromItinerary,
  mockDeleteItinerary,
  mockGetItineraries,
} = vi.hoisted(() => {
  const mockCreateItinerary = vi.fn();
  const mockAddPlaceToItinerary = vi.fn();
  const mockRemovePlaceFromItinerary = vi.fn();
  const mockDeleteItinerary = vi.fn();
  const mockGetItineraries = vi.fn();
  return {
    mockCreateItinerary,
    mockAddPlaceToItinerary,
    mockRemovePlaceFromItinerary,
    mockDeleteItinerary,
    mockGetItineraries,
  };
});

vi.mock('@/app/actions', () => ({
  createItinerary: mockCreateItinerary,
  addPlaceToItinerary: mockAddPlaceToItinerary,
  removePlaceFromItinerary: mockRemovePlaceFromItinerary,
  deleteItinerary: mockDeleteItinerary,
  getItineraries: mockGetItineraries,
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
    created_at: '2026-01-01T00:00:00.000Z',
  },
];

const mockItineraries: ItineraryRecord[] = [
  {
    id: 'it-1',
    user_id: 'user-123',
    title: '台南文化三日遊',
    start_date: '2026-10-01',
    end_date: '2026-10-03',
    created_at: new Date().toISOString(),
    items: [
      {
        id: 'item-1',
        itinerary_id: 'it-1',
        saved_place_id: 'place-1',
        day_number: 1,
        order_index: 0,
        place: mockPlaces[0],
      },
    ],
  },
];

describe('ItineraryPlanner User Interactions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders empty state when there are no itineraries', () => {
    render(<ItineraryPlanner savedPlaces={mockPlaces} initialItineraries={[]} />);
    expect(screen.getByText('目前尚無旅遊行程')).toBeInTheDocument();
    expect(screen.getByText(/立即建立第一個行程/i)).toBeInTheDocument();
  });

  it('opens creation form and creates a new itinerary', async () => {
    mockCreateItinerary.mockResolvedValueOnce({ success: true });
    mockGetItineraries.mockResolvedValueOnce(mockItineraries);

    render(<ItineraryPlanner savedPlaces={mockPlaces} initialItineraries={[]} />);

    const createBtn = screen.getByText(/立即建立第一個行程/i);
    fireEvent.click(createBtn);

    expect(screen.getByText('建立新旅遊行程')).toBeInTheDocument();

    const titleInput = screen.getByPlaceholderText(/例如：台南美食文化三日遊/i);
    fireEvent.change(titleInput, { target: { value: '台南文化三日遊' } });

    const submitBtn = screen.getByText('確認建立');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockCreateItinerary).toHaveBeenCalledWith(
        '台南文化三日遊',
        expect.any(String),
        expect.any(String)
      );
    });
  });

  it('renders existing itinerary with day tabs and timeline item', () => {
    render(<ItineraryPlanner savedPlaces={mockPlaces} initialItineraries={mockItineraries} />);

    expect(screen.getByText('台南文化三日遊')).toBeInTheDocument();
    expect(screen.getAllByText(/第 1 天/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/第 2 天/i)).toBeInTheDocument();
    expect(screen.getByText(/第 3 天/i)).toBeInTheDocument();
    expect(screen.getByText('安平古堡')).toBeInTheDocument();
  });

  it('opens add place modal and adds a place to the active day', async () => {
    mockAddPlaceToItinerary.mockResolvedValueOnce({ success: true });
    mockGetItineraries.mockResolvedValueOnce(mockItineraries);

    render(<ItineraryPlanner savedPlaces={mockPlaces} initialItineraries={mockItineraries} />);

    const addPlaceBtn = screen.getByText(/加入景點到第 1 天/i);
    fireEvent.click(addPlaceBtn);

    expect(screen.getByText(/從收藏庫選取景點加入/i)).toBeInTheDocument();

    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'place-1' } });

    const confirmBtn = screen.getByText('確認加入');
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockAddPlaceToItinerary).toHaveBeenCalledWith('it-1', 'place-1', 1);
    });
  });

  it('removes a place from the day timeline', async () => {
    mockRemovePlaceFromItinerary.mockResolvedValueOnce({ success: true });
    mockGetItineraries.mockResolvedValueOnce([]);

    render(<ItineraryPlanner savedPlaces={mockPlaces} initialItineraries={mockItineraries} />);

    const removeBtn = screen.getByTitle('從行程移除');
    fireEvent.click(removeBtn);

    await waitFor(() => {
      expect(mockRemovePlaceFromItinerary).toHaveBeenCalledWith('item-1');
    });
  });
});
