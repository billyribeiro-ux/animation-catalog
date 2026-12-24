/**
 * Swing Bridge Pivot Open.
 *
 * Plan-view maritime crossing driven by a single scrubbed ScrollTrigger timeline.
 * Scroll pivots the full-width signal-red truss span counter-clockwise on its central drum
 * from 0° to 90° so a tall ship can pass through the east channel, switches the channel signal
 * light from red to green, and then swings the span closed behind the vessel.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the bridge pivot lags behind scroll
const MAX_OPEN_DEG = 90; // full open angle at right angles to the road
const OPEN_END = 0.56; // scroll fraction when span reaches 90° and ship passes mid-channel
const CLOSE_START = 0.74; // scroll fraction when span begins closing behind the ship
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copyEl = document.querySelector('[data-copy]');
const angleEl = document.querySelector('[data-angle]');
const lampEl = document.querySelector('[data-lamp]');
const signalEl = document.querySelector('[data-signal]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(state.progress);
}

// Compute opening angle in degrees across the full open -> pass -> close cycle.
// p = 0.00 -> 0°, p = 0.28 -> 45°, p = 0.56 -> 90°, p = 0.74..1.00 -> 90°..0°
function openAngleAt(p) {
  if (p <= OPEN_END) {
    return MAX_OPEN_DEG * (p / OPEN_END);
  }
  if (p < CLOSE_START) {
    return MAX_OPEN_DEG;
  }
  const u = smooth(clamp01((p - CLOSE_START) / (1 - CLOSE_START)));
  return MAX_OPEN_DEG * (1 - u);
}

function drawWater(p) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#0a2545');
  grad.addColorStop(0.5, '#0c2f57');
  grad.addColorStop(1, '#081d38');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle bathymetric channel guide lines & current ripples
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 185, 232, 0.10)';
  ctx.lineWidth = 1;
  ctx.setLineDash([8, 10]);
  const eastLaneX = width * 0.645;
  ctx.beginPath();
  ctx.moveTo(eastLaneX, 0);
  ctx.lineTo(eastLaneX, height);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(165, 212, 248, 0.08)';
  for (let i = 0; i < 16; i++) {
    const rx = ((i * 97) % width);
    const ry = ((i * 71 - p * 120) % height + height) % height;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx, ry + 26);
    ctx.stroke();
  }
  ctx.restore();
}

function drawApproachesAndTraffic(pivotX, pivotY, spanLen, roadW, isClosed) {
  const halfSpan = spanLen / 2;
  const leftEnd = pivotX - halfSpan;
  const rightStart = pivotX + halfSpan;
  const deckHalf = roadW / 2;

  // Stone masonry abutments / quays at both ends of the swing span
  ctx.save();
  ctx.fillStyle = '#536273';
  ctx.strokeStyle = '#8b99a8';
  ctx.lineWidth = 2;
  ctx.fillRect(0, pivotY - deckHalf - 22, leftEnd, roadW + 44);
  ctx.strokeRect(0, pivotY - deckHalf - 22, leftEnd, roadW + 44);

  ctx.fillRect(rightStart, pivotY - deckHalf - 22, width - rightStart, roadW + 44);
  ctx.strokeRect(rightStart, pivotY - deckHalf - 22, width - rightStart, roadW + 44);

  // Approach asphalt roadways
  ctx.fillStyle = '#242c36';
  ctx.fillRect(0, pivotY - deckHalf, leftEnd, roadW);
  ctx.fillRect(rightStart, pivotY - deckHalf, width - rightStart, roadW);

  // Signal-red approach curbs so the full-width bridge line reads edge to edge
  ctx.fillStyle = '#c82d24';
  ctx.fillRect(0, pivotY - deckHalf - 7, leftEnd, 7);
  ctx.fillRect(0, pivotY + deckHalf, leftEnd, 7);
  ctx.fillRect(rightStart, pivotY - deckHalf - 7, width - rightStart, 7);
  ctx.fillRect(rightStart, pivotY + deckHalf, width - rightStart, 7);

  // Dashed lane centerlines
  ctx.strokeStyle = 'rgba(245, 239, 226, 0.72)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(0, pivotY);
  ctx.lineTo(leftEnd - 18, pivotY);
  ctx.moveTo(rightStart + 18, pivotY);
  ctx.lineTo(width, pivotY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Red-and-white stop barrier gates at water's edge
  const drawGate = (gx) => {
    ctx.strokeStyle = '#f5efe2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, pivotY - deckHalf + 4);
    ctx.lineTo(gx, pivotY + deckHalf - 4);
    ctx.stroke();
    ctx.strokeStyle = '#d63329';
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(gx, pivotY - deckHalf + 4);
    ctx.lineTo(gx, pivotY + deckHalf - 4);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  drawGate(leftEnd - 12);
  drawGate(rightStart + 12);

  // Queued road traffic (top-down vehicles waiting on left and right approaches)
  const drawCar = (x, y, len, wid, color, facingRight) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-len / 2, -wid / 2, len, wid, 4);
    ctx.fill();
    // Windshield
    ctx.fillStyle = '#182433';
    const wx = facingRight ? len * 0.12 : -len * 0.34;
    ctx.fillRect(wx, -wid * 0.36, len * 0.22, wid * 0.72);
    // Headlights / brake lights
    ctx.fillStyle = '#ffe9a8';
    const hx = facingRight ? len / 2 - 2 : -len / 2;
    ctx.fillRect(hx, -wid * 0.34, 2, 4);
    ctx.fillRect(hx, wid * 0.34 - 4, 2, 4);
    ctx.fillStyle = '#e6392e';
    const tx = facingRight ? -len / 2 : len / 2 - 2;
    ctx.fillRect(tx, -wid * 0.34, 2, 4);
    ctx.fillRect(tx, wid * 0.34 - 4, 2, 4);
    ctx.restore();
  };

  // Left approach queue (eastbound lane, bottom half of road)
  const leftQueue = [
    { off: 44, len: 34, wid: 16, col: '#e8dfc8' },
    { off: 94, len: 44, wid: 18, col: '#4a7ca8' },
    { off: 152, len: 32, wid: 16, col: '#d49a52' },
    { off: 202, len: 34, wid: 16, col: '#d9e0e6' },
    { off: 254, len: 38, wid: 17, col: '#7c8d9e' },
  ];
  for (const v of leftQueue) {
    const cx = leftEnd - v.off;
    if (cx > 16) drawCar(cx, pivotY + deckHalf * 0.48, v.len, v.wid, v.col, true);
  }

  // Right approach queue (westbound lane, top half of road)
  const rightQueue = [
    { off: 46, len: 36, wid: 16, col: '#f0e6d2' },
    { off: 100, len: 32, wid: 16, col: '#5f8eb8' },
    { off: 156, len: 46, wid: 18, col: '#c76f46' },
    { off: 214, len: 34, wid: 16, col: '#cfd7df' },
    { off: 266, len: 34, wid: 16, col: '#8fa1b3' },
  ];
  for (const v of rightQueue) {
    const cx = rightStart + v.off;
    if (cx < width - 16) drawCar(cx, pivotY - deckHalf * 0.48, v.len, v.wid, v.col, false);
  }

  // Signal light beacons on channel abutments
  const lightCol = isClosed ? '#e03128' : '#1ec968';
  const drawBeacon = (bx, by) => {
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fillStyle = isClosed ? 'rgba(224, 49, 40, 0.25)' : 'rgba(30, 201, 104, 0.28)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = lightCol;
    ctx.fill();
  };
  drawBeacon(leftEnd - 8, pivotY - deckHalf - 12);
  drawBeacon(rightStart + 8, pivotY - deckHalf - 12);
  drawBeacon(rightStart + 8, pivotY + deckHalf + 12);

  ctx.restore();
}

function drawCentralPier(pivotX, pivotY, spanLen) {
  ctx.save();
  // Elongated timber/stone fender dolphin aligned vertically with the channel
  const pierW = 48;
  const pierH = Math.min(spanLen * 0.88, height * 0.78);
  ctx.fillStyle = '#3c4d61';
  ctx.strokeStyle = '#7b8fa6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(pivotX - pierW / 2, pivotY - pierH / 2, pierW, pierH, pierW / 2);
  ctx.fill();
  ctx.stroke();

  // Central masonry pivot drum
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 40, 0, Math.PI * 2);
  ctx.fillStyle = '#5c6b7c';
  ctx.fill();
  ctx.strokeStyle = '#b4c2d1';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Rotation clearance ring in the water
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, spanLen / 2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(245, 239, 226, 0.14)';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
}

function drawSwingSpan(pivotX, pivotY, spanLen, roadW, angleDeg) {
  const half = spanLen / 2;
  const deckHalf = roadW / 2;
  // Rotate counter-clockwise so left arm swings down-left (away from upper-left copy card)
  // and right arm swings up-right (opening the east channel smoothly for the ship from below).
  const rad = (-angleDeg * Math.PI) / 180;

  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(rad);

  // Drop shadow on water
  ctx.fillStyle = 'rgba(3, 12, 26, 0.42)';
  ctx.fillRect(-half + 6, -deckHalf - 8 + 10, spanLen, roadW + 16);

  // Roadway asphalt deck on the moving span
  ctx.fillStyle = '#28313c';
  ctx.fillRect(-half, -deckHalf, spanLen, roadW);

  // Center dashed line
  ctx.strokeStyle = 'rgba(245, 239, 226, 0.7)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(-half + 12, 0);
  ctx.lineTo(half - 12, 0);
  ctx.stroke();
  ctx.setLineDash([]);

  // Signal-red main truss girders (top & bottom chords)
  const chordH = 9;
  ctx.fillStyle = '#d63329';
  ctx.fillRect(-half, -deckHalf - chordH, spanLen, chordH);
  ctx.fillRect(-half, deckHalf, spanLen, chordH);

  // Overhead cross-bracing steel truss in plan view
  ctx.strokeStyle = '#e04238';
  ctx.lineWidth = 3.2;
  const bays = 10;
  const bayW = spanLen / bays;
  for (let i = 0; i <= bays; i++) {
    const x = -half + i * bayW;
    // Transverse strut
    ctx.beginPath();
    ctx.moveTo(x, -deckHalf - chordH / 2);
    ctx.lineTo(x, deckHalf + chordH / 2);
    ctx.stroke();
    // Diagonal X-bracing
    if (i < bays) {
      const nx = x + bayW;
      ctx.strokeStyle = 'rgba(232, 74, 63, 0.78)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(x, -deckHalf);
      ctx.lineTo(nx, deckHalf);
      ctx.moveTo(x, deckHalf);
      ctx.lineTo(nx, -deckHalf);
      ctx.stroke();
      ctx.strokeStyle = '#e04238';
      ctx.lineWidth = 3.2;
    }
  }

  // Central pivot turntable cap & operator house
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#b8251c';
  ctx.fill();
  ctx.strokeStyle = '#f5efe2';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#f5efe2';
  ctx.fill();

  ctx.restore();
}

function drawTallShip(shipX, shipY, shipScale, moving) {
  ctx.save();
  ctx.translate(shipX, shipY);
  ctx.scale(shipScale, shipScale);

  // Foaming V-wake behind the hull (ship sails north, upward in plan view)
  if (moving) {
    ctx.save();
    ctx.strokeStyle = 'rgba(240, 247, 255, 0.42)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-18, 70);
    ctx.lineTo(-46, 175);
    ctx.moveTo(18, 70);
    ctx.lineTo(46, 175);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(182, 222, 250, 0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 78);
    ctx.lineTo(0, 160);
    ctx.stroke();
    ctx.restore();
  }

  // Bowsprit pointing north
  ctx.strokeStyle = '#e3c79b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, -76);
  ctx.lineTo(0, -112);
  ctx.stroke();

  // Wooden ship hull in plan view
  ctx.beginPath();
  ctx.moveTo(0, -82);
  ctx.bezierCurveTo(22, -52, 26, 20, 16, 74);
  ctx.lineTo(-16, 74);
  ctx.bezierCurveTo(-26, 20, -22, -52, 0, -82);
  ctx.closePath();
  ctx.fillStyle = '#704328';
  ctx.fill();
  ctx.strokeStyle = '#f2e6d0';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Inner timber deck planking
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.bezierCurveTo(16, -46, 19, 18, 12, 66);
  ctx.lineTo(-12, 66);
  ctx.bezierCurveTo(-19, 18, -16, -46, 0, -72);
  ctx.closePath();
  ctx.fillStyle = '#c49664';
  ctx.fill();

  // Three square-rigged masts & cream canvas yards seen from above
  const masts = [
    { y: -34, w: 66 },
    { y: 4, w: 78 },
    { y: 40, w: 58 },
  ];
  for (const m of masts) {
    // Yardarm spar
    ctx.strokeStyle = '#52311d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-m.w / 2, m.y);
    ctx.lineTo(m.w / 2, m.y);
    ctx.stroke();

    // Billowing cream sail in plan view
    ctx.beginPath();
    ctx.moveTo(-m.w * 0.44, m.y);
    ctx.quadraticCurveTo(0, m.y - 16, m.w * 0.44, m.y);
    ctx.quadraticCurveTo(0, m.y - 5, -m.w * 0.44, m.y);
    ctx.fillStyle = '#f5efe2';
    ctx.fill();
    ctx.strokeStyle = 'rgba(16, 32, 51, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Mast cap
    ctx.beginPath();
    ctx.arc(0, m.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#3d2414';
    ctx.fill();
  }

  ctx.restore();
}

function draw(rawP) {
  const p = clamp01(rawP);
  const angleDeg = openAngleAt(p);
  const isGreen = angleDeg >= 72 && p < CLOSE_START;

  const pivotX = width * 0.50;
  const pivotY = height * 0.53;
  // Keep vertical rotated span inside viewport height while approaches extend edge to edge
  const spanLen = Math.min(height * 0.84, width * 0.52);
  const roadW = 54;

  // East navigable channel center (between central pier and right abutment)
  const shipX = pivotX + spanLen * 0.28;
  // Ship progress:
  // p = 0.00 -> waiting at south edge (y = height + 72)
  // p = 0.28 (half turn 45°) -> bow entering frame (y = height * 0.88, bowsprit at ~0.72H)
  // p = 0.56 (open 90°) -> passing right through mid-channel (y = pivotY)
  // p = 0.78 -> cleared past north edge (y = -130)
  let shipY;
  if (p <= 0.28) {
    shipY = lerp(height + 132, height * 0.88, p / 0.28);
  } else if (p <= OPEN_END) {
    shipY = lerp(height * 0.88, pivotY, (p - 0.28) / (OPEN_END - 0.28));
  } else if (p <= CLOSE_START) {
    shipY = lerp(pivotY, -140, (p - OPEN_END) / (CLOSE_START - OPEN_END));
  } else {
    shipY = -160;
  }

  ctx.save();
  ctx.scale(dpr, dpr);

  drawWater(p);
  drawCentralPier(pivotX, pivotY, spanLen);
  drawApproachesAndTraffic(pivotX, pivotY, spanLen, roadW, !isGreen);
  drawTallShip(shipX, shipY, Math.min(1, height / 700), p > 0.04 && p < CLOSE_START);
  drawSwingSpan(pivotX, pivotY, spanLen, roadW, angleDeg);

  // Subtle compass rose & degree arc near central pivot when turning
  if (angleDeg > 2) {
    const arcR = spanLen * 0.19;
    ctx.save();
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, arcR, 0, (-angleDeg * Math.PI) / 180, true);
    ctx.strokeStyle = 'rgba(245, 239, 226, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // Update cream copy card HUD
  angleEl.textContent = `${String(Math.round(angleDeg)).padStart(2, '0')}°`;
  lampEl.classList.toggle('green', isGreen);
  signalEl.textContent = isGreen ? 'Channel Green' : 'Channel Red';

  if (p < 0.14) {
    copyEl.textContent =
      'Span locked across the channel while road traffic queues behind the approach gates.';
  } else if (p < 0.46) {
    copyEl.textContent =
      'The signal-red truss pivots on its central drum as the tall ship’s bow enters the east channel.';
  } else if (p < CLOSE_START) {
    copyEl.textContent =
      'Span at right angles to the road. Channel light green while the tall ship passes through.';
  } else {
    copyEl.textContent =
      'Vessel clear of the basin; the channel returns to red as the span swings closed behind it.';
  }
}

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
  onUpdate() {
    draw(state.progress);
  },
});

timeline.to(state, { progress: 1 }, 0);

window.addEventListener('resize', resize);
resize();
