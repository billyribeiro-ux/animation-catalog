/**
 * Waterjet grime carve reveal. The old state is a grimed plate painted on a canvas over the
 * next page. A pressure-washer lance sweeps a serpentine of hard passes across it: each pass
 * is carved away with a soft destination-out brush, leaves an evaporating wet sheen, and throws
 * drifting mist from the impact point. Half grime, half crisp new page mid-pass; erosion with a
 * nozzle, not a dissolve.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PASS_TIME = 0.9; // seconds the jet sweeps the whole plate
const ROWS = [0.08, 0.36, 0.64, 0.92]; // heights of the serpentine passes
const BRUSH = 110; // jet radius in px at 720p, scales with the viewport
const MIST_MAX = 90; // live mist particles at once
// ---------------------------------------------------------------------------------------------

const grime = document.querySelector('[data-grime]');
const fx = document.querySelector('[data-fx]');
const trigger = document.querySelector('[data-trigger]');
const gtx = grime.getContext('2d');
const ftx = fx.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let R = BRUSH;
let running = false;
let last = null;
const mist = [];

// Sprites are built once: soft erase brush, wet sheen, mist puff.
function sprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
const ERASE = sprite(256, [
  [0, 'rgba(0,0,0,1)'],
  [0.62, 'rgba(0,0,0,0.95)'],
  [1, 'rgba(0,0,0,0)'],
]);
const WET = sprite(256, [
  [0, 'rgba(255,255,255,0.5)'],
  [0.4, 'rgba(235,245,255,0.22)'],
  [1, 'rgba(235,245,255,0)'],
]);
const PUFF = sprite(64, [
  [0, 'rgba(255,255,255,0.65)'],
  [0.5, 'rgba(255,255,255,0.2)'],
  [1, 'rgba(255,255,255,0)'],
]);

const noiseImg = new Image();
noiseImg.src = '/assets/noise.png';

let plate = null;
function paintPlate() {
  plate = document.createElement('canvas');
  plate.width = Math.max(1, Math.round(W));
  plate.height = Math.max(1, Math.round(H));
  const p = plate.getContext('2d');
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  p.fillStyle = '#262019';
  p.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) {
    p.globalAlpha = 0.16 + rnd() * 0.2;
    p.fillStyle = rnd() > 0.5 ? '#1c1610' : '#372c20';
    p.beginPath();
    p.ellipse(rnd() * W, rnd() * H, 60 + rnd() * 220, 40 + rnd() * 160, rnd() * Math.PI, 0, Math.PI * 2);
    p.fill();
  }
  p.globalAlpha = 1;
  for (let i = 0; i < 46; i++) {
    const x = rnd() * W;
    const w = 2 + rnd() * 10;
    p.fillStyle = `rgba(14,10,7,${0.05 + rnd() * 0.1})`;
    p.fillRect(x, rnd() * H * 0.4, w, H * 0.3 + rnd() * H * 0.6);
  }
  if (noiseImg.complete && noiseImg.naturalWidth) {
    p.globalAlpha = 0.22;
    for (let x = 0; x < W; x += 512) for (let y = 0; y < H; y += 512) p.drawImage(noiseImg, x, y);
    p.globalAlpha = 1;
  }
  // Faded painted lettering on the plate
  p.save();
  p.translate(W / 2, H / 2);
  p.rotate(-0.025);
  p.textAlign = 'center';
  p.fillStyle = 'rgba(236,222,196,0.5)';
  p.font = `900 ${Math.round(H * 0.155)}px "Mona Sans Var", sans-serif`;
  p.fillText('HAND WASH', 0, -H * 0.13);
  p.fillText('& HOT WAX', 0, H * 0.03);
  p.letterSpacing = '0.35em';
  p.font = `600 ${Math.round(H * 0.032)}px "Inter Var", sans-serif`;
  p.fillStyle = 'rgba(236,222,196,0.42)';
  p.fillText('EST. 1987 · BAY 3 ONLY · NO BRUSHES', 0, H * 0.18);
  p.letterSpacing = '0em';
  p.restore();
  p.strokeStyle = 'rgba(236,222,196,0.3)';
  p.lineWidth = 3;
  p.strokeRect(26, 26, W - 52, H - 52);
}

function blitPlate() {
  gtx.clearRect(0, 0, W, H);
  if (plate) gtx.drawImage(plate, 0, 0, W, H);
}

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  R = BRUSH * Math.min(W / 1280, H / 720);
  for (const [c, ctx] of [
    [grime, gtx],
    [fx, ftx],
  ]) {
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  if (!running) blitPlate();
}
new ResizeObserver(resize).observe(document.body);
resize();
paintPlate();
noiseImg.onload = () => {
  paintPlate();
  if (!running) blitPlate();
};
document.fonts.load('900 100px "Mona Sans Var"');
document.fonts.load('600 24px "Inter Var"');
document.fonts.ready.then(() => {
  paintPlate();
  if (!running) blitPlate();
});

const nozzle = () => ({ x: W * 1.06, y: H * 1.12 });

function passPos(p) {
  const row = Math.min(ROWS.length - 1, Math.floor(p * ROWS.length));
  const local = Math.min(1, p * ROWS.length - row);
  const y = ROWS[row] * H;
  const x = (row % 2 ? 1 - local : local) * (W + R * 2) - R;
  return { x, y };
}

function carve(a, b) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(dist / 12));
  const noz = nozzle();
  const len = Math.hypot(b.x - noz.x, b.y - noz.y) || 1;
  gtx.globalCompositeOperation = 'destination-out';
  for (let i = 1; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps;
    const y = a.y + ((b.y - a.y) * i) / steps;
    gtx.drawImage(ERASE, x - R, y - R, R * 2, R * 2);
    ftx.globalAlpha = 0.05;
    ftx.drawImage(WET, x - R * 0.9, y - R * 0.9, R * 1.8, R * 1.8);
    if (mist.length < MIST_MAX && i % 2 === 0) {
      mist.push({
        x,
        y,
        vx: ((x - noz.x) / len) * 90 + (Math.random() - 0.5) * 50,
        vy: ((y - noz.y) / len) * 90 - 30 - Math.random() * 40,
        life: 0.5 + Math.random() * 0.5,
        age: 0,
        size: 10 + Math.random() * 18,
      });
    }
  }
  gtx.globalCompositeOperation = 'source-over';
  ftx.globalAlpha = 1;
}

function drawJet(pos) {
  const noz = nozzle();
  ftx.lineCap = 'round';
  ftx.strokeStyle = 'rgba(205,232,255,0.22)';
  ftx.lineWidth = 10;
  ftx.beginPath();
  ftx.moveTo(noz.x, noz.y);
  ftx.lineTo(pos.x, pos.y);
  ftx.stroke();
  ftx.strokeStyle = 'rgba(255,255,255,0.95)';
  ftx.lineWidth = 3.5;
  ftx.beginPath();
  ftx.moveTo(noz.x, noz.y);
  ftx.lineTo(pos.x, pos.y);
  ftx.stroke();
  ftx.globalAlpha = 0.6;
  ftx.drawImage(PUFF, pos.x - 13, pos.y - 13, 26, 26);
  ftx.globalAlpha = 1;
}

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  // the wet sheen evaporates
  ftx.globalCompositeOperation = 'destination-out';
  ftx.globalAlpha = 0.16;
  ftx.fillRect(0, 0, W, H);
  ftx.globalCompositeOperation = 'source-over';
  ftx.globalAlpha = 1;
  if (running) {
    const pos = passPos(jet.p);
    if (last) carve(last, pos);
    last = pos;
    drawJet(pos);
  }
  for (let i = mist.length - 1; i >= 0; i--) {
    const m = mist[i];
    m.age += dt;
    if (m.age >= m.life) {
      mist.splice(i, 1);
      continue;
    }
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    ftx.globalAlpha = 0.28 * (1 - m.age / m.life);
    ftx.drawImage(PUFF, m.x - m.size / 2, m.y - m.size / 2, m.size, m.size);
  }
  ftx.globalAlpha = 1;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const jet = { p: 0 };
trigger.addEventListener('click', () => {
  if (running) return;
  running = true;
  last = null;
  mist.length = 0;
  trigger.textContent = 'Pressure-wash the plate';
  gsap.set([grime, fx], { autoAlpha: 1 });
  blitPlate();
  ftx.clearRect(0, 0, W, H);
  gsap.fromTo(jet, { p: 0 }, {
    p: 1,
    duration: PASS_TIME,
    ease: 'none',
    onComplete: () => {
      running = false;
      gsap.to([grime, fx], { autoAlpha: 0, duration: 0.18, delay: 0.12 });
      trigger.textContent = 'Grime it up again';
    },
  });
});
