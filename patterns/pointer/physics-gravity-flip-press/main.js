/**
 * Gravity flip press. A field of archive cards floats mid-air on a gentle bob. Press and
 * hold anywhere and gravity inverts: the cards rain upward, collide, and pile against the
 * ceiling until release. Release restores gravity and they fall back into a heap on the
 * floor. A quick click still counts as a hold for MIN_FLIP seconds, so the flip is always
 * readable. Cards are circles for collision, drawn as framed prints.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CARDS = 24; // number of floating prints
const GRAVITY = 1050; // px/s^2
const HOVER = 3.2; // spring holding a print at its floating spot before the first flip
const MIN_FLIP = 3.2; // s a flip lasts, even if the press is a quick click
const AIR_DRAG = 0.55; // per-second share of velocity lost while flying
const RESTITUTION = 0.28; // bounciness against walls and between cards
const IMPACT_SPIN = 0.9; // how much collisions tumble the cards
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
function resize() {
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

const IMAGES = Array.from({ length: 8 }, (_, i) => {
  const img = new Image();
  img.src = `/assets/abstract-0${i + 1}.jpg`;
  return img;
});

const cards = [];
for (let i = 0; i < CARDS; i++) {
  const homeX = w * 0.34 + ((i % 6) / 5) * w * 0.58 + (i % 2 ? 26 : -26);
  const homeY = h * 0.22 + (Math.floor(i / 6) / 3) * h * 0.5 + (i % 2 ? 18 : -14);
  const landscape = i % 3 === 0;
  const cw = landscape ? 96 : 74;
  const ch = landscape ? 74 : 96;
  const col = i % 6;
  const row = Math.floor(i / 6);
  cards.push({
    x: w * 0.34 + (col / 5) * w * 0.58 + (i % 2 ? 26 : -26),
    y: h * 0.22 + (row / 3) * h * 0.5 + (i % 2 ? 18 : -14),
    hx: 0,
    hy: 0,
    vx: (i % 2 ? 1 : -1) * (6 + (i % 5) * 3),
    vy: -8 - (i % 4) * 4,
    a: (i % 2 ? 1 : -1) * (0.04 + (i % 3) * 0.05),
    av: 0,
    w: cw,
    h: ch,
    r: Math.hypot(cw, ch) / 2 * 0.58,
    img: i % 8,
    phase: i * 1.7,
    rest: false,
  });
  cards[i].hx = homeX;
  cards[i].hy = homeY;
}

let flipped = false;
let downAt = 0;
let restoreTimer = 0;
function flip(state) {
  if (state === flipped) return;
  flipped = state;
  document.body.classList.toggle('flipped', flipped);
}
stage.addEventListener('pointerdown', () => {
  window.clearTimeout(restoreTimer);
  downAt = performance.now();
  flip(true);
});
const release = () => {
  if (!flipped) return;
  const held = (performance.now() - downAt) / 1000;
  window.clearTimeout(restoreTimer);
  restoreTimer = window.setTimeout(() => flip(false), Math.max(0, MIN_FLIP - held) * 1000);
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('pointerleave', release);

function update(dt, t, everFlipped) {
  const g = flipped ? -GRAVITY : GRAVITY;
  const ceil = 10;
  const floor = h - 10;
  for (const c of cards) {
    c.vy += g * dt;
    // Before the first flip the prints hang at their spots on a soft spring + bob.
    if (!everFlipped) {
      c.vy += ((c.hy - c.y) * HOVER - c.vy * 2.4) * dt;
      c.vx += ((c.hx - c.x) * 2.2 - c.vx * 2.0) * dt;
      c.vy += Math.sin(t * 0.9 + c.phase) * 30 * dt;
      c.vx += Math.cos(t * 0.7 + c.phase) * 20 * dt;
      c.av += Math.sin(t * 0.6 + c.phase) * 0.02 * dt;
    }
    const damp = Math.max(0, 1 - AIR_DRAG * dt);
    c.vx *= damp;
    c.vy *= damp;
    c.av *= Math.max(0, 1 - 0.8 * dt);
    if (!flipped) c.av += c.vx * 0.0012 * dt * 60;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.a += c.av * dt;
    // Walls, floor and ceiling.
    if (c.x - c.w / 2 < 6) {
      c.x = 6 + c.w / 2;
      c.vx = Math.abs(c.vx) * RESTITUTION;
    }
    if (c.x + c.w / 2 > w - 6) {
      c.x = w - 6 - c.w / 2;
      c.vx = -Math.abs(c.vx) * RESTITUTION;
    }
    c.rest = false;
    if (c.y + c.h / 2 > floor) {
      c.y = floor - c.h / 2;
      if (c.vy > 0) c.vy = -c.vy * RESTITUTION;
      c.vx *= 0.86;
      c.av *= 0.9;
      c.rest = true;
    }
    if (c.y - c.h / 2 < ceil) {
      c.y = ceil + c.h / 2;
      if (c.vy < 0) c.vy = -c.vy * RESTITUTION;
      c.vx *= 0.86;
      c.av *= 0.9;
      c.rest = true;
    }
    // Settled cards square themselves to the surface they lie on.
    if (c.rest && Math.abs(c.vy) < 24 && Math.abs(c.vx) < 24) {
      const snap = Math.round(c.a / (Math.PI / 2)) * (Math.PI / 2);
      c.a += (snap - c.a) * Math.min(1, 6 * dt);
      c.av *= 0.8;
    }
  }
  // Card-card separation: circle bodies, positional correction plus a soft impulse.
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i];
      const b = cards[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.r + b.r;
      if (d > 0 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        const push = (min - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) {
          const jimp = (-(1 + RESTITUTION) * rv) / 2;
          a.vx -= jimp * nx;
          a.vy -= jimp * ny;
          b.vx += jimp * nx;
          b.vy += jimp * ny;
          const kick = Math.min(4, Math.abs(rv) * 0.02) * IMPACT_SPIN;
          a.av += (i % 2 ? 1 : -1) * kick;
          b.av += (j % 2 ? 1 : -1) * kick;
        }
      }
    }
  }
}

function drawCard(c) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.a);
  // Drop shadow.
  ctx.fillStyle = 'rgba(28, 20, 8, 0.16)';
  ctx.beginPath();
  ctx.roundRect(-c.w / 2 + 4, -c.h / 2 + 6, c.w, c.h, 3);
  ctx.fill();
  // Print frame.
  ctx.fillStyle = '#fffdf6';
  ctx.strokeStyle = 'rgba(28, 23, 15, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-c.w / 2, -c.h / 2, c.w, c.h, 3);
  ctx.fill();
  ctx.stroke();
  // Artwork, cover-cropped inside the matte.
  const iw = c.w - 14;
  const ih = c.h - 30;
  const img = IMAGES[c.img];
  if (img && img.complete && img.naturalWidth > 0) {
    const s = Math.max(iw / img.naturalWidth, ih / img.naturalHeight);
    const sw = iw / s;
    const sh = ih / s;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-iw / 2, -c.h / 2 + 7, iw, ih, 1.5);
    ctx.clip();
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, -iw / 2, -c.h / 2 + 7, iw, ih);
    ctx.restore();
  } else {
    ctx.fillStyle = '#d9cdb4';
    ctx.fillRect(-iw / 2, -c.h / 2 + 7, iw, ih);
  }
  // Caption strip: two quiet text lines.
  ctx.fillStyle = 'rgba(28, 23, 15, 0.35)';
  ctx.fillRect(-c.w / 2 + 8, c.h / 2 - 15, c.w * 0.44, 3);
  ctx.fillStyle = 'rgba(28, 23, 15, 0.18)';
  ctx.fillRect(-c.w / 2 + 8, c.h / 2 - 9, c.w * 0.3, 3);
  ctx.restore();
}

let last = performance.now();
let everFlipped = false;
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  const t = now / 1000;
  if (flipped) everFlipped = true;
  const steps = Math.max(1, Math.ceil(dt / 0.02));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) update(sub, t - dt + i * sub, everFlipped);
  ctx.clearRect(0, 0, w, h);
  for (const c of cards) drawCard(c);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
