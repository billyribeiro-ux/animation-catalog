/**
 * Iron, steam and wrinkles. A plaid shirt fills the frame; the iron glides toward the
 * pointer, flattening the wrinkles it passes over. Steam jets from the vents while it
 * moves and denser jets while it presses, and holding still for a beat sets a
 * knife-edge crease that stays pressed into the fabric.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_RATE = 6.5;    // how fast the iron chases the pointer, per second
const FLATTEN_RADIUS = 150; // px around the soleplate where wrinkles give way
const FLATTEN_RATE = 3.6;   // how fast a wrinkle flattens once the iron reaches it
const STEAM_LIFE = 1.3;     // seconds a steam puff lives
const STEAM_RISE = 95;      // px/s a puff climbs
const DWELL_SPEED = 140;    // px/s below which the iron counts as pressing
const DWELL_TIME = 0.12;    // seconds of holding still before a crease starts to set
const CREASE_LENGTH = 300;  // px of a finished knife-edge crease
const CREASE_GROW = 520;    // px/s the crease lengthens while you hold
const WRINKLE_COUNT = 26;   // wrinkles loose in the shirt at load
const IRON_LENGTH = 250;    // soleplate length in px
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function lerpAngle(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

let W = 2;
let H = 2;
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const pointer = { x: 0, y: 0, has: false };
const iron = { x: 0, y: 0, angle: -0.45, speed: 0 };
let wrinkles = [];
let puffs = [];
let creases = [];
let dwell = 0;
let creaseStarted = false;
let steamAcc = 0;
let fabric = null;
let vignette = null;
let puffSprite = null;

function build() {
  // The shirt: an indigo plaid with a buttoned placket, a stitched pocket and a seam.
  fabric = document.createElement('canvas');
  fabric.width = Math.round(W * DPR);
  fabric.height = Math.round(H * DPR);
  const f = fabric.getContext('2d');
  f.setTransform(DPR, 0, 0, DPR, 0, 0);
  f.fillStyle = '#3a4d78';
  f.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    f.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(10,16,32,0.05)';
    f.fillRect(rnd() * W, rnd() * H, 2.5, 1.4);
  }
  f.fillStyle = 'rgba(244,240,228,0.10)';
  for (let y = H * 0.08; y < H; y += 210) f.fillRect(0, y, W, 92);
  for (let x = W * 0.3; x < W; x += 230) f.fillRect(x, 0, 96, H);
  for (let y = 22; y < H; y += 70) {
    f.fillStyle = 'rgba(236,226,201,0.5)';
    f.fillRect(0, y, W, 5);
    f.fillStyle = 'rgba(178,84,46,0.42)';
    f.fillRect(0, y + 34, W, 3.5);
  }
  for (let x = 40; x < W; x += 74) {
    f.fillStyle = 'rgba(236,226,201,0.42)';
    f.fillRect(x, 0, 5, H);
    f.fillStyle = 'rgba(178,84,46,0.34)';
    f.fillRect(x + 36, 0, 3.5, H);
  }
  const px = Math.round(W * 0.66);
  f.fillStyle = 'rgba(238,231,214,0.85)';
  f.fillRect(px - 26, 0, 6, H);
  f.fillRect(px + 20, 0, 6, H);
  for (let y = 96; y < H; y += 118) {
    f.beginPath();
    f.arc(px - 3, y, 9, 0, TAU);
    f.fillStyle = '#e9e2cf';
    f.fill();
    f.strokeStyle = 'rgba(60,50,40,0.5)';
    f.lineWidth = 1.5;
    f.stroke();
  }
  f.strokeStyle = 'rgba(16,22,40,0.25)';
  f.lineWidth = 2;
  f.beginPath();
  f.moveTo(px - 62, 0);
  f.lineTo(px - 62, H);
  f.stroke();
  // Patch pocket: the plaid shows through a sewn-on panel, a touch darker than the
  // shirt, with a soft shadow along its top edge and right side and a muted cream
  // seam set a few pixels inside a top edge that dips slightly.
  const kx = Math.round(W * 0.5);
  const ky = Math.round(H * 0.76);
  const kw = 118;
  const kh = 104;
  f.save();
  f.beginPath();
  f.moveTo(kx, ky);
  f.quadraticCurveTo(kx + kw / 2, ky + 9, kx + kw, ky);
  f.lineTo(kx + kw, ky + kh);
  f.lineTo(kx, ky + kh);
  f.closePath();
  f.clip();
  f.fillStyle = 'rgba(16,22,40,0.14)';
  f.fillRect(kx, ky - 4, kw, kh + 8);
  const topShade = f.createLinearGradient(0, ky - 2, 0, ky + 24);
  topShade.addColorStop(0, 'rgba(10,15,30,0.32)');
  topShade.addColorStop(1, 'rgba(10,15,30,0)');
  f.fillStyle = topShade;
  f.fillRect(kx, ky - 2, kw, 26);
  const sideShade = f.createLinearGradient(kx + kw - 26, 0, kx + kw, 0);
  sideShade.addColorStop(0, 'rgba(10,15,30,0)');
  sideShade.addColorStop(1, 'rgba(10,15,30,0.26)');
  f.fillStyle = sideShade;
  f.fillRect(kx + kw - 26, ky, 26, kh);
  f.restore();
  f.strokeStyle = 'rgba(236,226,201,0.4)';
  f.lineWidth = 1.6;
  f.beginPath();
  f.moveTo(kx + 7, ky + 3);
  f.quadraticCurveTo(kx + kw / 2, ky + 12, kx + kw - 7, ky + 3);
  f.lineTo(kx + kw - 7, ky + kh - 7);
  f.lineTo(kx + 7, ky + kh - 7);
  f.closePath();
  f.stroke();

  // Soft dark edges so the fabric reads as photographed, not tiled.
  vignette = document.createElement('canvas');
  vignette.width = fabric.width;
  vignette.height = fabric.height;
  const v = vignette.getContext('2d');
  const rg = v.createRadialGradient(
    W * 0.45, H * 0.42, Math.min(W, H) * 0.32,
    W * 0.45, H * 0.42, Math.max(W, H) * 0.78
  );
  rg.addColorStop(0, 'rgba(9,13,26,0)');
  rg.addColorStop(1, 'rgba(9,13,26,0.44)');
  v.fillStyle = rg;
  v.fillRect(0, 0, W, H);

  // One soft white puff sprite, blitted for every steam particle.
  puffSprite = document.createElement('canvas');
  puffSprite.width = 96;
  puffSprite.height = 96;
  const p = puffSprite.getContext('2d');
  const pg = p.createRadialGradient(48, 48, 4, 48, 48, 46);
  pg.addColorStop(0, 'rgba(255,255,255,0.9)');
  pg.addColorStop(0.55, 'rgba(255,255,255,0.32)');
  pg.addColorStop(1, 'rgba(255,255,255,0)');
  p.fillStyle = pg;
  p.fillRect(0, 0, 96, 96);

  // Wrinkles: seeded so the composition survives a resize.
  seed = 23;
  wrinkles = [];
  for (let i = 0; i < WRINKLE_COUNT; i++) {
    wrinkles.push({
      mx: W * (0.06 + rnd() * 0.88),
      my: H * (0.06 + rnd() * 0.88),
      angle: rnd() * Math.PI,
      len: 130 + rnd() * 190,
      amp: 12 + rnd() * 14,
      sign: rnd() > 0.5 ? 1 : -1,
      wob: 1 + rnd() * 2,
      intensity: 1,
      pressed: false,
    });
  }
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.has) {
    pointer.x = W * 0.5;
    pointer.y = H * 0.5;
    iron.x = pointer.x;
    iron.y = pointer.y;
  }
  build();
}

new ResizeObserver(layout).observe(stage);
layout();

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.has = true;
});

function update(dt, now) {
  const k = 1 - Math.exp(-FOLLOW_RATE * dt);
  const nx = iron.x + (pointer.x - iron.x) * k;
  const ny = iron.y + (pointer.y - iron.y) * k;
  const step = Math.hypot(nx - iron.x, ny - iron.y);
  iron.speed += (step / Math.max(dt, 0.001) - iron.speed) * Math.min(1, dt * 8);
  if (step > 0.5) iron.angle = lerpAngle(iron.angle, Math.atan2(ny - iron.y, nx - iron.x), Math.min(1, dt * 6));
  iron.x = nx;
  iron.y = ny;
  const dx = Math.cos(iron.angle);
  const dy = Math.sin(iron.angle);

  // Wrinkles flatten for good once the soleplate reaches them: the press is
  // measured from the whole soleplate (tail, centre and nose) and never springs back.
  for (const w of wrinkles) {
    const c = Math.cos(w.angle);
    const s = Math.sin(w.angle);
    const ax = w.mx - (c * w.len) / 2;
    const ay = w.my - (s * w.len) / 2;
    const bx = c * w.len;
    const by = s * w.len;
    const l2 = bx * bx + by * by + 1;
    let d = Infinity;
    for (const k of [-0.45, 0, 0.45]) {
      const sx = iron.x + dx * IRON_LENGTH * k;
      const sy = iron.y + dy * IRON_LENGTH * k;
      let t = ((sx - ax) * bx + (sy - ay) * by) / l2;
      t = clamp(t, 0, 1);
      d = Math.min(d, Math.hypot(sx - (ax + bx * t), sy - (ay + by * t)));
    }
    if (d < FLATTEN_RADIUS * 0.6) w.pressed = true;
    const target = w.pressed ? 0 : d > FLATTEN_RADIUS ? 1 : (d - FLATTEN_RADIUS * 0.6) / (FLATTEN_RADIUS * 0.4);
    w.intensity += (target - w.intensity) * Math.min(1, FLATTEN_RATE * dt);
  }

  // Steam: a jet while travelling, a denser standing jet while pressing.
  let rate = 0;
  if (pointer.has) {
    if (iron.speed > 60) rate = 26;
    else rate = 46;
  }
  steamAcc += rate * dt;
  while (steamAcc > 1) {
    steamAcc -= 1;
    if (puffs.length >= 70) break;
    const along = IRON_LENGTH * (0.3 + Math.random() * 0.16);
    const across = (Math.random() - 0.5) * 30;
    puffs.push({
      x: iron.x + dx * along - dy * across,
      y: iron.y + dy * along + dx * across,
      vx: dx * 26 + (Math.random() - 0.5) * 26,
      vy: -STEAM_RISE * (0.65 + Math.random() * 0.6),
      r0: 13 + Math.random() * 15,
      age: 0,
      life: STEAM_LIFE * (0.75 + Math.random() * 0.5),
      ph: Math.random() * TAU,
    });
  }
  for (const p of puffs) {
    p.age += dt;
    p.x += (p.vx + Math.sin(p.age * 3.2 + p.ph) * 16) * dt;
    p.y += p.vy * dt;
  }
  puffs = puffs.filter((p) => p.age < p.life);

  // A knife-edge crease sets where the iron dwells.
  if (pointer.has && iron.speed < DWELL_SPEED) {
    dwell += dt;
    if (dwell > DWELL_TIME && !creaseStarted) {
      creases.push({
        x: iron.x - dx * 105,
        y: iron.y - dy * 105,
        angle: iron.angle,
        len: 90,
        alpha: 1,
        growing: true,
      });
      creaseStarted = true;
      if (creases.length > 3) creases[0].fading = true;
    }
  } else {
    dwell = 0;
    creaseStarted = false;
  }
  for (const c of creases) {
    if (c.growing) {
      c.len += CREASE_GROW * dt;
      if (c.len >= CREASE_LENGTH) {
        c.len = CREASE_LENGTH;
        c.growing = false;
      }
    }
    if (c.fading) c.alpha -= dt * 0.8;
  }
  creases = creases.filter((c) => c.alpha > 0);
}

function render(now) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(fabric, 0, 0, W, H);

  // Ridges: a broad shadow, a dark core and a lit crest, breathing very slightly.
  ctx.lineCap = 'round';
  for (const w of wrinkles) {
    if (w.intensity < 0.02) continue;
    ctx.globalAlpha = w.intensity;
    const dx = Math.cos(w.angle);
    const dy = Math.sin(w.angle);
    const nx = -dy;
    const ny = dx;
    const amp = w.amp * w.sign * (1 + 0.18 * Math.sin(now * 0.0011 * w.wob + w.mx));
    const ax = w.mx - (dx * w.len) / 2 + nx * amp * 0.35;
    const ay = w.my - (dy * w.len) / 2 + ny * amp * 0.35;
    const cx = w.mx + nx * amp;
    const cy = w.my + ny * amp;
    const bx = w.mx + (dx * w.len) / 2 + nx * amp * 0.3;
    const by = w.my + (dy * w.len) / 2 + ny * amp * 0.3;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(cx, cy, bx, by);
    };
    ctx.strokeStyle = 'rgba(10,16,32,0.16)';
    ctx.lineWidth = 17;
    trace();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(10,16,32,0.35)';
    ctx.lineWidth = 6;
    trace();
    ctx.stroke();
    ctx.save();
    ctx.translate(nx * 4, ny * 4);
    ctx.strokeStyle = 'rgba(238,242,255,0.3)';
    ctx.lineWidth = 2.5;
    trace();
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Set creases: a pressed band, two crisp edges and a bright centre line.
  for (const c of creases) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.globalAlpha = c.alpha;
    const h = c.len / 2;
    ctx.strokeStyle = 'rgba(16,24,44,0.16)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-h, 0);
    ctx.lineTo(h, 0);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(12,18,32,0.85)';
    ctx.beginPath();
    ctx.moveTo(-h, -3.5);
    ctx.lineTo(h, -3.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-h, 3.5);
    ctx.lineTo(h, 3.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,244,255,0.65)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-h, 0.5);
    ctx.lineTo(h, 0.5);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Steam behind the iron.
  for (const p of puffs) {
    const a = Math.max(0, 1 - p.age / p.life);
    const r = p.r0 + p.age * 30;
    ctx.globalAlpha = a * 0.92;
    ctx.drawImage(puffSprite, p.x - r, p.y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;

  // The iron itself: soleplate, vents, body, rear handle, copper dial.
  ctx.save();
  ctx.translate(iron.x, iron.y);
  ctx.rotate(iron.angle);
  ctx.fillStyle = 'rgba(8,12,24,0.3)';
  ctx.beginPath();
  ctx.ellipse(6, 12, 128, 34, 0, 0, TAU);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -34, 0, 34);
  g.addColorStop(0, '#d6dce8');
  g.addColorStop(0.45, '#a7b1c2');
  g.addColorStop(0.75, '#e2e8f2');
  g.addColorStop(1, '#8f99ab');
  ctx.beginPath();
  ctx.moveTo(-104, -32);
  ctx.lineTo(58, -32);
  ctx.quadraticCurveTo(122, -26, 132, 0);
  ctx.quadraticCurveTo(122, 26, 58, 32);
  ctx.lineTo(-104, 32);
  ctx.quadraticCurveTo(-124, 32, -124, 0);
  ctx.quadraticCurveTo(-124, -32, -104, -32);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(28,34,48,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(40,48,64,0.7)';
  for (let i = 0; i < 4; i++) ctx.fillRect(74 + i * 13, -14, 4, 28);
  const g2 = ctx.createLinearGradient(0, -52, 0, 40);
  g2.addColorStop(0, '#4a5060');
  g2.addColorStop(0.5, '#2b2f3a');
  g2.addColorStop(1, '#1d212b');
  ctx.beginPath();
  ctx.roundRect(-96, -52, 152, 92, 18);
  ctx.fillStyle = g2;
  ctx.fill();
  ctx.strokeStyle = 'rgba(12,16,24,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const g3 = ctx.createLinearGradient(0, -17, 0, 17);
  g3.addColorStop(0, '#5d6575');
  g3.addColorStop(1, '#3a4050');
  ctx.beginPath();
  ctx.roundRect(-150, -17, 96, 34, 17);
  ctx.fillStyle = g3;
  ctx.fill();
  ctx.strokeStyle = 'rgba(14,18,26,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(28, 0, 13, 0, TAU);
  ctx.fillStyle = '#c47a3e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,16,12,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(28, 0, 4.5, 0, TAU);
  ctx.fillStyle = '#2b2f3a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-84, -44);
  ctx.lineTo(44, -44);
  ctx.stroke();
  ctx.restore();

  ctx.drawImage(vignette, 0, 0, W, H);
}

let last = performance.now();
function frame(now) {
  const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000));
  last = now;
  update(dt, now);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
