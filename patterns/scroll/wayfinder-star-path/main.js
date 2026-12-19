/**
 * Wayfinder star path — a scroll-scrubbed night passage drawn as a pure function of
 * scroll progress. A chalk star compass blooms on indigo water, a guide star rides its
 * rising road while the canoe pitches on the swell, and dawn closes the paths over a
 * sighted ridge.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const HORIZON = 0.62; // horizon line, fraction of frame height
const COMPASS = { cx: 0.82, below: 0.055, rx: 0.168, ry: 0.115 }; // star compass, chalked on the water
const GUIDE = [ // rise, apex and set of the guide star's road, fractions of the frame
  { x: 0.47, y: 0.614 },
  { x: 0.72, y: 0.1 },
  { x: 0.985, y: 0.614 },
];
const BLOOM_SPAN = [0.0, 0.16]; // the compass finishes blooming early; mid-bloom at stop 0
const DAWN_SPAN = [0.62, 1.0]; // scroll span over which dawn arrives
const SWELL = 10.5; // peak swell height, design px
const CANOE = { x: 0.53, scale: 1.15 };
const STAR_NAME = "Hōkūle'a";
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
const chalk = (a) => `rgba(242,234,217,${a})`;

// palettes: [night, dawn]
const SKY_TOP = [hex('#04081a'), hex('#3f5d8c')];
const SKY_MID = [hex('#0d1a44'), hex('#a98ca6')];
const SKY_HOR = [hex('#1d2f63'), hex('#f6b27a')];
const SEA_HOR = [hex('#14224d'), hex('#d0906f')];
const SEA_MID = [hex('#0c1738'), hex('#8d5f60')];
const SEA_DEEP = [hex('#04081a'), hex('#2c4a66')];
const LAND = [hex('#131b31'), hex('#4a3d52')];
const SAIL = [hex('#ded4bf'), hex('#f4c396')];

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stars = Array.from({ length: 130 }, () => ({ x: random(), y: random() * 0.58, r: 0.5 + random() * 1.3, a: 0.25 + random() * 0.75 }));
const waves = Array.from({ length: 26 }, () => ({ x: random(), t: random(), len: 0.03 + random() * 0.07, ph: random() * TAU }));
const shimmer = Array.from({ length: 12 }, () => ({ x: 0.84 + (random() - 0.5) * 0.05, t: random(), len: 0.02 + random() * 0.05 }));

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const caps = [...document.querySelectorAll('[data-cap]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
function layout() {
  width = Math.max(2, stage.clientWidth);
  height = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

const qpt = (a, c, b, t) => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
});

function draw(p) {
  const W = width;
  const H = height;
  const u = H / 720;
  const HY = H * HORIZON;
  const dawn = smooth(DAWN_SPAN[0], DAWN_SPAN[1], p);
  const night = 1 - dawn;

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, HY);
  sky.addColorStop(0, mix(SKY_TOP[0], SKY_TOP[1], dawn));
  sky.addColorStop(0.72, mix(SKY_MID[0], SKY_MID[1], dawn));
  sky.addColorStop(1, mix(SKY_HOR[0], SKY_HOR[1], dawn));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HY + 1);

  // stars
  ctx.fillStyle = '#dfe6f2';
  for (const s of stars) {
    ctx.globalAlpha = s.a * night;
    ctx.beginPath();
    ctx.arc(s.x * W, s.y * HY, s.r * u, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // dawn glow behind the ridge
  if (dawn > 0.02) {
    const gx = W * 0.84;
    const g = ctx.createRadialGradient(gx, HY, 0, gx, HY, W * 0.42);
    g.addColorStop(0, `rgba(255,196,128,${0.5 * dawn})`);
    g.addColorStop(1, 'rgba(255,196,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, HY);
  }

  // sea
  const sea = ctx.createLinearGradient(0, HY, 0, H);
  sea.addColorStop(0, mix(SEA_HOR[0], SEA_HOR[1], dawn));
  sea.addColorStop(0.3, mix(SEA_MID[0], SEA_MID[1], dawn));
  sea.addColorStop(1, mix(SEA_DEEP[0], SEA_DEEP[1], dawn));
  ctx.fillStyle = sea;
  ctx.fillRect(0, HY, W, H - HY);

  // sun shimmer on the water
  if (dawn > 0.02) {
    ctx.strokeStyle = `rgba(255,206,150,${0.34 * dawn})`;
    ctx.lineWidth = 2 * u;
    for (const s of shimmer) {
      const y = HY + (0.02 + 0.28 * s.t) * (H - HY);
      const x = s.x * W;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + s.len * W, y);
      ctx.stroke();
    }
  }

  // swell field; the canoe reads its height and pitch from the same water
  const amp = (2.5 + SWELL * smooth(0.06, 0.5, p) * (1 - 0.55 * smooth(0.8, 1, p))) * u;
  const seaY = (x) => HY + H * 0.058 + amp * 1.7 * Math.sin((x * 0.006) / u + p * 5.2);
  ctx.strokeStyle = chalk(0.1 + 0.08 * night);
  ctx.lineWidth = 1.2 * u;
  for (const wv of waves) {
    const x = wv.x * W;
    const y = HY + (0.1 + 0.82 * wv.t) * (H - HY) + amp * Math.sin((x * 0.006) / u + wv.ph + p * 5.2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + wv.len * W * 0.5, y + amp * 0.5, x + wv.len * W, y + amp * Math.sin((((x + wv.len * W) * 0.006) / u + wv.ph + p * 5.2)));
    ctx.stroke();
  }

  // --- the star compass, chalked on the water ---
  const ccx = W * COMPASS.cx;
  const ccy = HY + H * COMPASS.below;
  const crx = W * COMPASS.rx;
  const cry = H * COMPASS.ry;
  const bloom = 0.55 + 0.45 * smooth(BLOOM_SPAN[0], BLOOM_SPAN[1], p);
  const cAlpha = (0.55 + 0.35 * smooth(0.05, 0.3, p)) * (0.3 + 0.7 * night);
  ctx.strokeStyle = chalk(cAlpha);
  ctx.fillStyle = chalk(cAlpha);
  ctx.lineWidth = 1.4 * u;
  ctx.setLineDash([9 * u, 7 * u]);
  for (const k of [0.45, 0.72, 1]) {
    ctx.beginPath();
    ctx.ellipse(ccx, ccy, Math.max(1, crx * k * bloom), Math.max(1, cry * k * bloom), 0, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (let i = 0; i < 16; i++) {
    const ang = (i * Math.PI) / 8;
    const reach = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.85 : 0.55;
    const ca = Math.cos(ang) * crx * bloom;
    const sa = Math.sin(ang) * cry * bloom;
    ctx.beginPath();
    ctx.moveTo(ccx + ca * 0.14, ccy + sa * 0.14);
    ctx.lineTo(ccx + ca * reach, ccy + sa * reach);
    ctx.stroke();
    if (i % 4 === 0) {
      const tx = ccx + ca * reach;
      const ty = ccy + sa * reach;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 4.5 * u);
      ctx.lineTo(tx + 3 * u, ty);
      ctx.lineTo(tx, ty + 4.5 * u);
      ctx.lineTo(tx - 3 * u, ty);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.font = `600 ${Math.round(12.5 * u)}px 'Inter Var', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = chalk(Math.min(1, cAlpha * 1.3));
  for (const [dx, dy, ch] of [[1, 0, 'E'], [-1, 0, 'W'], [0, -1, 'N'], [0, 1, 'S']]) {
    ctx.fillText(ch, ccx + dx * crx * 0.78 * bloom, ccy + dy * cry * 0.78 * bloom);
  }

  // fainter star roads
  const roadA2 = 0.16 * night * smooth(0.12, 0.3, p);
  if (roadA2 > 0.02) {
    ctx.fillStyle = chalk(roadA2);
    for (const r of [
      [{ x: W * 0.5, y: H * 0.614 }, { x: W * 0.72, y: H * 0.2 }, { x: W * 0.96, y: H * 0.614 }],
      [{ x: W * 0.55, y: H * 0.614 }, { x: W * 0.78, y: H * 0.28 }, { x: W * 0.99, y: H * 0.614 }],
    ]) {
      for (let i = 0; i <= 90; i += 2) {
        const q = qpt(r[0], r[1], r[2], i / 90);
        ctx.beginPath();
        ctx.arc(q.x, q.y, 1.1 * u, 0, TAU);
        ctx.fill();
      }
    }
  }

  // --- the guide star's road ---
  const g0 = { x: W * GUIDE[0].x, y: H * GUIDE[0].y };
  const g1 = { x: W * GUIDE[1].x, y: H * GUIDE[1].y };
  const g2 = { x: W * GUIDE[2].x, y: H * GUIDE[2].y };
  const reveal = smooth(0.02, 0.72, p);
  const roadA = (0.32 + 0.5 * night) * smooth(0.02, 0.14, p);
  ctx.fillStyle = chalk(roadA);
  for (let i = 0; i <= 120; i += 2) {
    const t = i / 120;
    if (t > reveal) break;
    const q = qpt(g0, g1, g2, t);
    ctx.beginPath();
    ctx.arc(q.x, q.y, 1.6 * u, 0, TAU);
    ctx.fill();
  }
  const uStar = Math.min(1, 0.06 + 0.94 * smooth(0.04, 0.96, p));
  const sp = qpt(g0, g1, g2, uStar);
  const sA = 0.3 + 0.7 * night;
  const halo = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, 26 * u);
  halo.addColorStop(0, `rgba(246,242,230,${0.5 * sA})`);
  halo.addColorStop(1, 'rgba(246,242,230,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sp.x - 26 * u, sp.y - 26 * u, 52 * u, 52 * u);
  ctx.fillStyle = `rgba(248,244,232,${sA})`;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 4.2 * u, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = `rgba(248,244,232,${0.7 * sA})`;
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  ctx.moveTo(sp.x - 13 * u, sp.y);
  ctx.lineTo(sp.x + 13 * u, sp.y);
  ctx.moveTo(sp.x, sp.y - 13 * u);
  ctx.lineTo(sp.x, sp.y + 13 * u);
  ctx.stroke();
  // its name, while it is on the road
  const labelA = sA * smooth(0.08, 0.2, p) * smooth(0.88, 0.74, p);
  if (labelA > 0.02) {
    ctx.font = `italic 500 ${Math.round(15 * u)}px 'Lora Var', serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const lx = sp.x + 18 * u;
    const ly = sp.y - 16 * u;
    ctx.strokeStyle = chalk(labelA * 0.6);
    ctx.beginPath();
    ctx.moveTo(sp.x + 6 * u, sp.y - 5 * u);
    ctx.lineTo(lx - 4 * u, ly + 4 * u);
    ctx.stroke();
    ctx.fillStyle = chalk(labelA);
    ctx.fillText(STAR_NAME, lx, ly);
  }

  // --- landfall at dawn ---
  const landA = smooth(0.74, 0.92, p);
  if (landA > 0.02) {
    const peaks = [
      [W * 0.6, HY + 2],
      [W * 0.66, HY - H * 0.1],
      [W * 0.745, HY - H * 0.165],
      [W * 0.83, HY - H * 0.12],
      [W * 0.92, HY - H * 0.06],
      [W + 2, HY - H * 0.02],
    ];
    ctx.globalAlpha = landA;
    ctx.fillStyle = mix(LAND[0], LAND[1], dawn);
    ctx.beginPath();
    ctx.moveTo(peaks[0][0], peaks[0][1]);
    for (let i = 1; i < peaks.length; i++) ctx.lineTo(peaks[i][0], peaks[i][1]);
    ctx.lineTo(W + 2, HY + 2);
    ctx.closePath();
    ctx.fill();
    if (dawn > 0.05) {
      ctx.strokeStyle = `rgba(255,196,130,${0.55 * dawn})`;
      ctx.lineWidth = 1.5 * u;
      ctx.beginPath();
      ctx.moveTo(peaks[0][0], peaks[0][1]);
      for (let i = 1; i < peaks.length; i++) ctx.lineTo(peaks[i][0], peaks[i][1]);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(12,18,36,${0.3 * landA})`;
    ctx.fillRect(W * 0.62, HY + 2, W * 0.36, 10 * u);
    ctx.globalAlpha = 1;
  }

  // --- the canoe, riding the same swell ---
  const cx0 = W * CANOE.x;
  const baseY = seaY(cx0);
  const pitch = Math.max(-0.17, Math.min(0.17, Math.atan((seaY(cx0 + 70) - seaY(cx0 - 70)) / 140) * 1.2));
  ctx.fillStyle = 'rgba(3,5,14,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx0, baseY + 30 * u, 92 * u, 9 * u, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(cx0, baseY);
  ctx.rotate(pitch);
  const k = u * CANOE.scale;
  ctx.scale(k, k);
  const hullCol = '#141019';
  ctx.fillStyle = mix(SAIL[0], SAIL[1], dawn);
  ctx.beginPath();
  ctx.moveTo(16, -208);
  ctx.quadraticCurveTo(-44, -138, -66, 2);
  ctx.quadraticCurveTo(-24, 14, 30, 6);
  ctx.quadraticCurveTo(52, -96, 16, -208);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,16,25,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = hullCol;
  ctx.fillRect(12, -214, 5, 222);
  ctx.fillStyle = '#c2452a';
  ctx.beginPath();
  ctx.moveTo(17, -212);
  ctx.lineTo(46, -206);
  ctx.lineTo(17, -199);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hullCol;
  ctx.beginPath();
  ctx.moveTo(-118, -4);
  ctx.quadraticCurveTo(-70, 30, 0, 33);
  ctx.quadraticCurveTo(70, 30, 118, -2);
  ctx.quadraticCurveTo(0, 12, -118, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = chalk(0.3);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-118, -4);
  ctx.quadraticCurveTo(0, 12, 118, -2);
  ctx.stroke();
  if (dawn > 0.05) {
    ctx.strokeStyle = `rgba(255,196,130,${0.5 * dawn})`;
    ctx.beginPath();
    ctx.moveTo(118, -2);
    ctx.quadraticCurveTo(0, 12, -118, -4);
    ctx.stroke();
  }
  ctx.restore();
}

const state = { p: 0 };
gsap.set(caps[0], { autoAlpha: 1 });

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
  },
  onUpdate() {
    const p = state.p;
    draw(p);
    readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
    gsap.set(fill, { scaleX: p });
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
timeline.to(caps[0], { autoAlpha: 0, yPercent: -8, duration: 0.08 }, 0.26);
timeline.fromTo(caps[1], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.08 }, 0.32);
timeline.to(caps[1], { autoAlpha: 0, yPercent: -8, duration: 0.08 }, 0.58);
timeline.fromTo(caps[2], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.08 }, 0.64);

layout();
draw(0);
document.fonts.ready.then(() => draw(state.p));
window.addEventListener('resize', () => {
  layout();
  draw(state.p);
});
