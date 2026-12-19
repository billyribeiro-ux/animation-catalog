/**
 * Corduroy groom. A scroll-scrubbed canvas scene: one snowcat works down a black
 * slope through the night. Ahead of its tiller the piste is a field of moguls under
 * headlamps; behind it the surface is erased and re-laid as corduroy ribs. The sky
 * eases from starlit navy to dawn while the shift clock runs, and the cat parks at
 * the bottom on a ribbed mirror. Every mark on screen is a pure function of scroll
 * progress, so each stop of the gate is a stable, composed frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;                // seconds the scene lags behind the scroll
const TRACK_VH = 700;             // scroll track height, in viewport heights
const PISTE_METERS = 1240;        // piste length the groomed readout counts
const SHIFT_START = 5 * 60 + 12;  // minutes past midnight when the shift starts
const SHIFT_MINUTES = 79;         // minutes from first pass to parked
const STRIPE_PITCH = 9;           // px between corduroy ribs at design scale
const DAWN_START = 0.55;          // progress where the sky starts easing toward dawn
const GROOM_STEP = 0.06;          // path distance over which a mogul fades behind the cat
const SEED = 11;
// ---------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;
const A = { x: 1100, y: 205 }; // top of the piste (far, upper right)
const C = { x: 700, y: 390 };
const B = { x: 340, y: 600 };  // runout (near, lower left)
const HW0 = 200;               // piste half width at the top
const HW1 = 290;               // piste half width at the bottom

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const track = document.querySelector('[data-track]');
track.style.height = TRACK_VH + 'vh';

const dom = {
  time: document.querySelector('[data-time]'),
  groomed: document.querySelector('[data-groomed]'),
  surface: document.querySelector('[data-surface]'),
  status: document.querySelector('[data-status]'),
  fill: document.querySelector('[data-fill]'),
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const hex = (h) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const mix = (a, b, t) => {
  const ca = hex(a);
  const cb = hex(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
};
const rgba = (h, a) => {
  const c = hex(h);
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
};
const mixA = (a, b, t) => [
  Math.round(lerp(a[0], b[0], t)),
  Math.round(lerp(a[1], b[1], t)),
  Math.round(lerp(a[2], b[2], t)),
];
const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

function pathPoint(s) {
  const u = 1 - s;
  return {
    x: u * u * A.x + 2 * s * u * C.x + s * s * B.x,
    y: u * u * A.y + 2 * s * u * C.y + s * s * B.y,
  };
}
function pathFrame(s) {
  const u = 1 - s;
  const tx = 2 * u * (C.x - A.x) + 2 * s * (B.x - C.x);
  const ty = 2 * u * (C.y - A.y) + 2 * s * (B.y - C.y);
  const l = Math.hypot(tx, ty) || 1;
  const t = { x: tx / l, y: ty / l };
  const n = { x: -t.y, y: t.x }; // points up-slope, toward the sky side
  return {
    p: pathPoint(s),
    t,
    n,
    hw: HW0 + (HW1 - HW0) * s,
  };
}

// Path length, for corduroy spacing in path units.
let pathLen = 0;
{
  let prev = pathPoint(0);
  for (let i = 1; i <= 240; i++) {
    const q = pathPoint(i / 240);
    pathLen += Math.hypot(q.x - prev.x, q.y - prev.y);
    prev = q;
  }
}

// Edge lookup for the sky side of the piste, sorted by x.
const topEdge = [];
for (let i = 0; i <= 120; i++) {
  const f = pathFrame(i / 120);
  topEdge.push({ x: f.p.x + f.n.x * f.hw, y: f.p.y + f.n.y * f.hw });
}
topEdge.sort((a, b) => a.x - b.x);
function topY(x) {
  if (x <= topEdge[0].x) return topEdge[0].y;
  for (let i = 1; i < topEdge.length; i++) {
    if (topEdge[i].x >= x) {
      const a = topEdge[i - 1];
      const b = topEdge[i];
      const t = (x - a.x) / (b.x - a.x || 1);
      return lerp(a.y, b.y, t);
    }
  }
  return topEdge[topEdge.length - 1].y;
}

const MOGULS = [];
for (let i = 0; i < 96; i++) {
  const rx = 24 + rnd() * 30;
  MOGULS.push({
    s: 0.04 + rnd() * 0.94,
    u: (rnd() * 2 - 1) * 0.74,
    rx,
    ry: rx * (0.5 + rnd() * 0.22),
    tone: rnd(),
  });
}

const STARS = [];
for (let i = 0; i < 220 && STARS.length < 120; i++) {
  const x = rnd() * W;
  const y = rnd() * 320;
  if (y > topY(x) - 26) continue;
  if (x < 500 && y < 400) continue; // behind the copy panel anyway
  STARS.push({ x, y, r: 0.6 + rnd() * 1.1, a: 0.4 + rnd() * 0.6 });
}

const LAMP_S = [0.08, 0.3, 0.52, 0.74];
const LAMPS = LAMP_S.map((s) => {
  const f = pathFrame(s);
  const base = { x: f.p.x + f.n.x * (f.hw - 8), y: f.p.y + f.n.y * (f.hw - 8) };
  return { s, base, pool: { x: base.x - f.n.x * 66, y: base.y - f.n.y * 66 } };
});

const JAG = [];
for (let i = 0; i < 90; i++) JAG.push(rnd() * 20);

const TREES = [];
for (let s = 0.03; s < 0.9; s += 0.042 + rnd() * 0.02) {
  TREES.push({ s, h: 10 + rnd() * 16, w: 7 + rnd() * 8 });
}

function edgePoly(from, to, side, inset) {
  // Builds a path along one edge of the piste between two path parameters.
  const steps = 46;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const f = pathFrame(lerp(from, to, i / steps));
    const d = f.hw - inset;
    const x = f.p.x + f.n.x * d * side;
    const y = f.p.y + f.n.y * d * side;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

function bandPoly(from, to, inset) {
  const steps = 46;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const f = pathFrame(lerp(from, to, i / steps));
    const d = f.hw - inset;
    const x = f.p.x + f.n.x * d;
    const y = f.p.y + f.n.y * d;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const f = pathFrame(lerp(from, to, i / steps));
    const d = f.hw - inset;
    ctx.lineTo(f.p.x - f.n.x * d, f.p.y - f.n.y * d);
  }
  ctx.closePath();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCat(sCat, p, dawn) {
  const f = pathFrame(sCat);
  const sc = 0.72 + 0.26 * sCat;
  const th = Math.atan2(f.t.y, f.t.x) + Math.PI;
  const cut = smooth((p - 0.03) / 0.04) * (1 - smooth((p - 0.88) / 0.05));
  const lamp = 1 - dawn;

  ctx.save();
  ctx.translate(f.p.x, f.p.y);
  ctx.rotate(th);
  ctx.scale(sc, sc);

  // ground shadow
  ctx.fillStyle = 'rgba(4,8,15,0.42)';
  ctx.beginPath();
  ctx.ellipse(-6, 3, 182, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // headlight beam down the fall line
  if (lamp > 0.03) {
    const g = ctx.createLinearGradient(-140, 0, -560, 0);
    g.addColorStop(0, `rgba(255,214,148,${0.3 * lamp})`);
    g.addColorStop(1, 'rgba(255,214,148,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-136, -86);
    ctx.lineTo(-560, -150);
    ctx.lineTo(-560, -18);
    ctx.lineTo(-136, -56);
    ctx.closePath();
    ctx.fill();
  }

  // tiller arm and drum (rear, uphill side)
  ctx.strokeStyle = '#3a4149';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(120, -62);
  ctx.lineTo(200, -22);
  ctx.stroke();
  ctx.fillStyle = '#454d57';
  ctx.beginPath();
  ctx.arc(208, -10, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d666f';
  ctx.lineWidth = 2.4;
  const spin = cut > 0.01 ? p * 90 : 0.6;
  for (let i = 0; i < 3; i++) {
    const a = spin + i * 2.09;
    ctx.beginPath();
    ctx.moveTo(208 + Math.cos(a) * 15, -10 + Math.sin(a) * 15);
    ctx.lineTo(208 - Math.cos(a) * 15, -10 - Math.sin(a) * 15);
    ctx.stroke();
  }

  // track
  roundRect(-118, -36, 246, 36, 17);
  ctx.fillStyle = '#171a20';
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const wx = -92 + i * 48;
    ctx.fillStyle = '#2b323c';
    ctx.beginPath();
    ctx.arc(wx, -14, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a525c';
    ctx.beginPath();
    ctx.arc(wx, -14, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // front blade
  ctx.strokeStyle = '#3a4149';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-116, -42);
  ctx.lineTo(-194, -36);
  ctx.stroke();
  roundRect(-202, -78, 15, 76, 3);
  ctx.fillStyle = '#7f8891';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(-202, -78, 4, 76);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(-189, -78, 2, 76);

  // hull
  roundRect(-140, -104, 274, 74, 16);
  ctx.fillStyle = '#cf3f2c';
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.fillRect(-140, -46, 274, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(-134, -102, 262, 7);

  // roof pod
  roundRect(-128, -122, 168, 22, 8);
  ctx.fillStyle = '#e8e4da';
  ctx.fill();

  // cab window, lit warm from inside at night
  ctx.beginPath();
  ctx.moveTo(-132, -100);
  ctx.lineTo(-36, -100);
  ctx.lineTo(-44, -62);
  ctx.lineTo(-124, -62);
  ctx.closePath();
  ctx.fillStyle = mix('#1d2833', '#b9c8d6', dawn);
  ctx.fill();
  ctx.fillStyle = `rgba(255,180,100,${0.55 * lamp})`;
  ctx.fillRect(-122, -80, 78, 16);
  ctx.strokeStyle = 'rgba(10,14,20,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-132, -100);
  ctx.lineTo(-36, -100);
  ctx.lineTo(-44, -62);
  ctx.lineTo(-124, -62);
  ctx.closePath();
  ctx.stroke();

  // engine vents
  ctx.fillStyle = '#a83423';
  for (let i = 0; i < 3; i++) ctx.fillRect(60 + i * 22, -92, 12, 38);

  // beacon and headlamp
  ctx.fillStyle = `rgba(255,178,94,${0.3 * lamp + 0.12})`;
  ctx.beginPath();
  ctx.arc(-40, -126, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb25e';
  ctx.beginPath();
  ctx.arc(-40, -126, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255,236,200,${0.25 + 0.7 * lamp})`;
  ctx.beginPath();
  ctx.arc(-139, -84, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // snow spray off the tiller, a pure function of progress
  if (cut > 0.02) {
    for (let k = 0; k < 24; k++) {
      const ph = ((p * 61 + k * 0.618) % 1 + 1) % 1;
      const vx = 26 + (k % 5) * 9;
      const vy = -52 - (k % 4) * 16;
      const x = 208 + vx * ph * 1.4;
      const y = -10 + vy * ph + 130 * ph * ph;
      ctx.fillStyle = `rgba(240,246,255,${(1 - ph) * 0.8 * cut})`;
      ctx.beginPath();
      ctx.arc(x, y, 3.4 - ph * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function draw(p) {
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  const dawn = smooth((p - DAWN_START) / (1 - DAWN_START));
  const sCat = 0.02 + p * 0.91;
  const cut = smooth((p - 0.03) / 0.04) * (1 - smooth((p - 0.88) / 0.05));

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mix('#05080f', '#40598a', dawn));
  sky.addColorStop(0.45, mix('#0c1524', '#a3796b', dawn));
  sky.addColorStop(0.8, mix('#1d2c44', '#e7b57f', dawn));
  sky.addColorStop(1, mix('#232f4a', '#f0c088', dawn));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // stars
  if (dawn < 0.9) {
    ctx.fillStyle = '#e8ecf4';
    for (const st of STARS) {
      ctx.globalAlpha = st.a * (1 - dawn);
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // treeline ridge along the sky side of the piste
  ctx.beginPath();
  const steps = 88;
  for (let i = 0; i <= steps; i++) {
    const f = pathFrame(i / steps);
    const d = f.hw + 12 + JAG[i % JAG.length];
    const x = f.p.x + f.n.x * d;
    const y = f.p.y + f.n.y * d;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const f = pathFrame(i / steps);
    const d = f.hw;
    ctx.lineTo(f.p.x + f.n.x * d, f.p.y + f.n.y * d);
  }
  ctx.closePath();
  ctx.fillStyle = mix('#0a0f19', '#2a3542', dawn);
  ctx.fill();

  // two lift towers over the ridge with a sagging cable
  ctx.strokeStyle = mix('#111827', '#39434f', dawn);
  ctx.lineWidth = 3;
  const towers = [0.28, 0.6].map((s) => {
    const f = pathFrame(s);
    return { x: f.p.x + f.n.x * (f.hw + 58), y: f.p.y + f.n.y * (f.hw + 58) };
  });
  for (const t of towers) {
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x, t.y - 64);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(t.x - 20, t.y - 60);
    ctx.lineTo(t.x + 20, t.y - 60);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.moveTo(towers[0].x, towers[0].y - 60);
  ctx.quadraticCurveTo((towers[0].x + towers[1].x) / 2, (towers[0].y + towers[1].y) / 2 - 18, towers[1].x, towers[1].y - 60);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // forest floor below the piste
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const f = pathFrame(i / steps);
    const d = f.hw;
    const x = f.p.x - f.n.x * d;
    const y = f.p.y - f.n.y * d;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(W, pathFrame(0).p.y - pathFrame(0).n.y * pathFrame(0).hw);
  ctx.closePath();
  ctx.fillStyle = mix('#0b111a', '#222e38', dawn);
  ctx.fill();

  // silhouetted firs along the lower edge
  ctx.fillStyle = mix('#080d16', '#1d2833', dawn);
  for (const tr of TREES) {
    const f = pathFrame(tr.s);
    const bx = f.p.x - f.n.x * f.hw;
    const by = f.p.y - f.n.y * f.hw;
    ctx.beginPath();
    ctx.moveTo(bx - f.n.x * 2 - f.t.x * tr.w * 0.5, by - f.n.y * 2 - f.t.y * tr.w * 0.5);
    ctx.lineTo(bx - f.n.x * 2 + f.t.x * tr.w * 0.5, by - f.n.y * 2 + f.t.y * tr.w * 0.5);
    ctx.lineTo(bx - f.n.x * tr.h, by - f.n.y * tr.h);
    ctx.closePath();
    ctx.fill();
  }

  // the piste itself
  bandPoly(0, 1, 0);
  ctx.fillStyle = mix('#2a3349', '#e5e0d4', dawn);
  ctx.fill();

  // groomed swath: smoother, lighter snow where the tiller has passed
  bandPoly(0.02, sCat, 0);
  ctx.fillStyle = mix('#313c58', '#efe9dd', dawn);
  ctx.fill();

  // corduroy ribs across the groomed swath
  const ds = STRIPE_PITCH / pathLen;
  ctx.lineCap = 'butt';
  const darkC = hex('#333e5a');
  const dawnDarkC = hex('#cfc8b8');
  const lightC = hex('#45516f');
  const dawnLightC = hex('#f7f1e2');
  const crestC = mixA(hex('#8fa2c6'), hex('#fff3d6'), dawn);
  let idx = 0;
  for (let s = sCat - 0.004; s > 0.02; s -= ds) {
    const f = pathFrame(s);
    const d = f.hw - 10;
    const x1 = f.p.x + f.n.x * d;
    const y1 = f.p.y + f.n.y * d;
    const x2 = f.p.x - f.n.x * d;
    const y2 = f.p.y - f.n.y * d;
    const fresh = Math.max(0, 1 - (sCat - s) / 0.1);
    const wob = 0.5 + 0.5 * Math.sin(idx * 12.9898 + s * 40);
    const tone = clamp(0.5 + (idx % 2 === 0 ? 0.18 : -0.18) + (wob - 0.5) * 0.14 + fresh * 0.3, 0, 1);
    ctx.strokeStyle = css(mixA(mixA(darkC, dawnDarkC, dawn), mixA(lightC, dawnLightC, dawn), tone));
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (idx % 2 === 0) {
      ctx.strokeStyle = css(crestC);
      ctx.globalAlpha = 0.3 + fresh * 0.3;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x1 + f.n.x * 1.6, y1 + f.n.y * 1.6);
      ctx.lineTo(x2 + f.n.x * 1.6, y2 + f.n.y * 1.6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    idx++;
  }

  // lamp pools on the snow
  for (const lamp of LAMPS) {
    const a = (1 - dawn) * 0.17;
    if (a <= 0.01) continue;
    const g = ctx.createRadialGradient(lamp.pool.x, lamp.pool.y, 8, lamp.pool.x, lamp.pool.y, 135);
    g.addColorStop(0, `rgba(255,190,110,${a})`);
    g.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lamp.pool.x, lamp.pool.y, 135, 0, Math.PI * 2);
    ctx.fill();
  }

  // moguls ahead of the tiller, fading out behind it
  for (const m of MOGULS) {
    const behind = sCat - m.s;
    const a = behind <= 0 ? 1 : 1 - smooth(behind / GROOM_STEP);
    if (a <= 0.02) continue;
    const f = pathFrame(m.s);
    const mx = f.p.x + f.n.x * f.hw * m.u;
    const my = f.p.y + f.n.y * f.hw * m.u;
    let pool = 0;
    for (const lamp of LAMPS) {
      const dd = Math.hypot(mx - lamp.pool.x, my - lamp.pool.y);
      pool = Math.max(pool, Math.max(0, 1 - dd / 150) * (1 - dawn));
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = `rgba(8,12,22,${0.3 * (1 - dawn * 0.55)})`;
    ctx.beginPath();
    ctx.ellipse(mx - f.n.x * m.rx * 0.34, my - f.n.y * m.rx * 0.34, m.rx * 1.02, m.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix(mix('#3d4968', '#efe8da', dawn), '#ffcf96', pool * 0.5);
    ctx.beginPath();
    ctx.ellipse(mx, my, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#5d6f97', '#fff4dd', dawn);
    ctx.globalAlpha = a * (0.34 + pool * 0.4);
    ctx.beginPath();
    ctx.ellipse(mx - f.n.x * m.rx * 0.24, my - f.n.y * m.ry * 0.24, m.rx * 0.6, m.ry * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // piste lamps and the black-diamond marker
  for (const lamp of LAMPS) {
    ctx.strokeStyle = mix('#0d121c', '#2a333f', dawn);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(lamp.base.x, lamp.base.y);
    ctx.lineTo(lamp.base.x, lamp.base.y - 46);
    ctx.stroke();
    const on = 1 - dawn;
    ctx.fillStyle = `rgba(255,207,143,${0.25 + 0.75 * on})`;
    ctx.beginPath();
    ctx.arc(lamp.base.x, lamp.base.y - 50, 5, 0, Math.PI * 2);
    ctx.fill();
    if (on > 0.05) {
      const g = ctx.createRadialGradient(lamp.base.x, lamp.base.y - 50, 2, lamp.base.x, lamp.base.y - 50, 22);
      g.addColorStop(0, `rgba(255,207,143,${0.5 * on})`);
      g.addColorStop(1, 'rgba(255,207,143,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lamp.base.x, lamp.base.y - 50, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  {
    const f = pathFrame(0.18);
    const bx = f.p.x + f.n.x * (f.hw - 6);
    const by = f.p.y + f.n.y * (f.hw - 6);
    ctx.strokeStyle = mix('#0d121c', '#2a333f', dawn);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by - 40);
    ctx.stroke();
    ctx.fillStyle = mix('#1a2230', '#e8e2d2', dawn * 0.6);
    ctx.fillRect(bx - 12, by - 64, 24, 24);
    ctx.strokeStyle = mix('#e8e2d2', '#1a2230', dawn * 0.6);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - 12, by - 64, 24, 24);
    ctx.save();
    ctx.translate(bx, by - 52);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = dawn > 0.5 ? '#111726' : '#05070c';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();
  }

  // warm work light on the freshest corduroy while cutting
  if (cut > 0.05) {
    const f = pathFrame(sCat);
    const wx = f.p.x - f.n.x * 60;
    const wy = f.p.y - f.n.y * 60;
    const g = ctx.createRadialGradient(wx, wy, 10, wx, wy, 120);
    g.addColorStop(0, `rgba(255,170,110,${0.2 * cut * (1 - dawn)})`);
    g.addColorStop(1, 'rgba(255,170,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(wx, wy, 120, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCat(sCat, p, dawn);

  // vignette
  const vg = ctx.createRadialGradient(W / 2, H * 0.47, 240, W / 2, H * 0.47, 780);
  vg.addColorStop(0, 'rgba(3,6,12,0)');
  vg.addColorStop(1, `rgba(3,6,12,${0.38 - 0.1 * dawn})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // readouts, derived from the same progress the drawing uses
  const mins = SHIFT_START + p * SHIFT_MINUTES;
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(Math.floor(mins % 60)).padStart(2, '0');
  const setText = (el, s) => {
    if (el.textContent !== s) el.textContent = s;
  };
  setText(dom.time, `${hh}:${mm}`);
  setText(dom.groomed, `${Math.round(p * PISTE_METERS).toLocaleString('en-US')} m`);
  setText(dom.surface, p < 0.03 ? 'Moguls' : p < 0.92 ? 'Cutting' : 'Corduroy');
  setText(dom.status, p < 0.03 ? 'Rolling' : p < 0.9 ? 'On the wire' : 'Parked');
  gsap.set(dom.fill, { scaleX: p });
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
