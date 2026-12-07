-- 1. Create tables
CREATE TABLE IF NOT EXISTS saved_places (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  source_url TEXT,
  source_text TEXT,
  place_name TEXT NOT NULL,
  formatted_address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  google_place_id TEXT NOT NULL,
  rating DOUBLE PRECISION,
  opening_hours JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT unique_user_place UNIQUE (user_id, google_place_id)
);

CREATE TABLE IF NOT EXISTS itineraries (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  title TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS itinerary_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  itinerary_id UUID REFERENCES itineraries(id) ON DELETE CASCADE NOT NULL,
  saved_place_id UUID REFERENCES saved_places(id) ON DELETE CASCADE NOT NULL,
  day_number INTEGER NOT NULL,
  order_index INTEGER NOT NULL
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE saved_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE itineraries ENABLE ROW LEVEL SECURITY;
ALTER TABLE itinerary_items ENABLE ROW LEVEL SECURITY;

-- 3. Create RLS Policies (Users can only see and edit their own data)
CREATE POLICY "Users can manage their own saved_places" 
ON saved_places FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own itineraries" 
ON itineraries FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own itinerary_items" 
ON itinerary_items FOR ALL USING (
  itinerary_id IN (SELECT id FROM itineraries WHERE user_id = auth.uid())
);

-- 4. Indexes for performance
CREATE INDEX IF NOT EXISTS idx_saved_places_user_id ON saved_places(user_id);
CREATE INDEX IF NOT EXISTS idx_itineraries_user_id ON itineraries(user_id);
CREATE INDEX IF NOT EXISTS idx_itinerary_items_itinerary_id ON itinerary_items(itinerary_id);
