/**
 * Warehouse push. The pointer ploughs the floor: any crate it shoves into slides one square
 * in the direction of travel, docks light as crates are seated, and a crate left flush
 * against a wall is stuck for good — this floor keeps one as a reminder. Seat all three
 * loose crates and the forklift drives out of its bay and salutes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VW = 1280, VH = 720;
const TILE = 84, GX0 = 52, GY0 = 178, COLS = 14, ROWS = 6;
const SHOVE_R = 160;          // px reach of the pointer's plough
const SHOVE_DOT = 0.3;        // the crate must sit ahead of the travel direction
const SLIDE_FAST = 0.6;       // seconds a jump-shoved crate takes to cross one square
const SLIDE_LONG = 1.15;      // the approach-shoved crate slides longer, so the push reads
const FORK_BAY = { c: 12, r: 2 };
const FORK_HOME = { x: 720, y: 640 };
const FORK_T = 0.7, FORK_UP = 0.5; // seconds to drive out, then raise the forks
const SHUFFLE_T = 0.9;        // seconds for the ready shuffle out of the bay
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const center = (c, r) => ({ x: GX0 + c * TILE + TILE / 2, y: GY0 + r * TILE + TILE / 2 });
const flush = (c, r) => c === 0 || c === COLS - 1 || r === 0 || r === ROWS - 1;

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipDocks = document.querySelector('[data-docks]');
const chipSeated = document.querySelector('[data-seated]');
const chipJammed = document.querySelector('[data-jammed]');
const banner = document.querySelector('[data-banner]');

let scale = 1, ox = 0, oy = 0, dpr = 1;
function resize() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  scale = Math.min(w / VW, h / VH);
  ox = (w - VW * scale) / 2;
  oy = (h - VH * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

const toVirtual = (e) => ({ x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale });

const crates = [
  // C1 sits under the approach's landing point: the descent always shoves it onto its dock.
  { id: 'C1', c: 6, r: 3, dock: { c: 6, r: 4 }, dyn: true },
  { id: 'C2', c: 3, r: 3, dock: { c: 2, r: 3 }, baseSlide: 0.45 },
  { id: 'C3', c: 3, r: 4, dock: { c: 2, r: 4 }, baseSlide: 0.4 },
  { id: 'S1', c: 0, r: 4, spare: true },
];
for (const k of crates) {
  const p = center(k.c, k.r);
  k.x = p.x; k.y = p.y;
  k.st = k.spare ? 'jammed' : 'floor';
  k.jamT = 0;
}
const docks = [];
for (const k of crates) {
  if (k.dock && !docks.some((d) => d.c === k.dock.c && d.r === k.dock.r)) {
    docks.push({ c: k.dock.c, r: k.dock.r, lit: false });
  }
}

let pointer = null, lastPtr = null;
let flash = null;
let salute = false, forkT0 = 0, forkFrom = null;
let started = false, shuffleT0 = 0;

window.addEventListener('pointermove', (e) => {
  pointer = toVirtual(e);
  if (!lastPtr) {
    lastPtr = pointer;
    if (!started) { started = true; shuffleT0 = performance.now(); }
    return;
  }
  const sinceStart = performance.now() - shuffleT0;
  const mvx = pointer.x - lastPtr.x, mvy = pointer.y - lastPtr.y;
  const mlen = Math.hypot(mvx, mvy);
  lastPtr = pointer;
  if (mlen < 6) return;
  const mx = mvx / mlen, my = mvy / mlen;
  const now = performance.now();
  for (const k of crates) {
    if (k.st !== 'floor') continue;
    const dx = k.x - pointer.x, dy = k.y - pointer.y;
    const d = Math.hypot(dx, dy);
    if (d > SHOVE_R || d < 1) continue;
    if ((mx * dx + my * dy) / d < SHOVE_DOT) continue;
    const axisX = Math.abs(dx) >= Math.abs(dy);
    const dir = axisX ? (dx > 0 ? 1 : -1) : (dy > 0 ? 1 : -1);
    const nc = k.c + (axisX ? dir : 0);
    const nr = k.r + (axisX ? 0 : dir);
    if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
    if (crates.some((o) => o !== k && o.c === nc && o.r === nr)) continue;
    const tp = center(nc, nr);
    k.fx = k.x; k.fy = k.y;
    k.tx = tp.x; k.ty = tp.y;
    k.slideT = k.dyn ? (sinceStart < 1000 ? SLIDE_LONG : SLIDE_FAST) : k.baseSlide;
    k.st0 = now;
    k.c = nc; k.r = nr;
    k.st = 'sliding';
    flash = { x: k.x, y: k.y, t0: now };
  }
});

function update(now) {
  for (const k of crates) {
    if (k.st !== 'sliding') continue;
    const p = (now - k.st0) / (k.slideT * 1000);
    if (p >= 1) {
      k.x = k.tx; k.y = k.ty;
      if (k.dock && k.c === k.dock.c && k.r === k.dock.r) {
        k.st = 'seated';
        for (const d of docks) if (d.c === k.c && d.r === k.r) d.lit = true;
      } else if (flush(k.c, k.r)) {
        k.st = 'jammed';
        k.jamT = now;
      } else {
        k.st = 'floor';
      }
    } else {
      const q = ease(p);
      k.x = k.fx + (k.tx - k.fx) * q;
      k.y = k.fy + (k.ty - k.fy) * q;
    }
  }
  if (!salute && docks.every((d) => d.lit)) {
    salute = true;
    forkT0 = now;
    const q = shuffleProgress(now);
    forkFrom = { x: center(FORK_BAY.c, FORK_BAY.r).x - 140 * q, y: center(FORK_BAY.c, FORK_BAY.r).y };
    banner.classList.add('on');
  }
}

function shuffleProgress(now) {
  if (!started) return 0;
  const p = Math.min(1, (now - shuffleT0) / (SHUFFLE_T * 1000));
  return 1 - (1 - p) * (1 - p);
}

// ---- static blueprint backdrop ----------------------------------------------------------------
const bgC = document.createElement('canvas');
bgC.width = VW; bgC.height = VH;
function buildBG() {
  const b = bgC.getContext('2d');
  b.fillStyle = '#0d1b2e';
  b.fillRect(0, 0, VW, VH);
  const fw = COLS * TILE, fh = ROWS * TILE;
  b.fillStyle = '#10213a';
  b.fillRect(GX0, GY0, fw, fh);
  b.strokeStyle = '#1d3a5c';
  b.lineWidth = 1;
  for (let i = 0; i <= COLS; i++) {
    b.beginPath();
    b.moveTo(GX0 + i * TILE + 0.5, GY0);
    b.lineTo(GX0 + i * TILE + 0.5, GY0 + fh);
    b.stroke();
  }
  for (let i = 0; i <= ROWS; i++) {
    b.beginPath();
    b.moveTo(GX0, GY0 + i * TILE + 0.5);
    b.lineTo(GX0 + fw, GY0 + i * TILE + 0.5);
    b.stroke();
  }
  b.lineWidth = 2;
  b.strokeStyle = '#2a4a6e';
  b.strokeRect(GX0, GY0, fw, fh);

  // hatched wall bands
  const band = (x, y, w, h) => {
    b.fillStyle = '#14273d';
    b.fillRect(x, y, w, h);
    b.save();
    b.beginPath();
    b.rect(x, y, w, h);
    b.clip();
    b.strokeStyle = 'rgba(96,150,205,0.16)';
    b.lineWidth = 1.5;
    for (let s = -h; s < w; s += 14) {
      b.beginPath();
      b.moveTo(x + s, y + h);
      b.lineTo(x + s + h, y);
      b.stroke();
    }
    b.restore();
  };
  band(0, 148, VW, 30);
  band(0, GY0 + fh, VW, VH - GY0 - fh);
  band(30, 148, 22, VH - 148);
  band(VW - 52, 148, 22, VH - 148);

  // registration crosses
  b.strokeStyle = 'rgba(96,150,205,0.3)';
  b.lineWidth = 1;
  for (const [mx, my] of [[GX0, GY0], [GX0 + fw, GY0], [GX0, GY0 + fh], [GX0 + fw, GY0 + fh]]) {
    b.beginPath();
    b.moveTo(mx - 10, my);
    b.lineTo(mx + 10, my);
    b.moveTo(mx, my - 10);
    b.lineTo(mx, my + 10);
    b.stroke();
  }

  // faint stencil
  b.save();
  b.translate(1005, 662);
  b.rotate(-0.02);
  b.font = '700 46px "Mona Sans Var"';
  b.fillStyle = 'rgba(90,140,190,0.10)';
  b.textAlign = 'left';
  b.fillText('BAY 04', 0, 0);
  b.restore();

  // charging bay marking
  const bay = center(FORK_BAY.c, FORK_BAY.r);
  b.strokeStyle = 'rgba(240,197,69,0.35)';
  b.setLineDash([6, 6]);
  b.strokeRect(bay.x - 34, bay.y - 34, 68, 68);
  b.setLineDash([]);
}

// ---- actors -----------------------------------------------------------------------------------
function drawDock(d, now) {
  const p = center(d.c, d.r);
  const pulse = 0.5 + 0.5 * Math.sin(now / 460 + (d.c + d.r) * 1.7);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = d.lit ? 'rgba(255,210,87,0.20)' : `rgba(255,210,87,${0.05 + 0.06 * pulse})`;
  ctx.fillRect(-36, -36, 72, 72);
  ctx.lineWidth = d.lit ? 3.5 : 2.5;
  ctx.strokeStyle = `rgba(255,210,87,${d.lit ? 1 : 0.45 + 0.35 * pulse})`;
  ctx.strokeRect(-36, -36, 72, 72);
  if (!d.lit) {
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 18 - 6, -10);
      ctx.lineTo(i * 18, 2);
      ctx.lineTo(i * 18 + 6, -10);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCrate(k, now) {
  ctx.save();
  ctx.translate(k.x, k.y);

  ctx.beginPath();
  ctx.ellipse(0, 34, 36, 8, 0, 0, TAU);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();

  if (k.st === 'sliding' && k.dock) {
    const dp = center(k.dock.c, k.dock.r);
    ctx.strokeStyle = 'rgba(255,210,87,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(dp.x - k.x, dp.y - k.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const len = Math.hypot(k.tx - k.fx, k.ty - k.fy) || 1;
    const ux = (k.tx - k.fx) / len, uy = (k.ty - k.fy) / len;
    ctx.strokeStyle = 'rgba(255,210,87,0.4)';
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-ux * (34 + i * 16), -uy * (34 + i * 16));
      ctx.lineTo(-ux * (52 + i * 16), -uy * (52 + i * 16));
      ctx.stroke();
    }
  }

  if (k.st === 'seated') {
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
    g.addColorStop(0, 'rgba(255,210,87,0.35)');
    g.addColorStop(1, 'rgba(255,210,87,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-56, -56, 112, 112);
  }

  ctx.fillStyle = '#e8b83a';
  ctx.fillRect(-33, -33, 66, 66);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#8a6214';
  ctx.strokeRect(-33, -33, 66, 66);
  ctx.strokeStyle = '#c99a2e';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-33, -33 + i * 16.5);
    ctx.lineTo(33, -33 + i * 16.5);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-33, -33);
  ctx.lineTo(33, 33);
  ctx.strokeStyle = 'rgba(138,98,20,0.55)';
  ctx.stroke();

  ctx.font = '700 14px "Inter Var"';
  ctx.fillStyle = '#6b4a0e';
  ctx.textAlign = 'left';
  ctx.fillText(k.id, -26, -18);

  if (k.st === 'seated') {
    ctx.fillStyle = '#1a2a10';
    ctx.beginPath();
    ctx.roundRect(-14, 6, 28, 22, 4);
    ctx.fill();
    ctx.strokeStyle = '#9fd45a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, 17);
    ctx.lineTo(-2, 23);
    ctx.lineTo(8, 10);
    ctx.stroke();
  }
  if (k.st === 'jammed') {
    ctx.save();
    ctx.rotate(-0.1);
    ctx.fillStyle = '#c2392b';
    ctx.fillRect(-34, -10, 68, 20);
    ctx.font = '700 11px "Inter Var"';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4ead6';
    ctx.fillText('JAMMED', 0, 4);
    ctx.restore();
  }
  ctx.restore();
}

function drawForklift(now) {
  const bay = center(FORK_BAY.c, FORK_BAY.r);
  let x = bay.x, y = bay.y, raise = 0;
  if (salute) {
    const p = Math.min(1, (now - forkT0) / (FORK_T * 1000));
    const q = 1 - (1 - p) * (1 - p);
    x = forkFrom.x + (FORK_HOME.x - forkFrom.x) * q;
    y = forkFrom.y + (FORK_HOME.y - forkFrom.y) * q;
    raise = Math.max(0, Math.min(1, (now - forkT0 - FORK_T * 1000) / (FORK_UP * 1000)));
  } else if (started) {
    x = bay.x - 140 * shuffleProgress(now);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.ellipse(0, 26, 42, 8, 0, 0, TAU);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  // mast and forks face left
  ctx.fillStyle = '#3a5a7e';
  ctx.fillRect(-48, -26 - raise * 26, 5, 56);
  ctx.fillRect(-40, -26 - raise * 26, 5, 56);
  ctx.fillStyle = '#f0c545';
  ctx.fillRect(-62, 8 - raise * 26, 22, 6);
  ctx.fillRect(-62, 20 - raise * 26, 22, 6);
  ctx.fillStyle = '#24425f';
  ctx.beginPath();
  ctx.roundRect(-36, -22, 72, 44, 6);
  ctx.fill();
  ctx.fillStyle = '#f0c545';
  ctx.fillRect(-36, 8, 72, 7);
  ctx.fillStyle = '#183050';
  ctx.fillRect(6, -16, 24, 26);
  ctx.strokeStyle = '#f0c545';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, -16, 24, 26);
  ctx.fillStyle = '#0d1522';
  for (const wx of [-22, 22]) {
    ctx.beginPath();
    ctx.arc(wx, 22, 9, 0, TAU);
    ctx.fill();
  }
  const beacon = salute ? 0.45 + 0.5 * Math.abs(Math.sin(now / 160))
    : started ? 0.3 + 0.3 * Math.abs(Math.sin(now / 300)) : 0.3;
  ctx.fillStyle = `rgba(255,170,60,${beacon})`;
  ctx.beginPath();
  ctx.arc(24, -28, 6, 0, TAU);
  ctx.fill();
  ctx.restore();

  if (salute && raise > 0.4) {
    const t = ((now - forkT0) / 1300) % 1;
    ctx.strokeStyle = `rgba(240,197,69,${(1 - t) * 0.6})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x - 60, y - 6, 24 + 90 * t, -0.7, 0.7);
    ctx.stroke();
  }
}

function draw(now) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d1b2e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  ctx.drawImage(bgC, 0, 0, VW, VH);
  for (const d of docks) drawDock(d, now);

  const sorted = crates.slice().sort((a, b) => a.y - b.y);
  for (const k of sorted) drawCrate(k, now);
  drawForklift(now);

  if (flash && now - flash.t0 < 350) {
    const p = (now - flash.t0) / 350;
    ctx.strokeStyle = `rgba(255,210,87,${(1 - p) * 0.7})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(flash.x, flash.y, 20 + 44 * p, 0, TAU);
    ctx.stroke();
  }

  // pointer reticle
  if (pointer) {
    ctx.strokeStyle = 'rgba(255,210,87,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 15, 0, TAU);
    ctx.stroke();
    for (const [tx, ty] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.beginPath();
      ctx.moveTo(pointer.x + tx * 20, pointer.y + ty * 20);
      ctx.lineTo(pointer.x + tx * 27, pointer.y + ty * 27);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,210,87,0.9)';
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 2.5, 0, TAU);
    ctx.fill();
  }
}

// ---- boot and loop ----------------------------------------------------------------------------
let lastChips = '';
function frame(now) {
  update(now);
  const lit = docks.filter((d) => d.lit).length;
  const seated = crates.filter((k) => k.st === 'seated').length;
  const jammed = crates.filter((k) => k.st === 'jammed').length;
  const key = `${lit}|${seated}|${jammed}`;
  if (key !== lastChips) {
    chipDocks.textContent = `${lit} / ${docks.length}`;
    chipSeated.textContent = String(seated);
    chipJammed.textContent = String(jammed);
    lastChips = key;
  }
  draw(now);
  requestAnimationFrame(frame);
}

try {
  await Promise.race([
    Promise.all([
      document.fonts.load('700 46px "Mona Sans Var"'),
      document.fonts.load('700 14px "Inter Var"'),
    ]),
    new Promise((r) => setTimeout(r, 900)),
  ]);
} catch { /* fonts are optional for the grid art */ }
buildBG();
requestAnimationFrame(frame);
