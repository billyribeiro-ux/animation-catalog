/**
 * Dance-pad beat. Arrows rise through four neon lanes on a fixed beat schedule toward a
 * judgment bar. The first tap starts the round and pulls the nearest arrow in that lane
 * onto the bar for a PERFECT burst: the combo builds and the marquee bulbs light. While
 * the round is live, an arrow that crosses the bar untapped is judged MISS and its lane
 * panel dims for a while.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BPM = 100; // beat rate the spawn schedule and the light pulse follow
const BEAT = 60 / BPM;
const SCHEDULE = [0, 1, 2, 3]; // lane played on each beat: a strict four-lane cycle
const TRAVEL = 2.4; // seconds an arrow takes to rise from the base to the bar (exactly 4 beats)
const CLOCK_OFFSET = 5.4; // seconds added to the clock so arrows are mid-flight on load
const SNAP_S = 0.24; // seconds a tapped arrow takes to pull onto the bar
const BURST_LIFE = 0.95; // seconds the PERFECT ring burst stays on screen
const TAG_LIFE = 1.2; // seconds the PERFECT and MISS tags hold
const MISS_DIM_S = 1.8; // seconds a lane panel stays dimmed after a miss
const STANDBY_BULBS = 2; // bulbs softly lit before the first tap
const MAX_BULBS = 8; // bulbs on the marquee
const HUES = ['#ff5d8f', '#43d9ff', '#ffc857', '#9d7bff'];
// -----------------------------------------------------------------------------------------------

const board = document.querySelector('.board');
const canvas = board.querySelector('canvas');
const ctx = canvas.getContext('2d');
const elCombo = document.querySelector('[data-combo]');
const elPerfect = document.querySelector('[data-perfect]');
const elMiss = document.querySelector('[data-miss]');
const elStatus = document.querySelector('[data-status]');
const statusBox = document.querySelector('.status');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let U = 1;
let bgGrad = null;
let horizonGrad = null;
let vignette = null;

const game = {
  live: false,
  combo: 0,
  perfect: 0,
  miss: 0,
  snapped: new Set(),
  missed: new Set(),
  snaps: [],
  bursts: [],
  tags: [],
  misses: [],
  padTap: [-9, -9, -9, -9],
  pointer: { x: 0, y: 0, on: false },
};

const mod = (k, n) => ((k % n) + n) % n;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')';
};

function layout() {
  W = Math.max(1, board.clientWidth);
  H = Math.max(1, board.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = H / 640;
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#130b28');
  bgGrad.addColorStop(0.55, '#0c0818');
  bgGrad.addColorStop(1, '#080512');
  horizonGrad = ctx.createLinearGradient(0, H * 0.06, 0, H * 0.5);
  horizonGrad.addColorStop(0, 'rgba(255,93,143,0)');
  horizonGrad.addColorStop(0.42, 'rgba(255,93,143,0.16)');
  horizonGrad.addColorStop(0.62, 'rgba(157,63,255,0.05)');
  horizonGrad.addColorStop(1, 'rgba(157,63,255,0)');
  vignette = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.2, W / 2, H * 0.5, H * 0.9);
  vignette.addColorStop(0, 'rgba(6,3,14,0)');
  vignette.addColorStop(1, 'rgba(6,3,14,0.45)');
  game.pointer.x = W / 2;
  game.pointer.y = H * 0.5;
  game.pointer.on = true;
}
new ResizeObserver(layout).observe(board);
layout();

function eachArrow(t, cb) {
  const k0 = Math.floor(t / BEAT);
  const kStart = k0 - Math.ceil(TRAVEL / BEAT) - 1;
  for (let k = kStart; k <= k0 + 1; k++) {
    const p = (t - k * BEAT) / TRAVEL;
    if (p <= 0.02 || p > 1.14) continue;
    cb(SCHEDULE[mod(k, SCHEDULE.length)], p, k);
  }
}

let tNow = CLOCK_OFFSET;

function tap(x, y) {
  game.pointer.x = x;
  game.pointer.y = y;
  game.pointer.on = true;
  const lane = Math.min(3, Math.max(0, Math.floor((x / W) * 4)));
  if (!game.live) {
    game.live = true;
    elStatus.textContent = 'Live · ' + BPM + ' BPM — tap the bar';
    statusBox.classList.add('is-live');
  }
  game.padTap[lane] = tNow;
  let bestK = -1;
  let bestP = 0;
  eachArrow(tNow, (l, p, k) => {
    if (l !== lane || p >= 0.99 || game.snapped.has(k) || game.missed.has(k)) return;
    if (p > bestP) {
      bestP = p;
      bestK = k;
    }
  });
  if (bestK >= 0) {
    game.snapped.add(bestK);
    game.snaps.push({ lane, p0: bestP, t0: tNow });
  }
}

board.addEventListener('pointerdown', (e) => {
  const r = board.getBoundingClientRect();
  tap(e.clientX - r.left, e.clientY - r.top);
});
board.addEventListener('pointermove', (e) => {
  const r = board.getBoundingClientRect();
  game.pointer.x = e.clientX - r.left;
  game.pointer.y = e.clientY - r.top;
  game.pointer.on = true;
});

function step() {
  const t = tNow;
  eachArrow(t, (lane, p, k) => {
    if (game.live && p >= 1 && !game.missed.has(k) && !game.snapped.has(k)) {
      game.missed.add(k);
      game.miss += 1;
      elMiss.textContent = String(game.miss);
      game.misses.push({ lane, t });
      game.tags.push({ kind: 'MISS', lane, t });
    }
  });
  for (let i = game.snaps.length - 1; i >= 0; i--) {
    const s = game.snaps[i];
    if (t - s.t0 < SNAP_S) continue;
    game.snaps.splice(i, 1);
    game.combo += 1;
    game.perfect += 1;
    elCombo.textContent = String(game.combo);
    elPerfect.textContent = String(game.perfect);
    const tHit = s.t0 + SNAP_S;
    game.bursts.push({ lane: s.lane, t: tHit });
    game.tags.push({ kind: 'PERFECT', lane: s.lane, t: tHit });
    game.padTap[s.lane] = tHit;
  }
}

function arrowY(p) {
  const barY = H * 0.24;
  const baseY = H * 0.985;
  if (p <= 1) return baseY + (barY - baseY) * p;
  return barY - ((p - 1) / 0.14) * (barY - H * 0.07);
}

function drawChevron(cx, cy, s, fill, stroke, alpha, lw) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.52);
  ctx.lineTo(cx + s * 0.46, cy - s * 0.02);
  ctx.lineTo(cx + s * 0.21, cy - s * 0.02);
  ctx.lineTo(cx + s * 0.21, cy + s * 0.5);
  ctx.lineTo(cx - s * 0.21, cy + s * 0.5);
  ctx.lineTo(cx - s * 0.21, cy - s * 0.02);
  ctx.lineTo(cx - s * 0.46, cy - s * 0.02);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  ctx.restore();
}

function drawArrow(lane, p, alpha, hot) {
  const laneW = W / 4;
  const cx = (lane + 0.5) * laneW;
  const s = laneW * 0.5;
  drawChevron(cx, arrowY(p), s, hexA(HUES[lane], 0.88 * alpha), hot ? 'rgba(255,255,255,0.9)' : hexA('#ffffff', 0.32 * alpha), alpha, hot ? 3 : 2);
}

function render(t) {
  const barY = H * 0.24;
  const laneW = W / 4;
  const s = laneW * 0.5;
  const beatFrac = (t / BEAT) % 1;
  const pulse = Math.pow(1 - beatFrac, 2.4);

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = horizonGrad;
  ctx.fillRect(0, H * 0.06, W, H * 0.44);

  ctx.strokeStyle = 'rgba(157,123,255,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 4; i++) {
    ctx.moveTo(i * laneW, H * 0.1);
    ctx.lineTo(i * laneW, H);
  }
  for (let y = H * 0.1; y < H * 0.85; y += H * 0.055) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Arrows: schedule-driven ones, then the arrow a tap is pulling onto the bar.
  eachArrow(t, (lane, p, k) => {
    if (game.snapped.has(k)) return;
    const fade = p > 1 ? clamp01((1.14 - p) / 0.14) : 1;
    drawArrow(lane, p, 0.55 + 0.4 * fade, false);
  });
  for (const snap of game.snaps) {
    const q = clamp01((t - snap.t0) / SNAP_S);
    const p = Math.min(snap.p0 + (1 - snap.p0) * easeOutCubic(q), 1.001);
    drawArrow(snap.lane, p, 1, true);
  }

  // Checker floor: arrows rise out from behind its leading edge.
  const bandTop = H * 0.845;
  const rows = [
    [bandTop, H * 0.895],
    [H * 0.895, H * 0.95],
    [H * 0.95, H],
  ];
  rows.forEach(([y0, y1], r) => {
    const n = 8;
    const tw = W / n;
    const off = (r % 2) * tw * 0.5;
    for (let c = -1; c <= n; c++) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#181132' : '#231a48';
      ctx.fillRect(c * tw + off, y0, tw, y1 - y0 + 0.5);
    }
  });
  ctx.fillStyle = 'rgba(255,93,143,0.55)';
  ctx.fillRect(0, bandTop, W, 1.5);

  // A miss dims its lane panel for a while, then the panel relights.
  for (const m of game.misses) {
    const age = t - m.t;
    if (age < 0 || age > MISS_DIM_S) continue;
    const a = age < 0.12 ? age / 0.12 : age > MISS_DIM_S - 0.35 ? Math.max(0, (MISS_DIM_S - age) / 0.35) : 1;
    ctx.fillStyle = 'rgba(6,3,14,' + (0.55 * a).toFixed(3) + ')';
    ctx.fillRect(m.lane * laneW + 1, H * 0.1, laneW - 2, H * 0.9);
  }

  // Judgment bar.
  ctx.fillStyle = 'rgba(255,93,143,' + (0.3 + 0.3 * pulse).toFixed(3) + ')';
  ctx.fillRect(0, barY - 2, W, 4);
  ctx.fillStyle = 'rgba(255,205,224,0.85)';
  ctx.fillRect(0, barY - 0.6, W, 1.2);

  // Pads under the bar, flaring on a tap.
  for (let lane = 0; lane < 4; lane++) {
    const cx = (lane + 0.5) * laneW;
    const flare = clamp01(1 - (t - game.padTap[lane]) / 0.5);
    if (flare > 0) {
      const g = ctx.createRadialGradient(cx, barY, 2, cx, barY, s * 1.6);
      g.addColorStop(0, hexA(HUES[lane], 0.35 * flare));
      g.addColorStop(1, hexA(HUES[lane], 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - s * 1.6, barY - s * 1.6, s * 3.2, s * 3.2);
    }
    drawChevron(cx, barY, s, null, HUES[lane], 0.35 + 0.3 * pulse, 3);
  }

  // PERFECT ring bursts with sparks.
  for (const b of game.bursts) {
    const age = t - b.t;
    if (age < 0 || age > BURST_LIFE) continue;
    const q = age / BURST_LIFE;
    const cx = (b.lane + 0.5) * laneW;
    const r = (26 + 118 * easeOutCubic(q)) * U;
    const a = Math.pow(1 - q, 1.4);
    ctx.strokeStyle = hexA(HUES[b.lane], a);
    ctx.lineWidth = 1 + 5 * (1 - q);
    ctx.beginPath();
    ctx.arc(cx, barY, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hexA('#ffffff', a * 0.55);
    ctx.lineWidth = 1 + 2 * (1 - q);
    ctx.beginPath();
    ctx.arc(cx, barY, r * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hexA(HUES[b.lane], a * 0.9);
    ctx.lineWidth = 2 * (1 - q) + 0.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.4;
      const r0 = 30 * U + 34 * U * q;
      const r1 = r0 + (26 + 60 * q) * U;
      ctx.moveTo(cx + Math.cos(ang) * r0, barY + Math.sin(ang) * r0);
      ctx.lineTo(cx + Math.cos(ang) * r1, barY + Math.sin(ang) * r1);
    }
    ctx.stroke();
  }

  // PERFECT / MISS tags.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 ' + Math.round(16 * U) + 'px "Mona Sans Var", sans-serif';
  for (const g of game.tags) {
    const age = t - g.t;
    if (age < 0 || age > TAG_LIFE) continue;
    const a = age < 0.08 ? age / 0.08 : Math.max(0, 1 - Math.max(0, age - TAG_LIFE * 0.65) / (TAG_LIFE * 0.35));
    const y = g.kind === 'PERFECT' ? barY - 44 * U : barY + 56 * U;
    const label = g.kind === 'PERFECT' ? 'PERFECT' : 'MISS';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(8,4,18,' + (0.85 * a).toFixed(3) + ')';
    ctx.strokeText(label, (g.lane + 0.5) * laneW, y);
    ctx.fillStyle = g.kind === 'PERFECT' ? hexA(HUES[g.lane], a) : 'rgba(255,107,94,' + a.toFixed(3) + ')';
    ctx.fillText(label, (g.lane + 0.5) * laneW, y);
  }

  // Pointer ring on the floor.
  if (game.pointer.on) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(game.pointer.x, game.pointer.y, 14 * U, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(game.pointer.x, game.pointer.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Marquee bulbs: the streak lights them.
  const lit = game.live ? Math.min(MAX_BULBS, STANDBY_BULBS + game.combo) : STANDBY_BULBS;
  for (let i = 0; i < MAX_BULBS; i++) {
    const bx = W * (0.5 + (i - (MAX_BULBS - 1) / 2) * 0.105);
    const by = H * 0.055;
    const r = 8 * U;
    ctx.fillStyle = '#231a3c';
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    if (i < lit) {
      const g = ctx.createRadialGradient(bx, by, 1, bx, by, r * 3);
      g.addColorStop(0, 'rgba(255,217,160,' + (0.28 * (0.6 + 0.4 * pulse)).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,217,160,0)');
      ctx.fillStyle = g;
      ctx.fillRect(bx - r * 3, by - r * 3, r * 6, r * 6);
      ctx.fillStyle = 'rgba(255,224,175,' + (0.72 + 0.28 * pulse).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,224,175,0.13)';
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.86, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

function frame(nowMs) {
  tNow = nowMs / 1000 + CLOCK_OFFSET;
  step();
  render(tNow);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
