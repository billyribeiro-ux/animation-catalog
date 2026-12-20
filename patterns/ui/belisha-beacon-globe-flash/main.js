/**
 * Belisha beacon on a night-rain street, drawn on one canvas as a pure function of the
 * page clock. The ribbed amber globe swells from dim through a mid-flash halo bloom to
 * full glow, and the wet zebra stripes hand the light back as a reflection column under
 * the black-and-white pole.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 3.0; // seconds per flash cycle
const DIM_FLOOR = 0.08; // intensity the globe falls back to between flashes
const RISE_START = 0.26; // cycle fraction when the swell begins
const RISE_END = 0.72; // cycle fraction when the globe reaches full glow
const HOLD_END = 0.86; // cycle fraction when full glow starts to decay
const GLOBE_SHARE = 0.135; // globe radius as a share of viewport height
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-chip]');
const stateText = document.querySelector('[data-state]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let BX = 0; // beacon x
let HY = 0; // horizon y
let GY = 0; // ground y where the pole meets the street
let GR = 0; // globe radius
let PW = 0; // pole width
let POLE_TOP = 0;
let skyline = [];

// Deterministic PRNG so the skyline is the same on every frame and resize.
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const narrow = W < 760;
  BX = narrow ? W * 0.68 : W * 0.6;
  HY = H * 0.55;
  GY = H * 0.86;
  GR = Math.min(H * GLOBE_SHARE, W * 0.17);
  PW = Math.max(8, H * 0.03);
  POLE_TOP = GY - H * 0.6;
  seed = 11;
  skyline = [];
  let x = -W * 0.03;
  while (x < W * 1.02) {
    const bw = W * (0.04 + random() * 0.05);
    const bh = H * (0.05 + random() * 0.1);
    const windows = [];
    const n = Math.floor(2 + random() * 4);
    for (let i = 0; i < n; i++) {
      windows.push({
        x: x + bw * (0.15 + random() * 0.7),
        y: HY - bh * (0.15 + random() * 0.7),
        p: random() * Math.PI * 2,
      });
    }
    skyline.push({ x, w: bw, h: bh, windows });
    x += bw * (0.98 + random() * 0.4);
  }
}

const smooth = (u) => u * u * (3 - 2 * u);

function intensity(t) {
  const p = (((t % PERIOD) + PERIOD) % PERIOD) / PERIOD;
  if (p < RISE_START) return DIM_FLOOR + 0.02 * Math.sin(t * 11);
  if (p < RISE_END) {
    const u = (p - RISE_START) / (RISE_END - RISE_START);
    return DIM_FLOOR + (1 - DIM_FLOOR) * smooth(u);
  }
  if (p < HOLD_END) return 1 - 0.04 * ((p - RISE_END) / (HOLD_END - RISE_END));
  const u = (p - HOLD_END) / (1 - HOLD_END);
  return 1 - (1 - DIM_FLOOR) * smooth(u);
}

const mix = (a, b, u) => Math.round(a + (b - a) * u);
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const lerpColor = (dim, full, u) => [
  mix(dim[0], full[0], u),
  mix(dim[1], full[1], u),
  mix(dim[2], full[2], u),
];
const CENTER_DIM = [122, 86, 36];
const CENTER_FULL = [255, 243, 207];
const MID_DIM = [95, 66, 26];
const MID_FULL = [255, 196, 77];
const EDGE_DIM = [70, 48, 18];
const EDGE_FULL = [232, 154, 32];

function render(t) {
  const I = Math.max(0, Math.min(1, intensity(t)));
  ctx.clearRect(0, 0, W, H);

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, HY);
  sky.addColorStop(0, '#0a1322');
  sky.addColorStop(1, '#16283f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HY + 1);

  // moon
  const mx = W * 0.87;
  const my = H * 0.16;
  const mr = H * 0.03;
  const mglow = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4.2);
  mglow.addColorStop(0, 'rgba(215,225,240,0.22)');
  mglow.addColorStop(1, 'rgba(215,225,240,0)');
  ctx.fillStyle = mglow;
  ctx.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(217,221,227,0.9)';
  ctx.fill();

  // city glow on the horizon
  const cglow = ctx.createRadialGradient(W * 0.5, HY, 0, W * 0.5, HY, W * 0.55);
  cglow.addColorStop(0, 'rgba(255,170,90,0.12)');
  cglow.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = cglow;
  ctx.fillRect(0, 0, W, HY + 1);

  // skyline
  for (const b of skyline) {
    ctx.fillStyle = '#0c1422';
    ctx.fillRect(b.x, HY - b.h, b.w, b.h);
    for (const win of b.windows) {
      const a = 0.35 + 0.25 * Math.sin(t * 0.8 + win.p);
      ctx.fillStyle = `rgba(255,190,110,${a.toFixed(3)})`;
      ctx.fillRect(win.x, win.y, 3, 3);
    }
  }

  // wet road
  const road = ctx.createLinearGradient(0, HY, 0, H);
  road.addColorStop(0, '#182233');
  road.addColorStop(1, '#242f44');
  ctx.fillStyle = road;
  ctx.fillRect(0, HY, W, H - HY);
  ctx.fillStyle = 'rgba(8,12,20,0.7)';
  ctx.fillRect(0, HY, W, H * 0.014);

  // zebra stripes, full-width bands deepening toward the viewer
  for (let k = 0; k < 8; k += 2) {
    const f0 = k / 8;
    const f1 = f0 + 0.5 / 8;
    const yt = HY + (H - HY) * Math.pow(f0, 1.7);
    const yb = HY + (H - HY) * Math.pow(f1, 1.7);
    const g = ctx.createLinearGradient(0, yt, 0, yb);
    g.addColorStop(0, 'rgba(214,220,228,0.3)');
    g.addColorStop(1, 'rgba(228,232,238,0.88)');
    ctx.fillStyle = g;
    ctx.fillRect(0, yt, W, yb - yt + 1);
  }

  // amber reflection smear on the wet street under the globe
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HY, W, H - HY);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(BX, GY + H * 0.05);
  ctx.scale(0.38, 1);
  const smearR = H * 0.42 * (0.5 + 0.7 * I);
  const smear = ctx.createRadialGradient(0, 0, 0, 0, 0, smearR);
  smear.addColorStop(0, `rgba(255,178,74,${(0.62 * I).toFixed(3)})`);
  smear.addColorStop(0.55, `rgba(255,170,70,${(0.22 * I).toFixed(3)})`);
  smear.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = smear;
  ctx.beginPath();
  ctx.arc(0, 0, smearR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // beacon base
  ctx.fillStyle = '#101216';
  ctx.beginPath();
  ctx.ellipse(BX, GY, PW * 1.7, H * 0.017, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(BX, GY - H * 0.022, PW * 1.25, H * 0.014, 0, 0, Math.PI * 2);
  ctx.fill();

  // black-and-white pole
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(BX - PW / 2, POLE_TOP, PW, GY - POLE_TOP - H * 0.01, PW * 0.3);
  ctx.clip();
  const bh = H * 0.052;
  let band = 0;
  for (let y = POLE_TOP - bh; y < GY; y += bh, band++) {
    ctx.fillStyle = band % 2 === 0 ? '#e9e4d8' : '#171a20';
    ctx.fillRect(BX - PW / 2, y, PW, bh + 1);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(BX - PW / 2, POLE_TOP, PW * 0.28, GY - POLE_TOP);
  ctx.restore();
  ctx.strokeStyle = 'rgba(5,8,12,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(BX - PW / 2, POLE_TOP, PW, GY - POLE_TOP - H * 0.01, PW * 0.3);
  ctx.stroke();

  // globe socket
  ctx.fillStyle = '#14161a';
  ctx.fillRect(BX - PW * 0.75, POLE_TOP - H * 0.016, PW * 1.5, H * 0.02);

  // ribbed amber globe
  const cy = POLE_TOP - GR * 0.62;
  const cDim = lerpColor(CENTER_DIM, CENTER_FULL, I);
  const cMid = lerpColor(MID_DIM, MID_FULL, I);
  const cEdge = lerpColor(EDGE_DIM, EDGE_FULL, I);
  const gg = ctx.createRadialGradient(BX - GR * 0.3, cy - GR * 0.3, GR * 0.1, BX, cy, GR * 1.35);
  gg.addColorStop(0, rgba(cDim, 1));
  gg.addColorStop(0.55, rgba(cMid, 1));
  gg.addColorStop(1, rgba(cEdge, 1));
  ctx.beginPath();
  ctx.arc(BX, cy, GR, 0, Math.PI * 2);
  ctx.fillStyle = gg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,6,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // ribs and specular, clipped to the globe
  ctx.save();
  ctx.beginPath();
  ctx.arc(BX, cy, GR * 0.985, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = `rgba(80,45,8,${(0.25 + 0.25 * I).toFixed(3)})`;
  ctx.lineWidth = Math.max(1.5, GR * 0.028);
  for (const phi of [0.55, 1.1, 1.65, 2.2, 2.6]) {
    const rx = GR * Math.abs(Math.sin(phi));
    ctx.beginPath();
    ctx.ellipse(BX, cy, rx, GR, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const spec = ctx.createRadialGradient(BX - GR * 0.38, cy - GR * 0.42, 0, BX - GR * 0.38, cy - GR * 0.42, GR * 0.55);
  spec.addColorStop(0, `rgba(255,255,255,${(0.15 + 0.35 * I).toFixed(3)})`);
  spec.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spec;
  ctx.fillRect(BX - GR, cy - GR, GR * 2, GR * 2);
  ctx.restore();

  // halo bloom
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(BX, cy, GR * 0.6, BX, cy, GR * (1.2 + 2.2 * I));
  halo.addColorStop(0, `rgba(255,186,84,${(0.65 * I).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(255,186,84,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(BX - GR * 4.5, cy - GR * 4.5, GR * 9, GR * 9);
  const tight = ctx.createRadialGradient(BX, cy, GR * 0.7, BX, cy, GR * 1.2);
  tight.addColorStop(0, `rgba(255,210,120,${(0.55 * I).toFixed(3)})`);
  tight.addColorStop(1, 'rgba(255,210,120,0)');
  ctx.fillStyle = tight;
  ctx.fillRect(BX - GR * 1.4, cy - GR * 1.4, GR * 2.8, GR * 2.8);
  ctx.restore();

  // rain
  ctx.strokeStyle = 'rgba(185,200,222,0.26)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const xp = ((i * 97.3) % W + W) % W;
    const sp = 0.9 + (i % 5) * 0.16;
    const y = (((t * sp * 0.75 * H + i * 57) % (H + 120)) + (H + 120)) % (H + 120) - 60;
    const len = 16 + (i % 3) * 8;
    ctx.moveTo(xp, y);
    ctx.lineTo(xp - len * 0.28, y + len);
  }
  ctx.stroke();

  // vignette
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(4,8,14,0)');
  vig.addColorStop(1, 'rgba(4,8,14,0.45)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

let lastLabel = '';
function updateChip(I) {
  const label = I < 0.25 ? 'DIM' : I < 0.85 ? 'BLOOM' : 'FULL GLOW';
  if (label === lastLabel) return;
  lastLabel = label;
  chip.classList.toggle('bloom', label === 'BLOOM');
  chip.classList.toggle('full', label === 'FULL GLOW');
  stateText.textContent = `GLOBE · ${label}`;
}

let lastT = 0;
function frame(now) {
  lastT = now / 1000;
  render(lastT);
  updateChip(intensity(lastT));
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  layout();
  render(lastT);
});

layout();
render(0);
requestAnimationFrame(frame);
