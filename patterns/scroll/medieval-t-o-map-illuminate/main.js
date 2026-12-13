/**
 * A medieval T-O map illuminates as the page scrolls. The whole folio - parchment, the great
 * T of rivers laid in gold, Jerusalem at the centre, the eight winds, the marginal beasts and
 * a raking highlight - is drawn on one canvas as a pure function of scroll progress, so every
 * captured stop is a settled state of the manuscript.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 620;          // scroll track length, in viewport heights
const GILD = [0.32, 0.86];     // progress window in which the T takes its gold
const WIND_AT = 0.52;          // progress at which the first wind wakes
const WIND_STEP = 0.042;       // progress stagger from one wind to the next
const BEAST_WIN = [0.6, 0.94]; // dash-draw window for the marginal beasts
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const caps = [...document.querySelectorAll('[data-cap]')];
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const win = (p, a, b) => clamp01((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const mixc = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function mulberry(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const stains = [];
{
  const rnd = mulberry(11);
  for (let i = 0; i < 15; i++) {
    stains.push({ x: 0.08 + rnd() * 0.84, y: 0.08 + rnd() * 0.84, r: 0.02 + rnd() * 0.06, a: 0.04 + rnd() * 0.05 });
  }
}

function quadInto(arr, x0, y0, cx, cy, x1, y1, n) {
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    arr.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]);
  }
}

const GRIFFIN = [
  (() => { const a = [[-78, 26]]; quadInto(a, -78, 26, -50, -8, -16, -10, 12); quadInto(a, -16, -10, -6, -12, -2, -4, 6); quadInto(a, -2, -4, -6, 8, -14, 8, 6); quadInto(a, -14, 8, -42, 18, -78, 26, 10); return a; })(),
  (() => { const a = [[-32, -4]]; quadInto(a, -32, -4, -26, -30, -4, -26, 14); return a; })(),
  (() => { const a = [[-14, -10], [-3, -7], [-10, -3]]; return a; })(),
  (() => { const a = [[-40, 16]]; quadInto(a, -40, 26, -34, 30, -30, 30, 6); return a; })(),
  (() => { const a = [[-22, 16]]; quadInto(a, -22, 26, -16, 30, -12, 30, 6); return a; })(),
];
const WHALE = [
  (() => { const a = [[-88, 20]]; quadInto(a, -60, 14, -30, 20, 0, 20, 10); quadInto(a, 0, 20, 30, 20, 60, 14, 10); quadInto(a, 60, 14, 76, 12, 90, 18, 8); return a; })(),
  (() => { const a = [[-66, 14]]; quadInto(a, -66, 14, -48, -18, -6, -16, 14); quadInto(a, -6, -16, 30, -12, 52, -4, 10); quadInto(a, 52, -4, 62, -10, 72, -16, 6); quadInto(a, 72, -16, 68, 0, 58, 8, 6); return a; })(),
  (() => { const a = [[-14, 18]]; quadInto(a, -14, 18, -8, 30, 0, 32, 6); return a; })(),
];
function prep(strokes) {
  return strokes.map((pts) => {
    let len = 0;
    const cum = [0];
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      cum.push(len);
    }
    return { pts, cum, len };
  });
}
const GRIFFIN_P = prep(GRIFFIN);
const WHALE_P = prep(WHALE);

function drawPartial(s, frac, scale) {
  const target = s.len * clamp01(frac);
  if (target <= 0) return;
  ctx.beginPath();
  ctx.moveTo(s.pts[0][0] * scale, s.pts[0][1] * scale);
  for (let i = 1; i < s.pts.length; i++) {
    if (s.cum[i] <= target) {
      ctx.lineTo(s.pts[i][0] * scale, s.pts[i][1] * scale);
    } else {
      const t = (target - s.cum[i - 1]) / (s.cum[i] - s.cum[i - 1] || 1);
      ctx.lineTo(lerp(s.pts[i - 1][0], s.pts[i][0], t) * scale, lerp(s.pts[i - 1][1], s.pts[i][1], t) * scale);
      break;
    }
  }
  ctx.stroke();
}

const WINDS = ['ORIENS', 'EVRONOTVS', 'MERIDIES', 'AFRICVS', 'OCCIDENS', 'CIRCIVS', 'SEPTENTRIO', 'AQVILO'];

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function draw(p) {
  const fw = Math.min(W * 0.44, 640);
  const fh = H * 0.88;
  const fx = W - fw - W * 0.05;
  const fy = (H - fh) / 2;
  const cx = fx + fw / 2;
  const cy = fy + fh * 0.47;
  const R = Math.min(fw, fh) * 0.335;

  ctx.clearRect(0, 0, W, H);

  // desk
  const bg = ctx.createRadialGradient(W * 0.42, H * 0.4, 40, W * 0.45, H * 0.5, Math.max(W, H) * 0.75);
  bg.addColorStop(0, '#251a10');
  bg.addColorStop(1, '#150d07');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // folio shadow and parchment
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  rr(fx + 4, fy + 10, fw, fh, 6);
  ctx.fill();
  const parch = ctx.createRadialGradient(cx, cy, fh * 0.1, cx, cy, fh * 0.62);
  parch.addColorStop(0, '#f1e3bd');
  parch.addColorStop(0.75, '#e9d6a8');
  parch.addColorStop(1, '#d7bd85');
  ctx.fillStyle = parch;
  rr(fx, fy, fw, fh, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,94,50,0.7)';
  ctx.lineWidth = 1.5;
  rr(fx + 0.75, fy + 0.75, fw - 1.5, fh - 1.5, 6);
  ctx.stroke();
  stains.forEach((s) => {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = 'rgb(140,106,54)';
    ctx.beginPath();
    ctx.ellipse(fx + s.x * fw, fy + s.y * fh, s.r * fw, s.r * fw * 0.7, s.x * 6, 0, TAU);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // running head, folio number, corner flourishes
  ctx.fillStyle = 'rgba(96,74,40,0.85)';
  ctx.font = '600 11px "Inter Var"';
  ctx.letterSpacing = '4px';
  ctx.textAlign = 'center';
  ctx.fillText('ORBIS TERRARVM', cx, fy + 27);
  ctx.letterSpacing = '0px';
  ctx.font = 'italic 400 12px "Lora Var"';
  ctx.textAlign = 'right';
  ctx.fillText('xiiii r', fx + fw - 20, fy + 28);
  ctx.strokeStyle = 'rgba(96,74,40,0.5)';
  ctx.lineWidth = 1;
  const curl = (x, y, sx, sy) => {
    ctx.beginPath();
    ctx.moveTo(x, y + 14 * sy);
    ctx.quadraticCurveTo(x, y, x + 14 * sx, y);
    ctx.quadraticCurveTo(x + 26 * sx, y, x + 26 * sx, y + 8 * sy);
    ctx.stroke();
  };
  curl(fx + 16, fy + 44, 1, 1);
  curl(fx + fw - 16, fy + 44, -1, 1);
  curl(fx + 16, fy + fh - 48, 1, -1);
  curl(fx + fw - 16, fy + fh - 48, -1, -1);

  // the bare compass circle, strengthened as the illumination begins
  const ringIn = win(p, 0.02, 0.2);
  ctx.strokeStyle = rgb([74, 56, 30], 0.25 + 0.55 * ringIn);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, R - 6, 0, TAU); ctx.stroke();

  // sea wash and the three continental tints
  const bh = R * 0.115;
  const hor = cy - R * 0.3;
  const vw = R * 0.115;
  const aSea = 0.42 * ease(win(p, 0.15, 0.55));
  const aT = 0.3 * ease(win(p, 0.3, 0.62));
  if (aSea > 0 || aT > 0) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R - 8, 0, TAU); ctx.clip();
    if (aSea > 0) {
      ctx.fillStyle = `rgba(116,142,150,${aSea})`;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    }
    if (aT > 0) {
      ctx.fillStyle = `rgba(126,150,106,${aT})`;
      ctx.fillRect(cx - R, cy - R, R * 2, (hor - bh / 2) - (cy - R));
      ctx.fillStyle = `rgba(168,120,110,${aT})`;
      ctx.fillRect(cx - R, hor + bh / 2, (cx - vw / 2) - (cx - R), (cy + R) - (hor + bh / 2));
      ctx.fillStyle = `rgba(178,142,84,${aT})`;
      ctx.fillRect(cx + vw / 2, hor + bh / 2, (cx + R) - (cx + vw / 2), (cy + R) - (hor + bh / 2));
    }
    ctx.restore();
  }

  // the great T: underdrawing first, then gold leaf
  const u0 = ease(win(p, 0.04, 0.3));
  const g = ease(win(p, GILD[0], GILD[1]));
  const halfChord = Math.sqrt(Math.max(0.01, R * R - (hor - cy) * (hor - cy))) - 6;
  const yTop = cy - Math.sqrt(Math.max(0.01, R * R - (vw / 2) * (vw / 2))) + 6;
  if (u0 > 0) {
    ctx.fillStyle = `rgba(93,74,48,${0.5 * u0 * (1 - g * 0.75)})`;
    rr(cx - halfChord, hor - bh / 2, halfChord * 2, bh, bh / 2); ctx.fill();
    rr(cx - vw / 2, yTop, vw, cy - yTop, vw / 2); ctx.fill();
  }
  if (g > 0) {
    const gold = ctx.createLinearGradient(0, hor - bh, 0, hor + bh);
    gold.addColorStop(0, '#f6da80');
    gold.addColorStop(0.5, '#e3b84e');
    gold.addColorStop(1, '#b3841f');
    const gold2 = ctx.createLinearGradient(cx - vw, 0, cx + vw, 0);
    gold2.addColorStop(0, '#f6da80');
    gold2.addColorStop(0.5, '#e3b84e');
    gold2.addColorStop(1, '#b3841f');
    ctx.globalAlpha = g;
    ctx.fillStyle = gold;
    rr(cx - halfChord, hor - bh / 2, halfChord * 2, bh, bh / 2); ctx.fill();
    ctx.fillStyle = gold2;
    rr(cx - vw / 2, yTop, vw, cy - yTop, vw / 2); ctx.fill();
    ctx.strokeStyle = 'rgba(122,90,28,0.9)';
    ctx.lineWidth = 1.2;
    rr(cx - halfChord, hor - bh / 2, halfChord * 2, bh, bh / 2); ctx.stroke();
    rr(cx - vw / 2, yTop, vw, cy - yTop, vw / 2); ctx.stroke();
    ctx.globalAlpha = 1;
    // little wave marks on the rivers
    ctx.strokeStyle = `rgba(130,96,30,${0.5 * g})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      const mx = cx - halfChord * 0.8 + (i / 8) * halfChord * 1.6;
      ctx.beginPath(); ctx.arc(mx, hor, 4.5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      const my = yTop + (cy - yTop) * (0.14 + (i / 8) * 0.72);
      ctx.beginPath(); ctx.arc(cx, my, 4.5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    }
  }

  // river names
  const labA = win(p, 0.62, 0.76);
  if (labA > 0) {
    ctx.fillStyle = `rgba(107,77,32,${labA})`;
    ctx.font = 'italic 400 11px "Lora Var"';
    ctx.textAlign = 'center';
    ctx.fillText('Tanais', cx - halfChord * 0.55, hor - bh / 2 - 7);
    ctx.fillText('Nilus', cx + halfChord * 0.55, hor - bh / 2 - 7);
    ctx.save();
    ctx.translate(cx - vw / 2 - 9, lerp(yTop, cy, 0.45));
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Mare Magnum', 0, 0);
    ctx.restore();
  }

  // region names
  const rl = ease(win(p, 0.66, 0.8));
  if (rl > 0) {
    ctx.fillStyle = `rgba(84,64,32,${0.9 * rl})`;
    ctx.font = '600 13px "Inter Var"';
    ctx.letterSpacing = '4px';
    ctx.textAlign = 'center';
    ctx.fillText('ASIA', cx + R * 0.3, cy - R * 0.62);
    ctx.fillText('EVROPA', cx - R * 0.42 + 2, cy + R * 0.45);
    ctx.fillText('AFRICA', cx + R * 0.42 + 2, cy + R * 0.45);
    ctx.letterSpacing = '0px';
  }

  // Jerusalem wakes at the centre
  const jd = ease(win(p, 0.55, 0.65));
  const jh = ease(win(p, 0.65, 0.75));
  const jl = win(p, 0.7, 0.82);
  if (jd > 0) {
    ctx.fillStyle = rgb([227, 184, 78], jd);
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgb([122, 90, 28], jd);
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, TAU); ctx.stroke();
    if (jh > 0) {
      ctx.strokeStyle = rgb([180, 140, 50], 0.8 * jh);
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8);
        ctx.lineTo(cx + Math.cos(a) * (8 + 9 * jh), cy + Math.sin(a) * (8 + 9 * jh));
        ctx.stroke();
      }
    }
    if (jl > 0) {
      ctx.strokeStyle = `rgba(90,68,32,${jl})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx + 7, cy + 7); ctx.lineTo(cx + 15, cy + 15); ctx.stroke();
      ctx.fillStyle = `rgba(77,58,26,${jl})`;
      ctx.font = '600 10px "Inter Var"';
      ctx.letterSpacing = '1.5px';
      ctx.textAlign = 'left';
      ctx.fillText('HIERUSALEM', cx + 19, cy + 19);
      ctx.letterSpacing = '0px';
    }
  }

  // the eight winds wake around the rim
  ctx.font = '600 9.5px "Inter Var"';
  ctx.letterSpacing = '1.5px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const wi = ease(win(p, WIND_AT + i * WIND_STEP, WIND_AT + i * WIND_STEP + 0.15));
    if (wi <= 0) continue;
    const a = -Math.PI / 2 + (i * TAU) / 8;
    const rw = R - 24;
    const wx = cx + Math.cos(a) * rw;
    const wy = cy + Math.sin(a) * rw;
    ctx.fillStyle = rgb([180, 140, 50], 0.9 * wi);
    ctx.beginPath(); ctx.arc(wx, wy, 3, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(84,66,30,${0.6 * wi})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (rw + 5), cy + Math.sin(a) * (rw + 5));
    ctx.lineTo(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8));
    ctx.stroke();
    let ang = a + Math.PI / 2;
    if (a >= Math.PI / 2 && a < Math.PI * 1.5) ang += Math.PI;
    ctx.save();
    ctx.translate(wx + Math.cos(a) * 11, wy + Math.sin(a) * 11);
    ctx.rotate(ang);
    ctx.fillStyle = `rgba(84,66,30,${0.95 * wi})`;
    ctx.fillText(WINDS[i], 0, 0);
    ctx.restore();
  }
  ctx.letterSpacing = '0px';
  ctx.textBaseline = 'alphabetic';

  // marginal beasts draw themselves in
  ctx.strokeStyle = 'rgba(63,47,28,0.9)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const gf = ease(win(p, BEAST_WIN[0], BEAST_WIN[0] + (BEAST_WIN[1] - BEAST_WIN[0]) * 0.55));
  const wf = ease(win(p, BEAST_WIN[0] + (BEAST_WIN[1] - BEAST_WIN[0]) * 0.4, BEAST_WIN[1]));
  const gy = fy + fh * 0.845;
  if (gf > 0) {
    ctx.save();
    ctx.translate(fx + fw * 0.26, gy);
    GRIFFIN_P.forEach((s) => drawPartial(s, gf, 1.05));
    ctx.fillStyle = `rgba(63,47,28,${gf})`;
    ctx.beginPath(); ctx.arc(-9, -7, 1.4, 0, TAU); ctx.fill();
    ctx.restore();
  }
  if (wf > 0) {
    ctx.save();
    ctx.translate(fx + fw * 0.7, gy);
    WHALE_P.forEach((s) => drawPartial(s, wf, 1));
    ctx.fillStyle = `rgba(63,47,28,${wf})`;
    ctx.beginPath(); ctx.arc(-44, -8, 1.3, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.font = '600 9px "Inter Var"';
  ctx.letterSpacing = '2px';
  ctx.textAlign = 'center';
  if (gf > 0) {
    ctx.fillStyle = `rgba(96,74,40,${0.8 * gf})`;
    ctx.fillText('GRIFFIS', fx + fw * 0.26, gy + 46);
  }
  if (wf > 0) {
    ctx.fillStyle = `rgba(96,74,40,${0.8 * wf})`;
    ctx.fillText('CETVS', fx + fw * 0.7, gy + 46);
  }
  ctx.letterSpacing = '0px';

  // a raking highlight sweeps in and rests on the gold
  const aH = ease(win(p, 0.72, 1));
  if (aH > 0) {
    ctx.save();
    rr(fx, fy, fw, fh, 6);
    ctx.clip();
    const bc = lerp(-0.6, 0.18, aH);
    const gl = ctx.createLinearGradient(fx + (bc - 0.26) * fw, fy, fx + (bc + 0.26) * fw, fy);
    gl.addColorStop(0, 'rgba(255,240,200,0)');
    gl.addColorStop(0.5, `rgba(255,240,200,${0.34 * aH})`);
    gl.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(fx, fy, fw, fh);
    // the burnish core is a soft bell of light, not a hairline: every edge of the
    // raking light tapers to zero alpha, so no straight seam crosses the folio
    const coreX = fx + (bc + 0.12) * fw;
    const coreHalf = fw * 0.09;
    const cl = ctx.createLinearGradient(coreX - coreHalf, fy, coreX + coreHalf, fy);
    cl.addColorStop(0, 'rgba(255,248,220,0)');
    cl.addColorStop(0.3, `rgba(255,248,220,${0.13 * aH})`);
    cl.addColorStop(0.5, `rgba(255,248,220,${0.32 * aH})`);
    cl.addColorStop(0.7, `rgba(255,248,220,${0.13 * aH})`);
    cl.addColorStop(1, 'rgba(255,248,220,0)');
    ctx.fillStyle = cl;
    ctx.fillRect(coreX - coreHalf, fy, coreHalf * 2, fh);
    ctx.restore();
  }
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp01(window.scrollY / max) : 0;
}

function tick() {
  const p = progress();
  draw(p);
  const capWin = [win(p, 0.18, 0.4), win(p, 0.62, 0.85)];
  caps.forEach((cap, i) => {
    const e = ease(capWin[i]);
    cap.style.color = rgb(mixc([96, 84, 66], [168, 124, 34], e));
    cap.style.textShadow = `0 1px 0 rgba(255,224,150,${0.4 * e}), 0 0 16px rgba(210,164,62,${0.35 * e})`;
  });
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fillBar.style.transform = `scaleX(${p})`;
  requestAnimationFrame(tick);
}

layout();
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.load) {
  ['400 16px "Lora Var"', 'italic 400 12px "Lora Var"', '600 12px "Inter Var"'].forEach((f) => document.fonts.load(f));
}
requestAnimationFrame(tick);
