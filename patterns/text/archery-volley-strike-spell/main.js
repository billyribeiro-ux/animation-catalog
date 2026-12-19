/**
 * Archery volley that spells a word. Thirteen arrows arc in from the right edge and thud
 * into a straw boss one after another, each quivering around its entry point as it lands,
 * until the cluster of shafts spells TRUE across the gold. Every frame is a pure function
 * of the seconds since the fonts settled, so the volley warms up, replays and captures
 * identically from any starting moment.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'TRUE'; // the headline the shafts spell
const LAUNCH_T0 = 1.9; // seconds before the first arrow leaves the string
const LAUNCH_GAP = 0.068; // seconds between arrows in the volley; 12 gaps < FLIGHT_S, so the
// whole end of thirteen is in the air together before the first shaft lands
const FLIGHT_S = 1.1; // seconds one arrow spends in the air
const THUD_RING_S = 0.34; // seconds the dust ring lives after a thud
const QUIVER_DECAY = 3.2; // per-second decay of a landed shaft's quiver
const WOBBLE_DECAY = 9; // per-second decay of the target's thud shake
const TRAIL_S = 0.45; // seconds a flight streak stays visible

// Letter skeletons: clear block capitals on a 170-unit-tall grid, each letter 80-102 units
// wide (R's leg pokes a little past its 84-unit bowl). One stroke is one arrow:
// [x0, y0, x1, y1], tail at (x0, y0), head at (x1, y1), drawn in writing direction, so each
// head lands on an end or a corner of its own letter and never inside the letter's silhouette
// or against the next one.
const GLYPHS = {
  T: [
    [0, 0, 84, 0],
    [42, 0, 42, 170],
  ],
  R: [
    [0, 0, 0, 170],
    [0, 0, 84, 0],
    [84, 0, 84, 85],
    [84, 85, 102, 170],
  ],
  U: [
    [0, 0, 0, 170],
    [0, 170, 84, 170],
    [84, 170, 84, 0],
  ],
  E: [
    [0, 0, 0, 170],
    [0, 0, 80, 0],
    [0, 85, 64, 85],
    [0, 170, 80, 170],
  ],
};
// ----------------------------------------------------------------------------------------------

const RING_R = [1, 0.86, 0.66, 0.46, 0.26];
const RING_C = ['#f3eee0', '#2c2c31', '#3d7db3', '#c94f3d', '#e8b13a'];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const shaftsEl = document.querySelector('[data-shafts]');
const scoreEl = document.querySelector('[data-score]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clamp01 = (v) => clamp(v, 0, 1);
const smooth = (e0, e1, x) => {
  const k = clamp01((x - e0) / (e1 - e0));
  return k * k * (3 - 2 * k);
};
const mixAngle = (a, b, k) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};
const mod = (a, n) => ((a % n) + n) % n;

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let R = 100;
let horizon = 0;
let arrows = [];
let t0 = -1;

function buildArrows() {
  arrows = [];
  const LH = R * 0.66;
  const u = LH / 170;
  const GAP = clamp(LH * 0.15, 18, 34); // clear air between letters; >= 24 px at 720p
  const widths = [...WORD].map(
    (ch) => Math.max(...GLYPHS[ch].map((st) => Math.max(st[0], st[2]))) * u
  );
  const total = widths.reduce((a, b) => a + b, 0) + (WORD.length - 1) * GAP;
  const y0 = cy - LH / 2;
  let lx = cx - total / 2;
  [...WORD].forEach((ch, li) => {
    GLYPHS[ch].forEach((st) => {
      const tail = { x: lx + st[0] * u, y: y0 + st[1] * u };
      const tip = { x: lx + st[2] * u, y: y0 + st[3] * u };
      arrows.push({
        tail,
        tip,
        L: Math.hypot(tip.x - tail.x, tip.y - tail.y),
        // Launch height fans across 0.18-0.62 H in shuffled order, so the volley streams
        // into the frame over the whole sky right of the copy, none of it off-screen.
        sy0: H * (0.18 + 0.44 * (((arrows.length * 5 + 3) % 13) / 12)),
        launch: LAUNCH_T0 + arrows.length * LAUNCH_GAP,
      });
    });
    lx += widths[li] + GAP;
  });
}

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W * 0.62;
  cy = H * 0.52;
  horizon = H * 0.82;
  R = clamp(Math.min(H * 0.345, W * 0.205), 110, 330);
  buildArrows();
}

// Position and heading of an arrow in flight at time t. The tip rides a quadratic arc from
// off-screen right to its entry point; near the end the heading blends into the stroke's own
// direction so the arrow arrives aligned with the letter it becomes.
function flightPose(a, i, t, wantDir) {
  const k = clamp01((t - a.launch) / FLIGHT_S);
  const S = { x: W + 40, y: a.sy0 };
  const P = a.tip;
  // The control point lifts each arc, but is capped so the whole curve (control points
  // included) stays below the 0.07 H line: no shaft is ever cut by the top edge, and the
  // low arcs keep the flight over the sky right of the copy block.
  const ceil = H * 0.07 + 8;
  const room = Math.max(0, Math.min(S.y, P.y) - ceil);
  const C = {
    x: (S.x + P.x) / 2,
    y: Math.min(S.y, P.y) - Math.min(H * (0.1 + (i % 4) * 0.05), room * 0.85),
  };
  const q = 1 - k;
  const x = q * q * S.x + 2 * q * k * C.x + k * k * P.x;
  const y = q * q * S.y + 2 * q * k * C.y + k * k * P.y;
  let fwd = 0;
  if (wantDir) {
    const dx = 2 * q * (C.x - S.x) + 2 * k * (P.x - C.x);
    const dy = 2 * q * (C.y - S.y) + 2 * k * (P.y - C.y);
    const final = Math.atan2(a.tip.y - a.tail.y, a.tip.x - a.tail.x);
    fwd = mixAngle(Math.atan2(dy, dx), final, smooth(0.55, 1, k));
  }
  return { x, y, fwd };
}

// One arrow, head at (x, y) pointing along fwd, shaft trailing back a length L. In flight
// the shaft keeps its wood body against the pale sky; once landed it is a stroke of
// lettering, so it turns bone with a dark outline that stands on red, gold, blue and black
// alike, with the fletching one quiet colour.
function drawArrow(x, y, fwd, L, landed) {
  const dX = Math.cos(fwd);
  const dY = Math.sin(fwd);
  const pX = -dY;
  const pY = dX;
  // A landed stroke keeps the letter's fine skeleton; a flying arrow carries a fuller head,
  // fletching and shaft so the volley reads as real arrows from across the page.
  const headL = landed ? Math.max(13, R * 0.072) : Math.max(15, R * 0.082);
  const headW = headL * 0.42;
  const fl = landed ? clamp(L * 0.3, 14, 26) : clamp(L * 0.26, 16, 30);
  const sw = landed ? Math.max(4.5, R * 0.026) : Math.max(5.5, R * 0.031);
  const body = landed ? '#f3e3c0' : '#9c6d42';
  const dark = landed ? '#2c2c31' : '#43301f';
  const bx = x - dX * headL * 0.55;
  const by = y - dY * headL * 0.55;
  const tx = x - dX * (L - fl * 0.55);
  const ty = y - dY * (L - fl * 0.55);
  ctx.lineCap = 'round';
  ctx.strokeStyle = dark;
  ctx.lineWidth = sw + (landed ? 3.5 : 3);
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.strokeStyle = body;
  ctx.lineWidth = sw;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + dX * 3, y + dY * 3);
  ctx.lineTo(x - dX * headL * 0.7 + pX * headW, y - dY * headL * 0.7 + pY * headW);
  ctx.lineTo(x - dX * headL * 0.7 - pX * headW, y - dY * headL * 0.7 - pY * headW);
  ctx.closePath();
  ctx.fillStyle = landed ? '#f3e3c0' : '#454d55';
  ctx.fill();
  ctx.strokeStyle = landed ? '#2c2c31' : '#3a4046';
  ctx.lineWidth = landed ? 1.8 : 1.4;
  ctx.stroke();
  for (let s = -1; s <= 1; s += 2) {
    ctx.beginPath();
    ctx.moveTo(x - dX * (L - fl) + pX * s * 2, y - dY * (L - fl) + pY * s * 2);
    ctx.lineTo(x - dX * L + pX * s * 10, y - dY * L + pY * s * 10);
    ctx.lineTo(x - dX * (L - fl * 0.35) + pX * s * 10, y - dY * (L - fl * 0.35) + pY * s * 10);
    ctx.lineTo(x - dX * (L - fl * 0.8) + pX * s * 2, y - dY * (L - fl * 0.8) + pY * s * 2);
    ctx.closePath();
    ctx.fillStyle = landed ? '#f3e3c0' : s < 0 ? '#c23b2e' : '#f2ecdc';
    ctx.fill();
    ctx.strokeStyle = landed ? 'rgba(44, 44, 49, 0.65)' : 'rgba(60, 44, 28, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.strokeStyle = landed ? '#2c2c31' : '#3f3125';
  ctx.lineWidth = sw + 2;
  ctx.beginPath();
  ctx.moveTo(x - dX * (L - 3), y - dY * (L - 3));
  ctx.lineTo(x - dX * L, y - dY * L);
  ctx.stroke();
}

function ringScore(x, y) {
  const r = Math.hypot(x - cx, y - cy) / R;
  if (r < 0.1) return 10;
  if (r < 0.26) return 9;
  if (r < 0.46) return r < 0.36 ? 8 : 7;
  if (r < 0.66) return r < 0.56 ? 6 : 5;
  if (r < 0.86) return r < 0.76 ? 4 : 3;
  return 2;
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);

  // Sky and sun.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#f7eedb');
  sky.addColorStop(1, '#eddcbc');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon);
  const sunX = W * 0.87;
  const sunY = H * 0.15;
  const sunR = H * 0.075;
  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 3);
  halo.addColorStop(0, 'rgba(255, 246, 220, 0.85)');
  halo.addColorStop(1, 'rgba(255, 246, 220, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - sunR * 3, sunY - sunR * 3, sunR * 6, sunR * 6);
  ctx.fillStyle = '#fff4d6';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Clouds, kept in the right half so they never sit behind the copy.
  ctx.fillStyle = 'rgba(255, 252, 243, 0.8)';
  for (let i = 0; i < 2; i++) {
    const cw = W * (0.13 + i * 0.04);
    const x = W * 0.52 + mod(i * W * 0.19 + W * 0.08 - t * W * 0.007, W * 0.32);
    const y = H * (0.12 + i * 0.085);
    ctx.beginPath();
    ctx.arc(x, y, cw * 0.28, 0, Math.PI * 2);
    ctx.arc(x + cw * 0.3, y + 4, cw * 0.36, 0, Math.PI * 2);
    ctx.arc(x + cw * 0.62, y, cw * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grass.
  const grass = ctx.createLinearGradient(0, horizon, 0, H);
  grass.addColorStop(0, '#b5bc8c');
  grass.addColorStop(1, '#8e9867');
  ctx.fillStyle = grass;
  ctx.fillRect(0, horizon, W, H - horizon);
  ctx.fillStyle = 'rgba(122, 132, 82, 0.55)';
  ctx.fillRect(0, horizon - 2, W, 6);
  ctx.strokeStyle = 'rgba(84, 96, 56, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 60; i++) {
    const tx = mod(i * 167.3, W);
    const ty = horizon + 8 + mod(i * 97.7, Math.max(10, H - horizon - 14));
    const lean = Math.sin(t * 1.4 + i * 1.7) * 3;
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + lean * 0.5, ty - 7, tx + lean, ty - 13);
  }
  ctx.stroke();

  // Wind pennant on its pole, blowing the way the arrows fly.
  const poleX = cx - R - 84;
  const poleBase = horizon + H * 0.02;
  const poleTop = poleBase - H * 0.24;
  ctx.strokeStyle = '#6d5233';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(poleX, poleBase);
  ctx.lineTo(poleX, poleTop);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(poleX, poleTop, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#43301f';
  ctx.fill();
  const w1 = Math.sin(t * 2.6) * 7;
  const w2 = Math.sin(t * 2.6 + 1.4) * 9;
  ctx.beginPath();
  ctx.moveTo(poleX - 2, poleTop + 4);
  ctx.quadraticCurveTo(poleX - 38, poleTop + 2 + w1, poleX - 76, poleTop + 8 + w2);
  ctx.lineTo(poleX - 62, poleTop + 16 + w2 * 0.6);
  ctx.quadraticCurveTo(poleX - 34, poleTop + 14 + w1 * 0.6, poleX - 2, poleTop + 22);
  ctx.closePath();
  ctx.fillStyle = '#c23b2e';
  ctx.fill();

  // Target stand.
  ctx.strokeStyle = '#6d5233';
  ctx.lineWidth = Math.max(8, R * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx - R * 0.5, cy + R * 0.7);
  ctx.lineTo(cx - R * 0.82, horizon + H * 0.035);
  ctx.moveTo(cx + R * 0.5, cy + R * 0.7);
  ctx.lineTo(cx + R * 0.82, horizon + H * 0.035);
  ctx.stroke();

  // The whole boss shakes a little with each thud; stuck shafts ride along.
  let wob = 0;
  for (const a of arrows) {
    const e = t - (a.launch + FLIGHT_S);
    if (e >= 0 && e < 0.5) wob += Math.sin(e * 55) * 2.6 * Math.exp(-e * WOBBLE_DECAY);
  }
  ctx.save();
  ctx.translate(wob, wob * 0.5);

  for (let i = 0; i < RING_R.length; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, R * RING_R[i], 0, Math.PI * 2);
    ctx.fillStyle = RING_C[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 44, 26, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.105, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(96, 74, 30, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.965, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(58, 44, 24, 0.28)';
  ctx.lineWidth = R * 0.07;
  ctx.stroke();

  // Dust rings where shafts have just thudded in.
  for (const a of arrows) {
    const e = t - (a.launch + FLIGHT_S);
    if (e < 0 || e > THUD_RING_S) continue;
    const k = e / THUD_RING_S;
    ctx.beginPath();
    ctx.arc(a.tip.x, a.tip.y, 8 + k * 62, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(58, 42, 24, ${(1 - k) * 0.5})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Landed shafts, each quivering around its pinned tip.
  for (const a of arrows) {
    const e = t - (a.launch + FLIGHT_S);
    if (e < 0) continue;
    const q = Math.sin(e * 38) * 0.09 * Math.exp(-e * QUIVER_DECAY);
    const fwd = Math.atan2(a.tip.y - a.tail.y, a.tip.x - a.tail.x);
    ctx.beginPath();
    ctx.ellipse(a.tip.x, a.tip.y, 4.5, 3.2, fwd, 0, Math.PI * 2);
    ctx.fillStyle = '#2e2113';
    ctx.fill();
    drawArrow(a.tip.x, a.tip.y, fwd + q, a.L, true);
  }
  ctx.restore();

  // The volley in flight, with fading streaks behind each arrow.
  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    if (t < a.launch || t > a.launch + FLIGHT_S) continue;
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const tt = t - k * (TRAIL_S / 10);
      pts.push(tt <= a.launch ? null : flightPose(a, i, tt, false));
    }
    for (let k = 0; k < 10; k++) {
      const p1 = pts[k];
      const p0 = pts[k + 1];
      if (!p1 || !p0) continue;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = `rgba(96, 72, 48, ${(1 - (k + 1) / 11) * 0.5})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    const pose = flightPose(a, i, t, true);
    // In flight the shaft reads as a full arrow well over 110 px long; only on landing does
    // it shorten into the stroke of its letter.
    drawArrow(pose.x, pose.y, pose.fwd, Math.max(a.L, 110, R * 0.62), false);
  }

  // Readouts derived from what is actually stuck in the boss.
  let landed = 0;
  let score = 0;
  for (const a of arrows) {
    if (t >= a.launch + FLIGHT_S) {
      landed += 1;
      score += ringScore(a.tip.x, a.tip.y);
    }
  }
  const shaftText = `${String(landed).padStart(2, '0')} / ${String(arrows.length).padStart(2, '0')}`;
  const scoreText = String(score).padStart(2, '0');
  if (shaftsEl.textContent !== shaftText) shaftsEl.textContent = shaftText;
  if (scoreEl.textContent !== scoreText) scoreEl.textContent = scoreText;
}

function frame(now) {
  draw(t0 < 0 ? 0 : (now - t0) / 1000);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
document.fonts.ready.then(() => {
  t0 = performance.now() + 16;
});
new ResizeObserver(layout).observe(hero);
