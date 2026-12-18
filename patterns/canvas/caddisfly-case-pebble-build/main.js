/**
 * Caddisfly case pebble build — a self-running canvas loop. A bare larva spins silk, flies
 * pebbles in one by one to ring its body, seals the case, then crawls away dragging the
 * finished tube across the streambed. Every pose is a pure function of the loop clock, so
 * the page can be warm-started and the gate's captures land on planned stages.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.2; // seconds per cycle
const BUILD_T0 = 1.4; // bare larva until here, then masoning starts
const PEBBLES = 24; // pebbles in the finished case
const PEBBLE_STEP = 0.108; // seconds between pebble pickups
const FLIGHT = 0.18; // seconds a pebble spends in the air
const CRAWL_T0 = 4.2; // case sealed and the laden crawl begins
const CRAWL_SPEED = 200; // design px per second while dragging
const CRAWL_MAX = 300; // how far the larva travels before settling
const FADE_T0 = 6.75; // fade out and restart
const CASE = { x: 415, y: 500, rx: 100, ry: 54, rot: -0.1, scale: 1.28 };
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const rand = (s) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
function ease(u) {
  u = clamp(u, 0, 1);
  return u * u * (3 - 2 * u);
}

const SEAL_T = BUILD_T0 + (PEBBLES - 1) * PEBBLE_STEP + FLIGHT;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-stage]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let offX = 0;
let offY = 0;
const stream = null;

const COLORS = ['#8a7f70', '#6e675c', '#7d6a55', '#9aa08c', '#62705e', '#a1917f'];

// Slot order runs rear tip, underside, front rim, top: the way a larva seals and builds.
const slots = [];
for (let i = 0; i < PEBBLES; i++) {
  const a = Math.PI - (i * Math.PI * 1.96) / (PEBBLES - 1);
  slots.push({ a, x: CASE.rx * Math.cos(a), y: CASE.ry * Math.sin(a) });
}
// Pre-cut pebble polygons so the frame loop allocates nothing.
const pebbles = [];
for (let i = 0; i < PEBBLES; i++) {
  const r = 11 + rand(i + 3) * 6;
  const verts = [];
  const n = 8;
  for (let v = 0; v < n; v++) {
    const va = (v / n) * TAU;
    const rr = r * (0.72 + 0.55 * rand(i * 10 + v + 41));
    verts.push([Math.cos(va) * rr, Math.sin(va) * rr]);
  }
  pebbles.push(verts);
}
const pickups = [];
for (let i = 0; i < PEBBLES; i++) {
  pickups.push([330 + rand(i + 7) * 90, 596 + rand(i + 13) * 26]);
}

function placeStart(i) {
  return BUILD_T0 + i * PEBBLE_STEP;
}
function lockedCount(t) {
  if (t < BUILD_T0 + FLIGHT) return 0;
  return clamp(Math.floor((t - BUILD_T0 - FLIGHT) / PEBBLE_STEP) + 1, 0, PEBBLES);
}

function buildStream() {
  const off = document.createElement('canvas');
  off.width = canvas.width;
  off.height = canvas.height;
  const b = off.getContext('2d');
  b.setTransform(DPR * unit, 0, 0, DPR * unit, DPR * offX, DPR * offY);
  const fullW = width / unit;
  const fullH = height / unit;
  const ox = -offX / unit;
  const oy = -offY / unit;

  const water = b.createLinearGradient(0, oy, 0, oy + fullH);
  water.addColorStop(0, '#0a2129');
  water.addColorStop(0.55, '#14434b');
  water.addColorStop(1, '#0d2f36');
  b.fillStyle = water;
  b.fillRect(ox, oy, fullW, fullH);

  // Light shafts.
  for (let i = 0; i < 3; i++) {
    const x0 = 140 + i * 190;
    b.fillStyle = `rgba(191,227,216,${0.05 + 0.02 * i})`;
    b.beginPath();
    b.moveTo(x0, 0);
    b.lineTo(x0 + 90, 0);
    b.lineTo(x0 + 240, 620);
    b.lineTo(x0 + 110, 620);
    b.closePath();
    b.fill();
  }

  // Streambed.
  b.fillStyle = '#40372c';
  b.beginPath();
  b.moveTo(ox, oy + fullH);
  b.lineTo(ox, 586);
  for (let x = 0; x <= 1280; x += 40) {
    b.quadraticCurveTo(x + 20, 578 + Math.sin(x * 0.05) * 7, x + 40, 582 + Math.sin(x * 0.043 + 1) * 6);
  }
  b.lineTo(ox + fullW, oy + fullH);
  b.closePath();
  b.fill();
  b.fillStyle = 'rgba(20,16,12,0.35)';
  b.fillRect(ox, 660, fullW, oy + fullH - 660);

  // Sand speckle.
  b.fillStyle = 'rgba(196,178,148,0.14)';
  for (let i = 0; i < 70; i++) {
    b.beginPath();
    b.arc(40 + rand(i + 1) * 700, 590 + rand(i + 51) * 118, 1 + rand(i + 99) * 1.6, 0, TAU);
    b.fill();
  }

  // Static gravel.
  for (let i = 0; i < 26; i++) {
    const gx = 40 + rand(i + 200) * 720;
    const gy = 588 + rand(i + 240) * 112;
    const gr = 5 + rand(i + 280) * 9;
    b.fillStyle = COLORS[i % COLORS.length];
    b.beginPath();
    b.ellipse(gx, gy, gr, gr * 0.72, rand(i) * TAU, 0, TAU);
    b.fill();
    b.fillStyle = 'rgba(255,255,255,0.1)';
    b.beginPath();
    b.ellipse(gx - gr * 0.3, gy - gr * 0.3, gr * 0.4, gr * 0.26, 0, 0, TAU);
    b.fill();
  }

  const vig = b.createRadialGradient(400, 360, 260, 400, 360, 840);
  vig.addColorStop(0, 'rgba(5,15,18,0)');
  vig.addColorStop(1, 'rgba(5,15,18,0.5)');
  b.fillStyle = vig;
  b.fillRect(ox, oy, fullW, fullH);
  return off;
}

let backdrop = null;
function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  unit = clamp(Math.min(width / 1280, height / 720), 0.7, 1.35);
  offX = Math.round((width - 1280 * unit) / 2);
  offY = Math.round((height - 720 * unit) / 2);
  backdrop = buildStream();
}

function drawPebble(px, py, rot, i, alpha) {
  const verts = pebbles[i];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = COLORS[i % COLORS.length];
  ctx.beginPath();
  for (let v = 0; v < verts.length; v++) {
    const x = px + verts[v][0] * c - verts[v][1] * s;
    const y = py + verts[v][0] * s + verts[v][1] * c;
    if (v === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, 6 + (i % 4) * 1.5, rot - 2.6, rot - 1.7);
  ctx.stroke();
  ctx.globalAlpha /= alpha || 1;
}

function drawLarva(t, crawling) {
  const wig = crawling ? 3.5 : 2.2;
  // Abdomen inside the case.
  for (let i = 0; i < 10; i++) {
    const x = -78 + i * 14;
    const y = Math.sin(i * 0.7 - t * 3) * wig;
    const r = 9.5 - Math.abs(i - 4) * 0.35;
    ctx.fillStyle = i % 2 ? '#d8c39a' : '#cdb287';
    ctx.beginPath();
    ctx.ellipse(x, y, r + 1.5, r, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,219,192,0.85)';
    ctx.lineWidth = 1.6;
    for (let g = -1; g <= 1; g++) {
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.6);
      ctx.lineTo(x + g * 4, y - r - 6);
      ctx.stroke();
    }
  }
  // Thorax.
  for (let i = 0; i < 3; i++) {
    const x = 70 + i * 12;
    const y = Math.sin((10 + i) * 0.7 - t * 3) * wig * 0.6;
    ctx.fillStyle = '#b09a6e';
    ctx.beginPath();
    ctx.ellipse(x, y, 11.5, 10.5, 0, 0, TAU);
    ctx.fill();
  }
  const hy = Math.sin(13 * 0.7 - t * 3) * wig * 0.4;
  ctx.fillStyle = '#4a3520';
  ctx.beginPath();
  ctx.ellipse(106, hy, 10.5, 9, -0.1, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#2e2013';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(114, hy - 3);
  ctx.lineTo(124, hy - 6);
  ctx.moveTo(114, hy + 3);
  ctx.lineTo(124, hy + 6);
  ctx.moveTo(110, hy - 5);
  ctx.quadraticCurveTo(120, hy - 16, 128, hy - 14);
  ctx.moveTo(110, hy + 5);
  ctx.quadraticCurveTo(120, hy + 16, 128, hy + 14);
  ctx.stroke();
  // Legs reaching the bed.
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let p = 0; p < 3; p++) {
    for (let side = -1; side <= 1; side += 2) {
      const ph = t * 8 + p * 2.1 + (side > 0 ? Math.PI : 0);
      const lift = Math.sin(ph);
      const bx = 70 + p * 12;
      const by = side * 8;
      const mx = bx + 6 + lift * 4;
      const my = by + side * 20;
      const fx = mx + 8 + lift * 6;
      const fy = by + side * 40;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(mx, my);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }
  }
}

function stageText(t, n) {
  if (t < BUILD_T0) return 'BARE LARVA · SPINNING SILK';
  if (t < SEAL_T) return `MASONING · PEBBLES ${n}/24`;
  if (t < CRAWL_T0) return 'CASE SEALED · SILK CAP';
  if (t < FADE_T0) return 'CRAWLING · DRAGGING CASE 24/24';
  return 'DOWNSTREAM · RESET';
}

let chipText = '';
function setChip(text) {
  if (text !== chipText) {
    chipText = text;
    chip.textContent = text;
  }
}

function render(t) {
  let alpha = 1;
  if (t < 0.22) alpha = t / 0.22;
  else if (t > FADE_T0) alpha = Math.max(0, 1 - (t - FADE_T0) / (LOOP - FADE_T0));

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = alpha;
  ctx.drawImage(backdrop, 0, 0, width, height);
  ctx.setTransform(DPR * unit, 0, 0, DPR * unit, DPR * offX, DPR * offY);

  // Swaying blades.
  ctx.strokeStyle = '#1c4640';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const x0 = 76 + i * 26;
    const sway = Math.sin(t * 0.7 + i * 1.9) * 16;
    ctx.beginPath();
    ctx.moveTo(x0, 620);
    ctx.quadraticCurveTo(x0 + sway * 0.4, 460, x0 + sway, 318 + i * 26);
    ctx.stroke();
  }
  // Drifting water motes.
  for (let i = 0; i < 12; i++) {
    const mx = ((rand(i) * 1280 - t * 7) % 1280 + 1280) % 1280;
    const my = 620 - ((t * 9 + rand(i + 5) * 600) % 600);
    ctx.fillStyle = 'rgba(159,198,186,0.12)';
    ctx.beginPath();
    ctx.arc(mx, my, 1.4 + rand(i + 9) * 1.8, 0, TAU);
    ctx.fill();
  }

  const dtc = Math.max(0, t - CRAWL_T0);
  const crawling = dtc > 0 && t < FADE_T0;
  const dx = crawling ? Math.min(CRAWL_MAX, CRAWL_SPEED * (dtc - 0.3 * (1 - Math.exp(-dtc / 0.3)))) : 0;
  const rockAmp = crawling ? Math.min(1, dtc / 0.3) * 0.022 : 0;
  const rot = CASE.rot + Math.sin(t * 5.2) * rockAmp + (crawling ? 0 : Math.sin(t * 6) * 0.018);
  const cs = Math.cos(rot) * CASE.scale;
  const sn = Math.sin(rot) * CASE.scale;
  const cx = CASE.x + dx;
  const cy = CASE.y;

  // Sediment kicked up behind the crawl.
  if (crawling) {
    for (let i = 0; i < 7; i++) {
      const q = (dtc * 1.3 + i * 0.31) % 1;
      ctx.fillStyle = `rgba(203,185,160,${0.4 * (1 - q)})`;
      ctx.beginPath();
      ctx.arc(cx - 100 - q * 90, 548 - rand(i) * 26 + q * 12, 3.4 * (1 - q * 0.4), 0, TAU);
      ctx.fill();
    }
  }

  // Contact shadow under the larva.
  ctx.fillStyle = crawling ? 'rgba(8,14,12,0.34)' : 'rgba(8,14,12,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, 566, 150, 12, 0, 0, TAU);
  ctx.fill();

  // Larva and case share one rigid transform.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(cs, sn, -sn, cs, 0, 0);
  drawLarva(t, crawling);

  const n = lockedCount(t);
  for (let i = 0; i < n; i++) {
    drawPebble(slots[i].x, slots[i].y, rand(i + 5) * TAU, i, 1);
  }
  // Silk glints on freshly set pebbles, plus the cured cap along the front rim.
  for (let i = Math.max(0, n - 3); i < n; i++) {
    const fresh = 1 - clamp((t - (placeStart(i) + FLIGHT)) / 0.5, 0, 1);
    if (fresh <= 0) continue;
    ctx.strokeStyle = `rgba(236,228,207,${0.8 * fresh})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(slots[i].x, slots[i].y, 9 + (i % 4) * 1.5, slots[i].a - 1.1, slots[i].a - 0.3);
    ctx.stroke();
  }
  if (t > SEAL_T && t < FADE_T0) {
    ctx.strokeStyle = 'rgba(236,228,207,0.5)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, CASE.rx, CASE.ry, 0, -0.75, 0.75);
    ctx.stroke();
  }
  ctx.restore();

  if (t > BUILD_T0 - 0.25 && t < SEAL_T) {
    // In-flight pebbles on arcing paths, with ghost trails.
    for (let i = 0; i < PEBBLES; i++) {
      const ps = placeStart(i);
      if (t < ps || t > ps + FLIGHT) continue;
      const q = (t - ps) / FLIGHT;
      const sx = slots[i].x * cs - slots[i].y * sn + cx;
      const sy = slots[i].x * sn + slots[i].y * cs + cy;
      for (let g = 2; g >= 0; g--) {
        const qg = clamp(q - g * 0.07, 0, 1);
        const gx = lerp(pickups[i][0], sx, qg);
        const gy = lerp(pickups[i][1], sy, qg) - Math.sin(qg * Math.PI) * 46;
        drawPebble(gx, gy, rand(i + 5) * TAU + qg * 0.9, i, g === 0 ? 1 : 0.25);
      }
    }
    // Foundation silk dots ahead of the build front.
    const built = lockedCount(t);
    ctx.fillStyle = 'rgba(236,228,207,0.32)';
    for (let i = built; i < Math.min(PEBBLES, built + 4); i++) {
      const sx = slots[i].x * cs - slots[i].y * sn + cx;
      const sy = slots[i].x * sn + slots[i].y * cs + cy;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, TAU);
      ctx.fill();
    }
  }

  // Silk strands the bare larva spins before the build.
  if (t < BUILD_T0) {
    const wx = lerp(505, CASE.x, ease(t / BUILD_T0));
    const rs = CASE.rot + Math.sin(t * 6) * 0.018;
    for (let i = 0; i < 3; i++) {
      const sx = wx + Math.cos(rs) * -70 * CASE.scale - Math.sin(rs) * 8 * CASE.scale;
      const sy = wx * 0 + cy + Math.sin(rs) * -70 * CASE.scale + Math.cos(rs) * 8 * CASE.scale;
      const ex2 = wx - 190 - i * 26;
      const ey2 = 566 + i * 8;
      ctx.strokeStyle = 'rgba(233,226,207,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + ex2) / 2, Math.min(sy, ey2) - 24, ex2, ey2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,250,${0.5 + 0.4 * Math.sin(t * 7 + i * 2)})`;
      ctx.beginPath();
      ctx.arc((sx + ex2) / 2, (sy + ey2) / 2 - 12, 1.8, 0, TAU);
      ctx.fill();
    }
  }

  // Seal glint sweeping the front rim.
  if (t > SEAL_T && t < SEAL_T + 0.34) {
    const u = (t - SEAL_T) / 0.34;
    const a0 = lerp(-0.9, 0.9, u);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.transform(cs, sn, -sn, cs, 0, 0);
    ctx.strokeStyle = `rgba(255,250,232,${0.85 * Math.sin(u * Math.PI)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, CASE.rx, CASE.ry, 0, a0 - 0.14, a0 + 0.14);
    ctx.stroke();
    ctx.restore();
  }

  ctx.globalAlpha = 1;
  setChip(stageText(t, lockedCount(t)));
}

let epoch = null;
document.fonts.ready.then(() => {
  epoch = performance.now();
});

function frame(now) {
  const t = epoch === null ? 0 : ((now - epoch) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
