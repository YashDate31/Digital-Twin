// Social-Force Multi-Agent Physics Engine (Web Worker)
// Uses 2m x 2m Spatial Hash Grid for O(N) neighbor queries and typed arrays (zero GC churn).

const MAX_AGENTS = 2000;
const CELL_SIZE = 2; // 2m x 2m cells (4 m^2 area)
const CELL_AREA = CELL_SIZE * CELL_SIZE;

// Typed array state
const active = new Uint8Array(MAX_AGENTS);
const posX = new Float32Array(MAX_AGENTS);
const posY = new Float32Array(MAX_AGENTS);
const velX = new Float32Array(MAX_AGENTS);
const velY = new Float32Array(MAX_AGENTS);
const desiredSpeed = new Float32Array(MAX_AGENTS);
const radius = new Float32Array(MAX_AGENTS);
const laneY = new Float32Array(MAX_AGENTS);
const stage = new Uint8Array(MAX_AGENTS); // 0: West->Bridge, 1: Bridge->East, 2: East->Gate
const targetGate = new Uint8Array(MAX_AGENTS); // 0: GATE_1, 1: GATE_2, 2: GATE_3
const diverted = new Uint8Array(MAX_AGENTS);
const gateOffset = new Float32Array(MAX_AGENTS); // [-0.5..0.5] spread across gate opening
const agentColorSpeed = new Float32Array(MAX_AGENTS);

// Spatial Hash Grid buffers (allocated once when venue loads)
let gridCols = 20;
let gridRows = 12;
let numCells = 240;
let cellHead = new Int32Array(numCells);
const nextInCell = new Int32Array(MAX_AGENTS);
let cellCounts = new Int32Array(numCells);
let densityGrid = new Float32Array(numCells);

// Venue geometry
let venue = null;
let walls = [];
let gates = [];
let spawners = [];
let bridgeBounds = { westX: 14, eastX: 28, minY: 6, maxY: 18 };

// Simulation controls
let inflowRate = 8.0; // agents/sec base
let trainSurge = false;
let heavyRain = false;
let autoReroute = false;
let running = true;
let spawnAccumulator = 0;
let activeCount = 0;

// Predictive TTC (10-second exponentially weighted slope sampled every 250ms = 40 samples)
const SLOPE_WINDOW = 40;
const densityHistory = new Float32Array(SLOPE_WINDOW);
let historyIdx = 0;
let historyFilled = 0;
let slopeAccumTime = 0;
let lastPeakDensity = 0;
let smoothedPeakDensity = 0;
let lastAvgSpeed = 1.3;
let autoRerouteTriggered = false;
let autoRerouteCooldown = 0;

// Deterministic fast PRNG for smooth variability
let rngState = 133742;
function rand() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

function initVenue(v) {
  venue = v;
  gridCols = Math.ceil(v.width_m / CELL_SIZE);
  gridRows = Math.ceil(v.height_m / CELL_SIZE);
  numCells = gridCols * gridRows;
  cellHead = new Int32Array(numCells);
  cellCounts = new Int32Array(numCells);
  densityGrid = new Float32Array(numCells);

  walls = v.walls.map((w) => ({
    ...w,
    minX: Math.min(w.x1, w.x2) - 1.25,
    maxX: Math.max(w.x1, w.x2) + 1.25,
    minY: Math.min(w.y1, w.y2) - 1.25,
    maxY: Math.max(w.y1, w.y2) + 1.25,
  }));
  gates = v.gates.map((g) => ({ ...g }));
  spawners = v.spawners.map((s) => ({ ...s }));
  if (v.bridgeBounds) bridgeBounds = { ...v.bridgeBounds };

  resetSimulation(180);
}

function findFreeSlot() {
  for (let i = 0; i < MAX_AGENTS; i++) {
    if (active[i] === 0) return i;
  }
  return -1;
}

function pickInitialGate() {
  // Prefer open main exits; if GATE_1 & GATE_2 both open, 55% GATE_1, 45% GATE_2
  const g1Open = gates[0]?.open;
  const g2Open = gates[1]?.open;
  const g3Open = gates[2]?.open;

  if (autoReroute && g3Open && lastPeakDensity > 3.0) {
    if (rand() < 0.65) return 2;
  }

  // Realistic crowd habit: even if GATE_1 was just closed, people initially head toward usual main exits
  // unless GATE_3 is open and rerouting is active
  if (!g1Open && g2Open && g3Open && autoReroute) {
    return rand() < 0.65 ? 2 : 1;
  }
  if (g1Open && g2Open && g3Open) {
    const r = rand();
    if (r < 0.4) return 0;
    if (r < 0.75) return 1;
    return 2;
  }
  return rand() < 0.62 ? 0 : 1;
}

function spawnAgent(initialX = null, initialStage = 0) {
  const idx = findFreeSlot();
  if (idx === -1 || spawners.length === 0) return false;

  const sp = spawners[rand() < spawners[0].weight ? 0 : 1] || spawners[0];
  let x = sp.x + (rand() - 0.5) * sp.width;
  let y = sp.y + (rand() - 0.5) * sp.height;

  if (initialX !== null) {
    x = initialX;
    if (initialStage === 1) {
      y = bridgeBounds.minY + 1.5 + rand() * (bridgeBounds.maxY - bridgeBounds.minY - 3.0);
    } else if (initialStage === 2) {
      y = 4.0 + rand() * 16.0;
    }
  }

  active[idx] = 1;
  posX[idx] = x;
  posY[idx] = y;
  velX[idx] = 0.6 + rand() * 0.4;
  velY[idx] = (rand() - 0.5) * 0.2;
  desiredSpeed[idx] = 1.2 + rand() * 0.3; // ~1.35 m/s nominal
  radius[idx] = 0.22 + rand() * 0.04;
  laneY[idx] = bridgeBounds.minY + 1.4 + rand() * (bridgeBounds.maxY - bridgeBounds.minY - 2.8);
  stage[idx] = initialStage;
  targetGate[idx] = pickInitialGate();
  diverted[idx] = 0;
  gateOffset[idx] = rand() - 0.5;
  activeCount++;
  return true;
}

function resetSimulation(seedCount = 180) {
  active.fill(0);
  densityHistory.fill(0);
  historyIdx = 0;
  historyFilled = 0;
  slopeAccumTime = 0;
  lastPeakDensity = 0;
  smoothedPeakDensity = 0;
  lastAvgSpeed = 1.3;
  spawnAccumulator = 0;
  activeCount = 0;
  autoRerouteTriggered = false;
  autoRerouteCooldown = 0;

  // Restore default gate open states from venue definition
  if (venue) {
    gates = venue.gates.map((g) => ({ ...g }));
    for (let i = 0; i < seedCount; i++) {
      const r = rand();
      if (r < 0.4) spawnAgent(3 + rand() * 10, 0);
      else if (r < 0.8) spawnAgent(14.5 + rand() * 12.5, 1);
      else spawnAgent(28.5 + rand() * 8.0, 2);
    }
  }
  emitGateState();
}

function emitGateState() {
  self.postMessage({
    type: 'GATE_SYNC',
    gates: gates.map((g) => ({ id: g.id, open: g.open })),
  });
}

function emitEvent(level, message) {
  self.postMessage({
    type: 'EVENT',
    level,
    message,
    timestamp: Date.now(),
  });
}

// Closest point on segment (x1,y1)-(x2,y2) to (px,py)
function closestPointOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return [x1, y1];
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return [x1 + t * dx, y1 + t * dy];
}

function buildSpatialHash() {
  cellHead.fill(-1);
  cellCounts.fill(0);

  for (let i = 0; i < MAX_AGENTS; i++) {
    if (active[i] === 0) continue;
    let cx = Math.floor(posX[i] / CELL_SIZE);
    let cy = Math.floor(posY[i] / CELL_SIZE);
    if (cx < 0) cx = 0;
    else if (cx >= gridCols) cx = gridCols - 1;
    if (cy < 0) cy = 0;
    else if (cy >= gridRows) cy = gridRows - 1;

    const c = cy * gridCols + cx;
    nextInCell[i] = cellHead[c];
    cellHead[c] = i;
    cellCounts[c]++;
  }

  let peak = 0;
  for (let c = 0; c < numCells; c++) {
    const d = cellCounts[c] / CELL_AREA;
    densityGrid[c] = d;
    if (d > peak) peak = d;
  }
  lastPeakDensity = peak;
}

function stepPhysics(dt) {
  const speedScale = heavyRain ? 0.63 : 1.0; // ~0.85 m/s in heavy rain
  const tau = 0.4;
  const A_social = 2.2;
  const B_social = 0.16;
  const kBody = 140.0;
  const kappaFriction = 40.0;
  const A_wall = 5.0;
  const B_wall = 0.16;
  const kWall = 200.0;

  buildSpatialHash();

  for (let i = 0; i < MAX_AGENTS; i++) {
    if (active[i] === 0) continue;

    const xi = posX[i];
    const yi = posY[i];
    const vxi = velX[i];
    const vyi = velY[i];
    const ri = radius[i];

    // 2-stage bridge waypoint progression
    if (stage[i] === 0 && xi >= bridgeBounds.westX + 0.3) {
      stage[i] = 1;
    } else if (stage[i] === 1 && xi >= bridgeBounds.eastX - 0.3) {
      stage[i] = 2;
    }

    // Target selection
    let tx = 39.8;
    let ty = 6.5;
    if (stage[i] === 0) {
      tx = bridgeBounds.westX + 0.8;
      ty = laneY[i];
    } else if (stage[i] === 1) {
      tx = bridgeBounds.eastX + 0.5;
      ty = laneY[i];
    } else {
      const gIdx = targetGate[i];
      const g = gates[gIdx] || gates[0];
      const spanX = Math.abs(g.x2 - g.x1);
      const spanY = Math.abs(g.y2 - g.y1);
      tx = g.exitX + (spanX > 0.5 ? gateOffset[i] * Math.max(0.4, spanX - 0.9) : 0);
      ty = g.exitY + (spanY > 0.5 ? gateOffset[i] * Math.max(0.4, spanY - 0.9) : 0);

      // If agent is right next to a closed gate and Auto-Reroute is OFF,
      // only a small trickle notices and slowly peels toward another open gate,
      // allowing realistic crush buildup at the closed gate.
      if (!g.open) {
        const distToClosed = Math.hypot(tx - xi, ty - yi);
        if (distToClosed < 4.5 && !autoReroute) {
          if (rand() < 0.0004) {
            if (gates[1]?.open && gIdx !== 1) targetGate[i] = 1;
            else if (gates[2]?.open && gIdx !== 2) targetGate[i] = 2;
          }
        } else if (autoReroute) {
          // When Auto-Reroute is active, immediately re-assign away from blocked gates
          if (gates[2]?.open && rand() < 0.65) targetGate[i] = 2;
          else if (gates[1]?.open) targetGate[i] = 1;
          else if (gates[0]?.open) targetGate[i] = 0;
          else if (gates[2]?.open) targetGate[i] = 2;
        }
      }
    }

    // 1. Driving / Goal Force
    const dxT = tx - xi;
    const dyT = ty - yi;
    const distT = Math.hypot(dxT, dyT) || 1e-4;
    const ex = dxT / distT;
    const ey = dyT / distT;
    const v0 = desiredSpeed[i] * speedScale;

    let fx = (v0 * ex - vxi) / tau;
    let fy = (v0 * ey - vyi) / tau;

    // 2. Neighbor Social & Body Forces via 2m x 2m Spatial Hash Grid (3x3 cells)
    let cx = Math.floor(xi / CELL_SIZE);
    let cy = Math.floor(yi / CELL_SIZE);
    if (cx < 0) cx = 0;
    else if (cx >= gridCols) cx = gridCols - 1;
    if (cy < 0) cy = 0;
    else if (cy >= gridRows) cy = gridRows - 1;

    const minX = cx > 0 ? cx - 1 : 0;
    const maxX = cx < gridCols - 1 ? cx + 1 : gridCols - 1;
    const minY = cy > 0 ? cy - 1 : 0;
    const maxY = cy < gridRows - 1 ? cy + 1 : gridRows - 1;

    for (let ny = minY; ny <= maxY; ny++) {
      const rowOffset = ny * gridCols;
      for (let nx = minX; nx <= maxX; nx++) {
        let j = cellHead[rowOffset + nx];
        while (j !== -1) {
          if (j !== i) {
            const dx = xi - posX[j];
            const dy = yi - posY[j];
            const distSq = dx * dx + dy * dy;
            if (distSq < 2.25) {
              // Cutoff 1.5m
              const d = Math.sqrt(distSq) || 0.001;
              const nxVec = dx / d;
              const nyVec = dy / d;
              const rij = ri + radius[j];
              const overlap = rij - d;

              let fMag = A_social * Math.exp(overlap / B_social);
              if (overlap > 0) {
                fMag += kBody * overlap;
                // Tangential sliding friction
                const dvx = velX[j] - vxi;
                const dvy = velY[j] - vyi;
                const vt = dvx * -nyVec + dvy * nxVec;
                const ft = kappaFriction * overlap * vt;
                fx += ft * -nyVec;
                fy += ft * nxVec;
              }
              fx += fMag * nxVec;
              fy += fMag * nyVec;
            }
          }
          j = nextInCell[j];
        }
      }
    }

    // 3. Wall & Closed-Gate Repulsion
    for (let w = 0; w < walls.length; w++) {
      const wall = walls[w];
      if (xi < wall.minX || xi > wall.maxX || yi < wall.minY || yi > wall.maxY) continue;
      const [cpx, cpy] = closestPointOnSegment(xi, yi, wall.x1, wall.y1, wall.x2, wall.y2);
      const dx = xi - cpx;
      const dy = yi - cpy;
      const dSq = dx * dx + dy * dy;
      if (dSq < 1.44) {
        const d = Math.sqrt(dSq) || 0.001;
        const nxVec = dx / d;
        const nyVec = dy / d;
        const overlap = ri - d;
        let fWall = A_wall * Math.exp(overlap / B_wall);
        if (overlap > 0) fWall += kWall * overlap;
        fx += fWall * nxVec;
        fy += fWall * nyVec;
      }
    }

    for (let g = 0; g < gates.length; g++) {
      const gate = gates[g];
      if (gate.open) continue;
      const [cpx, cpy] = closestPointOnSegment(xi, yi, gate.x1, gate.y1, gate.x2, gate.y2);
      const dx = xi - cpx;
      const dy = yi - cpy;
      const dSq = dx * dx + dy * dy;
      if (dSq < 1.69) {
        const d = Math.sqrt(dSq) || 0.001;
        const nxVec = dx / d;
        const nyVec = dy / d;
        const overlap = ri - d;
        let fGate = A_wall * Math.exp(overlap / B_wall);
        if (overlap > 0) fGate += kWall * overlap;
        fx += fGate * nxVec;
        fy += fGate * nyVec;
      }
    }

    // Semi-implicit Euler integration with speed clamp
    let nvx = vxi + fx * dt;
    let nvy = vyi + fy * dt;
    const speed = Math.hypot(nvx, nvy);
    const maxV = v0 * 1.35;
    if (speed > maxV) {
      const s = maxV / speed;
      nvx *= s;
      nvy *= s;
    }

    let nxi = xi + nvx * dt;
    let nyi = yi + nvy * dt;

    // Hard boundary constraints so agents stay inside venue walls
    if (nxi < 1.25) {
      nxi = 1.25;
      if (nvx < 0) nvx *= -0.2;
    }
    if (nyi < 2.25) {
      nyi = 2.25;
      if (nvy < 0) nvy *= -0.2;
    }
    // Bridge corridor vertical clamp
    if (nxi > bridgeBounds.westX + 0.15 && nxi < bridgeBounds.eastX - 0.15) {
      if (nyi < bridgeBounds.minY + 0.3) {
        nyi = bridgeBounds.minY + 0.3;
        if (nvy < 0) nvy *= -0.2;
      } else if (nyi > bridgeBounds.maxY - 0.3) {
        nyi = bridgeBounds.maxY - 0.3;
        if (nvy > 0) nvy *= -0.2;
      }
    }
    // Closed east / south gate bounds
    if (nxi > 38.75) {
      const inG1 = gates[0]?.open && nyi >= gates[0].y1 && nyi <= gates[0].y2;
      const inG2 = gates[1]?.open && nyi >= gates[1].y1 && nyi <= gates[1].y2;
      if (!inG1 && !inG2) {
        nxi = 38.75;
        if (nvx > 0) nvx *= -0.2;
      }
    }
    if (nyi > 21.75) {
      const inG3 = gates[2]?.open && nxi >= gates[2].x1 && nxi <= gates[2].x2;
      if (!inG3) {
        nyi = 21.75;
        if (nvy > 0) nvy *= -0.2;
      }
    }

    // Check exit despawn
    const exitedEast =
      nxi >= 39.25 &&
      ((gates[0]?.open && nyi >= gates[0].y1 && nyi <= gates[0].y2) ||
        (gates[1]?.open && nyi >= gates[1].y1 && nyi <= gates[1].y2));
    const exitedSouth =
      nyi >= 22.25 && gates[2]?.open && nxi >= gates[2].x1 && nxi <= gates[2].x2;

    if (exitedEast || exitedSouth) {
      active[i] = 0;
      activeCount--;
      continue;
    }

    posX[i] = nxi;
    posY[i] = nyi;
    velX[i] = nvx;
    velY[i] = nvy;
    agentColorSpeed[i] = Math.hypot(nvx, nvy);
  }
}

function runAutoRerouteBrain(dt) {
  if (autoRerouteCooldown > 0) {
    autoRerouteCooldown -= dt;
  }
  if (!autoReroute) {
    autoRerouteTriggered = false;
    return;
  }

  // Trigger when density exceeds 3.2 p/m^2 (or if Gate 1 is closed and density > 2.8)
  const triggerThreshold = 3.2;
  if (lastPeakDensity > triggerThreshold) {
    let changed = false;
    if (gates[2] && !gates[2].open) {
      gates[2].open = true;
      changed = true;
    }

    // Divert 65% of approaching crowd toward GATE_3
    let divertedNow = 0;
    for (let i = 0; i < MAX_AGENTS; i++) {
      if (active[i] === 0) continue;
      if (diverted[i] === 1) continue;
      if (targetGate[i] === 2) {
        diverted[i] = 1;
        continue;
      }
      diverted[i] = 1;
      if (rand() < 0.65) {
        targetGate[i] = 2;
        divertedNow++;
      } else if (!gates[targetGate[i]]?.open && gates[1]?.open) {
        targetGate[i] = 1;
      }
    }

    if (changed || (!autoRerouteTriggered && divertedNow > 0)) {
      autoRerouteTriggered = true;
      emitGateState();
      if (autoRerouteCooldown <= 0) {
        autoRerouteCooldown = 4.0;
        emitEvent(
          'reroute',
          `Auto-Reroute active (${lastPeakDensity.toFixed(2)} p/m²): Opened GATE 3 & diverted 65% approaching flow`
        );
      }
    }
  } else if (lastPeakDensity < 1.8) {
    autoRerouteTriggered = false;
  }
}

function computeTTC() {
  if (lastPeakDensity >= 4.0) return 0;
  if (historyFilled < 8) return null;

  // Exponentially weighted linear regression over 10s smoothed peak history
  const n = historyFilled;
  let sumW = 0;
  let sumWT = 0;
  let sumWY = 0;
  let sumWTT = 0;
  let sumWTY = 0;

  for (let k = 0; k < n; k++) {
    const idx = (historyIdx - n + k + SLOPE_WINDOW) % SLOPE_WINDOW;
    const t = k * 0.25;
    const y = densityHistory[idx];
    const w = Math.exp(0.06 * k);
    sumW += w;
    sumWT += w * t;
    sumWY += w * y;
    sumWTT += w * t * t;
    sumWTY += w * t * y;
  }

  const denom = sumW * sumWTT - sumWT * sumWT;
  if (Math.abs(denom) < 1e-6) return null;
  const rawSlope = (sumW * sumWTY - sumWT * sumWY) / denom;
  const jamBoost = lastAvgSpeed > 0 && lastAvgSpeed < 0.85 ? 1.0 + 0.35 * (0.85 - lastAvgSpeed) : 1.0;
  const slope = rawSlope > 0 ? rawSlope * jamBoost : rawSlope;

  if (slope > 0.015 && Math.max(lastPeakDensity, smoothedPeakDensity) >= 1.2) {
    const seconds = Math.round((4.0 - Math.max(lastPeakDensity, smoothedPeakDensity)) / slope);
    if (seconds > 0 && seconds <= 300) return seconds;
  }
  return null;
}

function tick() {
  if (!venue || !running) return;

  const t0 = performance.now();
  const frameDt = 1 / 60;

  // Spawn new agents based on inflow slider & Express Train Surge (2.6x)
  // Auto-Reroute also throttles upstream platform entry when relieving critical congestion
  const rerouteThrottle = autoReroute && autoRerouteTriggered ? 0.42 : 1.0;
  const effectiveInflow = inflowRate * (trainSurge ? 2.6 : 1.0) * rerouteThrottle;
  spawnAccumulator += effectiveInflow * frameDt;
  while (spawnAccumulator >= 1.0) {
    if (!spawnAgent()) break;
    spawnAccumulator -= 1.0;
  }

  // Two 8.33ms substeps for smooth stiff contact forces at high density
  stepPhysics(frameDt * 0.5);
  stepPhysics(frameDt * 0.5);
  buildSpatialHash();

  runAutoRerouteBrain(frameDt);

  // Sample 10-second rolling smoothed density history every 0.25s
  slopeAccumTime += frameDt;
  if (slopeAccumTime >= 0.25) {
    slopeAccumTime -= 0.25;
    let max1 = 0;
    let max2 = 0;
    let max3 = 0;
    for (let c = 0; c < numCells; c++) {
      const v = densityGrid[c];
      if (v >= max1) {
        max3 = max2;
        max2 = max1;
        max1 = v;
      } else if (v >= max2) {
        max3 = max2;
        max2 = v;
      } else if (v > max3) {
        max3 = v;
      }
    }
    const spatialPeak = 0.72 * max1 + 0.28 * ((max1 + max2 + max3) / 3.0);
    smoothedPeakDensity = historyFilled === 0 ? spatialPeak : 0.28 * spatialPeak + 0.72 * smoothedPeakDensity;
    densityHistory[historyIdx] = smoothedPeakDensity;
    historyIdx = (historyIdx + 1) % SLOPE_WINDOW;
    if (historyFilled < SLOPE_WINDOW) historyFilled++;
  }

  // Pack transferable buffers: [x, y, speed] per active agent
  const agentBuf = new Float32Array(activeCount * 3);
  let ptr = 0;
  let speedSum = 0;
  for (let i = 0; i < MAX_AGENTS; i++) {
    if (active[i] === 0) continue;
    agentBuf[ptr++] = posX[i];
    agentBuf[ptr++] = posY[i];
    const sp = agentColorSpeed[i];
    agentBuf[ptr++] = sp;
    speedSum += sp;
  }

  const densityCopy = new Float32Array(densityGrid);
  const avgSpeed = activeCount > 0 ? speedSum / activeCount : 0;
  lastAvgSpeed = avgSpeed;
  const ttcSeconds = computeTTC();
  const workerMs = performance.now() - t0;

  self.postMessage(
    {
      type: 'FRAME',
      agentCount: activeCount,
      agents: agentBuf,
      densityGrid: densityCopy,
      gridCols,
      gridRows,
      peakDensity: lastPeakDensity,
      avgSpeed,
      ttcSeconds,
      workerMs,
    },
    [agentBuf.buffer, densityCopy.buffer]
  );
}

self.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case 'INIT':
      initVenue(msg.venue);
      break;
    case 'SET_PARAMS':
      if (typeof msg.inflowRate === 'number') inflowRate = msg.inflowRate;
      if (typeof msg.trainSurge === 'boolean') trainSurge = msg.trainSurge;
      if (typeof msg.heavyRain === 'boolean') heavyRain = msg.heavyRain;
      if (typeof msg.autoReroute === 'boolean') {
        autoReroute = msg.autoReroute;
        if (!autoReroute) autoRerouteTriggered = false;
      }
      break;
    case 'TOGGLE_GATE': {
      const g = gates.find((item) => item.id === msg.gateId);
      if (g) {
        g.open = typeof msg.open === 'boolean' ? msg.open : !g.open;
        emitGateState();
        emitEvent(
          g.open ? 'info' : 'warn',
          `${g.shortLabel} manually set to ${g.open ? 'OPEN' : 'BLOCKED'}`
        );
      }
      break;
    }
    case 'RESET':
      resetSimulation(msg.seedCount ?? 180);
      emitEvent('info', 'Simulation reset to nominal baseline flow');
      break;
    case 'SET_RUNNING':
      running = !!msg.running;
      break;
    default:
      break;
  }
};

// 60 Hz worker heartbeat
setInterval(tick, 16);
