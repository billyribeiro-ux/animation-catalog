/**
 * Folly ruin weathering. Sixty years of weather pass as the reader scrolls: the fresh stone
 * temple cracks, ivy climbs its columns, the lintel slips, the pediment breaks, stone tints
 * from cream to moss, and dusk falls on the finished fake ruin while sheep graze beside its
 * fallen capital. Every mark on the canvas is a pure function of scroll progress, so the
 * gate's three stops are three settled pictures of one timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // height of the scroll track, in viewport heights
const YEAR0 = 1760; // year at the top of the scroll
const YEARS = 60; // years the full scroll spans
const CRACK_AT = 0.16; // progress where mortar cracks appear
const IVY_AT = 0.2; // progress where ivy starts to climb
const SLIP_AT = 0.34; // progress where the lintel begins to slip
const BREAK_AT = 0.52; // progress where pediment and columns fail
const SHEEP_AT = 0.8; // progress where the flock arrives
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
let W = 2;
let H = 2;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

let seed = 9;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const TUFTS = Array.from({ length: 130 }, () => ({
  x: rand(),
  y: rand(),
  len: 5 + rand() * 15,
  lean: rand() * 2 - 1,
}));
const STARS = Array.from({ length: 46 }, () => ({ x: rand(), y: rand() * 0.4, r: 0.5 + rand() * 0.9 }));
const COLUMN_LOSS = [0, 0.08, 0.4, 0.66, 0.2, 0];

function size() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function stoneColor(p, dusk) {
  const moss = Math.min(1, p * 0.92);
  const c = mix([236, 229, 205], [163, 166, 140], moss);
  const shade = 1 - 0.46 * dusk;
  return [
    Math.round(c[0] * shade + 36 * dusk),
    Math.round(c[1] * shade + 18 * dusk),
    Math.round(c[2] * shade + 24 * dusk),
  ];
}

function sheep(x, y, s, flip, alpha, dusk) {
  const body = mix([236, 231, 218], [196, 188, 178], dusk * 0.55);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * flip, s);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(90,84,70,0.95)';
  ctx.lineWidth = 2.4;
  [
    [-10, 2],
    [-3, 3],
    [6, 3],
    [13, 2],
  ].forEach(([lx, o]) => {
    ctx.beginPath();
    ctx.moveTo(lx, -6);
    ctx.lineTo(lx + o - 1, 6);
    ctx.stroke();
  });
  ctx.fillStyle = rgba(body);
  [
    [0, -12, 17, 10],
    [-9, -17, 7.5, 6],
    [0, -19, 7.5, 6.5],
    [9, -17, 7.5, 6],
  ].forEach(([bx, by, brx, bry]) => {
    ctx.beginPath();
    ctx.ellipse(bx, by, brx, bry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(86,79,64,0.95)';
  ctx.beginPath();
  ctx.ellipse(20, -3, 5.5, 8, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw(p) {
  const dusk = sm(0.55, 0.95, p);
  const horizon = H * 0.64;

  // Sky: soft day that sinks into dusk over the second half of the scroll.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, rgba(mix([203, 221, 236], [44, 57, 94], dusk)));
  sky.addColorStop(0.62, rgba(mix([225, 231, 228], [124, 86, 112], dusk)));
  sky.addColorStop(1, rgba(mix([246, 234, 210], [236, 152, 88], dusk)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  if (dusk > 0.05) {
    ctx.fillStyle = `rgba(255,244,224,${0.75 * dusk})`;
    STARS.forEach((s) => {
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // The sun sinks with the decades and ends half-set behind the columns.
  const sunX = lerp(0.72, 0.46, dusk) * W;
  const sunY = lerp(0.2, 0.6, dusk) * H;
  const sunR = lerp(30, 46, dusk);
  const sunC = mix([250, 246, 224], [255, 138, 66], dusk);
  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 4.2);
  halo.addColorStop(0, rgba(sunC, 0.5));
  halo.addColorStop(1, rgba(sunC, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, horizon + 60);
  ctx.fillStyle = rgba(sunC, 0.95);
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  const cloudA = 0.65 * (1 - dusk) + 0.12;
  const cloudC = mix([255, 255, 255], [226, 172, 146], dusk);
  [
    [0.18, 0.14, 1.2],
    [0.52, 0.09, 0.9],
    [0.86, 0.2, 1.05],
  ].forEach(([u, v, s], ci) => {
    const cxx = (u + p * 0.02 * (ci % 2 ? 1 : -1)) * W;
    const cyy = v * H;
    ctx.fillStyle = rgba(cloudC, cloudA);
    [
      [0, 0, 46, 14],
      [34, -8, 34, 11],
      [-36, -5, 30, 10],
    ].forEach(([ox, oy, crx, cry]) => {
      ctx.beginPath();
      ctx.ellipse(cxx + ox * s, cyy + oy * s, crx * s, cry * s, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  // A dulling haze across the middle decades.
  ctx.fillStyle = `rgba(224,214,192,${0.14 * p * (1 - dusk)})`;
  ctx.fillRect(0, 0, W, H);

  // Lawn.
  const lawn = ctx.createLinearGradient(0, horizon, 0, H);
  lawn.addColorStop(0, rgba(mix([154, 176, 108], [64, 76, 58], dusk)));
  lawn.addColorStop(1, rgba(mix([116, 141, 82], [46, 56, 44], dusk)));
  ctx.fillStyle = lawn;
  ctx.fillRect(0, horizon, W, H - horizon);

  // Grass: mowed at first, meadow-long by the end.
  const long = sm(0.12, 1, p);
  ctx.lineWidth = 1.5;
  TUFTS.forEach((t, i) => {
    const x = t.x * W;
    const y = horizon + 10 + t.y * (H - horizon - 14);
    const len = t.len * (0.45 + 0.75 * long);
    ctx.strokeStyle = rgba(mix([104, 132, 72], [54, 66, 50], dusk), 0.45 + 0.5 * long);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + t.lean * len * 0.4, y - len);
    ctx.stroke();
    if (i === 0) return;
  });

  // The temple.
  const x0 = W * 0.44;
  const x1 = W * 0.9;
  const groundY = horizon + H * 0.14;
  const stepTop = groundY - H * 0.045;
  const colTop = stepTop - H * 0.24;
  const entTop = colTop - H * 0.05;
  const entH = colTop - entTop;
  const pedH = H * 0.095;
  const apexX = (x0 + x1) / 2;
  const stone = stoneColor(p, dusk);
  const stoneDark = stone.map((v) => Math.round(v * 0.82));
  const stoneLite = stone.map((v) => Math.min(255, Math.round(v * 1.08)));
  const cw = (x1 - x0) / 6;

  // Steps.
  ctx.fillStyle = rgba(stoneDark);
  ctx.fillRect(x0 - 30, groundY - 16, x1 - x0 + 60, 16);
  ctx.fillRect(x0 - 16, stepTop, x1 - x0 + 32, groundY - 16 - stepTop);

  // Columns: some stay, two break to stumps as the decades pass.
  for (let i = 0; i < 6; i++) {
    const cx = x0 + (i + 0.5) * cw;
    const loss = COLUMN_LOSS[i] * sm(BREAK_AT + i * 0.035, BREAK_AT + i * 0.035 + 0.22, p);
    const shaftH = (stepTop - colTop - 10) * (1 - loss);
    const top = stepTop - shaftH;
    const w = cw * 0.52;
    ctx.fillStyle = rgba(i % 2 ? stone : stoneLite);
    ctx.fillRect(cx - w / 2, top, w, shaftH);
    ctx.strokeStyle = rgba(stoneDark, 0.7);
    ctx.lineWidth = 1.5;
    for (let f = 1; f <= 3; f++) {
      const fx = cx - w / 2 + (f * w) / 4;
      ctx.beginPath();
      ctx.moveTo(fx, top + 8);
      ctx.lineTo(fx, stepTop - 4);
      ctx.stroke();
    }
    if (loss > 0.04) {
      ctx.fillStyle = rgba(stoneDark);
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, top);
      for (let k = 0; k <= 4; k++) ctx.lineTo(cx - w / 2 + (k / 4) * w, top + 2 + ((k % 2) * 2 - 1) * 5);
      ctx.lineTo(cx + w / 2, top + 7);
      ctx.lineTo(cx - w / 2, top + 7);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = rgba(stoneLite);
      ctx.fillRect(cx - w / 2 - 6, top - 10, w + 12, 10);
    }
  }

  // Entablature: the right block slips off its bed and comes to rest tilted.
  const slip = sm(SLIP_AT, 0.85, p);
  const xm = x0 + (x1 - x0) * 0.58;
  ctx.fillStyle = rgba(stone);
  ctx.fillRect(x0 - 10, entTop, xm - x0 + 10, entH);
  ctx.save();
  ctx.translate(xm, colTop);
  ctx.rotate((8 * slip * Math.PI) / 180);
  ctx.fillStyle = rgba(stoneLite);
  ctx.fillRect(0, -entH - 14 * slip, x1 - xm, entH);
  ctx.restore();

  // Pediment: intact, then the right half collapses to a jagged edge.
  const b = sm(BREAK_AT, 0.9, p);
  const baseE = entTop;
  ctx.beginPath();
  ctx.moveTo(x0 - 14, baseE);
  ctx.lineTo(apexX, baseE - pedH);
  const brx = lerp(apexX, apexX + (x1 - apexX) * 0.34, b);
  const bry = lerp(baseE - pedH, baseE - pedH * 0.18, b);
  ctx.lineTo(brx, bry);
  ctx.lineTo(brx + 10, bry + (baseE - bry) * 0.3 * b);
  ctx.lineTo(brx + 2, bry + (baseE - bry) * 0.55 * b);
  ctx.lineTo(brx + 12, bry + (baseE - bry) * 0.8 * b);
  ctx.lineTo(lerp(x1 + 14, apexX + (x1 - apexX) * 0.52, b), baseE);
  ctx.closePath();
  ctx.fillStyle = rgba(stone);
  ctx.fill();
  ctx.strokeStyle = rgba(stoneDark, 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 - 14, baseE);
  ctx.lineTo(lerp(x1 + 14, brx + 12, b), baseE);
  ctx.stroke();

  // Mortar cracks.
  const crackA = sm(CRACK_AT, 0.42, p);
  if (crackA > 0.02) {
    ctx.strokeStyle = rgba([70, 58, 44], 0.85 * crackA);
    ctx.lineWidth = 1.6;
    ctx.save();
    ctx.translate(xm, colTop);
    ctx.rotate((8 * slip * Math.PI) / 180);
    ctx.beginPath();
    [
      [0.05, 0.18],
      [0.16, 0.42],
      [0.11, 0.66],
      [0.2, 0.9],
    ].forEach(([u, v], i) => {
      const px = u * (x1 - xm);
      const py = -entH - 14 * slip + v * entH;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
    const c3 = x0 + 2.5 * cw;
    const w3 = cw * 0.52;
    const loss3 = COLUMN_LOSS[2] * sm(BREAK_AT + 2 * 0.035, BREAK_AT + 2 * 0.035 + 0.22, p);
    const top3 = stepTop - (stepTop - colTop - 10) * (1 - loss3);
    ctx.beginPath();
    [
      [0.25, 0.04],
      [0.42, 0.3],
      [0.36, 0.55],
      [0.52, 0.8],
      [0.46, 0.98],
    ].forEach(([u, v], i) => {
      const px = c3 - w3 / 2 + u * w3;
      const py = top3 + v * (stepTop - top3);
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
    ctx.stroke();
  }

  // Ivy climbs the first column, then drapes over the broken cornice.
  const ivyH = (stepTop - colTop) * 0.95 * sm(IVY_AT, 0.78, p);
  const ivyA = sm(IVY_AT, IVY_AT + 0.12, p);
  if (ivyA > 0.02 && ivyH > 8) {
    const cxI = x0 + 0.5 * cw;
    const vine = mix([86, 120, 62], [52, 82, 48], dusk);
    ctx.strokeStyle = rgba(vine, 0.9 * ivyA);
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.05) {
      const px = cxI + Math.sin(t * 9.5) * (7 + t * 3);
      const py = stepTop - t * ivyH;
      if (t) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = rgba(mix([96, 138, 66], [58, 96, 54], dusk), 0.95 * ivyA);
    for (let i = 0; i < 26; i++) {
      const t = (i + 0.5) / 26;
      if (t * ivyH < 10) continue;
      ctx.beginPath();
      ctx.ellipse(
        cxI + Math.sin(t * 9.5) * (7 + t * 3) + (i % 2 ? 8 : -8),
        stepTop - t * ivyH,
        6.5,
        3.6,
        t * 7 + (i % 2 ? 0.7 : -0.7),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    const drape = sm(0.78, 1, p);
    if (drape > 0.02) {
      ctx.strokeStyle = rgba(vine, 0.85 * drape);
      ctx.beginPath();
      for (let t = 0; t <= 1.001; t += 0.1) {
        const px = x0 + 4 + t * 74;
        const py = entTop + 2 - Math.sin(t * 2.2) * 26 * drape + t * 12;
        if (t) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.stroke();
      ctx.fillStyle = rgba(mix([96, 138, 66], [58, 96, 54], dusk), 0.9 * drape);
      for (let i = 0; i < 9; i++) {
        const t = (i + 0.5) / 9;
        ctx.beginPath();
        ctx.ellipse(x0 + 4 + t * 74, entTop + 2 - Math.sin(t * 2.2) * 26 * drape + t * 12, 6, 3.4, t * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // The fallen capital and two drums it landed beside.
  const fall = sm(0.66, 0.84, p);
  if (fall > 0.02) {
    const fx = W * 0.36;
    const fy = groundY + H * 0.02;
    ctx.save();
    ctx.globalAlpha = fall;
    ctx.fillStyle = rgba(stoneDark);
    ctx.beginPath();
    ctx.ellipse(W * 0.3, fy + 16, 30, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(W * 0.43, fy + 22, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(stone);
    ctx.beginPath();
    ctx.ellipse(fx, fy, 46, 19, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(stoneLite);
    ctx.beginPath();
    ctx.ellipse(fx + 40, fy - 4, 12, 17, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(stoneDark, 0.9);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fx + 40, fy - 10, 5.5, 0, Math.PI * 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx + 44, fy + 3, 5.5, Math.PI * 0.5, Math.PI * 1.9);
    ctx.stroke();
    ctx.restore();
  }

  // The flock arrives for the last decades.
  const flock = sm(SHEEP_AT, 0.94, p);
  if (flock > 0.02) {
    sheep(W * 0.275, groundY + H * 0.055, 1, 1, flock, dusk);
    sheep(W * 0.425, groundY + H * 0.075, 0.85, -1, flock, dusk);
    sheep(W * 0.235, groundY + H * 0.09, 0.92, 1, flock, dusk);
  }

  // Vignette.
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(8,10,14,0)');
  vig.addColorStop(1, `rgba(8,10,14,${0.24 + 0.12 * dusk})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function chip(p) {
  const year = YEAR0 + Math.round(p * YEARS);
  const label = p < 0.4 ? 'NEW STONE' : p < 0.8 ? 'SETTLING' : 'THE FAKE RUIN';
  chipEl.textContent = `ANNO ${year} · ${label}`;
}

const drive = { p: 0 };
const render = () => {
  draw(drive.p);
  chip(drive.p);
};

size();
render();

const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});
timeline.to(drive, { p: 1, duration: 1, ease: 'none', onUpdate: render });

window.addEventListener('resize', () => {
  size();
  render();
});
