import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import {
  acknowledgeIncident,
  createIncident,
  getDbPath,
  getLatestOpenIncident,
  getReplaySnapshots,
  listIncidents,
  listReplaySessions,
  listVenues,
  saveReplaySnapshot,
} from './db.js';
import { sendExternalAlert } from './services/alerts.js';

const PORT = Number(process.env.PORT || 4000);
const FRONTEND_PORT = Number(process.env.FRONTEND_PORT || 5173);

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

function getLocalLanIp() {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    const lowerName = name.toLowerCase();
    // Deprioritize virtual adapters (WSL, Hyper-V, VirtualBox, VMware, Loopback)
    const isVirtual =
      lowerName.includes('vethernet') ||
      lowerName.includes('wsl') ||
      lowerName.includes('virtual') ||
      lowerName.includes('vmware') ||
      lowerName.includes('vbox') ||
      lowerName.includes('docker');

    for (const addr of list) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      const isPrivate =
        addr.address.startsWith('192.168.') ||
        addr.address.startsWith('10.') ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(addr.address);
      const score = (isVirtual ? 0 : 10) + (isPrivate ? 5 : 1) + (addr.address.startsWith('192.168.') ? 2 : 0);
      candidates.push({ address: addr.address, name, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address || '127.0.0.1';
}

// Track WebSocket clients
const clients = new Set();

function broadcastWs(payload) {
  const raw = JSON.stringify(payload);
  for (const client of clients) {
    if (client.ws.readyState === 1) {
      client.ws.send(raw);
    }
  }
}

function buildDispatchAlert(incident) {
  return {
    type: 'DISPATCH_ALERT',
    incident_id: incident.id,
    zone_id: incident.zone_id,
    title: `CRUSH RISK: ${Number(incident.peak_density).toFixed(2)} p/m²`,
    instruction: 'OPEN STANDBY GATE 3 IMMEDIATELY',
    priority: incident.severity || 'CRITICAL',
    recommended_action: incident.recommended_action,
    timestamp: Date.now(),
  };
}

// REST Endpoints
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ops-backend',
    db: 'connected',
    dbPath: getDbPath(),
    connectedClients: clients.size,
  });
});

app.get('/api/network-info', (_req, res) => {
  const lanIp = getLocalLanIp();
  res.json({
    lanIp,
    port: FRONTEND_PORT,
    volunteerBaseUrl: `http://${lanIp}:${FRONTEND_PORT}/volunteer`,
    defaultZoneUrl: `http://${lanIp}:${FRONTEND_PORT}/volunteer/ZONE_EAST_EXIT`,
  });
});

app.get('/api/venues', (_req, res) => {
  res.json({ venues: listVenues() });
});

app.get('/api/incidents', (req, res) => {
  const limit = Math.min(100, Number(req.query.limit || 30));
  res.json({ incidents: listIncidents(limit) });
});

app.post('/api/incidents', async (req, res) => {
  try {
    const {
      venue_id = 'pune_fob_01',
      zone_id = 'ZONE_EAST_EXIT',
      severity = 'CRITICAL',
      peak_density,
      panic_index = 0.0,
      recommended_action = 'OPEN_GATE_3_AND_HOLD_ENTRY_A',
    } = req.body || {};

    if (typeof peak_density !== 'number' || Number.isNaN(peak_density)) {
      return res.status(400).json({ error: 'peak_density (number) is required' });
    }

    const incident = createIncident({
      venue_id,
      zone_id,
      severity,
      peak_density,
      panic_index,
      recommended_action,
    });

    const dispatchAlert = buildDispatchAlert(incident);
    broadcastWs(dispatchAlert);

    // Non-blocking external webhook attempt (silently falls back to offline toast)
    const externalAlert = await sendExternalAlert(incident);

    return res.status(201).json({
      incident,
      dispatchAlert,
      externalAlert,
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to log incident' });
  }
});

app.post('/api/replays/snapshot', (req, res) => {
  try {
    const {
      session_id,
      venue_id = 'pune_fob_01',
      tick_sec,
      agent_count = 0,
      peak_density = 0,
      panic_index = 0,
      compressed_grid_json,
    } = req.body || {};

    if (!session_id || typeof tick_sec !== 'number' || !compressed_grid_json) {
      return res.status(400).json({
        error: 'session_id, tick_sec (number), and compressed_grid_json are required',
      });
    }

    const saved = saveReplaySnapshot({
      session_id,
      venue_id,
      tick_sec,
      agent_count,
      peak_density,
      panic_index,
      compressed_grid_json,
    });
    return res.status(201).json(saved);
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to save snapshot' });
  }
});

app.get('/api/replays', (_req, res) => {
  res.json({ sessions: listReplaySessions(15) });
});

app.get('/api/replays/:sessionId', (req, res) => {
  const snapshots = getReplaySnapshots(req.params.sessionId);
  res.json({
    session_id: req.params.sessionId,
    count: snapshots.length,
    snapshots,
  });
});

// Serve built frontend SPA when deployed as unified Cloud Run container
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const candidateDistDirs = [
  path.resolve(__dirname, '..', 'public'),
  path.resolve(__dirname, '..', '..', 'frontend', 'dist'),
];
const staticDir = candidateDistDirs.find((dir) => fs.existsSync(path.join(dir, 'index.html')));
if (staticDir) {
  app.use(express.static(staticDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    return res.sendFile(path.join(staticDir, 'index.html'));
  });
}

// HTTP + WebSocket Hub on /ws/volunteers
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws/volunteers' });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/ws/volunteers', `http://${req.headers.host || 'localhost'}`);
  const zone = url.searchParams.get('zone') || 'ZONE_EAST_EXIT';
  const role = url.searchParams.get('role') || 'volunteer';

  const clientInfo = { ws, zone, role };
  clients.add(clientInfo);

  // Send welcome + any currently OPEN incident so late-joining phones see active alert
  ws.send(
    JSON.stringify({
      type: 'CONNECTED',
      role,
      zone,
      timestamp: Date.now(),
    })
  );

  if (role !== 'command_center') {
    const activeIncident = getLatestOpenIncident();
    if (activeIncident) {
      ws.send(JSON.stringify(buildDispatchAlert(activeIncident)));
    }
  }

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'VOLUNTEER_ACK') {
        const updated = acknowledgeIncident(msg.incident_id, msg.volunteer_name || 'Zone Guard');
        const ackBroadcast = {
          type: 'VOLUNTEER_ACK',
          incident_id: updated?.id || msg.incident_id || null,
          volunteer_name: msg.volunteer_name || 'Zone Guard',
          action_taken: msg.action_taken || 'GATE_3_OPENED',
          zone_id: updated?.zone_id || zone,
          status: updated?.status || 'ACKNOWLEDGED',
          timestamp: msg.timestamp || Date.now(),
        };
        broadcastWs(ackBroadcast);
      }
    } catch {
      // Ignore malformed JSON frames
    }
  });

  ws.on('close', () => {
    clients.delete(clientInfo);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`CrowdTwin Ops Backend listening on http://localhost:${PORT} (LAN: ${getLocalLanIp()})`);
});
