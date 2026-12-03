/**
 * Crosshair Zoom Loupe: a crisp circular optical magnifier with hairline crosshairs
 * and perimeter degree ticks glides smoothly over a fine architectural drafting grid,
 * re-rendering the vector plan at 2.2x magnification inside the lens.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOUPE_RADIUS = 114; // px radius of the circular magnifier glass
const ZOOM = 2.2; // optical magnification factor inside the loupe
const FOLLOW_RATE = 12; // exponential smoothing speed for loupe movement
const MINOR_GRID = 20; // px fine millimeter subdivision
const MAJOR_GRID = 100; // px primary architectural bay spacing
const REST_FRAC = { x: 0.73, y: 0.29 }; // resting inspection coordinate before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const coordEl = document.querySelector('[data-coord]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
let width = 1;
let height = 1;
const target = { x: 0, y: 0 };
const loupe = { x: 0, y: 0 };
let pointerActive = false;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointerActive) {
    target.x = width * REST_FRAC.x;
    target.y = height * REST_FRAC.y;
    loupe.x = target.x;
    loupe.y = target.y;
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  target.x = event.clientX - rect.left;
  target.y = event.clientY - rect.top;
  pointerActive = true;
});

stage.addEventListener('pointerleave', () => {
  pointerActive = false;
  target.x = width * REST_FRAC.x;
  target.y = height * REST_FRAC.y;
});

function drawBlueprint(magnified) {
  const cx = width * 0.5;
  const cy = height * 0.5;

  // Minor grid lines.
  ctx.strokeStyle = magnified ? 'rgba(22, 24, 29, 0.11)' : 'rgba(22, 24, 29, 0.065)';
  ctx.lineWidth = magnified ? 0.65 : 0.75;
  ctx.beginPath();
  for (let x = 0; x <= width; x += MINOR_GRID) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += MINOR_GRID) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Major architectural bay lines + grid axis codes.
  ctx.strokeStyle = magnified ? 'rgba(22, 24, 29, 0.26)' : 'rgba(22, 24, 29, 0.15)';
  ctx.lineWidth = magnified ? 0.85 : 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += MAJOR_GRID) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += MAJOR_GRID) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Bay labels along major intersections.
  ctx.font = `500 9px ${MONO}`;
  ctx.fillStyle = magnified ? '#3b4252' : '#7b808c';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (let x = MAJOR_GRID, col = 1; x < width; x += MAJOR_GRID, col++) {
    for (let y = MAJOR_GRID, row = 1; y < height; y += MAJOR_GRID, row++) {
      ctx.fillText(`${String.fromCharCode(64 + row)}${String(col).padStart(2, '0')}`, x + 4, y + 4);
    }
  }

  // Central pavilion geometry: nested structural bays, diagonal trusses and rotunda arcs.
  const pavW = Math.min(width * 0.64, 820);
  const pavH = Math.min(height * 0.62, 440);
  const left = cx - pavW * 0.5;
  const top = cy - pavH * 0.5;

  // Outer perimeter double-wall plan.
  ctx.strokeStyle = '#181c24';
  ctx.lineWidth = magnified ? 1.4 : 1.8;
  ctx.strokeRect(left, top, pavW, pavH);
  ctx.lineWidth = 0.85;
  ctx.strokeRect(left + 10, top + 10, pavW - 20, pavH - 20);

  // Diagonal hatch inside lower-left annex (gives rich detail at 30%, 70%).
  const annexW = pavW * 0.34;
  const annexH = pavH * 0.44;
  const annexX = left + 10;
  const annexY = top + pavH - annexH - 10;
  ctx.save();
  ctx.beginPath();
  ctx.rect(annexX, annexY, annexW, annexH);
  ctx.clip();
  ctx.strokeStyle = magnified ? 'rgba(34, 82, 204, 0.38)' : 'rgba(34, 82, 204, 0.22)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let d = -annexH; d < annexW + annexH; d += 12) {
    ctx.moveTo(annexX + d, annexY);
    ctx.lineTo(annexX + d - annexH, annexY + annexH);
  }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#1d3e99';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(annexX, annexY, annexW, annexH);

  // Concentric rotunda arcs around viewport center.
  const radii = [56, 112, 168, 224];
  for (let i = 0; i < radii.length; i++) {
    ctx.strokeStyle = i === 1 ? '#c63b22' : 'rgba(22, 24, 29, 0.55)';
    ctx.lineWidth = i === 1 ? 1.25 : 0.9;
    ctx.setLineDash(i === 2 ? [6, 5] : []);
    ctx.beginPath();
    ctx.arc(cx, cy, radii[i], 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Radial construction rays through center.
  ctx.strokeStyle = 'rgba(22, 24, 29, 0.25)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56);
    ctx.lineTo(cx + Math.cos(a) * 245, cy + Math.sin(a) * 245);
    ctx.stroke();
  }

  // Upper-right compass rose & elevation curve (detail for resting Frame 0).
  const compX = width * 0.73;
  const compY = height * 0.29;
  ctx.strokeStyle = '#181c24';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(compX, compY, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(compX, compY, 32, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const inner = i % 4 === 0 ? 14 : 38;
    ctx.beginPath();
    ctx.moveTo(compX + Math.cos(a) * inner, compY + Math.sin(a) * inner);
    ctx.lineTo(compX + Math.cos(a) * 54, compY + Math.sin(a) * 54);
    ctx.stroke();
  }

  // Structural column markers at bay intersections inside the pavilion.
  ctx.fillStyle = '#181c24';
  for (let gx = 0; gx <= 4; gx++) {
    for (let gy = 0; gy <= 2; gy++) {
      const px = left + 40 + (gx / 4) * (pavW - 80);
      const py = top + 40 + (gy / 2) * (pavH - 80);
      ctx.fillRect(px - 3.5, py - 3.5, 7, 7);
    }
  }

  // Section cut axis A—A (horizontal) and B—B (vertical) in vermilion drafting ink.
  ctx.strokeStyle = '#c63b22';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([14, 5, 3, 5]);
  ctx.beginPath();
  ctx.moveTo(left - 44, cy);
  ctx.lineTo(left + pavW + 44, cy);
  ctx.moveTo(cx, top - 34);
  ctx.lineTo(cx, top + pavH + 34);
  ctx.stroke();
  ctx.setLineDash([]);

  // Fine architectural callouts readable especially sharply inside the magnifier.
  ctx.font = `600 10px ${MONO}`;
  ctx.fillStyle = '#c63b22';
  ctx.fillText('SEC A—A · EL +4.80 m', cx + 18, cy - 16);
  ctx.fillText('R = 112.00 mm', cx + 82, cy - 86);
  ctx.fillStyle = '#1d3e99';
  ctx.fillText('ANNEX WEST · 14.40 × 8.20 m', annexX + 12, annexY + 14);
  ctx.fillText('GRID DATUM 30/70', annexX + 12, annexY + annexH - 22);
  ctx.fillStyle = '#181c24';
  ctx.fillText('N 00° TRUE', compX - 28, compY - 66);
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Base 1x architectural drafting sheet.
  drawBlueprint(false);

  const lx = loupe.x;
  const ly = loupe.y;

  // Soft elevation shadow under the glass loupe.
  ctx.save();
  ctx.shadowColor = 'rgba(18, 22, 30, 0.24)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(lx, ly, LOUPE_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Magnified vector redraw clipped to the circular lens.
  ctx.save();
  ctx.beginPath();
  ctx.arc(lx, ly, LOUPE_RADIUS - 1, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(lx - LOUPE_RADIUS, ly - LOUPE_RADIUS, LOUPE_RADIUS * 2, LOUPE_RADIUS * 2);

  ctx.save();
  ctx.translate(lx, ly);
  ctx.scale(ZOOM, ZOOM);
  ctx.translate(-lx, -ly);
  drawBlueprint(true);
  ctx.restore();

  // Subtle optical glass inner rim tint & top-left specular arc.
  ctx.strokeStyle = 'rgba(34, 82, 204, 0.14)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(lx, ly, LOUPE_RADIUS - 4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(lx, ly, LOUPE_RADIUS - 11, Math.PI * 1.12, Math.PI * 1.46);
  ctx.stroke();

  // Hairline crosshairs inside the lens with an open center reticle.
  const gap = 14;
  ctx.strokeStyle = 'rgba(198, 59, 34, 0.78)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lx - LOUPE_RADIUS + 8, ly + 0.5);
  ctx.lineTo(lx - gap, ly + 0.5);
  ctx.moveTo(lx + gap, ly + 0.5);
  ctx.lineTo(lx + LOUPE_RADIUS - 8, ly + 0.5);
  ctx.moveTo(lx + 0.5, ly - LOUPE_RADIUS + 8);
  ctx.lineTo(lx + 0.5, ly - gap);
  ctx.moveTo(lx + 0.5, ly + gap);
  ctx.lineTo(lx + 0.5, ly + LOUPE_RADIUS - 8);
  ctx.stroke();

  // Calibrated tick marks along the crosshair arms.
  ctx.strokeStyle = 'rgba(22, 24, 29, 0.45)';
  ctx.beginPath();
  for (let d = 28; d < LOUPE_RADIUS - 14; d += 18) {
    ctx.moveTo(lx - d, ly - 3);
    ctx.lineTo(lx - d, ly + 3);
    ctx.moveTo(lx + d, ly - 3);
    ctx.lineTo(lx + d, ly + 3);
    ctx.moveTo(lx - 3, ly - d);
    ctx.lineTo(lx + 3, ly - d);
    ctx.moveTo(lx - 3, ly + d);
    ctx.lineTo(lx + 3, ly + d);
  }
  ctx.stroke();

  // Open center reticle ring.
  ctx.strokeStyle = '#c63b22';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(lx, ly, gap, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Precision machined outer bezel and perimeter degree graduations.
  ctx.save();
  ctx.strokeStyle = '#16181d';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(lx, ly, LOUPE_RADIUS, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(22, 24, 29, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(lx, ly, LOUPE_RADIUS + 6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#16181d';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let deg = 0; deg < 360; deg += 15) {
    const a = (deg * Math.PI) / 180;
    const major = deg % 45 === 0;
    const r0 = LOUPE_RADIUS;
    const r1 = LOUPE_RADIUS + (major ? 10 : 5);
    ctx.moveTo(lx + Math.cos(a) * r0, ly + Math.sin(a) * r0);
    ctx.lineTo(lx + Math.cos(a) * r1, ly + Math.sin(a) * r1);
  }
  ctx.stroke();

  // Attached zoom pill readout at the lower-right rim of the loupe.
  const badgeX = lx + LOUPE_RADIUS * 0.62;
  const badgeY = ly + LOUPE_RADIUS * 0.78;
  const label = `${ZOOM.toFixed(1)}× · ${Math.round(lx)},${Math.round(ly)}`;
  ctx.font = `600 10px ${MONO}`;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = '#16181d';
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY - 10, tw + 14, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#f4f2ec';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, badgeX + 7, badgeY);
  ctx.restore();

  coordEl.textContent = `X ${String(Math.round(lx)).padStart(4, '0')} · Y ${String(Math.round(ly)).padStart(4, '0')}`;
}

new ResizeObserver(resize).observe(stage);
resize();
render();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const blend = 1 - Math.exp(-FOLLOW_RATE * dt);
  loupe.x += (target.x - loupe.x) * blend;
  loupe.y += (target.y - loupe.y) * blend;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
