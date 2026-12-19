/**
 * Antler growth year cycle. Scroll walks one buck through a single year, told
 * entirely in his antlers: velvet buds fork in spring, the rack grows to full
 * spread under living velvet, the velvet dries and strips away with blood threads
 * at the tear line, the rut chips a tine, and the dead rack drops clean to the
 * ground before the pedicles fuzz over again. Bone ivory on field brown; day
 * counter, month and phase readouts are derived from the same progress as the
 * drawing, so every still agrees with its caption.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;        // seconds the scene lags behind the scroll
const TRACK_VH = 700;     // scroll track height, in viewport heights
const YEAR_DAYS = 365;    // length of the counted year
const GROW_END = 0.34;    // progress where the rack reaches full size
const STRIP_START = 0.44; // progress where the velvet starts to strip
const STRIP_END = 0.6;    // progress where both antlers are clean bone
const CHIP_AT = 0.74;     // progress where the rut chips a tine
const DROP_L = 0.84;      // progress where the left antler drops
const DROP_R = 0.87;      // progress where the right antler drops
const SEED = 23;
// ---------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;
const PED_L = { x: 838, y: 262 };
const PED_R = { x: 918, y: 268 };
const BEAM_L = [
  { x: 0, y: 0 },
  { x: -20, y: -96 },
  { x: -66, y: -176 },
  { x: -118, y: -214 },
];
const BEAM_R = [
  { x: 0, y: 0 },
  { x: 22, y: -98 },
  { x: 80, y: -170 },
  { x: 138, y: -208 },
];
const TINES_L = [
  { t: 0.2, len: 60, ang: -104 },
  { t: 0.46, len: 76, ang: -97 },
  { t: 0.7, len: 66, ang: -90 },
  { t: 0.92, len: 46, ang: -84 },
];
const TINES_R = [
  { t: 0.2, len: 58, ang: -76 },
  { t: 0.46, len: 72, ang: -83 },
  { t: 0.7, len: 62, ang: -90 },
  { t: 0.92, len: 42, ang: -96 },
];
const TINE_AT = [0.05, 0.35, 0.58, 0.78]; // growth thresholds per tine

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const track = document.querySelector('[data-track]');
track.style.height = TRACK_VH + 'vh';

const dom = {
  day: document.querySelector('[data-day]'),
  month: document.querySelector('[data-month]'),
  phase: document.querySelector('[data-phase]'),
  ring: document.querySelector('[data-ring]'),
  ticks: document.querySelector('[data-ticks]'),
};

// year ring: twelve month ticks
const RING_R = 33;
const RING_C = 2 * Math.PI * RING_R;
for (let m = 0; m < 12; m++) {
  const a = (m * 30 * Math.PI) / 180;
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', (38 + Math.sin(a) * 28).toFixed(2));
  line.setAttribute('y1', (38 - Math.cos(a) * 28).toFixed(2));
  line.setAttribute('x2', (38 + Math.sin(a) * 33).toFixed(2));
  line.setAttribute('y2', (38 - Math.cos(a) * 33).toFixed(2));
  line.setAttribute('stroke', 'rgba(244,236,217,0.3)');
  line.setAttribute('stroke-width', '1');
  dom.ticks.appendChild(line);
}

const MONTHS = ['March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February'];
const MONTH_ENDS = [31, 61, 92, 122, 153, 184, 215, 245, 276, 306, 337, 365];

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
const hex = (h) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const mixA = (a, b, t) => [
  Math.round(lerp(a[0], b[0], t)),
  Math.round(lerp(a[1], b[1], t)),
  Math.round(lerp(a[2], b[2], t)),
];
const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

const SEASONS = [
  { top: hex('#c3a87f'), mid: hex('#96774e'), low: hex('#63512f') },
  { top: hex('#c9a86e'), mid: hex('#9d7440'), low: hex('#5f4a28') },
  { top: hex('#b0a795'), mid: hex('#8a7f6c'), low: hex('#5a5342') },
];
function seasonAt(p) {
  const pick = (key) => {
    const a = SEASONS[0][key];
    const b = SEASONS[1][key];
    const c = SEASONS[2][key];
    return p < 0.5 ? mixA(a, b, p * 2) : mixA(b, c, (p - 0.5) * 2);
  };
  return { top: pick('top'), mid: pick('mid'), low: pick('low') };
}

const STREAKS = [];
for (let i = 0; i < 36; i++) {
  STREAKS.push({
    x: rnd() * W,
    y: 80 + rnd() * 540,
    w: 300 + rnd() * 620,
    h: 3 + rnd() * 6,
    a: 0.04 + rnd() * 0.05,
    light: rnd() > 0.5,
  });
}

const GRASS_BACK = [];
for (let i = 0; i < 70; i++) {
  GRASS_BACK.push({ x: rnd() * W, h: 16 + rnd() * 38, bend: (rnd() * 2 - 1) * 22, w: 1.6 + rnd() * 1.6 });
}
const GRASS_FRONT = [];
for (let i = 0; i < 26; i++) {
  GRASS_FRONT.push({ x: rnd() * W, h: 26 + rnd() * 30, bend: (rnd() * 2 - 1) * 26, w: 2 + rnd() * 2 });
}

const SNOW = [];
for (let i = 0; i < 44; i++) {
  SNOW.push({ x: 240 + rnd() * 920, y: 556 + rnd() * 150, r: 1.4 + rnd() * 1.8 });
}

const BODY = [
  [748, 726], [716, 604], [698, 506], [688, 440],
  [700, 420], [688, 406], [672, 396], [656, 372], [664, 348],
  [700, 332], [740, 310], [780, 288], [830, 264], [886, 258],
  [926, 268], [952, 310], [972, 370], [1006, 480], [1034, 600], [1046, 726],
];

const FUR = [];
for (let i = 0; i < 26; i++) {
  FUR.push({
    x: 700 + rnd() * 320,
    y: 380 + rnd() * 300,
    l: 18 + rnd() * 16,
    bend: (rnd() * 2 - 1) * 10,
  });
}

const HAIRS_L = [];
const HAIRS_R = [];
for (let i = 0; i < 36; i++) {
  const hair = { t: 0.04 + rnd() * 0.9, side: rnd() > 0.5 ? 1 : -1, len: 2.5 + rnd() * 3 };
  HAIRS_L.push(hair);
  HAIRS_R.push({ ...hair, t: 0.04 + rnd() * 0.9 });
}
const PEARLS_L = [];
const PEARLS_R = [];
for (let i = 0; i < 8; i++) {
  PEARLS_L.push({ t: 0.08 + rnd() * 0.78, off: (rnd() * 2 - 1) * 2.5 });
  PEARLS_R.push({ t: 0.08 + rnd() * 0.78, off: (rnd() * 2 - 1) * 2.5 });
}

function beamPoints(beam, sizeF) {
  const p0 = { x: beam[0].x * sizeF, y: beam[0].y * sizeF };
  const p1 = { x: beam[1].x * sizeF, y: beam[1].y * sizeF };
  const p2 = { x: beam[2].x * sizeF, y: beam[2].y * sizeF };
  const p3 = { x: beam[3].x * sizeF, y: beam[3].y * sizeF };
  const out = [];
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      t,
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    });
  }
  return out;
}
function sampleBeam(pts, t) {
  const tt = clamp(t, 0, 1) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(tt));
  const f = tt - i;
  const a = pts[i];
  const b = pts[i + 1];
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) };
}
function perpAt(pts, t) {
  const tt = clamp(t, 0, 1) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(tt));
  const dx = pts[i + 1].x - pts[i].x;
  const dy = pts[i + 1].y - pts[i].y;
  const l = Math.hypot(dx, dy) || 1;
  return { x: -dy / l, y: dx / l };
}
function beamWidth(t, sizeF) {
  return Math.max(2.6, (17 - 10.5 * t) * sizeF);
}

function drawAntler(ped, beam, tines, hairs, pearls, st) {
  const pts = beamPoints(beam, st.sizeF);
  const b = clamp(st.strip, 0, 1);
  ctx.save();
  if (st.dropK > 0) {
    ctx.translate(lerp(ped.x, st.land.x, st.dropK), lerp(ped.y, st.land.y, st.dropK));
    ctx.rotate(st.rot * st.dropK);
  } else {
    ctx.translate(ped.x, ped.y);
  }
  ctx.lineCap = 'round';

  // beam base: ivory where stripped, warm bone under velvet
  for (let i = 0; i < pts.length - 1; i++) {
    const tm = (pts[i].t + pts[i + 1].t) / 2;
    ctx.strokeStyle = tm < b ? '#e9dcc3' : '#d9c9a9';
    ctx.lineWidth = beamWidth(tm, st.sizeF);
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
    ctx.stroke();
  }
  // velvet coat over the living part
  for (let i = 0; i < pts.length - 1; i++) {
    const tm = (pts[i].t + pts[i + 1].t) / 2;
    if (tm < b) continue;
    ctx.strokeStyle = 'rgba(110,81,56,0.97)';
    ctx.lineWidth = beamWidth(tm, st.sizeF) + 5.5;
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
    ctx.stroke();
  }
  // underside shade and pearls on hard bone
  for (let i = 0; i < pts.length - 1; i++) {
    const tm = (pts[i].t + pts[i + 1].t) / 2;
    if (tm >= b) continue;
    const per = perpAt(pts, tm);
    ctx.strokeStyle = 'rgba(185,169,136,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pts[i].x + per.x * 2.2, pts[i].y + per.y * 2.2);
    ctx.lineTo(pts[i + 1].x + per.x * 2.2, pts[i + 1].y + per.y * 2.2);
    ctx.stroke();
  }
  const pearlA = smooth((st.strip - 0.1) / 0.3);
  if (pearlA > 0.02) {
    ctx.fillStyle = `rgba(247,240,221,${0.8 * pearlA})`;
    for (const pe of pearls) {
      if (pe.t >= b) continue;
      const bp = sampleBeam(pts, pe.t);
      const per = perpAt(pts, pe.t);
      ctx.beginPath();
      ctx.arc(bp.x + per.x * pe.off, bp.y + per.y * pe.off, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // blood groove along the velvet
  for (let i = 0; i < pts.length - 1; i++) {
    const tm = (pts[i].t + pts[i + 1].t) / 2;
    if (tm < b) continue;
    ctx.strokeStyle = 'rgba(138,74,60,0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
    ctx.stroke();
  }
  // fuzz hairs on the velvet
  ctx.strokeStyle = 'rgba(158,124,90,0.32)';
  ctx.lineWidth = 1.1;
  for (const h of hairs) {
    if (h.t < b) continue;
    const bp = sampleBeam(pts, h.t);
    const per = perpAt(pts, h.t);
    const w = beamWidth(h.t, st.sizeF) * 0.5 + 1.5;
    ctx.beginPath();
    ctx.moveTo(bp.x + per.x * w * h.side, bp.y + per.y * w * h.side);
    ctx.lineTo(bp.x + per.x * (w + h.len) * h.side, bp.y + per.y * (w + h.len) * h.side);
    ctx.stroke();
  }
  // tines
  for (let ti = 0; ti < tines.length; ti++) {
    const tine = tines[ti];
    const show = clamp((st.g - TINE_AT[ti]) / 0.16, 0, 1);
    if (show <= 0.01) continue;
    let len = tine.len * show * st.sizeF;
    if (ti === 1) len *= st.chip;
    const base = sampleBeam(pts, tine.t);
    const dir = { x: Math.cos((tine.ang * Math.PI) / 180), y: Math.sin((tine.ang * Math.PI) / 180) };
    const per = { x: -dir.y, y: dir.x };
    const segs = 5;
    for (let i = 0; i < segs; i++) {
      const tt0 = i / segs;
      const tt1 = (i + 1) / segs;
      const taper = (tt0 + tt1) / 2;
      const x0 = base.x + dir.x * len * tt0;
      const y0 = base.y + dir.y * len * tt0;
      const x1 = base.x + dir.x * len * tt1;
      const y1 = base.y + dir.y * len * tt1;
      const w = Math.max(2.2, (10 - 6 * taper) * st.sizeF);
      const hard = tine.t < b;
      if (!hard) {
        ctx.strokeStyle = '#d9c9a9';
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(110,81,56,0.97)';
        ctx.lineWidth = w + 3.8;
      } else {
        ctx.strokeStyle = '#e9dcc3';
        ctx.lineWidth = w;
      }
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
  // blood threads on the freshly stripped bone
  if (st.strip > 0.03 && st.strip < 0.98) {
    const alpha = 0.35 + 0.55 * Math.sin(Math.PI * clamp(st.strip * 1.15, 0, 1));
    ctx.strokeStyle = `rgba(158,48,52,${alpha})`;
    ctx.lineWidth = 1.4;
    for (let j = 0; j < 3; j++) {
      const t0 = 0.08 + j * 0.055;
      if (t0 >= b) continue;
      ctx.beginPath();
      for (let k = 0; k <= 5; k++) {
        const tt = t0 + (k / 5) * 0.14;
        if (tt >= b) break;
        const bp = sampleBeam(pts, tt);
        const per = perpAt(pts, tt);
        const wob = Math.sin(tt * 40 + j * 2.2 + st.seedOff) * 2.2;
        const x = bp.x + per.x * wob;
        const y = bp.y + per.y * wob;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  // shreds hanging at the tear line, one drifting loose
  if (st.strip > 0.05 && st.strip < 0.97) {
    ctx.strokeStyle = 'rgba(110,81,56,0.92)';
    for (let j = 0; j < 3; j++) {
      const tt = clamp(b - 0.015 - j * 0.035, 0.05, 0.95);
      const bp = sampleBeam(pts, tt);
      const len = 12 + j * 4 + (j % 2) * 3;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(bp.x, bp.y);
      ctx.quadraticCurveTo(bp.x + 3 + j, bp.y + len * 0.6, bp.x - 2 + j * 2, bp.y + len);
      ctx.stroke();
    }
    const fa = 1 - smooth((st.strip - 0.2) / 0.7);
    if (fa > 0.02) {
      const bp = sampleBeam(pts, b);
      ctx.globalAlpha = fa * 0.9;
      ctx.strokeStyle = 'rgba(110,81,56,0.92)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bp.x + 6, bp.y + 10);
      ctx.quadraticCurveTo(bp.x + 10, bp.y + 22, bp.x + 7, bp.y + 30);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // burr: the rough crown once the base is stripped
  if (st.strip > 0.4) {
    ctx.globalAlpha = smooth((st.strip - 0.4) / 0.3);
    ctx.fillStyle = '#b7a684';
    ctx.beginPath();
    ctx.ellipse(pts[0].x, pts[0].y, 11 * st.sizeF + 4, 8 * st.sizeF + 3, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // rub scuffs from the rut
  if (st.scuff > 0.02) {
    ctx.strokeStyle = `rgba(110,90,64,${0.5 * st.scuff})`;
    ctx.lineWidth = 2;
    for (const tt of [0.3, 0.52, 0.72]) {
      if (tt >= b) continue;
      const bp = sampleBeam(pts, tt);
      const per = perpAt(pts, tt);
      ctx.beginPath();
      ctx.moveTo(bp.x + per.x * 3, bp.y + per.y * 3);
      ctx.lineTo(bp.x + per.x * 3 + 9, bp.y + per.y * 3 - 3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGrass(list, color, baseY) {
  ctx.strokeStyle = color;
  for (const g of list) {
    ctx.lineWidth = g.w;
    ctx.beginPath();
    ctx.moveTo(g.x, baseY);
    ctx.quadraticCurveTo(g.x + g.bend, baseY - g.h * 0.6, g.x + g.bend * 1.6, baseY - g.h);
    ctx.stroke();
  }
}

function label(text, tx, ty, dot, alpha) {
  if (alpha <= 0.02) return;
  ctx.globalAlpha = alpha;
  ctx.font = '500 14px Inter, sans-serif';
  ctx.fillStyle = '#f4ecd9';
  ctx.fillText(text, tx, ty);
  const w = ctx.measureText(text).width;
  ctx.strokeStyle = 'rgba(244,236,217,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tx + w + 10, ty - 5);
  ctx.lineTo(dot.x, dot.y);
  ctx.stroke();
  ctx.fillStyle = '#f4ecd9';
  ctx.beginPath();
  ctx.arc(dot.x, dot.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function draw(p) {
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  const season = seasonAt(p);
  const winT = p < 0.5 ? 0 : (p - 0.5) * 2;

  // field
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, css(season.top));
  bg.addColorStop(0.5, css(season.mid));
  bg.addColorStop(1, css(season.low));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (const st of STREAKS) {
    ctx.fillStyle = st.light
      ? `rgba(224,196,146,${st.a * 0.8})`
      : `rgba(40,28,16,${st.a})`;
    ctx.fillRect(st.x, st.y, st.w, st.h);
  }
  const glow = ctx.createRadialGradient(180, 90, 40, 180, 90, 430);
  glow.addColorStop(0, 'rgba(255,232,196,0.16)');
  glow.addColorStop(1, 'rgba(255,232,196,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const grassColor = css(mixA(season.low, hex('#3a3122'), 0.45));
  drawGrass(GRASS_BACK, grassColor, H);

  // state, all derived from progress
  const g = clamp(p / GROW_END, 0, 1);
  const sizeF = 0.3 + 0.7 * smooth(g);
  const strip = clamp((p - STRIP_START) / (STRIP_END - STRIP_START), 0, 1);
  const stripL = clamp(strip * 1.35, 0, 1);
  const stripR = clamp(strip * 1.35 - 0.45, 0, 1);
  const scuff = smooth((p - 0.62) / 0.08);
  const chip = 1 - 0.2 * smooth((p - CHIP_AT) / 0.06);
  const kL = smooth((p - DROP_L) / 0.06);
  const kR = smooth((p - DROP_R) / 0.06);
  const fuzz = smooth((p - 0.955) / 0.045);
  const snowAmt = smooth((p - 0.88) / 0.1);

  // heap shadows where the rack lands
  if (kL > 0.02) {
    ctx.fillStyle = `rgba(30,20,10,${0.3 * kL})`;
    ctx.beginPath();
    ctx.ellipse(500, 674, 132, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(610, 668, 92, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // the buck: neck and head in profile
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(BODY[0][0], BODY[0][1]);
  for (let i = 1; i < BODY.length - 1; i++) {
    const mx = (BODY[i][0] + BODY[i + 1][0]) / 2;
    const my = (BODY[i][1] + BODY[i + 1][1]) / 2;
    ctx.quadraticCurveTo(BODY[i][0], BODY[i][1], mx, my);
  }
  ctx.lineTo(BODY[BODY.length - 1][0], BODY[BODY.length - 1][1]);
  const fur = ctx.createLinearGradient(0, 240, 0, 720);
  fur.addColorStop(0, '#4a3828');
  fur.addColorStop(1, '#2e2218');
  ctx.fillStyle = fur;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = 'rgba(96,74,50,0.3)';
  ctx.beginPath();
  ctx.ellipse(790, 580, 44, 130, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,96,66,0.22)';
  ctx.lineWidth = 1.5;
  for (const f of FUR) {
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.quadraticCurveTo(f.x - 8, f.y + f.l * 0.5, f.x - 14 + f.bend * 0.2, f.y + f.l);
    ctx.stroke();
  }
  ctx.restore();

  // antlers, attached then cast
  drawAntler(PED_L, BEAM_L, TINES_L, HAIRS_L, PEARLS_L, {
    sizeF, g, strip: stripL, scuff, chip: 1, dropK: kL,
    land: { x: 612, y: 560 }, rot: (-95 * Math.PI) / 180, seedOff: 1.3,
  });
  drawAntler(PED_R, BEAM_R, TINES_R, HAIRS_R, PEARLS_R, {
    sizeF, g, strip: stripR, scuff, chip, dropK: kR,
    land: { x: 648, y: 612 }, rot: (-118 * Math.PI) / 180, seedOff: 4.1,
  });

  // ear, in front of the beam bases
  ctx.save();
  ctx.translate(958, 236);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#2a1f15';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f3122';
  ctx.beginPath();
  ctx.ellipse(2, 4, 13, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // face
  ctx.fillStyle = '#17120d';
  ctx.beginPath();
  ctx.ellipse(748, 310, 8, 6, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(240,230,210,0.85)';
  ctx.beginPath();
  ctx.arc(750.5, 308, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,9,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(738, 300);
  ctx.quadraticCurveTo(748, 296, 758, 300);
  ctx.stroke();
  ctx.fillStyle = '#1b130c';
  ctx.beginPath();
  ctx.ellipse(661, 364, 10, 8, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,9,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(688, 392);
  ctx.lineTo(706, 398);
  ctx.stroke();

  // cast pedicles: bare discs, then the first fuzz
  const discA = smooth((kL - 0.5) / 0.3);
  if (discA > 0.02) {
    for (const ped of [PED_L, PED_R]) {
      ctx.globalAlpha = discA;
      ctx.fillStyle = '#e2d5b9';
      ctx.beginPath();
      ctx.ellipse(ped.x, ped.y, 8, 6.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9c8a6b';
      ctx.beginPath();
      ctx.ellipse(ped.x, ped.y, 4, 3.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  if (fuzz > 0.02) {
    ctx.fillStyle = `rgba(169,141,99,${fuzz})`;
    for (const ped of [PED_L, PED_R]) {
      ctx.beginPath();
      ctx.ellipse(ped.x, ped.y - 3, 6, 7, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // chipped tine tip from the rut, on the ground beside the rack
  if (p > 0.8) {
    ctx.fillStyle = '#e9dcc3';
    ctx.beginPath();
    // a slim curved splinter lying flat: a triangle here read as a mouse pointer
    ctx.moveTo(684, 660);
    ctx.quadraticCurveTo(693, 652, 704, 653);
    ctx.quadraticCurveTo(694, 657, 686, 664);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(158,48,52,0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(687, 660);
    ctx.lineTo(690, 662);
    ctx.stroke();
  }

  // first snow where the rack lies
  if (snowAmt > 0.02) {
    ctx.fillStyle = `rgba(244,241,234,${0.55 * snowAmt})`;
    for (const s of SNOW) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawGrass(GRASS_FRONT, css(mixA(season.low, hex('#332a1d'), 0.55)), H + 2);

  // annotation labels, each shown only while it names what is drawn
  const winA = (p0, p1) =>
    (p0 <= 0 ? 1 : smooth((p - p0) / 0.04)) * (p1 > 1.005 ? 1 : smooth((p1 - p) / 0.04));
  const tipL = {
    x: PED_L.x + BEAM_L[3].x * sizeF,
    y: PED_L.y + BEAM_L[3].y * sizeF,
  };
  const midR = sampleBeam(beamPoints(BEAM_R, sizeF), 0.5);
  const lowL = sampleBeam(beamPoints(BEAM_L, sizeF), 0.15);
  label('the first velvet buds', 500, 92, tipL, winA(0, 0.26));
  label('velvet — living skin', 1060, 100, { x: PED_R.x + midR.x, y: PED_R.y + midR.y }, winA(0.38, 0.63));
  label('hard ivory — dead bone', 500, 92, { x: PED_L.x + lowL.x, y: PED_L.y + lowL.y }, winA(0.44, 0.63));
  label('cast — clean off the skull', 500, 92, { x: 520, y: 620 }, winA(0.9, 1.01));
  label('first fuzz on the pedicle', 500, 148, { x: 834, y: 256 }, winA(0.9, 1.01));

  // vignette
  const vg = ctx.createRadialGradient(640, 400, 260, 640, 400, 800);
  vg.addColorStop(0, 'rgba(30,20,10,0)');
  vg.addColorStop(1, 'rgba(30,20,10,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // readouts, derived from the same progress
  const day = Math.max(1, Math.round(24 + p * (YEAR_DAYS - 24)));
  const setText = (el, s) => {
    if (el.textContent !== s) el.textContent = s;
  };
  setText(dom.day, String(day).padStart(3, '0'));
  let mi = 0;
  while (mi < MONTH_ENDS.length - 1 && day > MONTH_ENDS[mi]) mi++;
  setText(dom.month, MONTHS[mi]);
  setText(dom.phase, p < 0.44 ? 'Velvet growth' : p < 0.62 ? 'Stripping velvet' : p < 0.84 ? 'The rut' : 'Cast — regrowing');
  dom.ring.setAttribute('stroke-dasharray', `${(RING_C * p).toFixed(1)} ${RING_C.toFixed(1)}`);
}

let vw = 1;
let vh = 1;
let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;
function layout() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  scale = Math.max(vw / W, vh / H);
  ox = (vw - W * scale) / 2;
  oy = (vh - H * scale) / 2;
}
window.addEventListener('resize', layout);
layout();

const state = { progress: 0 };
gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  })
  .to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

function frame() {
  draw(state.progress);
  requestAnimationFrame(frame);
}
draw(0);
requestAnimationFrame(frame);
