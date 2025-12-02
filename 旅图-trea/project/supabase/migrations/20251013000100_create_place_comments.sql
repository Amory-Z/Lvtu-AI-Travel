-- Create place_comments table for place detail comments
CREATE TABLE IF NOT EXISTS place_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  trip_id uuid REFERENCES trips(id) ON DELETE CASCADE,
  place_name text NOT NULL,
  city text,
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE place_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view place comments"
  ON place_comments FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Authenticated users can create place comments"
  ON place_comments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own place comments"
  ON place_comments FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_place_comments_place ON place_comments(place_name, city);
CREATE INDEX IF NOT EXISTS idx_place_comments_trip ON place_comments(trip_id);