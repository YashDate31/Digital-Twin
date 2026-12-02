-- SQLite-compatible schema for Crowd-Twin DIPEX 2027

CREATE TABLE IF NOT EXISTS venues (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  width_m REAL NOT NULL,
  height_m REAL NOT NULL,
  layout_json TEXT NOT NULL,      -- Walls, entry spawners, gates, named zones
  homography_json TEXT,           -- 3x3 matrix + 4 src/dst calibration points
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS incidents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id VARCHAR(64) NOT NULL,
  zone_id VARCHAR(64) NOT NULL,
  severity VARCHAR(20) NOT NULL,  -- WARNING, CRITICAL, PANIC
  peak_density REAL NOT NULL,
  panic_index REAL DEFAULT 0.0,
  recommended_action TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'OPEN', -- OPEN, ACKNOWLEDGED, RESOLVED
  acknowledged_by VARCHAR(80),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME
);

CREATE TABLE IF NOT EXISTS blackbox_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id VARCHAR(64) NOT NULL,
  venue_id VARCHAR(64) NOT NULL,
  tick_sec INTEGER NOT NULL,
  agent_count INTEGER NOT NULL,
  peak_density REAL NOT NULL,
  panic_index REAL NOT NULL,
  compressed_grid_json TEXT NOT NULL, -- Downsampled density cells + gate states
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_replays_session_tick
  ON blackbox_snapshots (session_id, tick_sec);
