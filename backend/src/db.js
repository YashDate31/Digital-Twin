import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(backendRoot, '..');
const dataDir = path.join(backendRoot, 'data');
const dbPath = path.join(dataDir, 'crowd_twin.db');

fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');

const schemaPath = path.join(repoRoot, 'docs', 'DB_SCHEMA.sql');
const fallbackSchema = `
CREATE TABLE IF NOT EXISTS venues (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  width_m REAL NOT NULL,
  height_m REAL NOT NULL,
  layout_json TEXT NOT NULL,
  homography_json TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS incidents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id VARCHAR(64) NOT NULL,
  zone_id VARCHAR(64) NOT NULL,
  severity VARCHAR(20) NOT NULL,
  peak_density REAL NOT NULL,
  panic_index REAL DEFAULT 0.0,
  recommended_action TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'OPEN',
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
  compressed_grid_json TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_replays_session_tick ON blackbox_snapshots (session_id, tick_sec);
`;

const schemaSql = fs.existsSync(schemaPath) ? fs.readFileSync(schemaPath, 'utf8') : fallbackSchema;
db.exec(schemaSql);

// Seed pune_fob_01 venue record if absent
function seedDefaultVenue() {
  const existing = db.prepare('SELECT id FROM venues WHERE id = ?').get('pune_fob_01');
  if (existing) return;

  const layoutFile = path.join(repoRoot, 'frontend', 'src', 'data', 'pune_fob.json');
  let layout = {
    id: 'pune_fob_01',
    name: 'Pune Railway Station — Foot-Overbridge #2',
    width_m: 40,
    height_m: 24,
  };
  if (fs.existsSync(layoutFile)) {
    layout = JSON.parse(fs.readFileSync(layoutFile, 'utf8'));
  }

  db.prepare(
    `INSERT OR IGNORE INTO venues (id, name, width_m, height_m, layout_json, homography_json)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    layout.id || 'pune_fob_01',
    layout.name || 'Pune Railway Station — Foot-Overbridge #2',
    layout.width_m || 40,
    layout.height_m || 24,
    JSON.stringify(layout),
    null
  );
}

seedDefaultVenue();

export function getDbPath() {
  return dbPath;
}

export function listVenues() {
  return db.prepare('SELECT id, name, width_m, height_m, layout_json, homography_json, created_at FROM venues').all();
}

export function createIncident({
  venue_id = 'pune_fob_01',
  zone_id = 'ZONE_EAST_EXIT',
  severity = 'CRITICAL',
  peak_density,
  panic_index = 0.0,
  recommended_action = 'OPEN_GATE_3_AND_HOLD_ENTRY_A',
}) {
  const info = db
    .prepare(
      `INSERT INTO incidents (venue_id, zone_id, severity, peak_density, panic_index, recommended_action, status)
       VALUES (?, ?, ?, ?, ?, ?, 'OPEN')`
    )
    .run(venue_id, zone_id, severity, peak_density, panic_index, recommended_action);

  return db.prepare('SELECT * FROM incidents WHERE id = ?').get(Number(info.lastInsertRowid));
}

export function listIncidents(limit = 30) {
  return db
    .prepare('SELECT * FROM incidents ORDER BY created_at DESC, id DESC LIMIT ?')
    .all(limit);
}

export function getLatestOpenIncident() {
  return db
    .prepare("SELECT * FROM incidents WHERE status = 'OPEN' ORDER BY id DESC LIMIT 1")
    .get();
}

export function acknowledgeIncident(incidentId, volunteerName = 'Field Volunteer') {
  if (incidentId) {
    db.prepare(
      `UPDATE incidents
       SET status = 'ACKNOWLEDGED',
           acknowledged_by = ?,
           resolved_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(volunteerName, incidentId);
    return db.prepare('SELECT * FROM incidents WHERE id = ?').get(incidentId);
  }

  const latest = getLatestOpenIncident();
  if (!latest) return null;
  db.prepare(
    `UPDATE incidents
     SET status = 'ACKNOWLEDGED',
         acknowledged_by = ?,
         resolved_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(volunteerName, latest.id);
  return db.prepare('SELECT * FROM incidents WHERE id = ?').get(latest.id);
}

export function saveReplaySnapshot({
  session_id,
  venue_id = 'pune_fob_01',
  tick_sec,
  agent_count,
  peak_density,
  panic_index = 0.0,
  compressed_grid_json,
}) {
  const serializedGrid =
    typeof compressed_grid_json === 'string'
      ? compressed_grid_json
      : JSON.stringify(compressed_grid_json);

  const info = db
    .prepare(
      `INSERT INTO blackbox_snapshots
       (session_id, venue_id, tick_sec, agent_count, peak_density, panic_index, compressed_grid_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(session_id, venue_id, tick_sec, agent_count, peak_density, panic_index, serializedGrid);

  return { id: Number(info.lastInsertRowid), session_id, tick_sec };
}

export function getReplaySnapshots(sessionId) {
  return db
    .prepare(
      `SELECT id, session_id, venue_id, tick_sec, agent_count, peak_density, panic_index, compressed_grid_json, created_at
       FROM blackbox_snapshots
       WHERE session_id = ?
       ORDER BY tick_sec ASC, id ASC`
    )
    .all(sessionId);
}

export function listReplaySessions(limit = 10) {
  return db
    .prepare(
      `SELECT session_id, venue_id, COUNT(*) as frames, MAX(peak_density) as max_density, MAX(created_at) as updated_at
       FROM blackbox_snapshots
       GROUP BY session_id, venue_id
       ORDER BY updated_at DESC
       LIMIT ?`
    )
    .all(limit);
}
