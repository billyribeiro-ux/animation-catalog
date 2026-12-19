/**
 * Pick-up sticks. The pointer is a hand over a spilled bundle of lacquered bamboo on a felt
 * mat: pressing near a stick lifts it to follow the pointer while the heap trembles and
 * splays away, and a rushed drag knocks the neighbours sliding and hopping across the felt.
 * Shadows deepen and offset with height so a lifted or airborne stick reads above the pile.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STICK_COUNT = 26; // sticks in the bundle
const GRAB_R = 170; // px reach that lifts the nearest stick
const TREMBLE_R = 150; // px radius in which the heap trembles near the hand
const KNOCK_V = 320; // px/s of hand speed that starts knocking sticks over
const FRICTION = 3.0; // how fast a knocked stick slides to rest
const TOSS_G = 6.5; // gravity pulling a tossed stick back down to the felt
const EDGE_PAD = 46; // px a stick's centre keeps from the mat edge before its rotated extent
const TIP = 10; // stick half width in px at 720p
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const handOut = document.querySelector('[data-hand]');
const pileOut = document.querySelector('[data-pile]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let w = 1;
let h = 1;
let u = 1;
let mat = { x: 0, y: 0, w: 0, h: 0 };
let felt = null;
let vignette = null;
let lastW = 0;
let lastH = 0;

const PALETTE = [
  { base: '#d8a55a', band: '#b6402e' },
  { base: '#d8a55a', band: '#2b241f' },
  { base: '#c08a44', band: '#e6c996' },
  { base: '#b6402e', band: '#e0b45c' },
  { base: '#2b241f', band: '#c9974f' },
  { base: '#e6c996', band: '#b6402e' },
];

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)));
  return `rgb(${r}, ${g}, ${b})`;
}

const sticks = [];
function buildSticks() {
  sticks.length = 0;
  const cx = w * 0.56;
  const cy = h * 0.55;
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  for (let i = 0; i < STICK_COUNT; i++) {
    const near = i < 3;
    const spill = i >= STICK_COUNT - 4;
    const spread = spill ? 0.3 + Math.random() * 0.1 : Math.abs(gauss()) * 0.16;
    const dir = Math.random() * Math.PI * 2;
    const p = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const shade = 0.86 + Math.random() * 0.2;
    sticks.push({
      x: near ? cx + (Math.random() - 0.5) * 70 : cx + Math.cos(dir) * spread * w,
      y: near ? cy + (Math.random() - 0.5) * 46 : cy + Math.sin(dir) * spread * w * 0.62,
      a: Math.random() * Math.PI,
      vx: 0,
      vy: 0,
      va: 0,
      lift: 0,
      liftV: 0,
      grabbed: false,
      kvx: 0,
      kvy: 0,
      ox: 0,
      oy: 0,
      len: Math.max(220, Math.min(400, h * 0.36 * (0.88 + Math.random() * 0.24))),
      colS: shadeHex(p.base, shade),
      bandS: shadeHex(p.band, shade),
      phase: Math.random() * 10,
    });
  }
}

function buildFelt() {
  felt = document.createElement('canvas');
  felt.width = Math.max(2, Math.round(mat.w));
  felt.height = Math.max(2, Math.round(mat.h));
  const fc = felt.getContext('2d');
  fc.fillStyle = '#5a3134';
  fc.fillRect(0, 0, felt.width, felt.height);
  const g = fc.createRadialGradient(
    felt.width * 0.5,
    felt.height * 0.45,
    0,
    felt.width * 0.5,
    felt.height * 0.45,
    felt.width * 0.75
  );
  g.addColorStop(0, 'rgba(255, 220, 210, 0.07)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
  fc.fillStyle = g;
  fc.fillRect(0, 0, felt.width, felt.height);
  for (let i = 0; i < 1500; i++) {
    fc.fillStyle = Math.random() < 0.55 ? 'rgba(20, 5, 8, 0.12)' : 'rgba(255, 225, 215, 0.05)';
    fc.beginPath();
    fc.arc(Math.random() * felt.width, Math.random() * felt.height, 0.8 + Math.random(), 0, Math.PI * 2);
    fc.fill();
  }
  fc.setLineDash([9, 7]);
  fc.strokeStyle = 'rgba(30, 8, 10, 0.55)';
  fc.lineWidth = 2;
  fc.beginPath();
  fc.roundRect(16, 16, felt.width - 32, felt.height - 32, 22);
  fc.stroke();
  fc.setLineDash([]);
}

function layout() {
  const prevW = lastW;
  const prevH = lastH;
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.75, Math.min(1.35, Math.min(w / 1280, h / 720)));
  mat = { x: w * 0.035, y: h * 0.06, w: w * 0.93, h: h * 0.88 };
  vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  vignette.addColorStop(0, 'rgba(10, 4, 6, 0)');
  vignette.addColorStop(1, 'rgba(10, 4, 6, 0.42)');
  if (sticks.length && prevW) {
    const xr = w / prevW;
    const yr = h / prevH;
    for (const s of sticks) {
      s.x *= xr;
      s.y *= yr;
    }
  }
  buildFelt();
  if (!sticks.length) buildSticks();
  lastW = w;
  lastH = h;
}

function distSeg(px, py, s) {
  const dx = Math.cos(s.a) * s.len;
  const dy = Math.sin(s.a) * s.len;
  const x1 = s.x - dx / 2;
  const y1 = s.y - dy / 2;
  let k = ((px - x1) * dx + (py - y1) * dy) / (s.len * s.len);
  k = Math.max(0, Math.min(1, k));
  return Math.hypot(px - (x1 + dx * k), py - (y1 + dy * k));
}

let pointer = null;
let prev = null;
let pressed = false;
let grab = null;
let pvx = 0;
let pvy = 0;

stage.addEventListener('pointerdown', (e) => {
  pressed = true;
  pointer = { x: e.clientX, y: e.clientY };
  let best = null;
  let bd = GRAB_R;
  for (const s of sticks) {
    const d = distSeg(pointer.x, pointer.y, s);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  if (best) {
    best.grabbed = true;
    best.ox = best.x - pointer.x;
    best.oy = best.y - pointer.y;
    grab = best;
  }
});
window.addEventListener('pointermove', (e) => {
  pointer = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointerup', () => {
  pressed = false;
  if (grab) {
    grab.grabbed = false;
    grab.vx = Math.max(-1400, Math.min(1400, grab.kvx * 0.5));
    grab.vy = Math.max(-1400, Math.min(1400, grab.kvy * 0.5));
    grab = null;
  }
});

function drawStick(s, t) {
  // Hovering close makes the heap tremble and splay away from the hand.
  let ox = 0;
  let oy = 0;
  let lean = 0;
  if (pointer && !s.grabbed) {
    const d = distSeg(pointer.x, pointer.y, s);
    if (d < TREMBLE_R && d > 0.5) {
      const k = 1 - d / TREMBLE_R;
      const amp = k * (pressed ? 1.8 : 1);
      const ax = (s.x - pointer.x) / d;
      const ay = (s.y - pointer.y) / d;
      const push = 7 * u * k * (pressed ? 1.5 : 1);
      ox = ax * push + Math.sin(t * 11 + s.phase) * 4 * u * amp;
      oy = ay * push * 0.7 + Math.cos(t * 13 + s.phase) * 3 * u * amp;
      lean = Math.sin(t * 12 + s.phase) * 0.028 * amp;
    }
  }
  const hoist = s.lift * 26 * u;
  const half = TIP * u;
  const ang = s.a + lean;

  // Shadow
  ctx.save();
  ctx.translate(s.x + ox + 4 + hoist * 0.85, s.y + oy + 6 + hoist * 1.1);
  ctx.rotate(ang);
  ctx.globalAlpha = 0.32 * (1 - 0.45 * Math.min(1, s.lift));
  ctx.fillStyle = '#160a0d';
  ctx.beginPath();
  ctx.roundRect(-s.len / 2, -half * 0.9, s.len, half * 1.8, half * 0.9);
  ctx.fill();
  ctx.restore();

  // Body — raised by the lift height so a held or airborne stick reads above the pile
  ctx.save();
  ctx.translate(s.x + ox, s.y + oy - hoist);
  ctx.rotate(ang);
  ctx.fillStyle = s.colS;
  ctx.beginPath();
  ctx.roundRect(-s.len / 2, -half, s.len, half * 2, half);
  ctx.fill();
  ctx.fillStyle = s.bandS;
  ctx.beginPath();
  ctx.roundRect(s.len / 2 - 24 * u, -half, 13 * u, half * 2, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-s.len / 2 + 11 * u, -half, 13 * u, half * 2, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 244, 224, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-s.len / 2 + 10 * u, -half * 0.45);
  ctx.lineTo(s.len / 2 - 26 * u, -half * 0.45);
  ctx.stroke();
  ctx.restore();
}

let lastHand = '';
let lastPile = '';
let last = 0;
let tossCount = 0;
let lastToss = -10;
function frame(now) {
  if (!last) last = now;
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;

  if (pointer && prev) {
    const ivx = (pointer.x - prev.x) / dt;
    const ivy = (pointer.y - prev.y) / dt;
    pvx += (ivx - pvx) * 0.5;
    pvy += (ivy - pvy) * 0.5;
  } else {
    pvx *= 0.8;
    pvy *= 0.8;
  }
  prev = pointer;
  if (grab && !pointer) {
    grab.grabbed = false;
    grab = null;
    pressed = false;
  }

  for (const s of sticks) {
    if (s.grabbed && pointer) {
      const k = 1 - Math.exp(-16 * dt);
      // The hand gathers the stick in: the pick-up offset eases away, so the held stick
      // stands at the pointer where the readout counts it.
      const ease = Math.exp(-5 * dt);
      s.ox *= ease;
      s.oy *= ease;
      const nx = pointer.x + s.ox;
      const ny = pointer.y + s.oy;
      s.kvx = (nx - s.x) / dt;
      s.kvy = (ny - s.y) / dt;
      s.x = Math.max(mat.x + EDGE_PAD, Math.min(mat.x + mat.w - EDGE_PAD, nx));
      s.y = Math.max(mat.y + EDGE_PAD, Math.min(mat.y + mat.h - EDGE_PAD, ny));
      s.liftV += (1.25 - s.lift) * 26 * dt - s.liftV * 9 * dt;
    } else {
      s.kvx = 0;
      s.kvy = 0;
      // A rushed hand — or the dragged stick plowing through the pile — knocks neighbours.
      const srcX = grab ? grab.x : pointer ? pointer.x : 1e9;
      const srcY = grab ? grab.y : pointer ? pointer.y : 1e9;
      const kvx = grab ? grab.kvx : pvx;
      const kvy = grab ? grab.kvy : pvy;
      const spd = Math.hypot(kvx, kvy);
      if (spd > KNOCK_V && srcX < 1e8) {
        const R = 100 + spd * 0.04;
        const d = Math.hypot(s.x - srcX, s.y - srcY);
        if (d < R) {
          const f = (1 - d / R) * Math.min(1.15, spd / 850);
          // Bias each knock back toward the middle of the felt so the heap stays whole on
          // the mat instead of smearing into a corner. Sticks already near the centre keep
          // most of the hand's own direction; strays get pulled back in.
          const jx = kvx * 0.7 * f;
          const jy = kvy * 0.6 * f;
          const jm = Math.hypot(jx, jy);
          const bx = mat.x + mat.w * 0.5 - s.x;
          const by = mat.y + mat.h * 0.5 - s.y;
          const bd = Math.hypot(bx, by) || 1;
          const back = 0.55 * Math.min(1, bd / 300) * f;
          s.vx += jx * (1 - back) + (bx / bd) * jm * back + (Math.random() - 0.5) * 90 * f;
          s.vy += jy * (1 - back) + (by / bd) * jm * back + (Math.random() - 0.5) * 60 * f;
          s.va += (Math.random() - 0.5) * 13 * f;
          // A hard knock tosses a stick into a short ballistic hop — at most three per wave
          // of knocks, so the collapse reads as two or three sticks in the air over the heap.
          if (f > 0.6 && s.lift < 0.05 && Math.random() < 0.6) {
            if (t - lastToss > 0.5) tossCount = 0;
            if (tossCount < 3) {
              s.liftV += 3.3 + 0.8 * f;
              tossCount++;
              lastToss = t;
            }
          }
        }
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.a += s.va * dt;
      const fr = Math.exp(-FRICTION * dt);
      s.vx *= fr;
      s.vy *= fr;
      s.va *= fr;
      // A tossed stick flies ballistic — rise, hang, drop — instead of springing back,
      // so a wave of knocks shows its sticks in the air over the collapsing heap.
      if (s.lift > 0 || s.liftV > 0) s.liftV -= TOSS_G * dt;
      else s.liftV = 0;
    }
    s.lift += s.liftV * dt;
    if (s.lift < 0) {
      s.lift = 0;
      if (s.liftV < 0) s.liftV = -s.liftV * 0.25;
    }
    if (Math.hypot(s.vx, s.vy) > 1600) {
      const m = 1600 / Math.hypot(s.vx, s.vy);
      s.vx *= m;
      s.vy *= m;
    }
    // Keep the stick's rotated extent on the felt: pad each axis by the edge margin plus
    // the half-length projected onto that axis, so no end of the stick leaves the mat.
    const hl = s.len / 2;
    const padX = EDGE_PAD + Math.abs(Math.cos(s.a)) * hl;
    const padY = EDGE_PAD + Math.abs(Math.sin(s.a)) * hl;
    if (s.x < mat.x + padX) {
      s.x = mat.x + padX;
      s.vx = Math.abs(s.vx) * 0.4;
    }
    if (s.x > mat.x + mat.w - padX) {
      s.x = mat.x + mat.w - padX;
      s.vx = -Math.abs(s.vx) * 0.4;
    }
    if (s.y < mat.y + padY) {
      s.y = mat.y + padY;
      s.vy = Math.abs(s.vy) * 0.4;
    }
    if (s.y > mat.y + mat.h - padY) {
      s.y = mat.y + mat.h - padY;
      s.vy = -Math.abs(s.vy) * 0.4;
    }
  }

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#20170f';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.roundRect(mat.x + 10, mat.y + 14, mat.w, mat.h, 26);
  ctx.fill();
  ctx.drawImage(felt, mat.x, mat.y);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
  for (const s of sticks) if (!s.grabbed) drawStick(s, t);
  if (grab) drawStick(grab, t);

  const hand = grab ? 1 : 0;
  const htxt = `0${hand}`;
  if (htxt !== lastHand) {
    handOut.textContent = htxt;
    lastHand = htxt;
  }
  const ptxt = String(STICK_COUNT - hand).padStart(2, '0');
  if (ptxt !== lastPile) {
    pileOut.textContent = ptxt;
    lastPile = ptxt;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
