// Density-Weighted A* Medic & Security Extraction Router
// Operates on the venue's 2m x 2m grid with cubic density weighting:
// Cost(c) = 1 + 2 * (rho^3), scaled by 1.414 for diagonal moves.

const CELL_SIZE = 2;
const SQRT2 = Math.SQRT2;

function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  // Check collinear endpoints carefully only for strict crossing
  const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
  const d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  return ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
}

export function isPointInsideVenue(x, y, venue) {
  const b = venue.bridgeBounds || { westX: 14, eastX: 28, minY: 6, maxY: 18 };
  if (x <= 1 || x >= 39 || y <= 2 || y >= 22) return false;
  if (x >= b.westX && x <= b.eastX) {
    return y > b.minY && y < b.maxY;
  }
  return true;
}

export function clampToVenue(x, y, venue) {
  const b = venue.bridgeBounds || { westX: 14, eastX: 28, minY: 6, maxY: 18 };
  const cx = Math.max(1.8, Math.min(38.2, x));
  let cy = Math.max(2.8, Math.min(21.2, y));
  if (cx >= b.westX - 0.3 && cx <= b.eastX + 0.3) {
    cy = Math.max(b.minY + 0.8, Math.min(b.maxY - 0.8, cy));
  }
  return { x: cx, y: cy };
}

function getBlockedSegments(venue, gatesOpen) {
  const segs = [...venue.walls];
  for (const g of venue.gates) {
    const isOpen = gatesOpen?.[g.id] ?? g.open;
    if (!isOpen) {
      segs.push({ x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2 });
    }
  }
  return segs;
}

function edgeBlocked(x1, y1, x2, y2, blockedSegs) {
  for (let i = 0; i < blockedSegs.length; i++) {
    const s = blockedSegs[i];
    if (segmentsIntersect(x1, y1, x2, y2, s.x1, s.y1, s.x2, s.y2)) {
      return true;
    }
  }
  return false;
}

function findNearestWalkableCell(mx, my, cols, rows, venue) {
  let bestCx = Math.max(0, Math.min(cols - 1, Math.floor(mx / CELL_SIZE)));
  let bestCy = Math.max(0, Math.min(rows - 1, Math.floor(my / CELL_SIZE)));
  if (isPointInsideVenue(bestCx * CELL_SIZE + 1, bestCy * CELL_SIZE + 1, venue)) {
    return [bestCx, bestCy];
  }

  let bestDist = Infinity;
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const px = cx * CELL_SIZE + 1;
      const py = cy * CELL_SIZE + 1;
      if (!isPointInsideVenue(px, py, venue)) continue;
      const d = Math.hypot(px - mx, py - my);
      if (d < bestDist) {
        bestDist = d;
        bestCx = cx;
        bestCy = cy;
      }
    }
  }
  return [bestCx, bestCy];
}

function formatDuration(sec) {
  const s = Math.max(1, Math.round(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
}

export function computeMedicRoute({
  venue,
  densityGrid,
  gridCols,
  gridRows,
  gatesOpen,
  startPoint,
  targetPoint,
}) {
  if (!venue || !startPoint || !targetPoint) return null;

  const cols = gridCols || Math.ceil(venue.width_m / CELL_SIZE);
  const rows = gridRows || Math.ceil(venue.height_m / CELL_SIZE);
  const total = cols * rows;
  const blockedSegs = getBlockedSegments(venue, gatesOpen);

  const clampedTarget = clampToVenue(targetPoint.x, targetPoint.y, venue);
  const [startCx, startCy] = findNearestWalkableCell(startPoint.x, startPoint.y, cols, rows, venue);
  const [goalCx, goalCy] = findNearestWalkableCell(clampedTarget.x, clampedTarget.y, cols, rows, venue);

  const walkable = new Uint8Array(total);
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      if (isPointInsideVenue(cx * CELL_SIZE + 1, cy * CELL_SIZE + 1, venue)) {
        walkable[cy * cols + cx] = 1;
      }
    }
  }

  const startIdx = startCy * cols + startCx;
  const goalIdx = goalCy * cols + goalCx;

  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);

  const octile = (cx, cy) => {
    const dx = Math.abs(cx - goalCx);
    const dy = Math.abs(cy - goalCy);
    return Math.min(dx, dy) * SQRT2 + Math.abs(dx - dy);
  };

  gScore[startIdx] = 0;
  fScore[startIdx] = octile(startCx, startCy);
  const openList = [startIdx];
  inOpen[startIdx] = 1;

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, SQRT2],
    [1, -1, SQRT2],
    [-1, 1, SQRT2],
    [-1, -1, SQRT2],
  ];

  let found = false;
  while (openList.length > 0) {
    // Small grid (240 cells) linear min extraction is <0.02ms and zero heap churn
    let bestPos = 0;
    let current = openList[0];
    let bestF = fScore[current];
    for (let i = 1; i < openList.length; i++) {
      const idx = openList[i];
      if (fScore[idx] < bestF) {
        bestF = fScore[idx];
        current = idx;
        bestPos = i;
      }
    }

    if (current === goalIdx) {
      found = true;
      break;
    }

    openList.splice(bestPos, 1);
    inOpen[current] = 0;
    closed[current] = 1;

    const cx = current % cols;
    const cy = Math.floor(current / cols);
    const px = cx * CELL_SIZE + 1;
    const py = cy * CELL_SIZE + 1;

    for (let d = 0; d < dirs.length; d++) {
      const [dx, dy, distFactor] = dirs[d];
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;

      const nIdx = ny * cols + nx;
      if (closed[nIdx] || !walkable[nIdx]) continue;

      const npx = nx * CELL_SIZE + 1;
      const npy = ny * CELL_SIZE + 1;

      // Prevent diagonal corner-cutting across walls or non-walkable cells
      if (dx !== 0 && dy !== 0) {
        const adj1 = cy * cols + (cx + dx);
        const adj2 = (cy + dy) * cols + cx;
        if (!walkable[adj1] || !walkable[adj2]) continue;
        if (
          edgeBlocked(px, py, (cx + dx) * CELL_SIZE + 1, py, blockedSegs) ||
          edgeBlocked(px, py, px, (cy + dy) * CELL_SIZE + 1, blockedSegs)
        ) {
          continue;
        }
      }

      if (edgeBlocked(px, py, npx, npy, blockedSegs)) continue;

      const rho = densityGrid ? densityGrid[nIdx] || 0 : 0;
      const stepCost = (1 + 2 * Math.pow(rho, 3)) * distFactor;
      const tentativeG = gScore[current] + stepCost;

      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + octile(nx, ny);
        if (!inOpen[nIdx]) {
          openList.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }

  if (!found) {
    return {
      reachable: false,
      points: [startPoint, clampedTarget],
      distanceM: Math.hypot(clampedTarget.x - startPoint.x, clampedTarget.y - startPoint.y),
      safeEtaSec: 999,
      directEtaSec: 999,
      maxPathDensity: 0,
      comparisonText: 'No passable extraction corridor (all routes blocked)',
    };
  }

  // Reconstruct cell centers
  const cellPath = [];
  let curr = goalIdx;
  while (curr !== -1) {
    const cx = curr % cols;
    const cy = Math.floor(curr / cols);
    cellPath.push({ x: cx * CELL_SIZE + 1, y: cy * CELL_SIZE + 1, rho: densityGrid?.[curr] || 0 });
    curr = cameFrom[curr];
  }
  cellPath.reverse();

  // Build smooth waypoints from exact startPoint through cell centers to exact targetPoint
  const points = [{ x: startPoint.x, y: startPoint.y }];
  for (let i = 0; i < cellPath.length; i++) {
    const pt = cellPath[i];
    if (i === 0 && Math.hypot(pt.x - startPoint.x, pt.y - startPoint.y) < 1.2) continue;
    points.push({ x: pt.x, y: pt.y });
  }
  if (Math.hypot(clampedTarget.x - points[points.length - 1].x, clampedTarget.y - points[points.length - 1].y) > 0.6) {
    points.push({ x: clampedTarget.x, y: clampedTarget.y });
  }

  // Compute Safe A* Distance, ETA, and Peak Density along corridor
  let distanceM = 0;
  let safeEtaSec = 0;
  let maxPathDensity = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    distanceM += segLen;

    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;
    const cx = Math.max(0, Math.min(cols - 1, Math.floor(midX / CELL_SIZE)));
    const cy = Math.max(0, Math.min(rows - 1, Math.floor(midY / CELL_SIZE)));
    const rho = densityGrid ? densityGrid[cy * cols + cx] || 0 : 0;
    if (rho > maxPathDensity) maxPathDensity = rho;

    // Medic speed: 1.5 m/s in open space, slows sharply in dense crowds
    const medicSpeed = Math.max(0.22, 1.5 / (1 + 0.42 * rho * rho));
    safeEtaSec += segLen / medicSpeed;
  }

  // Compute Direct Straight-Line ETA for comparison
  const directDist = Math.hypot(clampedTarget.x - startPoint.x, clampedTarget.y - startPoint.y);
  const directBlockedByWall = edgeBlocked(
    startPoint.x,
    startPoint.y,
    clampedTarget.x,
    clampedTarget.y,
    blockedSegs
  );
  const samples = Math.max(4, Math.ceil(directDist));
  let directEtaSec = 0;
  let maxDirectDensity = 0;
  for (let s = 0; s < samples; s++) {
    const t = (s + 0.5) / samples;
    const sx = startPoint.x + (clampedTarget.x - startPoint.x) * t;
    const sy = startPoint.y + (clampedTarget.y - startPoint.y) * t;
    const cx = Math.max(0, Math.min(cols - 1, Math.floor(sx / CELL_SIZE)));
    const cy = Math.max(0, Math.min(rows - 1, Math.floor(sy / CELL_SIZE)));
    const rho = densityGrid ? densityGrid[cy * cols + cx] || 0 : 0;
    if (rho > maxDirectDensity) maxDirectDensity = rho;
    const directSpeed = Math.max(0.15, 1.5 / (1 + 0.65 * rho * rho));
    directEtaSec += (directDist / samples) / directSpeed;
  }
  if (directBlockedByWall) {
    directEtaSec += 35; // wall/barricade obstruction penalty
  }

  const timeSaved = Math.round(directEtaSec - safeEtaSec);
  const comparisonText =
    timeSaved > 3 || maxDirectDensity >= 2.5 || directBlockedByWall
      ? `${formatDuration(safeEtaSec)} via clear flank vs ${formatDuration(directEtaSec)} ${
          maxDirectDensity >= 3.0 ? 'stuck in crush' : directBlockedByWall ? 'wall-blocked' : 'direct'
        }`
      : `${formatDuration(safeEtaSec)} direct clear corridor`;

  return {
    reachable: true,
    points,
    distanceM,
    safeEtaSec,
    directEtaSec,
    maxPathDensity,
    maxDirectDensity,
    comparisonText,
    clampedTarget,
  };
}
