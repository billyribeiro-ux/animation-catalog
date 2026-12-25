import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const TRAIL_SAMPLES = 16;
const SCRUB = 0.55;

const PHOSPHORS = [
  { name: 'CYAN · P31', hex: '#2df2e8', rgb: '45,242,232' },
  { name: 'MAGENTA · P4', hex: '#ff3b8d', rgb: '255,59,141' },
  { name: 'AMBER · P19', hex: '#ffb020', rgb: '255,176,32' },
  { name: 'LIME · P1', hex: '#4dff88', rgb: '77,255,136' },
  { name: 'VIOLET · P16', hex: '#a46bff', rgb: '164,107,255' },
  { name: 'CORAL · P22', hex: '#ff5a1f', rgb: '255,90,31' },
];

// Analytic triangle-wave bounce: exact reflections at integer values of u
function tri(u) {
  const m = ((u % 2) + 2) % 2;
  return m <= 1 ? m : 2 - m;
}
function triDir(u) {
  const m = ((u % 2) + 2) % 2;
  return m <= 1 ? 1 : -1;
}

// Tuned phase & frequency so at p=1.0 the plate is agonisingly close to Top-Right (nx=0.972, ny=0.028)
// heading diagonally straight into the corner reticle!
const T_LEAD = 1.65; // already 3 bounces stamped at p=0
const T_END = 7.2;   // 13 total bounces at p=1
const U_X_END = 6.968; // -> tri = 0.968, dir = +1 (approaching right wall x=1)
const U_Y_END = 5.962; // -> tri = 0.038, dir = -1 (approaching top wall y=0)
const VX = 0.785;
const VY = 0.618;

function sampleMotion(t) {
  const dt = t - T_END;
  const uX = U_X_END + dt * VX;
  const uY = U_Y_END + dt * VY;
  return {
    nx: tri(uX),
    ny: tri(uY),
    dx: triDir(uX) * VX,
    dy: triDir(uY) * VY,
    uX,
    uY,
  };
}

// Enumerate every exact wall bounce time in [0, T_END]
function computeAllBounces() {
  const uXStart = U_X_END - T_END * VX;
  const uYStart = U_Y_END - T_END * VY;
  const events = [];

  const firstIntX = Math.ceil(uXStart);
  const lastIntX = Math.floor(U_X_END);
  for (let k = firstIntX; k <= lastIntX; k++) {
    const t = (k - uXStart) / VX;
    if (t > 0 && t <= T_END) events.push({ t, wall: k % 2 === 1 ? 'R' : 'L' });
  }

  const firstIntY = Math.ceil(uYStart);
  const lastIntY = Math.floor(U_Y_END);
  for (let k = firstIntY; k <= lastIntY; k++) {
    const t = (k - uYStart) / VY;
    if (t > 0 && t <= T_END) events.push({ t, wall: k % 2 === 1 ? 'B' : 'T' });
  }

  events.sort((a, b) => a.t - b.t);
  return events.map((e, i) => ({
    ...e,
    index: i + 1,
    color: PHOSPHORS[i % PHOSPHORS.length],
    ...sampleMotion(e.t),
  }));
}

const ALL_BOUNCES = computeAllBounces();

const canvas = document.getElementById('crt');
const ctx = canvas.getContext('2d');
const valBounces = document.getElementById('val-bounces');
const valDelta = document.getElementById('val-delta');
const valHue = document.getElementById('val-hue');
const valLock = document.getElementById('val-lock');
const meterFill = document.getElementById('meter-fill');

const plateImg = new Image();
let plateReady = false;
plateImg.onload = () => {
  plateReady = true;
  renderFrame();
};
plateImg.src = '/assets/abstract-01.jpg';

const proxy = { p: 0 };

function drawPlateCard(x, y, pw, ph, color, alpha, opts = {}) {
  const { isLive = false, label = '', hollow = false } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;

  if (hollow) {
    // Faint pasted phosphor copy at bounce point
    if (plateReady) {
      ctx.globalAlpha = alpha * 0.42;
      ctx.drawImage(plateImg, x, y, pw, ph);
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = `rgba(${color.rgb}, 0.14)`;
    ctx.fillRect(x, y, pw, ph);
    ctx.strokeStyle = color.hex;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, pw, ph);

    if (label) {
      ctx.fillStyle = color.hex;
      ctx.font = '600 10px "Inter Var", sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(label, x + 7, y + 6);
    }
  } else {
    // Live crisp plate with phosphor halo
    if (isLive) {
      ctx.shadowColor = color.hex;
      ctx.shadowBlur = 22;
    }
    if (plateReady) {
      ctx.drawImage(plateImg, x, y, pw, ph);
    } else {
      const g = ctx.createLinearGradient(x, y, x + pw, y + ph);
      g.addColorStop(0, color.hex);
      g.addColorStop(1, '#12151f');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, pw, ph);
    }
    ctx.shadowBlur = 0;

    // Dark bottom caption bar inside the plate for bold editorial identity
    ctx.fillStyle = 'rgba(6, 8, 12, 0.72)';
    ctx.fillRect(x, y + ph - 26, pw, 26);

    ctx.strokeStyle = color.hex;
    ctx.lineWidth = isLive ? 2.5 : 1.5;
    ctx.strokeRect(x, y, pw, ph);

    // Crisp geometric DVD-era corner marks + plate code
    if (isLive) {
      ctx.fillStyle = color.hex;
      ctx.fillRect(x, y, 10, 3);
      ctx.fillRect(x, y, 3, 10);
      ctx.fillRect(x + pw - 10, y + ph - 3, 10, 3);
      ctx.fillRect(x + pw - 3, y + ph - 10, 3, 10);

      ctx.fillStyle = '#f6f3ec';
      ctx.font = '700 11px "Mona Sans Var", "Inter Var", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('PLATE // 04', x + 10, y + ph - 13);
      ctx.fillStyle = color.hex;
      ctx.textAlign = 'right';
      ctx.fillText(label, x + pw - 10, y + ph - 13);
      ctx.textAlign = 'left';
    }
  }

  ctx.restore();
}

function drawCornerReticle(cx, cy, size, hotLevel, name) {
  ctx.save();
  const isRight = cx > size * 2;
  const isBottom = cy > size * 2;
  const sx = isRight ? -1 : 1;
  const sy = isBottom ? -1 : 1;

  const col = hotLevel > 0.5 ? `rgba(255,90,31,${0.55 + hotLevel * 0.45})` : 'rgba(243,241,236,0.28)';
  ctx.strokeStyle = col;
  ctx.lineWidth = hotLevel > 0.5 ? 2 : 1;

  // L-bracket target
  ctx.beginPath();
  ctx.moveTo(cx, cy + sy * size);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + sx * size, cy);
  ctx.stroke();

  if (hotLevel > 0.15) {
    // Expanding sonar warning rings near imminent corner hit
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, i * 26 * (0.65 + hotLevel * 0.45), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 90, 31, ${(1 - i * 0.28) * hotLevel * 0.55})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  // Tiny corner tag
  ctx.fillStyle = hotLevel > 0.5 ? '#ff5a1f' : 'rgba(243,241,236,0.34)';
  ctx.font = '600 9px "Inter Var", sans-serif';
  ctx.textAlign = isRight ? 'right' : 'left';
  ctx.textBaseline = isBottom ? 'bottom' : 'top';
  ctx.fillText(name, cx + sx * 8, cy + sy * 8);
  ctx.restore();
}

function renderFrame() {
  const p = Math.max(0, Math.min(1, proxy.p));
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  ctx.save();
  ctx.scale(dpr, dpr);

  // Deep phosphor CRT backdrop
  ctx.fillStyle = '#06080c';
  ctx.fillRect(0, 0, w, h);

  // Subtle radial CRT tube glow
  const bgGlow = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
  bgGlow.addColorStop(0, 'rgba(30, 56, 72, 0.22)');
  bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, w, h);

  // Delicate oscilloscope grid lines
  ctx.strokeStyle = 'rgba(243, 241, 236, 0.045)';
  ctx.lineWidth = 1;
  const cols = 12;
  const rows = 7;
  for (let i = 1; i < cols; i++) {
    const gx = (i / cols) * w;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const gy = (j / rows) * h;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Plate dimensions sized cleanly relative to arena
  const pw = Math.round(Math.min(205, Math.max(115, w * 0.165)));
  const ph = Math.round(pw * 0.625);
  const maxX = Math.max(1, w - pw);
  const maxY = Math.max(1, h - ph);

  const curT = T_LEAD + p * (T_END - T_LEAD);
  const passedBounces = ALL_BOUNCES.filter((b) => b.t <= curT);
  const activeColor = passedBounces.length > 0 ? passedBounces[passedBounces.length - 1].color : PHOSPHORS[0];

  // Draw crisp phosphor laser polyline linking every past bounce
  ctx.save();
  ctx.lineWidth = 1.6;
  const segs = 120;
  for (let i = 0; i < segs; i++) {
    const t0 = (i / segs) * curT;
    const t1 = ((i + 1) / segs) * curT;
    const s0 = sampleMotion(t0);
    const s1 = sampleMotion(t1);
    const age = (curT - t1) / curT;
    ctx.strokeStyle = `rgba(${activeColor.rgb}, ${Math.max(0.06, (1 - age) * 0.44)})`;
    ctx.beginPath();
    ctx.moveTo(s0.nx * maxX + pw / 2, s0.ny * maxY + ph / 2);
    ctx.lineTo(s1.nx * maxX + pw / 2, s1.ny * maxY + ph / 2);
    ctx.stroke();
  }
  ctx.restore();

  // Stamp faint phosphor ghost copies at EVERY previous wall bounce
  for (const b of passedBounces) {
    const age = curT - b.t;
    const alpha = Math.max(0.14, 0.56 - age * 0.062);
    const bx = b.nx * maxX;
    const by = b.ny * maxY;
    drawPlateCard(bx, by, pw, ph, b.color, alpha, {
      hollow: true,
      label: `B${String(b.index).padStart(2, '0')}`,
    });
  }

  // Draw decaying phosphor afterimage ribbon trailing closely behind live plate
  for (let i = TRAIL_SAMPLES; i >= 1; i--) {
    const tt = Math.max(0, curT - i * 0.036);
    const s = sampleMotion(tt);
    const frac = 1 - i / (TRAIL_SAMPLES + 1);
    const tx = s.nx * maxX;
    const ty = s.ny * maxY;
    ctx.save();
    ctx.globalAlpha = Math.pow(frac, 2.0) * 0.42;
    ctx.strokeStyle = activeColor.hex;
    ctx.fillStyle = `rgba(${activeColor.rgb}, 0.08)`;
    ctx.lineWidth = 1.25;
    ctx.fillRect(tx, ty, pw, ph);
    ctx.strokeRect(tx, ty, pw, ph);
    ctx.restore();
  }

  // Predictive dashed sightline from current plate center toward next wall/corner impact
  const cur = sampleMotion(curT);
  const cx = cur.nx * maxX;
  const cy = cur.ny * maxY;
  const tNextX = cur.dx > 0 ? (1 - cur.nx) / cur.dx : -cur.nx / cur.dx;
  const tNextY = cur.dy > 0 ? (1 - cur.ny) / cur.dy : -cur.ny / cur.dy;
  const tHit = Math.min(tNextX, tNextY);
  const hitState = sampleMotion(curT + tHit);

  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx + pw / 2, cy + ph / 2);
  ctx.lineTo(hitState.nx * maxX + pw / 2, hitState.ny * maxY + ph / 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Compute nearest corner distance in real pixels
  const dTL = Math.hypot(cx, cy);
  const dTR = Math.hypot(maxX - cx, cy);
  const dBL = Math.hypot(cx, maxY - cy);
  const dBR = Math.hypot(maxX - cx, maxY - cy);
  const minCorner = Math.min(dTL, dTR, dBL, dBR);
  const hotTR = Math.max(0, Math.min(1, 1 - dTR / 190));

  // Corner reticles
  drawCornerReticle(0, 0, 32, Math.max(0, Math.min(1, 1 - dTL / 170)), 'TL');
  drawCornerReticle(w, 0, 38, hotTR, 'TR · TARGET');
  drawCornerReticle(0, h, 32, Math.max(0, Math.min(1, 1 - dBL / 170)), 'BL');
  drawCornerReticle(w, h, 32, Math.max(0, Math.min(1, 1 - dBR / 170)), 'BR');

  // Crisp live bouncing plate on top
  drawPlateCard(cx, cy, pw, ph, activeColor, 1, {
    isLive: true,
    label: `B${String(passedBounces.length).padStart(2, '0')}`,
  });

  // Re-draw hot corner reticle bracket on top when plate closes in so target lock reads clearly
  if (hotTR > 0.25) {
    drawCornerReticle(w, 0, 38, hotTR, '');
  }

  // Subtle horizontal CRT scanlines across whole glass surface
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }

  ctx.restore();

  // Telemetry readouts
  valBounces.textContent = String(passedBounces.length).padStart(2, '0');
  valDelta.textContent = `${minCorner.toFixed(1)} PX`;
  valHue.textContent = activeColor.name;
  valHue.style.color = activeColor.hex;
  valLock.textContent = minCorner < 55 ? 'IMPACT IMMINENT' : minCorner < 160 ? 'CLOSING · TR' : 'TRACKING';
  meterFill.style.width = `${(p * 100).toFixed(1)}%`;
}

window.addEventListener('resize', renderFrame);
renderFrame();

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduceMotion) {
  proxy.p = 1;
  renderFrame();
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
    onUpdate: renderFrame,
  });
}
