// Pure HTML5 2D Canvas Renderer for the Pune FOB Digital Twin
// Decoupled from React JSX; reads typed arrays from useRef inside requestAnimationFrame.

export function computeViewport(width, height, venue) {
  const padX = 28;
  const padY = 24;
  const availW = Math.max(100, width - padX * 2);
  const availH = Math.max(100, height - padY * 2);
  const scale = Math.min(availW / venue.width_m, availH / venue.height_m);
  const offsetX = (width - venue.width_m * scale) / 2;
  const offsetY = (height - venue.height_m * scale) / 2;
  return { scale, offsetX, offsetY };
}

export function screenToMeters(clientX, clientY, rect, venue) {
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  const { scale, offsetX, offsetY } = computeViewport(rect.width, rect.height, venue);
  return {
    x: (px - offsetX) / scale,
    y: (py - offsetY) / scale,
  };
}

export function hitTestGate(venue, gatesOpenMap, mx, my) {
  const hitPad = 1.6; // generous 1.6m click radius around gate bar/label
  for (const gate of venue.gates) {
    const minX = Math.min(gate.x1, gate.x2) - hitPad;
    const maxX = Math.max(gate.x1, gate.x2) + hitPad;
    const minY = Math.min(gate.y1, gate.y2) - hitPad;
    const maxY = Math.max(gate.y1, gate.y2) + hitPad;
    if (mx >= minX && mx <= maxX && my >= minY && my <= maxY) {
      return gate.id;
    }
  }
  return null;
}

export function renderDigitalTwin(ctx, width, height, venue, simState, options = {}) {
  const { scale, offsetX, offsetY } = computeViewport(width, height, venue);
  const { hoveredGateId = null, nowMs = performance.now() } = options;
  const toX = (mx) => offsetX + mx * scale;
  const toY = (my) => offsetY + my * scale;

  // 1. Background
  ctx.fillStyle = '#0B0F19';
  ctx.fillRect(0, 0, width, height);

  // 2. Floor Walkable Footprint
  ctx.save();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  if (Array.isArray(venue.floorRects) && venue.floorRects.length > 0) {
    for (const r of venue.floorRects) {
      ctx.rect(toX(r.x), toY(r.y), r.w * scale, r.h * scale);
    }
  } else {
    // West concourse
    ctx.rect(toX(1), toY(2), 13 * scale, 20 * scale);
    // 12m bridge
    ctx.rect(toX(14), toY(6), 14 * scale, 12 * scale);
    // East concourse
    ctx.rect(toX(28), toY(2), 11 * scale, 20 * scale);
  }
  ctx.fill();

  if (venue.isCctvFov) {
    // Subtle sector dividers & camera FOV indicator
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(toX(14), toY(2));
    ctx.lineTo(toX(14), toY(22));
    ctx.moveTo(toX(26), toY(2));
    ctx.lineTo(toX(26), toY(22));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 3. Metric 2m x 2m Grid Lines
  const cellM = venue.cellSize_m || 2;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= venue.width_m; x += cellM) {
    const px = Math.round(toX(x)) + 0.5;
    ctx.moveTo(px, toY(0));
    ctx.lineTo(px, toY(venue.height_m));
  }
  for (let y = 0; y <= venue.height_m; y += cellM) {
    const py = Math.round(toY(y)) + 0.5;
    ctx.moveTo(toX(0), py);
    ctx.lineTo(toX(venue.width_m), py);
  }
  ctx.stroke();

  // 4. Density Heatmap (Green < 2.0, Amber 2.0-4.0, Red > 4.0 p/m^2)
  const densityGrid = simState.densityGrid;
  if (densityGrid && densityGrid.length > 0) {
    const cols = simState.gridCols || Math.ceil(venue.width_m / cellM);
    const rows = simState.gridRows || Math.ceil(venue.height_m / cellM);
    const cellPx = cellM * scale;
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.007);

    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const d = densityGrid[cy * cols + cx];
        if (d <= 0.15) continue;

        const rx = toX(cx * cellM);
        const ry = toY(cy * cellM);

        if (d > 4.0) {
          // Critical crush zone: glowing rose/red
          const alpha = Math.min(0.72, 0.42 + (d - 4.0) * 0.12 + pulse * 0.14);
          const grad = ctx.createRadialGradient(
            rx + cellPx * 0.5,
            ry + cellPx * 0.5,
            cellPx * 0.1,
            rx + cellPx * 0.5,
            ry + cellPx * 0.5,
            cellPx * 0.9
          );
          grad.addColorStop(0, `rgba(244, 63, 94, ${alpha})`);
          grad.addColorStop(1, 'rgba(244, 63, 94, 0.12)');
          ctx.fillStyle = grad;
          ctx.fillRect(rx - cellPx * 0.15, ry - cellPx * 0.15, cellPx * 1.3, cellPx * 1.3);

          ctx.strokeStyle = `rgba(251, 113, 133, ${0.45 + pulse * 0.35})`;
          ctx.lineWidth = 1;
          ctx.strokeRect(rx + 1, ry + 1, cellPx - 2, cellPx - 2);
        } else if (d >= 2.0) {
          // Congested zone: amber
          const ratio = (d - 2.0) / 2.0;
          const alpha = 0.2 + ratio * 0.28;
          ctx.fillStyle = `rgba(245, 158, 11, ${alpha})`;
          ctx.fillRect(rx, ry, cellPx, cellPx);
        } else {
          // Safe flow: subtle emerald
          const alpha = Math.min(0.18, d * 0.085);
          ctx.fillStyle = `rgba(16, 185, 129, ${alpha})`;
          ctx.fillRect(rx, ry, cellPx, cellPx);
        }
      }
    }
  }

  // 5. Zone Watermark Labels
  ctx.save();
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
  for (const zone of venue.zones) {
    const zx = toX(zone.x + zone.width / 2);
    const zy = toY(zone.y + 1.15);
    ctx.fillText(zone.name.toUpperCase(), zx, zy);
  }
  ctx.restore();

  // 6. Platform Entry Spawners (Left)
  for (const sp of venue.spawners) {
    const sx = toX(sp.x - sp.width / 2);
    const sy = toY(sp.y - sp.height / 2);
    const sw = sp.width * scale;
    const sh = sp.height * scale;

    ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 4]);
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.setLineDash([]);

    // Inflow arrows
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.font = '600 10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`→ ${sp.name}`, sx + 4, sy - 5);
  }

  // 7. Medic Station Marker with Smooth Pulsing Beacon
  if (venue.medicStation) {
    const mx = toX(venue.medicStation.x);
    const my = toY(venue.medicStation.y);
    const stationPulse = (nowMs % 2000) / 2000;
    const baseR = Math.max(10, scale * 0.65);

    ctx.save();
    ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0, 0.55 * (1 - stationPulse))})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx, my, baseR + stationPulse * Math.max(10, scale * 0.7), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(mx, my, baseR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Medical Cross
    const cLen = Math.max(4, scale * 0.28);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(mx - cLen, my);
    ctx.lineTo(mx + cLen, my);
    ctx.moveTo(mx, my - cLen);
    ctx.lineTo(mx, my + cLen);
    ctx.stroke();

    ctx.fillStyle = '#BAE6FD';
    ctx.font = '600 10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(venue.medicStation.name, mx, my - Math.max(14, scale * 0.9));
    ctx.restore();
  }

  // 8. Venue Walls
  ctx.save();
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = Math.max(3, scale * 0.22);
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  for (const w of venue.walls) {
    ctx.moveTo(toX(w.x1), toY(w.y1));
    ctx.lineTo(toX(w.x2), toY(w.y2));
  }
  ctx.stroke();
  ctx.restore();

  // 9. Agents (drawn from Float32Array [x, y, speed] or optional [vx, vy])
  const agents = simState.agents;
  const count = simState.agentCount || 0;
  const dotR = venue.isCctvFov ? Math.max(3.8, scale * 0.30) : Math.max(2.3, scale * 0.22);
  if (agents && count > 0) {
    for (let i = 0; i < count; i++) {
      const base = i * 3;
      const ax = toX(agents[base]);
      const ay = toY(agents[base + 1]);
      const speed = agents[base + 2];

      if (speed < 0.45) {
        ctx.fillStyle = '#FB7185'; // Stalled (Red/Rose)
      } else if (speed < 0.92) {
        ctx.fillStyle = '#FBBF24'; // Slowing (Amber)
      } else {
        ctx.fillStyle = '#38BDF8'; // Moving freely (Sky Blue)
      }

      if (venue.isCctvFov) {
        ctx.beginPath();
        ctx.arc(ax, ay, dotR * 1.55, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.fill();
        ctx.fillStyle = speed < 0.45 ? '#FB7185' : speed < 0.92 ? '#FBBF24' : '#38BDF8';
      }

      ctx.beginPath();
      ctx.arc(ax, ay, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 10. Weighted A* Medic Extraction Path & Distress Pin Overlay
  const medicPin = simState.medicPin;
  const astarRoute = simState.astarRoute;
  if (astarRoute && astarRoute.points && astarRoute.points.length >= 2) {
    const pts = astarRoute.points;
    ctx.save();

    // Soft glowing outer lane
    ctx.strokeStyle = astarRoute.reachable ? 'rgba(56, 189, 248, 0.28)' : 'rgba(244, 63, 94, 0.25)';
    ctx.lineWidth = Math.max(7, scale * 0.45);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(toX(pts[0].x), toY(pts[0].y));
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(toX(pts[i].x), toY(pts[i].y));
    }
    ctx.stroke();

    // Animated dashed core path
    ctx.strokeStyle = astarRoute.reachable ? '#38BDF8' : '#FB7185';
    ctx.lineWidth = Math.max(2.6, scale * 0.16);
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -(nowMs * 0.035);
    ctx.shadowColor = astarRoute.reachable ? 'rgba(56, 189, 248, 0.8)' : 'rgba(244, 63, 94, 0.8)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(toX(pts[0].x), toY(pts[0].y));
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(toX(pts[i].x), toY(pts[i].y));
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;

    // Animated directional chevrons along route segments
    if (astarRoute.reachable) {
      const chevronSpacing = 2.6; // every 2.6 meters
      const phase = ((nowMs * 0.0025) % 1) * chevronSpacing;
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i].x;
        const ay = pts[i].y;
        const bx = pts[i + 1].x;
        const by = pts[i + 1].y;
        const segLen = Math.hypot(bx - ax, by - ay);
        if (segLen < 0.8) continue;
        const ux = (bx - ax) / segLen;
        const uy = (by - ay) / segLen;
        const angle = Math.atan2(uy, ux);

        for (let d = phase; d < segLen - 0.3; d += chevronSpacing) {
          const cx = toX(ax + ux * d);
          const cy = toY(ay + uy * d);
          const size = Math.max(4.5, scale * 0.25);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(-size * 0.6, -size * 0.65);
          ctx.lineTo(size * 0.55, 0);
          ctx.lineTo(-size * 0.6, size * 0.65);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    ctx.restore();
  }

  if (medicPin) {
    const px = toX(medicPin.x);
    const py = toY(medicPin.y);
    const pulsePhase = (nowMs % 1400) / 1400;
    const ringR = Math.max(8, scale * (0.4 + pulsePhase * 1.15));

    ctx.save();
    // Pulsing distress halo
    ctx.strokeStyle = `rgba(244, 63, 94, ${Math.max(0, 0.85 * (1 - pulsePhase))})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(px, py, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Pin core
    ctx.fillStyle = '#F43F5E';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(6, scale * 0.34), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Label pill
    ctx.font = '700 10px Inter, system-ui, sans-serif';
    const label = 'DISTRESS PIN';
    const tw = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(136, 19, 55, 0.92)';
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(px - tw / 2, py - Math.max(26, scale * 1.15), tw, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFE4E6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px, py - Math.max(26, scale * 1.15) + 9.5);
    ctx.restore();
  }

  // 11. Interactive Gates (OPEN = Emerald dashed passable; BLOCKED = Solid Rose barrier)
  const gatesOpenMap = simState.gatesOpen || {};
  for (const gate of venue.gates) {
    const isOpen = gatesOpenMap[gate.id] ?? gate.open;
    const isHovered = hoveredGateId === gate.id;
    const gx1 = toX(gate.x1);
    const gy1 = toY(gate.y1);
    const gx2 = toX(gate.x2);
    const gy2 = toY(gate.y2);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = isHovered ? Math.max(6, scale * 0.36) : Math.max(4.5, scale * 0.28);

    if (isOpen) {
      ctx.strokeStyle = '#10B981';
      ctx.setLineDash([6, 5]);
      ctx.shadowColor = 'rgba(16, 185, 129, 0.55)';
      ctx.shadowBlur = isHovered ? 12 : 6;
    } else {
      ctx.strokeStyle = '#F43F5E';
      ctx.setLineDash([]);
      ctx.shadowColor = 'rgba(244, 63, 94, 0.65)';
      ctx.shadowBlur = isHovered ? 14 : 8;
    }

    ctx.beginPath();
    ctx.moveTo(gx1, gy1);
    ctx.lineTo(gx2, gy2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Gate Status Pill Label
    const midX = (gx1 + gx2) / 2;
    const midY = (gy1 + gy2) / 2;
    const labelText = `${gate.id.replace('_', ' ')} · ${isOpen ? 'OPEN' : 'BLOCKED'}`;
    ctx.font = '700 10px Inter, system-ui, sans-serif';
    const textW = ctx.measureText(labelText).width;
    const pillW = textW + 14;
    const pillH = 20;

    let lx = midX;
    let ly = midY;
    if (gate.orientation === 'vertical') {
      lx = midX - pillW / 2 - 12;
      ly = midY;
    } else {
      lx = midX;
      ly = midY - 16;
    }

    ctx.shadowBlur = 0;
    ctx.fillStyle = isOpen ? 'rgba(6, 78, 59, 0.92)' : 'rgba(136, 19, 55, 0.94)';
    ctx.strokeStyle = isOpen ? '#34D399' : '#FB7185';
    ctx.lineWidth = isHovered ? 1.8 : 1;

    const rx = lx - pillW / 2;
    const ry = ly - pillH / 2;
    ctx.beginPath();
    ctx.roundRect(rx, ry, pillW, pillH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, lx, ly + 0.5);
    ctx.restore();
  }
}
