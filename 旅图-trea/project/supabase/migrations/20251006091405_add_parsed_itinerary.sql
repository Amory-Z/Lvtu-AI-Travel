/*
  # Add Parsed Itinerary Fields

  1. New Columns
    - `parsed_itinerary` (jsonb) - Stores structured itinerary data
      - Contains destinations array with city, dates, description, highlights
      - Contains schedule array with daily activities
    - `itinerary_generated_at` (timestamptz) - Timestamp when itinerary was generated
    - `raw_itinerary_text` (text) - Raw AI response for reference

  2. Purpose
    - Save parsed and structured trip data from AI responses
    - Enable direct display without re-parsing
    - Allow trips to be viewed in "My Trips" without regeneration
    - Preserve original AI output for future reference

  3. Security
    - No RLS changes needed as trips table already has RLS enabled
    - Users can only access their own trip data
*/

DO $$
BEGIN
  -- Add parsed_itinerary column to store structured data
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trips' AND column_name = 'parsed_itinerary'
  ) THEN
    ALTER TABLE trips ADD COLUMN parsed_itinerary jsonb DEFAULT NULL;
    COMMENT ON COLUMN trips.parsed_itinerary IS 'Structured itinerary data: {destinations: [], schedule: []}';
  END IF;

  -- Add timestamp for when itinerary was generated
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trips' AND column_name = 'itinerary_generated_at'
  ) THEN
    ALTER TABLE trips ADD COLUMN itinerary_generated_at timestamptz DEFAULT NULL;
    COMMENT ON COLUMN trips.itinerary_generated_at IS 'When the AI generated the complete itinerary';
  END IF;

  -- Add raw text field to preserve original AI output
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trips' AND column_name = 'raw_itinerary_text'
  ) THEN
    ALTER TABLE trips ADD COLUMN raw_itinerary_text text DEFAULT NULL;
    COMMENT ON COLUMN trips.raw_itinerary_text IS 'Original AI response text for reference';
  END IF;
END $$;
