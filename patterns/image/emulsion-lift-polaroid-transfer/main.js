/**
 * Emulsion lift — a Polaroid transfer played on the clock.
 *
 * A cyan print soaks face-up in a darkroom tray. Its emulsion peels at one corner, comes
 * free, and drifts across the slate water as a wrinkled skin before settling onto a cream
 * cotton sheet, where it flattens with fine creases and its colour softens. Every frame is
 * a pure function of the page clock, so the transfer can be captured at any beat.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_START = 0.1;   // s: the corner of the emulsion begins to peel
const LIFT_END = 1.75;    // s: the film comes free of the print
const DRIFT_END = 3.55;   // s: the film reaches the paper
const LAND_END = 4.05;    // s: the film is flat, creases relaxed, colour softened
const HOLD_END = 6.2;     // s: the settled transfer holds until here
const FADE_END = 6.5;     // s: the transfer fades and the loop restarts
const PRINT_ROT = -4;     // deg: the print's resting angle in the tray
const PAPER_ROT = 2;      // deg: the paper's resting angle
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const dotEl = document.querySelector('[data-dot]');
const dpr = () => Math.min(window.devicePixelRatio || 1, 1.5);

// Soft sprites, drawn once.
function blob(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return c;
}
const SOFT = blob('rgba(9,15,19,0.5)', 'rgba(9,15,19,0)');
const HALO = blob('rgba(224,240,246,0.9)', 'rgba(224,240,246,0)');
const SUNG = blob('rgba(246,252,253,0.9)', 'rgba(246,252,253,0)');

// The cyan photograph the emulsion carries.
const ART = (() => {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 620;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 620);
  sky.addColorStop(0, '#d9eff4');
  sky.addColorStop(0.48, '#a6d4df');
  sky.addColorStop(0.74, '#7fbcce');
  sky.addColorStop(1, '#549fb2');
  g.fillStyle = sky;
  g.fillRect(0, 0, 640, 620);
  g.drawImage(SUNG, 280, 20, 300, 300);
  g.fillStyle = 'rgba(250,253,254,0.95)';
  g.beginPath();
  g.arc(430, 170, 50, 0, TAU);
  g.fill();
  const band = (yb, amp, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 620);
    g.lineTo(0, yb);
    let x = 0;
    while (x < 640) {
      const nx = Math.min(640, x + 70 + rnd() * 80);
      g.quadraticCurveTo(x + 40, yb - amp * (0.3 + rnd() * 0.9), nx, yb - amp * rnd() * 0.55);
      x = nx;
    }
    g.lineTo(640, 620);
    g.closePath();
    g.fill();
  };
  band(320, 90, '#7fc0cf');
  band(420, 96, '#4c9cab');
  band(520, 84, '#2e7c91');
  for (let i = 0; i < 260; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(14,62,78,0.09)';
    g.fillRect(rnd() * 640, rnd() * 620, 1.7, 1.7);
  }
  const vg = g.createRadialGradient(320, 300, 180, 320, 310, 520);
  vg.addColorStop(0, 'rgba(10,40,52,0)');
  vg.addColorStop(1, 'rgba(10,40,52,0.26)');
  g.fillStyle = vg;
  g.fillRect(0, 0, 640, 620);
  return c;
})();

// Watercolour paper texture.
const PAP = (() => {
  const c = document.createElement('canvas');
  c.width = 800; c.height = 680;
  const g = c.getContext('2d');
  g.fillStyle = '#efe8d3';
  g.fillRect(0, 0, 800, 680);
  g.lineWidth = 1;
  for (let i = 0; i < 420; i++) {
    const x = rnd() * 800, y = rnd() * 680, a = rnd() * TAU, l = 5 + rnd() * 12;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(148,126,86,0.10)' : 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 80; i++) {
    g.fillStyle = 'rgba(118,98,62,0.10)';
    g.beginPath();
    g.arc(rnd() * 800, rnd() * 680, 0.8 + rnd() * 1.6, 0, TAU);
    g.fill();
  }
  const vg = g.createRadialGradient(400, 340, 200, 400, 340, 560);
  vg.addColorStop(0, 'rgba(120,96,58,0)');
  vg.addColorStop(1, 'rgba(120,96,58,0.16)');
  g.fillStyle = vg;
  g.fillRect(0, 0, 800, 680);
  return c;
})();

// Wrinkles live in film-local space (fractions of the film's box).
seed = 7;
const CREASES = [];
for (let i = 0; i < 10; i++) {
  const horiz = rnd() < 0.5, off = 0.12 + rnd() * 0.76, pts = [];
  for (let k = 0; k < 4; k++) {
    const u = k / 3, wob = k > 0 && k < 3 ? (rnd() - 0.5) * 0.12 : 0;
    pts.push(horiz ? [u, off + wob] : [off + wob, u]);
  }
  CREASES.push({ pts, w: 0.9 + rnd() * 1.5, ph: rnd() * TAU });
}
const FOLDS = [];
for (let i = 0; i < 3; i++) {
  FOLDS.push({ x: rnd(), y: rnd(), a: (rnd() - 0.5) * 1.1 + (rnd() < 0.5 ? 0 : Math.PI / 2), w: 0.09 + rnd() * 0.1 });
}
const CAU = [];
for (let i = 0; i < 7; i++) {
  CAU.push({ fx: 0.08 + rnd() * 0.84, fy: 0.1 + rnd() * 0.8, r: 40 + rnd() * 90, sp: 0.25 + rnd() * 0.4, ph: rnd() * TAU });
}

let W = 1, H = 1, u = 1, ps = 1;
const G = {};
let benchGrad, trayGrad, waterGrad;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  u = clamp(Math.min(W / 1280, H / 720), 0.42, 1.4);
  const d = dpr();
  canvas.width = Math.round(W * d);
  canvas.height = Math.round(H * d);
  ctx.setTransform(d, 0, 0, d, 0, 0);
  G.tray = { x: 0.019 * W, y: 0.167 * H, w: 0.962 * W, h: 0.822 * H };
  G.water = { x: G.tray.x + 24 * u, y: G.tray.y + 24 * u, w: G.tray.w - 48 * u, h: G.tray.h - 48 * u };
  const wb = G.water.y + G.water.h;
  const pw = Math.max(56, Math.min(360 * u, 0.3 * W));
  ps = pw / 360;
  const ph = pw * (400 / 360);
  G.print = { cx: 0.225 * W, cy: Math.min(0.6 * H, wb - ph / 2 - 8 * u), w: pw, h: ph, rot: (PRINT_ROT * Math.PI) / 180 };
  G.image = { w: pw - 40 * ps, h: ph - 90 * ps };
  const ppw = Math.max(64, Math.min(400 * u, 0.34 * W));
  G.paper = { cx: 0.795 * W, cy: Math.min(0.7 * H, wb - ppw * 0.425 - 8 * u), w: ppw, h: ppw * 0.85, rot: (PAPER_ROT * Math.PI) / 180 };
  benchGrad = ctx.createLinearGradient(0, 0, 0, H);
  benchGrad.addColorStop(0, '#2b241b');
  benchGrad.addColorStop(1, '#1a140e');
  trayGrad = ctx.createLinearGradient(0, G.tray.y, 0, G.tray.y + G.tray.h);
  trayGrad.addColorStop(0, '#e9e3d4');
  trayGrad.addColorStop(1, '#cbc4b2');
  waterGrad = ctx.createLinearGradient(0, G.water.y, 0, wb);
  waterGrad.addColorStop(0, '#5d6c76');
  waterGrad.addColorStop(1, '#3f4e58');
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(1, r));
}

function filmPath() {
  const P0 = { x: G.print.cx + 20 * ps, y: G.print.cy - 25 * ps - 62 * ps };
  const P2 = { x: G.paper.cx, y: G.paper.cy };
  const P1 = { x: P0.x + (P2.x - P0.x) * 0.56, y: (P0.y + P2.y) / 2 + 70 * u };
  return [P0, P1, P2];
}

function stage(t) {
  const f = ss((t - LIFT_START) / (LIFT_END - LIFT_START));
  const released = t >= LIFT_END;
  const dRaw = released ? clamp((t - LIFT_END) / (DRIFT_END - LIFT_END), 0, 1) : 0;
  const d = Math.pow(dRaw, 0.85);
  const land = t > DRIFT_END ? ss((t - DRIFT_END) / (LAND_END - DRIFT_END)) : 0;
  const out = { f, released, land, fade: 1, x: 0, y: 0, rot: 0, crumple: 0, soften: 0 };
  const bob = Math.sin(t * 2.1) * 4 * u;
  const sway = Math.sin(t * 1.6) * 1.6;
  if (!released) {
    out.x = G.print.cx + 20 * ps * f;
    out.y = G.print.cy - 25 * ps - 62 * ps * f;
    out.rot = ((PRINT_ROT - 5.2 * f) * Math.PI) / 180;
  } else {
    const [P0, P1, P2] = filmPath();
    out.x = lerp(lerp(P0.x, P1.x, d), lerp(P1.x, P2.x, d), d);
    out.y = lerp(lerp(P0.y, P1.y, d), lerp(P1.y, P2.y, d), d) + bob * (1 - d) * (1 - land);
    out.rot = ((lerp(PRINT_ROT - 5.2, PAPER_ROT, d) + sway * (1 - d) * (1 - land)) * Math.PI) / 180;
    out.crumple = lerp(0.3, 1, ss(dRaw / 0.3));
    out.crumple = lerp(out.crumple, 0.16, land);
    out.soften = land;
  }
  const fadeIn = ss(t / 0.3);
  const fadeOut = t < HOLD_END ? 1 : 1 - ss((t - HOLD_END) / (FADE_END - HOLD_END));
  out.fade = fadeIn * fadeOut;
  return out;
}

function drawTray() {
  ctx.fillStyle = benchGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.5;
  ctx.drawImage(SOFT, G.tray.x + 10 * u, G.tray.y + 16 * u, G.tray.w, G.tray.h);
  ctx.globalAlpha = 1;
  rr(G.tray.x, G.tray.y, G.tray.w, G.tray.h, 18 * u);
  ctx.fillStyle = trayGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,22,12,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  rr(G.tray.x + 7 * u, G.tray.y + 7 * u, G.tray.w - 14 * u, G.tray.h - 14 * u, 14 * u);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawWater(t) {
  rr(G.water.x, G.water.y, G.water.w, G.water.h, 10 * u);
  ctx.fillStyle = waterGrad;
  ctx.fill();
  ctx.save();
  rr(G.water.x, G.water.y, G.water.w, G.water.h, 10 * u);
  ctx.clip();
  ctx.lineWidth = 1;
  for (const fy of [0.3, 0.5, 0.68, 0.84]) {
    const y = G.water.y + G.water.h * fy;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.moveTo(G.water.x, y);
    ctx.lineTo(G.water.x + G.water.w, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.07)';
    ctx.beginPath();
    ctx.moveTo(G.water.x, y + 2);
    ctx.lineTo(G.water.x + G.water.w, y + 2);
    ctx.stroke();
  }
  for (const s of CAU) {
    const x = G.water.x + s.fx * G.water.w + Math.sin(t * s.sp + s.ph) * 10 * u;
    const y = G.water.y + s.fy * G.water.h + Math.cos(t * s.sp * 0.8 + s.ph) * 6 * u;
    ctx.globalAlpha = 0.05 + 0.04 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
    ctx.drawImage(HALO, x - (s.r * u) / 2, y - (s.r * u) / 2, s.r * u, s.r * u);
  }
  ctx.globalAlpha = 1;
  rr(G.water.x, G.water.y, G.water.w, G.water.h, 10 * u);
  ctx.strokeStyle = 'rgba(16,26,32,0.32)';
  ctx.lineWidth = 16 * u;
  ctx.stroke();
  ctx.restore();
}

function ripples(cx, cy, t0, t) {
  if (t < t0 || t > t0 + 2.4) return;
  const age = t - t0;
  for (let k = 0; k < 3; k++) {
    const p = (age / 1.15 + k * 0.34) % 1;
    const r = (16 + 130 * p) * u;
    ctx.globalAlpha = 0.26 * (1 - p);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.42, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(206,226,233,1)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawPaper() {
  const { cx, cy, w, h, rot } = G.paper;
  ctx.globalAlpha = 0.55;
  ctx.drawImage(SOFT, cx - w * 0.52 + 8 * u, cy - h * 0.5 + 12 * u, w * 1.08, h * 1.06);
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.drawImage(PAP, -w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(108,88,54,0.35)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawPrint(t, st) {
  const { cx, cy, w, h, rot } = G.print;
  const iw = G.image.w, ih = G.image.h;
  const ix = -w / 2 + 20 * ps, iy = -h / 2 + 20 * ps;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha = st.fade * 0.6;
  ctx.drawImage(SOFT, -w * 0.55 + 10 * u, -h * 0.52 + 14 * u, w * 1.12, h * 1.1);
  ctx.globalAlpha = st.fade;
  rr(-w / 2, -h / 2, w, h, 10 * ps);
  ctx.fillStyle = '#f0ebdf';
  ctx.fill();
  const f = st.f;
  if (f <= 0.002) {
    ctx.drawImage(ART, ix, iy, iw, ih);
  } else {
    // Corner peel at the print's top-right: the emulsion lifts, curls back over itself and
    // leaves a bare wet band — no line crosses the picture.
    const p = Math.sqrt(f) * 300 * ps; // fold depth along each edge, from the corner
    const X = ix + iw, Y = iy;
    const F1x = X - p, F2y = Y + p, Mx = X - p, My = Y + p;
    const flap = (dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(F1x + dx, Y + dy);
      ctx.quadraticCurveTo(X - 1.14 * p + dx, Y + 0.5 * p + dy, Mx + dx, My + dy);
      ctx.quadraticCurveTo(X - 0.5 * p + dx, Y + 1.14 * p + dy, X + dx, F2y + dy);
      ctx.closePath();
    };
    // remaining emulsion: the picture minus the lifted corner
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, iw, ih);
    ctx.moveTo(F1x, Y);
    ctx.lineTo(X, Y);
    ctx.lineTo(X, F2y);
    ctx.closePath();
    ctx.clip('evenodd');
    ctx.drawImage(ART, ix, iy, iw, ih);
    ctx.restore();
    // the bare white wet band the peel has left
    const wet = ctx.createLinearGradient(F1x, Y, X, F2y);
    wet.addColorStop(0, 'rgba(233,241,243,0.98)');
    wet.addColorStop(1, 'rgba(246,251,252,0.94)');
    ctx.beginPath();
    ctx.moveTo(F1x, Y);
    ctx.lineTo(X, Y);
    ctx.lineTo(X, F2y);
    ctx.closePath();
    ctx.fillStyle = wet;
    ctx.fill();
    // soft cast shadow of the flap on the print
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, iw, ih);
    ctx.clip();
    for (const [dx, dy, a] of [[7 * ps, 9 * ps, 0.24], [14 * ps, 17 * ps, 0.11]]) {
      flap(dx, dy);
      ctx.fillStyle = `rgba(16,38,48,${a})`;
      ctx.fill();
    }
    ctx.restore();
    // the flap: gelatin back, milky and a little transparent, the image ghosting through mirrored
    flap(0, 0);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(240,247,249,0.9)';
    ctx.fillRect(ix, iy, iw, ih);
    ctx.save();
    ctx.translate(F1x, Y);
    ctx.rotate(Math.PI / 4);
    ctx.scale(1, -1);
    ctx.rotate(-Math.PI / 4);
    ctx.translate(-F1x, -Y);
    ctx.globalAlpha = 0.24 * st.fade;
    ctx.drawImage(ART, ix, iy, iw, ih);
    ctx.restore();
    const shade = ctx.createLinearGradient(F1x, Y, Mx, My);
    shade.addColorStop(0, 'rgba(126,156,164,0.4)');
    shade.addColorStop(0.3, 'rgba(126,156,164,0.07)');
    shade.addColorStop(1, 'rgba(126,156,164,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(ix, iy, iw, ih);
    ctx.restore();
    flap(0, 0);
    ctx.strokeStyle = 'rgba(250,254,255,0.9)';
    ctx.lineWidth = 2.2 * ps;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(118,148,156,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // glossy fold edge where the film still holds
    ctx.strokeStyle = 'rgba(240,250,252,0.9)';
    ctx.lineWidth = 3.2 * ps;
    ctx.beginPath();
    ctx.moveTo(F1x, Y);
    ctx.lineTo(X, F2y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 1.2 * ps;
    ctx.beginPath();
    ctx.moveTo(F1x - 1.2 * ps, Y + 1.2 * ps);
    ctx.lineTo(X - 1.2 * ps, F2y + 1.2 * ps);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,104,80,0.35)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(ix, iy, iw, ih);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawShell(st) {
  const { cx, cy, w, h, rot } = G.print;
  const iw = G.image.w, ih = G.image.h;
  const ix = -w / 2 + 20 * ps, iy = -h / 2 + 20 * ps;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha = st.fade * 0.6;
  ctx.drawImage(SOFT, -w * 0.55 + 10 * u, -h * 0.52 + 14 * u, w * 1.12, h * 1.1);
  ctx.globalAlpha = st.fade;
  rr(-w / 2, -h / 2, w, h, 10 * ps);
  ctx.fillStyle = '#ede8db';
  ctx.fill();
  rr(ix, iy, iw, ih, 4 * ps);
  ctx.fillStyle = '#d9e0df';
  ctx.fill();
  ctx.save();
  rr(ix, iy, iw, ih, 4 * ps);
  ctx.clip();
  ctx.globalAlpha = st.fade * 0.09;
  ctx.drawImage(ART, ix, iy, iw, ih);
  ctx.globalAlpha = st.fade * 0.1;
  ctx.translate(iw * 0.2, 0);
  ctx.rotate(0.5);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillRect(-20 * ps, -ih, 46 * ps, ih * 2);
  ctx.restore();
  ctx.globalAlpha = st.fade;
  ctx.strokeStyle = 'rgba(96,116,118,0.4)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(ix, iy, iw, ih);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function creasePath(cr, w, h, ox, oy) {
  ctx.beginPath();
  cr.pts.forEach(([fx, fy], k) => {
    const wob = Math.sin(k * 2.1 + cr.ph) * 7 * u * 1;
    const x = -w / 2 + fx * w + wob + ox;
    const y = -h / 2 + fy * h + wob * 0.6 + oy;
    if (k) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
}

function drawFilm(st) {
  const w = G.image.w, h = G.image.h;
  ctx.globalAlpha = 0.5 * st.fade;
  ctx.drawImage(SOFT, st.x - w * 0.5 + 12 * u, st.y - h * 0.5 + 16 * u, w * 1.1, h * 1.08);
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.rot);
  ctx.globalAlpha = 0.94 * st.fade;
  ctx.drawImage(ART, -w / 2, -h / 2, w, h);
  ctx.save();
  rr(-w / 2, -h / 2, w, h, 5 * ps);
  ctx.clip();
  for (const fo of FOLDS) {
    ctx.save();
    ctx.translate((fo.x - 0.5) * w, (fo.y - 0.5) * h);
    ctx.rotate(fo.a);
    ctx.fillStyle = `rgba(12,44,56,${0.13 * st.crumple})`;
    ctx.fillRect(-w, (-fo.w * h) / 2, 2 * w, fo.w * h);
    ctx.restore();
  }
  ctx.restore();
  for (const cr of CREASES) {
    creasePath(cr, w, h, 0, 0);
    ctx.strokeStyle = `rgba(10,46,58,${0.42 * st.crumple + 0.05})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    creasePath(cr, w, h, 1.3, 1.3);
    ctx.strokeStyle = `rgba(238,248,250,${0.5 * st.crumple})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (st.soften > 0.01) {
    ctx.fillStyle = `rgba(243,237,221,${0.24 * st.soften})`;
    rr(-w / 2, -h / 2, w, h, 5 * ps);
    ctx.fill();
    ctx.globalAlpha = 0.3 * st.soften * st.fade;
    ctx.drawImage(HALO, -w * 0.3, -h * 0.42, w * 0.8, h * 0.8);
    ctx.globalAlpha = st.fade;
  }
  rr(-w / 2, -h / 2, w, h, 5 * ps);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function render(t) {
  const st = stage(t);
  drawTray();
  drawWater(t);
  if (t < 2.6) ripples(G.print.cx, G.print.cy, 0.15, t);
  drawPaper();
  if (st.released && t < DRIFT_END + 0.9) ripples(st.x, st.y, LIFT_END + 0.1, t);
  if (t > DRIFT_END - 0.2 && t < LAND_END + 1.0) ripples(G.paper.cx, G.paper.cy, DRIFT_END - 0.15, t);
  if (!st.released) drawPrint(t, st);
  else {
    drawShell(st);
    drawFilm(st);
  }
}

const LOOP = FADE_END;
let t0 = -1;
document.fonts.ready.then(() => {
  requestAnimationFrame((ts) => {
    if (t0 < 0) t0 = ts;
  });
});
setTimeout(() => {
  if (t0 < 0) t0 = performance.now();
}, 1500);

let lastStage = '';
function syncDom(t) {
  const name = t < LIFT_START ? 'SOAKING' : t < LIFT_END ? 'LIFTING' : t < DRIFT_END ? 'AFLOAT' : t < LAND_END ? 'SETTLING' : 'SETTLED';
  if (name !== lastStage) {
    lastStage = name;
    stageEl.textContent = `EMULSION · ${name}`;
    dotEl.classList.toggle('settled', name === 'SETTLED');
  }
}

function frame(now) {
  const t = t0 < 0 ? 0 : (Math.max(0, now - t0) / 1000) % LOOP;
  render(t);
  syncDom(t);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
