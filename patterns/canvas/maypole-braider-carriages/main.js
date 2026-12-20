/**
 * Maypole braider on canvas 2D. Sixteen thread spools ride two counter-rotating carriages
 * (two concentric elliptical tracks running opposite ways) around four toothed horn gears.
 * Their threads converge at the guide ring where the round cord forms, and the cord is drawn
 * taut up to a take-up roll that fattens as it winds. Everything is a pure function of the
 * loop clock in a fixed 1280x720 design space, cover-fitted to the window; gradients are
 * built once and no heavy allocations happen inside the frame loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 16; // seconds in one machine cycle
const OMEGA_GEAR = 0.95; // rad/s horn gear rotation
const OMEGA_CARRIER = 0.72; // rad/s carriage orbit (the two tracks run opposite)
const TAKE_UP = 44; // px per second the cord is drawn to the roll
const T_END_TAKEUP = 10.5; // seconds until the roll is full
const CORD_TO_ROLL = 322; // px of free cord when it first reaches the roll
const ROLL_CORE = 8; // empty roll radius, design px
const ROLL_MAX = 42; // full roll radius, design px
const M_PER_PX = 0.032; // metres of cord per design pixel, for the readout
const M_SCALE = 0.84; // machine draws a touch small and left of centre, so the copy panel keeps clear of it
const M_SHIFT = -30; // machine centre x moves from 640 to 610
const M_ANCHOR_Y = 695; // vertical anchor near the floor line, so the machine keeps its ground
const PLATE_Y = 568;
const RING_Y = 448;
const GEAR_R = 46; // horn gear wheel radius, design px
const GEAR_E = 0.24; // table-plane foreshortening (ry/rx of a wheel lying on the plate)
const GEAR_TOOTH = 16 * (Math.PI / 180); // tooth half-width at the tip
const GEAR_FOOT = 19 * (Math.PI / 180); // tooth half-width at the root
const GEARS = [
  { x: 892, y: 568, dir: 1, ph: 0.5 }, // outer track, right end; turns with the outer carriage
  { x: 388, y: 568, dir: 1, ph: 2.1 }, // outer track, left end
  { x: 727.5, y: 535.1, dir: -1, ph: 3.6 }, // inner track; turns against it
  { x: 552.5, y: 600.9, dir: -1, ph: 5.0 }, // inner track
];
const TRACKS = [
  { rx: 252, ry: 56, dir: 1 },
  { rx: 175, ry: 38, dir: -1 },
];
const THREADS = ['#b3542e', '#d9cdb4', '#7a8a5e', '#5e7385'];
// ---------------------------------------------------------------------------------------------

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

const CARRIERS = [];
// Phase offsets put one carrier of each track on a gear hub at the first beat (t = 1.3 s),
// so the first frame already shows a spool seated on its horn gear.
for (let i = 0; i < 8; i++) CARRIERS.push({ track: 0, phase: (i * Math.PI) / 4 - 0.151 });
for (let i = 0; i < 8; i++) CARRIERS.push({ track: 1, phase: (i * Math.PI) / 4 + 0.674 });

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chips = {
  cord: document.querySelector('[data-cord]'),
  stage: document.querySelector('[data-stage]'),
};
document.querySelector('[data-horns]').textContent = ((OMEGA_GEAR * 60) / (2 * Math.PI)).toFixed(1) + ' RPM';
const chipCache = {};
function setChip(el, key, text) {
  if (chipCache[key] !== text) {
    chipCache[key] = text;
    el.textContent = text;
  }
}

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let K = 1;
let OX = 0;
let OY = 0;
function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  K = Math.max(W / 1280, H / 720);
  OX = (W - 1280 * K) / 2;
  OY = (H - 720 * K) / 2;
}
new ResizeObserver(layout).observe(hero);
layout();

const poolGrad = ctx.createRadialGradient(640, 430, 40, 640, 430, 620);
poolGrad.addColorStop(0, 'rgba(216,172,100,0.17)');
poolGrad.addColorStop(1, 'rgba(216,172,100,0)');
const floorGrad = ctx.createLinearGradient(0, 470, 0, 720);
floorGrad.addColorStop(0, 'rgba(8,10,12,0)');
floorGrad.addColorStop(1, 'rgba(8,10,12,0.55)');

if (document.fonts && document.fonts.load) document.fonts.load('600 15px "Inter Var"').catch(() => {});

function carrierPos(C, t) {
  const a = C.track === 0 ? t * OMEGA_CARRIER + C.phase : -t * OMEGA_CARRIER + C.phase;
  const T = TRACKS[C.track];
  return [640 + Math.cos(a) * T.rx, PLATE_Y + Math.sin(a) * T.ry];
}

function drawMachine(t) {
  // frame posts and top beam
  ctx.fillStyle = '#343a41';
  ctx.fillRect(332, 136, 32, 366);
  ctx.fillRect(916, 136, 32, 366);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(332, 136, 5, 366);
  ctx.fillRect(916, 136, 5, 366);
  ctx.fillStyle = '#2c3238';
  ctx.fillRect(318, 488, 60, 16);
  ctx.fillRect(902, 488, 60, 16);
  ctx.fillStyle = '#3a4148';
  ctx.fillRect(320, 96, 640, 40);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(320, 96, 640, 4);
  ctx.fillStyle = '#4c545c';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(360 + i * 80, 116, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // pedestal with a cast label
  ctx.fillStyle = '#262b31';
  ctx.beginPath();
  ctx.moveTo(508, 644);
  ctx.lineTo(772, 644);
  ctx.lineTo(754, 720);
  ctx.lineTo(526, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(540, 660, 200, 8);
  ctx.fillStyle = '#8b95a1';
  ctx.font = '600 15px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAYPOLE BRAIDER · No. 4', 640, 696);
  // guide ring bracket
  ctx.fillStyle = '#2c3238';
  ctx.fillRect(636, RING_Y, 8, 46);
}

function drawPlate() {
  ctx.fillStyle = '#333941';
  ctx.beginPath();
  ctx.ellipse(640, PLATE_Y, 316, 78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4d555e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(640, PLATE_Y, 316, 78, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(12,15,18,0.6)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(640, PLATE_Y, 252, 56, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(640, PLATE_Y, 175, 38, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(196,206,216,0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(640, PLATE_Y - 3, 252, 56, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(640, PLATE_Y - 3, 175, 38, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
}

function drawGears(t) {
  for (const G of GEARS) {
    const th = G.dir * OMEGA_GEAR * t + G.ph;
    const ri = GEAR_R - 6;
    const ro = GEAR_R + 13;
    const pt = (a, r) => [G.x + Math.cos(a) * r, G.y + Math.sin(a) * r * GEAR_E];
    // toothed silhouette lying in the table plane: eight teeth round one dark-rimmed wheel
    ctx.beginPath();
    let first = true;
    for (let k = 0; k < 8; k++) {
      const a = th + (k * Math.PI) / 4;
      for (const [pa, pr] of [[a - GEAR_FOOT, ri], [a - GEAR_TOOTH, ro], [a + GEAR_TOOTH, ro], [a + GEAR_FOOT, ri]]) {
        const [px, py] = pt(pa, pr);
        if (first) {
          ctx.moveTo(px, py);
          first = false;
        } else ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
    ctx.fillStyle = '#8b96a3';
    ctx.fill();
    ctx.strokeStyle = '#1b1f24';
    ctx.lineWidth = 2;
    ctx.stroke();
    // the wheel's face, then the dark rim band the teeth stand out from
    ctx.fillStyle = '#566069';
    ctx.beginPath();
    ctx.ellipse(G.x, G.y, GEAR_R - 5, (GEAR_R - 5) * GEAR_E, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#23282e';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(196,206,216,0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(G.x, G.y, GEAR_R - 11, (GEAR_R - 11) * GEAR_E, 0, 0, Math.PI * 2);
    ctx.stroke();
    // the marked tooth, bright, shows the turn between stills
    ctx.beginPath();
    const mark = [[th - GEAR_FOOT, ri], [th - GEAR_TOOTH, ro], [th + GEAR_TOOTH, ro], [th + GEAR_FOOT, ri]];
    mark.forEach(([pa, pr], idx) => {
      const [px, py] = pt(pa, pr);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = '#c6cfd8';
    ctx.fill();
    ctx.strokeStyle = '#262b31';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // hub the carrier seats on, with a dot that runs round it
    ctx.fillStyle = '#6e7883';
    ctx.beginPath();
    ctx.ellipse(G.x, G.y, 8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b6bfc8';
    ctx.beginPath();
    ctx.arc(G.x + Math.cos(th) * 4, G.y + Math.sin(th) * 4 * GEAR_E, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 2;
}

function drawCarriers(t) {
  const order = CARRIERS.map((C, i) => ({ i, p: carrierPos(C, t) })).sort((a, b) => a.p[1] - b.p[1]);
  for (const { i, p } of order) {
    const sx = p[0];
    const sy = p[1];
    ctx.fillStyle = THREADS[i % 4];
    rr(sx - 12, sy - 46, 24, 44, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(28,20,10,0.28)';
    ctx.fillRect(sx - 12, sy - 36, 24, 4);
    ctx.fillRect(sx - 12, sy - 26, 24, 4);
    ctx.fillRect(sx - 12, sy - 16, 24, 4);
    ctx.fillStyle = '#8f7136';
    rr(sx - 17, sy - 52, 34, 8, 3);
    ctx.fill();
    rr(sx - 17, sy - 10, 34, 8, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(sx - 8, sy - 45, 4, 40);
    ctx.fillStyle = '#23282d';
    rr(sx - 18, sy - 4, 36, 9, 4);
    ctx.fill();
  }
}

function drawThreads(t) {
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.95;
  for (let i = 0; i < CARRIERS.length; i++) {
    const p = carrierPos(CARRIERS[i], t);
    ctx.strokeStyle = THREADS[i % 4];
    ctx.beginPath();
    ctx.moveTo(p[0], p[1] - 53);
    ctx.quadraticCurveTo((p[0] + 640) / 2, (p[1] - 53 + 440) / 2 + 14, 640, 440);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2;
}

function drawCord(topY, takenPx) {
  ctx.fillStyle = '#566069';
  ctx.fillRect(631, topY, 18, RING_Y - topY + 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(631, topY, 18, RING_Y - topY + 2);
  ctx.clip();
  const off = takenPx % 26;
  for (let y = topY - 26; y < RING_Y + 13; y += 13) {
    const idx = Math.floor((y + off) / 13);
    const c1 = THREADS[((idx % 4) + 4) % 4];
    const c2 = THREADS[(((idx + 2) % 4) + 4) % 4];
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = c1;
    ctx.beginPath();
    ctx.moveTo(631, y + 10);
    ctx.lineTo(649, y + 2);
    ctx.stroke();
    ctx.strokeStyle = c2;
    ctx.beginPath();
    ctx.moveTo(649, y + 10);
    ctx.lineTo(631, y + 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(631, topY, 2, RING_Y - topY);
  ctx.fillRect(647, topY, 2, RING_Y - topY);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(639, topY, 2, RING_Y - topY);
  ctx.restore();
}

function drawRing() {
  ctx.strokeStyle = '#4c545c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(640, RING_Y, 27, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#14161a';
  ctx.beginPath();
  ctx.ellipse(640, RING_Y, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
}

function drawRoll(r) {
  ctx.fillStyle = '#2e343a';
  rr(554, 72, 16, 92, 4);
  ctx.fill();
  rr(710, 72, 16, 92, 4);
  ctx.fill();
  ctx.fillStyle = '#22262a';
  rr(570, 106, 140, 24, 3);
  ctx.fill();
  if (r > ROLL_CORE + 0.5) {
    const top = 118 - r;
    const h = 2 * r;
    ctx.fillStyle = '#a08754';
    rr(570, top, 140, h, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(56,42,20,0.3)';
    for (let y = top + 6; y < top + h - 4; y += 7) ctx.fillRect(572, y, 136, 2);
    ctx.fillStyle = 'rgba(255,240,210,0.25)';
    ctx.fillRect(572, top + 2, 136, 3);
  }
}

function render(t) {
  const takenPx = TAKE_UP * Math.min(t, T_END_TAKEUP);
  const wf = clamp01((takenPx - CORD_TO_ROLL) / 128);
  const rollR = ROLL_CORE + (ROLL_MAX - ROLL_CORE) * wf;
  const topY = takenPx < CORD_TO_ROLL ? RING_Y - takenPx : 118 + rollR;

  ctx.setTransform(DPR * K, 0, 0, DPR * K, DPR * OX, DPR * OY);
  ctx.fillStyle = '#17191d';
  ctx.fillRect(-4, -4, 1288, 728);
  ctx.fillStyle = poolGrad;
  ctx.fillRect(-4, -4, 1288, 728);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 470, 1280, 254);
  ctx.save();
  ctx.translate(640 + M_SHIFT, M_ANCHOR_Y);
  ctx.scale(M_SCALE, M_SCALE);
  ctx.translate(-640, -M_ANCHOR_Y);
  drawMachine(t);
  drawPlate();
  drawGears(t);
  drawCarriers(t);
  drawThreads(t);
  drawCord(topY, takenPx);
  drawRing();
  drawRoll(rollR);
  ctx.restore();

  const veil = Math.max(1 - Math.min(1, t / 0.5), Math.max(0, (t - 15.2) / 0.7));
  if (veil > 0.004) {
    ctx.globalAlpha = Math.min(1, veil);
    ctx.fillStyle = '#17191d';
    ctx.fillRect(-4, -4, 1288, 728);
    ctx.globalAlpha = 1;
  }

  setChip(chips.cord, 'cord', (takenPx * M_PER_PX).toFixed(1) + ' M');
  setChip(chips.stage, 'stage', takenPx < CORD_TO_ROLL ? 'BRAIDING' : t < T_END_TAKEUP ? 'WINDING' : 'ROLL FULL');
}

let t0 = null;
function frame(nowMs) {
  if (t0 === null) t0 = nowMs;
  const t = ((nowMs - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}
render(0);
requestAnimationFrame(frame);
