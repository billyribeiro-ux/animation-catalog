/**
 * Casino payout on a blackjack table. Every frame is a pure function of one clock, in
 * seconds: chips fly in from the rail and build lipped columns on the betting circle with an
 * offset settle wobble, hold, then the croupier's rake sweeps the winnings off under the top
 * rail and the felt goes bare again before the round repeats.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6; // seconds for the full payout round before it repeats
const BUILD_T0 = 0.6; // second the first chip flies in
const CHIP_STAGGER = 0.084; // seconds between successive chips
const FLIGHT = 0.42; // seconds one chip spends in the air
const RAKE_T0 = 3.3; // second the rake enters and sweeps the stacks clear
const RAKE_MS = 2.2; // seconds the blade takes to cross the frame: slow, steady push
const PUSH_SPEED = 950; // px per second a raked chip travels once caught
const COLUMNS = [
  // x offset (in betting-circle radii), column height, clay body, edge spots, chip print
  { ox: -0.95, chips: 6, face: '#7e1f2c', edge: '#f2e9d8', label: '500' },
  { ox: -0.48, chips: 5, face: '#23407c', edge: '#f2e9d8', label: '100' },
  { ox: 0.0, chips: 4, face: '#1d1e24', edge: '#f2e9d8', label: '100' },
  { ox: 0.48, chips: 4, face: '#4e2a5e', edge: '#e8dcbf', label: '25' },
  { ox: 0.95, chips: 3, face: '#d8d2c2', edge: '#7e1f2c', label: '1' },
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const noise = new Image();
noise.src = '/assets/noise.png';

let W = 1;
let H = 1;
let circle = { x: 0, y: 0, r: 0 };
let chips = [];

// Diagonal round-robin: chip (col c, level k) takes schedule slot k*5 + ((c + k) % 5).
function layout() {
  W = Math.max(1, canvas.clientWidth);
  H = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  circle = { x: W * 0.5, y: H * 0.54, r: Math.min(W, H) * 0.36 };
  chips = [];
  COLUMNS.forEach((col, c) => {
    const x = circle.x + col.ox * circle.r;
    for (let k = 0; k < col.chips; k++) {
      const slot = k * COLUMNS.length + ((c + k) % COLUMNS.length);
      const startT = BUILD_T0 + slot * CHIP_STAGGER;
      const jitter = (((c * 5 + k) % 5) - 2) * 2.6;
      chips.push({
        c,
        k,
        col,
        x: x + jitter,
        y: circle.y + circle.r * 0.34 - k * circle.r * 0.115,
        startT,
        landT: startT + FLIGHT,
        sx: W + 80 + (slot % 5) * 26,
        sy: -60 - k * 24,
        catchT: catchTime(x + jitter),
        spin0: c * 1.31 + k * 0.5,
      });
    }
  });
}

// When the rake blade (moving right to left at constant speed over RAKE_T0..RAKE_T0+RAKE_MS)
// reaches this x. The blade is two circle-radii wide and starts 20 px past each frame edge;
// this math must mirror drawRake exactly.
function catchTime(x) {
  const half = circle.r;
  const startX = W + half + 20;
  const travel = startX + half + 20;
  const p = Math.max(0, Math.min(1, (startX - (x + circle.r * 0.22)) / travel));
  return RAKE_T0 + p * RAKE_MS;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r}, ${g}, ${b})`;
}

const easeOutCubic = (u) => 1 - (1 - u) ** 3;

function drawChip(x, y, r, face, edge, label, spin, showLabel, squash = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.scale(1, squash);
  // side wall
  ctx.fillStyle = shade(face, -46);
  ctx.beginPath();
  ctx.ellipse(0, r * 0.16, r, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  // top face
  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.14, r * 0.1, 0, 0, r * 1.15);
  grad.addColorStop(0, shade(face, 26));
  grad.addColorStop(1, shade(face, -20));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  // edge spots around the rim, placed on the squashed face ellipse
  ctx.fillStyle = edge;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(ang) * r * 0.76, Math.sin(ang) * r * 0.23, r * 0.14, r * 0.085, ang, 0, Math.PI * 2);
    ctx.fill();
  }
  // inner ring
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.lineWidth = Math.max(1.2, r * 0.055);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.6, r * 0.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (showLabel) {
    ctx.fillStyle = face === '#d8d2c2' ? 'rgba(60, 44, 24, 0.85)' : 'rgba(244, 234, 216, 0.92)';
    ctx.font = `700 ${Math.round(r * 0.36)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, r * 0.02);
  }
  ctx.restore();
}

function drawRake(t) {
  const p = Math.max(0, Math.min(1, (t - RAKE_T0) / RAKE_MS));
  if (t < RAKE_T0 - 0.05 || p >= 1.04) return;
  const half = circle.r;
  const bx = W + half + 20 + (-half - 20 - (W + half + 20)) * p; // steady right-to-left sweep
  const by = circle.y - circle.r * 0.26 - Math.sin(Math.min(1, p * 1.15) * Math.PI) * circle.r * 0.13;
  const drawBar = (x, y, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(-0.06);
    // handle up toward the dealer's corner
    ctx.strokeStyle = '#221409';
    ctx.lineWidth = Math.max(6, circle.r * 0.09);
    ctx.beginPath();
    ctx.moveTo(circle.r * 0.95, -4);
    ctx.lineTo(W * 0.9, -H * 0.24);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 220, 160, 0.25)';
    ctx.lineWidth = Math.max(2, circle.r * 0.03);
    ctx.beginPath();
    ctx.moveTo(circle.r * 0.95, -7);
    ctx.lineTo(W * 0.9, -H * 0.24 - 3);
    ctx.stroke();
    // the blade
    ctx.fillStyle = '#31200f';
    ctx.beginPath();
    ctx.roundRect(-circle.r, -circle.r * 0.09, circle.r * 2, circle.r * 0.19, circle.r * 0.09);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 216, 150, 0.3)';
    ctx.fillRect(-circle.r, -circle.r * 0.08, circle.r * 2, circle.r * 0.045);
    // brass ferrule
    ctx.fillStyle = '#b98a3c';
    ctx.beginPath();
    ctx.roundRect(circle.r * 0.88, -circle.r * 0.12, circle.r * 0.16, circle.r * 0.24, 2);
    ctx.fill();
    ctx.restore();
  };
  drawBar(bx + 26, by + 4, 0.14);
  drawBar(bx + 52, by + 8, 0.08);
  drawBar(bx, by, 1);
}

function render(t) {
  // felt
  const felt = ctx.createRadialGradient(W * 0.5, H * 0.46, circle.r * 0.4, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  felt.addColorStop(0, '#2c7351');
  felt.addColorStop(0.55, '#17452f');
  felt.addColorStop(1, '#082218');
  ctx.fillStyle = felt;
  ctx.fillRect(0, 0, W, H);
  if (noise.complete && noise.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.06;
    const pat = ctx.createPattern(noise, 'repeat');
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // printed markings
  ctx.strokeStyle = 'rgba(233, 227, 205, 0.55)';
  ctx.lineWidth = Math.max(2.5, circle.r * 0.035);
  ctx.beginPath();
  ctx.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(233, 227, 205, 0.28)';
  ctx.lineWidth = Math.max(1.5, circle.r * 0.02);
  ctx.beginPath();
  ctx.arc(circle.x, circle.y, circle.r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(233, 227, 205, 0.6)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const arcText = 'BLACKJACK PAYS 3 TO 2';
  const arcR = circle.r * 1.09;
  const span = 1.9;
  ctx.font = `700 ${Math.round(circle.r * 0.135)}px Inter, system-ui, sans-serif`;
  for (let i = 0; i < arcText.length; i++) {
    const ang = -Math.PI / 2 - span / 2 + (span * i) / (arcText.length - 1);
    ctx.save();
    ctx.translate(circle.x + Math.cos(ang) * arcR, circle.y + Math.sin(ang) * arcR);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillText(arcText[i], 0, 0);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(233, 227, 205, 0.32)';
  ctx.font = `600 ${Math.round(circle.r * 0.1)}px Inter, system-ui, sans-serif`;
  ctx.fillText('DEALER MUST STAND ON 17 · NO MORE BETS', circle.x, circle.y + circle.r * 1.16);

  // chips: shadow, then flight, then stacked build with settle wobble
  const r = circle.r * 0.22;
  for (const chip of chips) {
    const age = t - chip.landT;
    if (t < chip.startT) continue;
    if (age < 0 && t < chip.landT) {
      const u = Math.max(0, Math.min(1, (t - chip.startT) / FLIGHT));
      const e = easeOutCubic(u);
      const mx = (chip.sx + chip.x) / 2;
      const my = Math.min(chip.sy, chip.y) - circle.r * 0.9;
      const fx = (1 - e) * (1 - e) * chip.sx + 2 * (1 - e) * e * mx + e * e * chip.x;
      const fy = (1 - e) * (1 - e) * chip.sy + 2 * (1 - e) * e * my + e * e * chip.y;
      // travelling shadow on the felt
      ctx.fillStyle = 'rgba(4, 14, 9, 0.22)';
      ctx.beginPath();
      ctx.ellipse(fx, chip.y + r * 0.5, r * (0.5 + 0.5 * e), r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      drawChip(fx, fy, r, chip.col.face, chip.col.edge, chip.col.label, chip.spin0 + (1 - e) * 5.5, false);
      continue;
    }
    if (age < 0 || age > LOOP) continue;
    // raked: slide off under the rail
    const dt = t - chip.catchT;
    if (dt > 0) {
      const off = Math.min(dt * PUSH_SPEED, chip.x + r + 80);
      drawChip(chip.x - off, chip.y - off * 0.15, r, chip.col.face, chip.col.edge, chip.col.label, chip.spin0 * 0.12 + dt * 0.8, false);
      continue;
    }
    // settle wobble: decaying offset and squash right after landing
    let wx = 0;
    let sy = 1;
    if (age < 0.6) {
      const k = Math.exp(-age * 7);
      wx = Math.sin(age * 42) * circle.r * 0.042 * k;
      sy = 1 - 0.16 * Math.exp(-age * 9) * Math.cos(age * 30);
    }
    const topOfColumn = chip.k === chip.col.chips - 1 && age > 0;
    drawChip(chip.x + wx, chip.y, r, chip.col.face, chip.col.edge, chip.col.label, chip.spin0 * 0.12, topOfColumn && age > 0.25, sy);
  }

  // top rail (chips slide under it), then the rake crosses over it
  const railH = H * 0.085;
  const rail = ctx.createLinearGradient(0, 0, 0, railH);
  rail.addColorStop(0, '#3a2a18');
  rail.addColorStop(1, '#1f150a');
  ctx.fillStyle = rail;
  ctx.fillRect(0, 0, W, railH);
  ctx.fillStyle = 'rgba(255, 214, 150, 0.16)';
  ctx.fillRect(0, railH - 3, W, 3);
  ctx.fillStyle = 'rgba(6, 10, 8, 0.5)';
  ctx.fillRect(0, railH, W, H * 0.02);
  ctx.fillStyle = '#b98a3c';
  ctx.font = `700 ${Math.round(railH * 0.34)}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TABLE 21 · BLACKJACK · MINIMUM 25', W * 0.04, railH * 0.52);

  drawRake(t);

  // vignette
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.52, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(2, 8, 5, 0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

let clock0 = null;
function frame(nowMs) {
  if (clock0 === null) clock0 = nowMs;
  const t = ((nowMs - clock0) / 1000) % LOOP; // seconds
  render(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
render(0);
requestAnimationFrame(frame);
