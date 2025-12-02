/*
  # Add Planning Fields to Trips Table

  1. Changes
    - Add `planning_conversation_id` (text) to store Coze conversation ID
    - Add `planning_messages` (jsonb) to store chat history during planning
    - Add `planning_stage` (text) to track the current planning stage
      - Stages: 'initial', 'route_selection', 'detail_planning', 'completed'
  
  2. Purpose
    - Support multi-step AI-assisted trip planning workflow
    - Maintain conversation context across user sessions
    - Track progress through the planning stages
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trips' AND column_name = 'planning_conversation_id'
  ) THEN
    ALTER TABLE trips ADD COLUMN planning_conversation_id text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trips' AND column_name = 'planning_messages'
  ) THEN
    ALTER TABLE trips ADD COLUMN planning_messages jsonb DEFAULT '[]'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trips' AND column_name = 'planning_stage'
  ) THEN
    ALTER TABLE trips ADD COLUMN planning_stage text DEFAULT 'initial';
  END IF;
END $$;