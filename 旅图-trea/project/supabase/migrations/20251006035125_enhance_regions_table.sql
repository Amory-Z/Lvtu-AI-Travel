/*
  # 增强地区表字段

  ## 修改内容
    - 为 regions 表添加新字段：
      - `province` (text) - 省份
      - `city` (text) - 城市
      - `rating` (numeric) - 评分
      - `attractions` (jsonb) - 景点列表
      - `updated_at` (timestamptz) - 更新时间
    
    - 添加索引提升查询性能
    - 创建更新触发器

  ## 安全性
    - 保持现有 RLS 策略不变
*/

-- 添加缺失的列
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'regions' AND column_name = 'province'
  ) THEN
    ALTER TABLE regions ADD COLUMN province text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'regions' AND column_name = 'city'
  ) THEN
    ALTER TABLE regions ADD COLUMN city text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'regions' AND column_name = 'rating'
  ) THEN
    ALTER TABLE regions ADD COLUMN rating numeric DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'regions' AND column_name = 'attractions'
  ) THEN
    ALTER TABLE regions ADD COLUMN attractions jsonb DEFAULT '[]';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'regions' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE regions ADD COLUMN updated_at timestamptz DEFAULT now();
  END IF;
END $$;

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_regions_province ON regions(province);
CREATE INDEX IF NOT EXISTS idx_regions_city ON regions(city);
CREATE INDEX IF NOT EXISTS idx_regions_featured ON regions(featured);

-- 创建或替换更新触发器函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为 regions 表添加触发器
DROP TRIGGER IF EXISTS update_regions_updated_at ON regions;
CREATE TRIGGER update_regions_updated_at
  BEFORE UPDATE ON regions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();