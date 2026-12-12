/**
 * Wet plate collodion, from pour to develop.
 *
 * Every frame is a pure function of the clock, exactly like a plate being made: the collodion
 * pour runs down the black glass with edge drips (0–1.9 s), the plate floods into a milky
 * silver bath with a rotating vortex (1.9–3.2 s), then the portrait develops up out of the
 * milk (3.2–6.4 s) and breathes gently on the wet glass forever after.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POUR_END = 1.9; // seconds the pour runs
const SILVER_END = 3.2; // seconds the silver bath floods
const DEV_END = 5.4; // seconds until the portrait is fully out
const BREATHE = 0.07; // depth of the finished plate's breathing
const RIVULETS = 9; // streaks in the falling film of collodion
const ARMS = 3; // spiral arms in the silver vortex
// ---------------------------------------------------------------------------------------------

const plateEl = document.querySelector('.plate');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepEls = [...document.querySelectorAll('[data-step]')];
const timerOut = document.querySelector('[data-timer]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let pw = 1;
let ph = 1;
function size() {
  pw = Math.max(1, plateEl.clientWidth);
  ph = Math.max(1, plateEl.clientHeight);
  canvas.width = Math.round(pw * DPR);
  canvas.height = Math.round(ph * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(size).observe(plateEl);
size();

const smooth = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

let seed = 23;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const rivulets = [];
for (let i = 0; i < RIVULETS; i++) {
  rivulets.push({ u: 0.05 + (i / (RIVULETS - 1)) * 0.9 + (rand() - 0.5) * 0.05, w: 6 + rand() * 15, a: 0.08 + rand() * 0.15 });
}
const drips = [
  { u: 0.05, w: 4 },
  { u: 0.5, w: 5 },
  { u: 0.95, w: 4 },
];
const specks = [];
for (let i = 0; i < 16; i++) {
  specks.push({ x: rand(), y: rand(), r: 0.5 + rand() * 1.6, a: 0.05 + rand() * 0.1 });
}

// A cameo profile, drawn in plate-normalised coordinates.
function profilePath() {
  const P = [
    ['m', 0.592, 0.15],
    ['q', 0.52, 0.2, 0.546, 0.3],
    ['q', 0.536, 0.326, 0.552, 0.338],
    ['q', 0.53, 0.39, 0.512, 0.436],
    ['q', 0.514, 0.452, 0.548, 0.458],
    ['q', 0.544, 0.468, 0.54, 0.48],
    ['q', 0.534, 0.488, 0.546, 0.5],
    ['q', 0.536, 0.51, 0.54, 0.522],
    ['q', 0.544, 0.54, 0.56, 0.574],
    ['q', 0.584, 0.614, 0.616, 0.636],
    ['q', 0.614, 0.672, 0.606, 0.706],
    ['q', 0.574, 0.756, 0.498, 0.8],
    ['q', 0.448, 0.846, 0.408, 0.94],
    ['l', 0.86, 0.94],
    ['q', 0.836, 0.884, 0.796, 0.826],
    ['q', 0.77, 0.744, 0.72, 0.662],
    ['q', 0.742, 0.56, 0.754, 0.43],
    ['q', 0.768, 0.258, 0.592, 0.15],
    ['z'],
  ];
  ctx.beginPath();
  for (const [k, ...n] of P) {
    if (k === 'm') ctx.moveTo(n[0] * pw, n[1] * ph);
    else if (k === 'l') ctx.lineTo(n[0] * pw, n[1] * ph);
    else if (k === 'q') ctx.quadraticCurveTo(n[0] * pw, n[1] * ph, n[2] * pw, n[3] * ph);
    else ctx.closePath();
  }
}

function drawPortrait(alpha) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.filter = 'blur(3px)';
  const g = ctx.createRadialGradient(pw * 0.62, ph * 0.42, ph * 0.04, pw * 0.62, ph * 0.42, ph * 0.44);
  g.addColorStop(0, '#eae7de');
  g.addColorStop(1, '#b3b0a6');
  ctx.fillStyle = g;
  profilePath();
  ctx.fill();
  ctx.filter = 'none';
  profilePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(112, 108, 100, 0.4)';
  ctx.beginPath();
  ctx.ellipse(pw * 0.665, ph * 0.27, pw * 0.13, ph * 0.13, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(pw * 0.74, ph * 0.48, pw * 0.045, ph * 0.05, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function render(t) {
  const w = pw;
  const h = ph;
  ctx.clearRect(0, 0, w, h);
  const glass = ctx.createLinearGradient(0, 0, 0, h);
  glass.addColorStop(0, '#101218');
  glass.addColorStop(1, '#0a0c11');
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, w, h);

  const pour = smooth((t - 0.15) / (POUR_END - 0.15));
  const silver = smooth((t - POUR_END) / 0.55);
  const dev = smooth((t - SILVER_END) / (DEV_END - SILVER_END));
  const pourFade = 1 - smooth((t - POUR_END) / 0.45);

  // the collodion pour: a falling film with rivulets and edge drips
  if (pour > 0) {
    const filmH = pour * h * 0.9;
    ctx.globalAlpha = Math.max(0, pourFade);
    const film = ctx.createLinearGradient(0, 0, 0, filmH);
    film.addColorStop(0, 'rgba(236, 241, 248, 0.16)');
    film.addColorStop(0.75, 'rgba(236, 241, 248, 0.1)');
    film.addColorStop(1, 'rgba(236, 241, 248, 0.02)');
    ctx.fillStyle = film;
    ctx.fillRect(0, 0, w, filmH);
    for (const r of rivulets) {
      ctx.fillStyle = `rgba(240, 244, 250, ${r.a})`;
      ctx.fillRect(r.u * w, 0, r.w, filmH);
    }
    ctx.fillStyle = `rgba(255, 255, 255, ${0.5 * pourFade})`;
    ctx.fillRect(0, filmH - 2, w, 2.5);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.12 * pourFade})`;
    ctx.fillRect(0, filmH, w, 7);
    for (const d of drips) {
      const db = Math.min(h, filmH + (t - 0.2) * h * 0.32);
      ctx.fillStyle = `rgba(240, 244, 250, ${0.3 * pourFade})`;
      ctx.fillRect(d.u * w, filmH * 0.55, d.w, Math.max(0, db - filmH * 0.55));
      ctx.beginPath();
      ctx.arc(d.u * w + d.w / 2, db, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // the milky silver bath floods the plate
  if (silver > 0.001) {
    ctx.fillStyle = `rgba(177, 181, 190, ${silver * 0.94 * (1 - dev * 0.9)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // the portrait develops up out of the milk
  if (dev > 0.001) {
    const breathe = t > DEV_END ? 1 - BREATHE + BREATHE * Math.sin((t - DEV_END) * 1.15) : 1;
    drawPortrait(dev * breathe);
  }

  // the vortex swirls on over the emerging image
  if (silver > 0.001) {
    const spin = (t - POUR_END) * 2.2 * (1 - dev * 0.65);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    for (let arm = 0; arm < ARMS; arm++) {
      ctx.beginPath();
      for (let s = 0; s <= 22; s++) {
        const k = s / 22;
        const ang = spin + arm * 2.094 + k * 3.4;
        const rad = (0.07 + 0.42 * k) * Math.min(w, h) * 1.35;
        const x = w * 0.5 + Math.cos(ang) * rad;
        const y = h * 0.47 + Math.sin(ang) * rad * 0.92;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(216, 220, 228, ${0.2 * (1 - dev)})`;
      ctx.lineWidth = 16 - dev * 10;
      ctx.stroke();
    }
    ctx.restore();
  }

  // plate artifacts that are always there: specks, corner stains, gloss, bevel
  for (const s of specks) {
    ctx.fillStyle = `rgba(230, 232, 238, ${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(122, 82, 44, 0.1)';
  ctx.beginPath();
  ctx.ellipse(w * 0.06, h * 0.94, w * 0.05, h * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.95, h * 0.07, w * 0.04, h * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  const gloss = ctx.createLinearGradient(0, h, w, 0);
  gloss.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
  gloss.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
  gloss.addColorStop(0.65, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
}

let activeStep = -1;
function frame(now) {
  requestAnimationFrame(frame);
  const t = (now - start) / 1000;
  render(t);
  const idx = t < POUR_END ? 0 : t < SILVER_END ? 1 : 2;
  if (idx !== activeStep) {
    activeStep = idx;
    stepEls.forEach((el, i) => el.classList.toggle('active', i === idx));
  }
  timerOut.textContent = `T+${t.toFixed(1).padStart(4, '0')}s`;
}
const start = performance.now();
requestAnimationFrame(frame);
