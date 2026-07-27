import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it, describe } from 'vitest';
import ItineraryMap from './ItineraryMap';

// Mock the Google Maps components or just test the UI overlay rendering for MVP
describe('ItineraryMap Component', () => {
  it('renders map container and mock markers', () => {
    // We would pass dummy saved_places props here
    const mockPlaces = [
      { id: '1', place_name: '安平古堡', lat: 23.0, lng: 120.0 }
    ];
    
    render(<ItineraryMap savedPlaces={mockPlaces} />);
    
    // Check if the component renders the name somewhere (e.g. in a list or marker overlay)
    expect(screen.getByText(/安平古堡/i)).toBeInTheDocument();
  });

  it('shows an add to itinerary dropdown when a place is clicked', () => {
    const mockPlaces = [
      { id: '1', place_name: '阿堂鹹粥', lat: 23.0, lng: 120.0 }
    ];
    
    render(<ItineraryMap savedPlaces={mockPlaces} />);
    
    // Simulate clicking the marker/place name
    fireEvent.click(screen.getByText(/阿堂鹹粥/i));
    
    // Expect the action button/dropdown to appear
    expect(screen.getByRole('button', { name: /加入行程/i })).toBeInTheDocument();
  });
});
