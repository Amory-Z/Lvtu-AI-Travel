-- 添加匿名行程支持
ALTER TABLE trips
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN is_anonymous boolean DEFAULT false;

-- 删除旧的 RLS 策略
DROP POLICY IF EXISTS "Users can view own trips" ON trips;
DROP POLICY IF EXISTS "Users can insert own trips" ON trips;
DROP POLICY IF EXISTS "Users can update own trips" ON trips;
DROP POLICY IF EXISTS "Users can delete own trips" ON trips;

-- 创建新的 RLS 策略
CREATE POLICY "Users can view own trips"
  ON trips FOR SELECT
  USING (
    (auth.uid() = user_id) OR
    (is_anonymous = true AND user_id IS NULL)
  );

CREATE POLICY "Anyone can insert trips"
  ON trips FOR INSERT
  TO public
  WITH CHECK (
    (auth.uid() IS NULL AND is_anonymous = true) OR
    (auth.uid() = user_id AND is_anonymous = false)
  );

CREATE POLICY "Users can update own trips"
  ON trips FOR UPDATE
  USING (
    (auth.uid() = user_id) OR
    (is_anonymous = true AND user_id IS NULL)
  )
  WITH CHECK (
    (auth.uid() = user_id) OR
    (is_anonymous = true AND user_id IS NULL)
  );

CREATE POLICY "Users can delete own trips"
  ON trips FOR DELETE
  USING (
    (auth.uid() = user_id) OR
    (is_anonymous = true AND user_id IS NULL)
  );

-- 添加索引
CREATE INDEX IF NOT EXISTS idx_trips_is_anonymous ON trips(is_anonymous) WHERE is_anonymous = true;