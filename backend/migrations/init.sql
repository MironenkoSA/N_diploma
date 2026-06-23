-- ============================================
-- AgroMarket Database Schema
-- ============================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================
-- ROLES & USERS
-- ============================================

CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO roles (name) VALUES ('guest'), ('user'), ('admin');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  avatar_url TEXT,
  role_id INTEGER NOT NULL DEFAULT 2 REFERENCES roles(id),
  is_active BOOLEAN DEFAULT TRUE,
  email_verified BOOLEAN DEFAULT FALSE,
  show_phone BOOLEAN DEFAULT TRUE,
  show_email BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role_id);

CREATE TABLE refresh_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);

-- ============================================
-- CATEGORIES
-- ============================================

CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(100) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  icon VARCHAR(100),
  sort_order INTEGER DEFAULT 0
);

INSERT INTO categories (slug, name, icon, sort_order) VALUES
  ('mini-tractors', 'Мини-тракторы', 'tractor', 1),
  ('motoblocks', 'Мотоблоки', 'engine', 2),
  ('mini-excavators', 'Компактные экскаваторы', 'excavator', 3),
  ('attachments', 'Навесное оборудование', 'tool', 4),
  ('other', 'Другое', 'other', 5);

-- ============================================
-- LISTINGS
-- ============================================

CREATE TABLE listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  title VARCHAR(500) NOT NULL,
  description TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL,
  location VARCHAR(255) NOT NULL,
  region VARCHAR(255),
  video_url TEXT,
  status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active','sold','archived','moderation')),
  views_count INTEGER DEFAULT 0,
  is_featured BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_listings_user ON listings(user_id);
CREATE INDEX idx_listings_category ON listings(category_id);
CREATE INDEX idx_listings_status ON listings(status);
CREATE INDEX idx_listings_price ON listings(price);
CREATE INDEX idx_listings_created ON listings(created_at DESC);
CREATE INDEX idx_listings_search ON listings USING gin(to_tsvector('russian', title || ' ' || description));

-- ============================================
-- LISTING SPECS (dealer-style)
-- ============================================

CREATE TABLE listing_specs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  brand VARCHAR(255),
  model VARCHAR(255),
  year INTEGER,
  engine_hours INTEGER,
  power_hp NUMERIC(6,1),
  weight_kg NUMERIC(8,1),
  fuel_type VARCHAR(100),
  transmission VARCHAR(100),
  drive_type VARCHAR(100),
  extra_specs JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_specs_listing_unique ON listing_specs(listing_id);
CREATE INDEX idx_specs_brand_model ON listing_specs(brand, model);

-- ============================================
-- LISTING IMAGES
-- ============================================

CREATE TABLE listing_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  filename VARCHAR(500),
  is_main BOOLEAN DEFAULT FALSE,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_images_listing ON listing_images(listing_id);

-- ============================================
-- CONDITION CHECKLIST
-- ============================================

CREATE TABLE condition_checklist (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  engine_condition VARCHAR(50) CHECK (engine_condition IN ('good','medium','bad','unknown')),
  hydraulics_condition VARCHAR(50) CHECK (hydraulics_condition IN ('good','medium','bad','unknown','na')),
  wear_level VARCHAR(50) CHECK (wear_level IN ('low','medium','high','unknown')),
  has_defects BOOLEAN DEFAULT FALSE,
  defects_description TEXT,
  has_service_history BOOLEAN DEFAULT FALSE,
  service_notes TEXT,
  tires_condition VARCHAR(50) CHECK (tires_condition IN ('good','medium','bad','unknown','na')),
  body_condition VARCHAR(50) CHECK (body_condition IN ('good','medium','bad','unknown')),
  electrics_condition VARCHAR(50) CHECK (electrics_condition IN ('good','medium','bad','unknown')),
  overall_score INTEGER GENERATED ALWAYS AS (
    CASE engine_condition WHEN 'good' THEN 3 WHEN 'medium' THEN 2 WHEN 'bad' THEN 1 ELSE 0 END +
    CASE wear_level WHEN 'low' THEN 3 WHEN 'medium' THEN 2 WHEN 'high' THEN 1 ELSE 0 END +
    CASE WHEN has_service_history THEN 2 ELSE 0 END +
    CASE WHEN NOT has_defects THEN 2 ELSE 0 END
  ) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_checklist_listing_unique ON condition_checklist(listing_id);

-- ============================================
-- PRICE HISTORY (for calculator)
-- ============================================

CREATE TABLE price_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  brand VARCHAR(255),
  model VARCHAR(255),
  price NUMERIC(12,2) NOT NULL,
  year INTEGER,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_price_history_brand_model ON price_history(brand, model);
CREATE INDEX idx_price_history_recorded ON price_history(recorded_at DESC);

-- ============================================
-- SUBSCRIPTIONS (email notifications)
-- ============================================

CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  category_id INTEGER REFERENCES categories(id),
  max_price NUMERIC(12,2),
  min_price NUMERIC(12,2),
  brand VARCHAR(255),
  region VARCHAR(255),
  is_active BOOLEAN DEFAULT TRUE,
  last_notified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_user ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_active ON subscriptions(is_active);

-- ============================================
-- FAVORITES
-- ============================================

CREATE TABLE favorites (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, listing_id)
);

CREATE INDEX idx_favorites_user ON favorites(user_id);

-- ============================================
-- EQUIPMENT ADVISOR RULES
-- ============================================

CREATE TABLE advisor_rules (
  id SERIAL PRIMARY KEY,
  task_type VARCHAR(100) NOT NULL,
  min_area_ha NUMERIC(8,2),
  max_area_ha NUMERIC(8,2),
  min_budget NUMERIC(12,2),
  max_budget NUMERIC(12,2),
  recommended_categories TEXT[],
  recommended_brands TEXT[],
  min_power_hp NUMERIC(6,1),
  max_power_hp NUMERIC(6,1),
  description TEXT,
  priority INTEGER DEFAULT 0
);

INSERT INTO advisor_rules (task_type, min_area_ha, max_area_ha, min_budget, max_budget, recommended_categories, recommended_brands, min_power_hp, max_power_hp, description, priority) VALUES
  ('garden', 0, 0.1, 0, 150000, ARRAY['motoblocks'], ARRAY['Нева', 'Крот', 'Caiman', 'Honda'], 3, 7, 'Для небольшого сада до 10 соток: мотоблок', 1),
  ('garden', 0.1, 0.5, 100000, 400000, ARRAY['motoblocks','mini-tractors'], ARRAY['Нева', 'Caiman', 'DW'], 6, 15, 'Для среднего участка: мощный мотоблок или мини-трактор', 2),
  ('farming', 0.5, 2, 200000, 800000, ARRAY['mini-tractors'], ARRAY['DW', 'Kubota', 'МТЗ', 'YTO'], 15, 30, 'Для небольшого хозяйства: мини-трактор', 3),
  ('farming', 2, 10, 500000, 2000000, ARRAY['mini-tractors'], ARRAY['Kubota', 'МТЗ', 'YTO', 'Lovol'], 25, 50, 'Для фермы до 10 га: мощный мини-трактор', 4),
  ('excavation', 0, 999, 300000, 2500000, ARRAY['mini-excavators'], ARRAY['Kubota', 'Komatsu', 'JCB', 'Case'], 10, 40, 'Для земляных работ: мини-экскаватор', 5),
  ('transport', 0, 999, 150000, 600000, ARRAY['mini-tractors','motoblocks'], ARRAY['ДТЗ', 'DW', 'Нева'], 10, 25, 'Для перевозки грузов на участке: мотоблок с прицепом или мини-трактор', 6);

-- ============================================
-- UPDATE TIMESTAMP FUNCTION
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER update_listings_updated_at BEFORE UPDATE ON listings FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER update_listing_specs_updated_at BEFORE UPDATE ON listing_specs FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER update_condition_checklist_updated_at BEFORE UPDATE ON condition_checklist FOR EACH ROW EXECUTE PROCEDURE update_updated_at();

-- ============================================
-- SEED ADMIN USER (password: Admin123!)
-- ============================================

INSERT INTO users (id, email, password_hash, name, role_id, is_active, email_verified) VALUES
  (uuid_generate_v4(), 'admin@agromarket.local', '$2a$12$O8CHiECzYklUXLe9TvBoi.DhsyCxrkSuxbLKQiqa5e3fTvelAHPbC', 'Администратор', 3, TRUE, TRUE);

-- ============================================
-- SELLER CONTACT VISIBILITY SETTINGS
-- ============================================
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS show_phone BOOLEAN DEFAULT TRUE;
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS show_email BOOLEAN DEFAULT FALSE;
-- (Applied in schema below for fresh installs)

-- ============================================
-- TRANSACTIONS (purchase history)
-- ============================================
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE SET NULL,
  buyer_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount     NUMERIC(12,2) NOT NULL,
  status     VARCHAR(50) DEFAULT 'completed'
    CHECK (status IN ('pending','completed','cancelled')),
  note       TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_transactions_buyer  ON transactions(buyer_id);
CREATE INDEX idx_transactions_seller ON transactions(seller_id);

-- ============================================
-- SELLER RATINGS
-- ============================================
CREATE TABLE IF NOT EXISTS seller_ratings (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  seller_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id  UUID REFERENCES listings(id) ON DELETE SET NULL,
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (reviewer_id, listing_id)  -- one review per listing per reviewer
);
CREATE INDEX idx_ratings_seller ON seller_ratings(seller_id);
