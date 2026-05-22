-- Fix #20: Add index on refresh_tokens.token_hash for fast lookup
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_hash ON refresh_tokens(token_hash);
