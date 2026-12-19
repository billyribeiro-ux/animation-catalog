/**
 * Phone-glow sea dim-out. A canvas draws the auditorium: five perspective rows of glowing
 * phones plus two balcony clusters flanking the stage screen. The bell triggers a rolling
 * flip wave — every phone squashes face-down and its glow dies, back rows first — while the
 * stage screen above powers up with the new page. Each phone's flip is a pure function of
 * the elapsed time since the click, so the wave reads the same at any frame rate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROW_DEPTH = [0.14, 0.34, 0.54, 0.75, 1.0]; // row depth, 0 = back (near the stage)
const ROW_COUNT = [9, 11, 13, 15, 17]; // phones per row, back to front
const BALCONY_EACH = 3; // phones per side beside the stage screen
const PANEL_OUT = 0.32; // seconds for the house copy to leave
const WAVE_DELAY = 0.35; // seconds after the bell before the first phone turns
const WAVE_SPAN = 1.15; // seconds from the first row turning to the last
const FLIP_SHARE = 0.22; // share of the wave one phone's flip takes
const STAGE_AT = 0.9; // seconds when the stage screen starts to light
const STAGE_RAMP = 0.65; // seconds the stage screen takes to come up
const COPY_IN = 1.25; // seconds when the stage page's copy starts to arrive
const COPY_STEP = 0.1; // seconds between copy blocks arriving
// ---------------------------------------------------------------------------------------------

const house = document.querySelector('.house');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const screenEl = document.querySelector('[data-screen]');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const IMGS = Array.from({ length: 8 }, (_, i) => {
  const img = new Image();
  img.src = `/assets/abstract-0${i + 1}.jpg`;
  return img;
});

let W = 1;
let H = 1;
let phones = [];
let glows = [];
let seaTop = 0;
let seaH = 1;
let screenRect = { left: 0, right: 0, top: 0, bottom: 0 };

const seeded = (seed) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

function makeGlow(color) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const g = c.getContext('2d');
  const rad = g.createRadialGradient(80, 80, 4, 80, 80, 80);
  rad.addColorStop(0, color.replace('A', '0.85'));
  rad.addColorStop(0.3, color.replace('A', '0.28'));
  rad.addColorStop(1, color.replace('A', '0'));
  g.fillStyle = rad;
  g.fillRect(0, 0, 160, 160);
  return c;
}

function makePhone({ x, y, h, rot, th, rand }) {
  return {
    x,
    y,
    h: Math.max(16, h),
    rot,
    th,
    img: Math.floor(rand() * IMGS.length),
    tint: Math.floor(rand() * 3),
    sx: rand() * 1300,
    sy: rand() * 560,
    sw: 220,
    sh: 400,
  };
}

function buildPhones() {
  phones = [];
  const rand = seeded(987654321);
  const box = screenEl.getBoundingClientRect();
  const base = house.getBoundingClientRect();
  screenRect = {
    left: box.left - base.left,
    right: box.right - base.left,
    top: box.top - base.top,
    bottom: box.bottom - base.top,
  };
  const scale = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720) * 1.2));
  seaTop = screenRect.bottom + 16;
  const seaBottom = H - 14;
  seaH = Math.max(80, seaBottom - seaTop);
  ROW_DEPTH.forEach((t, r) => {
    const n = ROW_COUNT[r];
    const h = (26 + 78 * t) * scale;
    const usable = W - h * 0.52;
    const step = usable / n;
    for (let i = 0; i < n; i++) {
      phones.push(makePhone({
        x: step * (i + 0.5) + (rand() - 0.5) * step * 0.35,
        y: seaTop + seaH * (0.1 + 0.9 * t) + (rand() - 0.5) * 10,
        h,
        rot: (rand() - 0.5) * 0.3,
        th: 0.04 + t * 0.66 + rand() * 0.07,
        rand,
      }));
    }
  });
  for (let side = 0; side < 2; side++) {
    const dir = side === 0 ? -1 : 1;
    const edge = dir < 0 ? screenRect.left : screenRect.right;
    for (let k = 0; k < BALCONY_EACH; k++) {
      phones.push(makePhone({
        x: edge + dir * (28 + k * 46),
        y: screenRect.top + 58 + k * 30 + rand() * 10,
        h: 46 * scale,
        rot: (rand() - 0.5) * 0.24,
        th: 0.03 + rand() * 0.08,
        rand,
      }));
    }
  }
}

function layout() {
  W = Math.max(320, house.clientWidth);
  H = Math.max(240, house.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  glows = [
    makeGlow('rgba(150,190,255,A)'),
    makeGlow('rgba(255,205,140,A)'),
    makeGlow('rgba(240,240,255,A)'),
  ];
  buildPhones();
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawPhone(ph, p, stageLit) {
  const h = ph.h;
  const w = h * 0.52;
  const glow = 1 - p;
  ctx.save();
  ctx.translate(ph.x, ph.y);
  ctx.rotate(ph.rot);
  if (glow > 0.03) {
    const g = h * 2.6;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42 * Math.pow(glow, 1.25);
    ctx.drawImage(glows[ph.tint], -g / 2, -h * 0.55 - g / 2, g, g);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  if (p > 0.3) {
    const backH = h * Math.min(1, (p - 0.3) / 0.6);
    ctx.fillStyle = '#141821';
    rr(-w / 2 - 1.5, -backH, w + 3, backH, 3.5);
    ctx.fill();
    ctx.fillStyle = `rgba(185,205,240,${0.04 + 0.16 * stageLit})`;
    ctx.fillRect(-w / 2 - 1.5, -backH, w + 3, 1.6);
    ctx.fillStyle = 'rgba(215,228,250,0.2)';
    ctx.beginPath();
    ctx.arc(w * 0.28, -backH + Math.max(4, backH * 0.2), Math.max(1.2, h * 0.032), 0, Math.PI * 2);
    ctx.fill();
  }
  const shH = h * (1 - p);
  if (shH > 2) {
    const bw = w - 3;
    ctx.fillStyle = '#0c1016';
    rr(-w / 2, -shH, w, shH, 4);
    ctx.fill();
    ctx.save();
    rr(-w / 2 + 1.5, -shH + 1.5, bw, Math.max(2, shH - 3), 2.5);
    ctx.clip();
    const img = IMGS[ph.img];
    if (img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, ph.sx, ph.sy, ph.sw, ph.sh, -w / 2 + 1.5, -shH + 1.5, bw, Math.max(2, shH - 3));
    } else {
      ctx.fillStyle = ['#274067', '#4d3a26', '#333c4a'][ph.tint];
      ctx.fillRect(-w / 2 + 1.5, -shH + 1.5, bw, Math.max(2, shH - 3));
    }
    ctx.fillStyle = `rgba(4,6,9,${0.72 * p})`;
    ctx.fillRect(-w / 2 + 1.5, -shH + 1.5, bw, Math.max(2, shH - 3));
    ctx.restore();
    ctx.fillStyle = `rgba(255,255,255,${0.45 * (1 - p)})`;
    ctx.fillRect(-w / 2 + 2.5, -shH + 2, bw - 5, 1.1);
  }
  ctx.restore();
}

function draw(nowMs) {
  const e = Math.max(0, (nowMs - pass.t0) / 1000);
  const wc = Math.max(0, Math.min(1, (e - WAVE_DELAY) / WAVE_SPAN));
  const ramp = Math.max(0, Math.min(1, (e - STAGE_AT) / STAGE_RAMP));
  const stageLit = pass.dir > 0 ? ramp : 1 - ramp;

  ctx.clearRect(0, 0, W, H);
  const air = ctx.createLinearGradient(0, 0, 0, H);
  air.addColorStop(0, '#0a0e16');
  air.addColorStop(0.55, '#080b11');
  air.addColorStop(1, '#05070b');
  ctx.fillStyle = air;
  ctx.fillRect(0, 0, W, H);

  ROW_DEPTH.forEach((t) => {
    const y = seaTop + seaH * (0.1 + 0.9 * t);
    ctx.fillStyle = `rgba(64,32,26,${0.18 + 0.16 * t})`;
    ctx.beginPath();
    ctx.ellipse(W / 2, y - 6, W * 0.62, 15 + 26 * t, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  if (stageLit > 0.01) {
    const g = ctx.createRadialGradient(W / 2, screenRect.bottom, 10, W / 2, screenRect.bottom, H * 0.55);
    g.addColorStop(0, `rgba(255,205,140,${0.16 * stageLit})`);
    g.addColorStop(1, 'rgba(255,205,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, Math.max(0, screenRect.bottom - 40), W, H - screenRect.bottom + 40);
  }

  let lit = 0;
  for (const ph of phones) {
    const p = pass.dir > 0
      ? Math.max(0, Math.min(1, (wc - ph.th) / FLIP_SHARE))
      : 1 - Math.max(0, Math.min(1, (wc - (1 - ph.th)) / FLIP_SHARE));
    if (p < 0.5) lit++;
    drawPhone(ph, p, stageLit);
  }
  const label = String(lit).padStart(2, '0');
  if (countEl.textContent !== label) countEl.textContent = label;
}

let pass = { dir: -1, t0: performance.now() - 60000 };
let mode = 'lit';

const fwd = gsap.timeline({ paused: true });
fwd
  .to('[data-panel]', { autoAlpha: 0, y: -16, duration: PANEL_OUT, ease: 'power2.in' }, 0)
  .to('[data-art], [data-scrim]', { opacity: 1, duration: STAGE_RAMP, ease: 'power1.inOut' }, STAGE_AT)
  .call(() => screenEl.classList.add('lit'), null, STAGE_AT + 0.1)
  .fromTo(
    '[data-screen-copy] > *',
    { autoAlpha: 0, y: 14 },
    { autoAlpha: 1, y: 0, duration: 0.3, stagger: COPY_STEP, ease: 'power2.out' },
    COPY_IN,
  );

const rev = gsap.timeline({ paused: true });
rev
  .to('[data-screen-copy] > *', { autoAlpha: 0, y: 8, duration: 0.22, stagger: 0.05, ease: 'power1.in' }, 0)
  .to('[data-art], [data-scrim]', { opacity: 0, duration: 0.5, ease: 'power1.inOut' }, 0.15)
  .call(() => screenEl.classList.remove('lit'), null, 0.55)
  .to('[data-panel]', { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 0.7);

fwd.eventCallback('onComplete', () => { mode = 'dark'; });
rev.eventCallback('onComplete', () => { mode = 'lit'; });

document.querySelector('[data-bell]').addEventListener('click', () => {
  if (mode !== 'lit') return;
  mode = 'moving';
  pass = { dir: 1, t0: performance.now() };
  fwd.restart();
});
document.querySelector('[data-relight]').addEventListener('click', () => {
  if (mode !== 'dark') return;
  mode = 'moving';
  pass = { dir: -1, t0: performance.now() };
  rev.restart();
});

layout();
draw(performance.now());
requestAnimationFrame(function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
});
window.addEventListener('resize', layout);
