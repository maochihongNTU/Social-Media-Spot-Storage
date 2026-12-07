import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it, describe } from 'vitest';
import ItineraryMap from './ItineraryMap';

describe('ItineraryMap Component', () => {
  it('renders map container and mock markers', () => {
    const mockPlaces = [
      { id: '1', place_name: '安平古堡', lat: 23.0, lng: 120.0 }
    ];
    
    render(<ItineraryMap savedPlaces={mockPlaces} />);
    
    expect(screen.getByTestId('map-container')).toBeInTheDocument();
    expect(screen.getAllByText(/安平古堡/i).length).toBeGreaterThan(0);
  });

  it('shows an add to itinerary button when a place is selected', () => {
    const mockPlaces = [
      { id: '1', place_name: '阿堂鹹粥', lat: 23.0, lng: 120.0 }
    ];
    
    render(<ItineraryMap savedPlaces={mockPlaces} />);
    
    const placeItems = screen.getAllByText(/阿堂鹹粥/i);
    fireEvent.click(placeItems[0]);
    
    expect(screen.getByRole('button', { name: /加入行程/i })).toBeInTheDocument();
  });
});
