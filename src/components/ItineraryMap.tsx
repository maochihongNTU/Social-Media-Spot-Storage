'use client';
import React, { useState } from 'react';

interface Place {
  id: string;
  place_name: string;
  lat: number;
  lng: number;
}

export default function ItineraryMap({ savedPlaces = [] }: { savedPlaces?: Place[] }) {
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);

  return (
    <div>
      <div data-testid="map-container">
        {/* Dummy Map Representation */}
        {savedPlaces.map(place => (
          <div 
            key={place.id} 
            onClick={() => setSelectedPlace(place)}
            className="cursor-pointer text-blue-600 underline"
          >
            {place.place_name}
          </div>
        ))}
      </div>
      
      {selectedPlace && (
        <div className="p-4 border rounded mt-4">
          <h3>{selectedPlace.place_name}</h3>
          <button className="bg-green-500 text-white p-2 rounded mt-2">
            加入行程
          </button>
        </div>
      )}
    </div>
  );
}
