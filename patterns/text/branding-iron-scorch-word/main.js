/**
 * Branding iron: a glowing iron comes down from the coals and is pressed into pine. At
 * contact there is a flash, sparks and a burst of smoke; as the iron lifts away the brand
 * cools from bright ember to matte, grain-seared black while thin wisps keep curling up.
 * Wood, iron head, char and smoke sprites are pre-rendered; the frame is a pure function
 * of a clock, so the branding cycle loops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'HEARTH'; // the brand
const LOOP = 6.2; // seconds of the branding cycle
const PRESS_AT = 1.6; // clock moment of contact
const PRESS_HOLD = 0.35; // seconds the iron dwells on the wood
const LIFT_SPAN = 1.9; // seconds the iron takes to rise back out of frame
const COOL_END = 3.9; // the char reaches matte black
const FADE_SPAN = 0.45; // loop fade at the ends of the cycle
const WORD_SIZE = 0.17; // brand font size, share of viewport height
const PRESS_X = 0.58; // brand centre, share of viewport width
const PRESS_Y = 0.6; // brand centre, share of viewport height
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let fontPx = 100;
let wordBox = { x: 0, y: 0, w: 1, h: 1 };
let bgCanvas = document.createElement('canvas');
let headCanvas = document.createElement('canvas');
let grainCanvas = document.createElement('canvas');
let charCanvas = document.createElement('canvas');
let cctx = charCanvas.getContext('2d');

const radialSprite = (size, stops) => {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => grd.addColorStop(o, col));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
};
const PUFF = radialSprite(128, [
  [0, 'rgba(214,204,192,0.65)'],
  [0.55, 'rgba(190,180,170,0.28)'],
  [1, 'rgba(180,170,160,0)'],
]);
const GLOW = radialSprite(256, [
  [0, 'rgba(255,200,120,0.85)'],
  [0.4, 'rgba(255,130,40,0.4)'],
  [1, 'rgba(255,90,20,0)'],
]);
const CORE = radialSprite(256, [
  [0, 'rgba(255,244,214,1)'],
  [0.45, 'rgba(255,180,90,0.8)'],
  [1, 'rgba(255,120,40,0)'],
]);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeIn = (v) => v * v;
const easeOutCubic = (v) => 1 - (1 - v) ** 3;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixHex = (a, b, t) => {
  const A = hex(a);
  const B = hex(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
};
const charRamp = (t) =>
  t > 0.6 ? mixHex('#d96222', '#ffb45e', (t - 0.6) / 0.4) : t > 0.3 ? mixHex('#7c3014', '#d96222', (t - 0.3) / 0.3) : mixHex('#201209', '#7c3014', t / 0.3);

// Deterministic pseudo-random for the wood.
let seed = 9;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function buildWood() {
  bgCanvas.width = W;
  bgCanvas.height = H;
  const b = bgCanvas.getContext('2d');
  seed = 9;
  const plankW = W / 5;
  for (let p = 0; p < 5; p++) {
    const l = 50 + rand() * 8 - 2;
    b.fillStyle = `hsl(33, 44%, ${l}%)`;
    b.fillRect(p * plankW, 0, plankW, H);
    const g = b.createLinearGradient(p * plankW, 0, p * plankW + plankW, 0);
    g.addColorStop(0, 'rgba(80,50,20,0.18)');
    g.addColorStop(0.5, 'rgba(80,50,20,0)');
    g.addColorStop(1, 'rgba(60,35,12,0.22)');
    b.fillStyle = g;
    b.fillRect(p * plankW, 0, plankW, H);
    for (let i = 0; i < 26; i++) {
      const gx = p * plankW + 8 + rand() * (plankW - 16);
      b.strokeStyle = `rgba(90,60,30,${0.05 + rand() * 0.11})`;
      b.lineWidth = 0.8 + rand() * 2.4;
      b.beginPath();
      b.moveTo(gx, -10);
      let px = gx;
      for (let y = 0; y < H; y += 90) {
        px += (rand() - 0.5) * 14;
        b.quadraticCurveTo(px + (rand() - 0.5) * 16, y + 45, px, y + 90);
      }
      b.stroke();
    }
    if (p > 0) {
      b.fillStyle = 'rgba(70,45,20,0.55)';
      b.fillRect(p * plankW - 1.5, 0, 3, H);
    }
  }
  for (let i = 0; i < 3; i++) {
    const kx = rand() * W;
    const ky = rand() * H;
    const kr = 18 + rand() * 26;
    const kg = b.createRadialGradient(kx, ky, 1, kx, ky, kr);
    kg.addColorStop(0, 'rgba(70,42,18,0.75)');
    kg.addColorStop(0.7, 'rgba(90,58,26,0.3)');
    kg.addColorStop(1, 'rgba(90,58,26,0)');
    b.fillStyle = kg;
    b.beginPath();
    b.ellipse(kx, ky, kr * 0.7, kr, 0, 0, Math.PI * 2);
    b.fill();
  }
  const lamp = b.createRadialGradient(W * 0.3, H * 0.12, 40, W * 0.3, H * 0.12, W * 0.8);
  lamp.addColorStop(0, 'rgba(255,224,170,0.20)');
  lamp.addColorStop(0.5, 'rgba(255,210,150,0.06)');
  lamp.addColorStop(1, 'rgba(255,200,140,0)');
  b.fillStyle = lamp;
  b.fillRect(0, 0, W, H);
  const vig = b.createRadialGradient(W * 0.55, H * 0.55, Math.min(W, H) * 0.4, W * 0.55, H * 0.55, Math.max(W, H) * 0.85);
  vig.addColorStop(0, 'rgba(40,20,8,0)');
  vig.addColorStop(1, 'rgba(40,20,8,0.42)');
  b.fillStyle = vig;
  b.fillRect(0, 0, W, H);
}

function buildIron(wordW, wordH) {
  const hw = Math.round(wordW + 90);
  const hh = Math.round(wordH + 80);
  headCanvas.width = hw;
  headCanvas.height = hh;
  const c = headCanvas.getContext('2d');
  const r = 18;
  const g = c.createLinearGradient(0, 0, 0, hh);
  g.addColorStop(0, '#28282e');
  g.addColorStop(0.5, '#1a1a1f');
  g.addColorStop(1, '#121216');
  c.beginPath();
  c.roundRect(0, 0, hw, hh, r);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.8)';
  c.lineWidth = 2;
  c.stroke();
  c.beginPath();
  c.roundRect(3, 3, hw - 6, hh - 6, r - 3);
  c.strokeStyle = 'rgba(255,255,255,0.10)';
  c.lineWidth = 2;
  c.stroke();
  for (let i = 0; i < 90; i++) {
    c.globalAlpha = 0.05 + Math.random() * 0.1;
    c.fillStyle = Math.random() > 0.5 ? '#7a4a2c' : '#54331e';
    c.fillRect(Math.random() * hw, Math.random() * hh, 3 + Math.random() * 12, 2 + Math.random() * 4);
  }
  c.globalAlpha = 1;
}

function buildGrain(w, h) {
  grainCanvas.width = w;
  grainCanvas.height = h;
  const g = grainCanvas.getContext('2d');
  for (let i = 0; i < 60; i++) {
    const gx = Math.random() * w;
    g.strokeStyle = `rgba(0,0,0,${0.10 + Math.random() * 0.22})`;
    g.lineWidth = 0.8 + Math.random() * 2.2;
    g.beginPath();
    g.moveTo(gx, 0);
    let px = gx;
    for (let y = 0; y < h; y += 26) {
      px += (Math.random() - 0.5) * 6;
      g.quadraticCurveTo(px + (Math.random() - 0.5) * 8, y + 13, px, y + 26);
    }
    g.stroke();
  }
}

function layout() {
  W = Math.max(2, canvas.clientWidth);
  H = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fontPx = Math.round(H * WORD_SIZE);
  const m = ctx.measureText;
  void m;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `900 ${fontPx}px "Mona Sans Var"`;
  const textW = probe.measureText(WORD).width;
  wordBox = {
    x: W * PRESS_X - textW / 2,
    y: H * PRESS_Y - fontPx * 0.36,
    w: textW,
    h: fontPx,
  };
  charCanvas.width = Math.round(wordBox.w + 60);
  charCanvas.height = Math.round(wordBox.h + 40);
  buildWood();
  buildIron(wordBox.w, wordBox.h);
  buildGrain(charCanvas.width, charCanvas.height);
}

const puffs = [];
const embers = [];
let puffTimer = 0;

function spawnBurst() {
  for (let i = 0; i < 34; i++) {
    puffs.push({
      x: wordBox.x + Math.random() * wordBox.w,
      y: wordBox.y + Math.random() * wordBox.h,
      age: 0,
      life: 1.8 + Math.random() * 1.6,
      vy: 34 + Math.random() * 46,
      drift: (Math.random() - 0.5) * 26,
      phase: Math.random() * 6.3,
      strength: 1.1,
    });
  }
  for (let i = 0; i < 18; i++) {
    embers.push({
      x: wordBox.x + Math.random() * wordBox.w,
      y: wordBox.y + wordBox.h / 2,
      vx: (Math.random() - 0.5) * 320,
      vy: -(60 + Math.random() * 260),
      life: 0.4 + Math.random() * 0.5,
      age: 0,
    });
  }
}

function drawBrand(t, temp) {
  const cw = charCanvas.width;
  const chh = charCanvas.height;
  const cx = cw / 2;
  const cy = chh / 2;
  cctx.clearRect(0, 0, cw, chh);
  cctx.font = `900 ${fontPx}px "Mona Sans Var"`;
  cctx.textAlign = 'center';
  cctx.textBaseline = 'middle';
  // The permanent burn mark on the wood: a soft dark halo plus the char itself.
  cctx.globalAlpha = 0.55;
  cctx.strokeStyle = 'rgba(30,17,8,0.5)';
  cctx.lineWidth = 42;
  cctx.strokeText(WORD, cx, cy);
  cctx.lineWidth = 24;
  cctx.strokeText(WORD, cx, cy);
  cctx.globalAlpha = 1;
  cctx.fillStyle = charRamp(temp);
  cctx.fillText(WORD, cx, cy);
  // Grain runs through the char.
  cctx.globalCompositeOperation = 'source-atop';
  cctx.globalAlpha = 0.85;
  cctx.drawImage(grainCanvas, 0, 0);
  cctx.globalCompositeOperation = 'source-over';
  // Ember edges while hot.
  if (temp > 0.02) {
    cctx.globalAlpha = temp * 0.9;
    cctx.strokeStyle = temp > 0.55 ? '#ffcf7e' : '#e06a26';
    cctx.lineWidth = 2.5;
    cctx.strokeText(WORD, cx, cy);
    cctx.globalAlpha = 1;
  }
  ctx.drawImage(charCanvas, wordBox.x - 30, wordBox.y - 20);
}

function render(t, dt) {
  const burn = t >= PRESS_AT ? clamp01(1 - (t - PRESS_AT) / (COOL_END - PRESS_AT)) : 0;
  const ironGlow = t < PRESS_AT ? 0.5 + 0.5 * clamp01(t / 1.2) : Math.max(0, 1 - (t - PRESS_AT) / 1.1);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bgCanvas, 0, 0, W, H);

  // Iron position: descend, dwell, lift. It rests just inside the top of frame.
  const restY = -H * 0.125;
  let hy;
  if (t < PRESS_AT) {
    hy = restY + easeIn(clamp01(t / PRESS_AT)) * (wordBox.y + wordBox.h / 2 - restY);
  } else if (t < PRESS_AT + PRESS_HOLD) {
    hy = wordBox.y + wordBox.h / 2 + Math.sin((t - PRESS_AT) * 40) * 1.5;
  } else {
    // A steady pull: the iron is still leaving the frame late into the hold.
    const p = clamp01((t - PRESS_AT - PRESS_HOLD) / LIFT_SPAN);
    hy = wordBox.y + wordBox.h / 2 + p * (restY - wordBox.y - wordBox.h / 2);
  }

  // Shaft and head.
  const headW = headCanvas.width;
  const headH = headCanvas.height;
  const headX = W * PRESS_X - headW / 2;
  ctx.fillStyle = '#151518';
  ctx.fillRect(W * PRESS_X - 11, -20, 22, hy - headH / 2 + 24);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(W * PRESS_X - 7, -20, 3, hy - headH / 2 + 24);

  ctx.drawImage(headCanvas, headX, hy - headH / 2);
  if (ironGlow > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.16 * ironGlow;
    ctx.drawImage(CORE, headX - 30, hy - headH / 2 - 30, headW + 60, headH + 60);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // The brand face glows through the cut-out.
    const cw = headCanvas.width;
    const chh = headCanvas.height;
    ctx.save();
    ctx.translate(headX, hy - chh / 2);
    ctx.font = `900 ${fontPx}px "Mona Sans Var"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0a0908';
    ctx.strokeStyle = '#0a0908';
    ctx.lineWidth = 12;
    const fx = cw / 2;
    const fy = chh / 2 + fontPx * 0.04;
    ctx.strokeText(WORD, fx, fy);
    ctx.fillText(WORD, fx, fy);
    if (ironGlow > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = ironGlow;
      ctx.fillStyle = charRamp(0.4 + ironGlow * 0.6);
      ctx.fillText(WORD, fx, fy);
      ctx.drawImage(GLOW, fx - wordBox.w * 0.9, fy - wordBox.h * 1.4, wordBox.w * 1.8, wordBox.h * 2.8);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // The brand on the wood: appears at contact, then cools.
  if (t >= PRESS_AT) {
    const appear = clamp01((t - PRESS_AT) / 0.12);
    ctx.globalAlpha = appear;
    drawBrand(t, burn);
    ctx.globalAlpha = 1;
    if (burn > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = burn * 0.5;
      ctx.drawImage(GLOW, wordBox.x - wordBox.w * 0.4, wordBox.y - wordBox.h * 1.6, wordBox.w * 1.8, wordBox.h * 4);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }

  // Contact flash.
  if (t >= PRESS_AT && t < PRESS_AT + 0.14) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (1 - (t - PRESS_AT) / 0.14) * 0.6;
    ctx.drawImage(GLOW, wordBox.x - 90, wordBox.y - 90, wordBox.w + 180, wordBox.h + 180);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  // Sparks.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i];
    e.age += dt;
    if (e.age > e.life) {
      embers.splice(i, 1);
      continue;
    }
    e.vy += 640 * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    ctx.globalAlpha = 1 - e.age / e.life;
    ctx.fillStyle = '#ffd9a0';
    ctx.fillRect(e.x, e.y, 2.5, 2.5);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Smoke: burst at contact, thin wisps while the char is hot.
  puffTimer += dt;
  const smoking = t > PRESS_AT && burn > 0.3 && puffTimer > 0.14;
  if (smoking) {
    puffTimer = 0;
    puffs.push({
      x: wordBox.x + Math.random() * wordBox.w,
      y: wordBox.y + Math.random() * wordBox.h * 0.6,
      age: 0,
      life: 2.2 + Math.random() * 1.4,
      vy: 26 + Math.random() * 30,
      drift: (Math.random() - 0.5) * 20,
      phase: Math.random() * 6.3,
      strength: 0.5,
    });
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.age += dt;
    if (p.age > p.life) {
      puffs.splice(i, 1);
      continue;
    }
    const k = p.age / p.life;
    const px = p.x + p.drift * p.age + Math.sin(p.age * 1.4 + p.phase) * 15 * k;
    const py = p.y - p.vy * p.age;
    const a = Math.sin(Math.PI * k) * 0.34 * p.strength;
    const s = 66 + k * 140;
    ctx.globalAlpha = Math.max(0, a);
    ctx.drawImage(PUFF, px - s / 2, py - s / 2, s, s);
  }
  ctx.globalAlpha = 1;

  // Loop fade.
  const fade = t < 0.3 ? 1 - t / 0.3 : t > LOOP - FADE_SPAN ? (t - (LOOP - FADE_SPAN)) / FADE_SPAN : 0;
  if (fade > 0.001) {
    ctx.globalAlpha = Math.min(1, fade);
    ctx.fillStyle = '#171006';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
}

let prevT = 0;
let start = performance.now();
function frame(now) {
  const t = ((now - start) / 1000) % LOOP;
  let dt = t - prevT;
  if (dt < 0) {
    puffs.length = 0;
    embers.length = 0;
    dt = 0.016;
  }
  if (prevT < PRESS_AT && t >= PRESS_AT) spawnBurst();
  prevT = t;
  render(t, dt);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);

Promise.all([
  document.fonts.load('900 200px "Mona Sans Var"'),
  document.fonts.load('400 16px "Inter Var"'),
]).then(() => {
  layout();
  render(0, 0.016);
  start = performance.now();
  requestAnimationFrame(frame);
});
