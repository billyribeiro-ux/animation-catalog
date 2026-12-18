/**
 * Namib beetle fog harvest. A fog-washed apricot dawn: an onyx beetle holds a head-stand on
 * the dune crest while sea fog streams past. Droplets bead on the bumpy scales of its wing
 * cases, coalesce into heavy drops, then run the grooves down to its mouth, where it drinks.
 * Every droplet state is a pure function of the clock, so the loop warms up, holds and
 * restarts without keeping any state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 10.9;        // seconds for one full fog-harvest cycle
const FADE = 0.6;         // seconds of fade before the cycle restarts
const BEADS = 40;         // droplet tracks on the shell
const BEAD_START = 2.2;   // seconds in when the first beads appear
const BEAD_SPREAD = 2.8;  // seconds over which the rest arrive
const COALESCE_AT = 5.4;  // when beads begin to merge and swell
const RUN_TIME = 0.85;    // seconds a merged drop takes to run its groove
const DESIGN_W = 1280;
const DESIGN_H = 720;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const rand = (() => {
  let s = 11;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
})();

// Per-droplet constants, fixed once: which groove it sits on, when it is born, when it
// coalesces, when it is released to run, and when it reaches the mouth.
const drops = [];
for (let i = 0; i < BEADS; i++) {
  const birth = BEAD_START + BEAD_SPREAD * (i / BEADS) * (0.7 + 0.6 * rand());
  const slide = COALESCE_AT + rand();
  const release = slide + 0.5;
  drops.push({
    groove: i % 4,
    u: 0.26 + 0.66 * ((i + rand()) / BEADS),
    birth,
    slide,
    release,
    arrive: release + RUN_TIME,
  });
}

// Beetle geometry: a spine from the lowered head to the raised rear, plus a half-width
// profile. The +normal points to the lower-right flank, so negative v is the upper face
// where the fog beads.
const HEAD = { x: 560, y: 600 };
const REAR = { x: 1035, y: 225 };
const AX = REAR.x - HEAD.x;
const AY = REAR.y - HEAD.y;
const AL = Math.hypot(AX, AY);
const DX = AX / AL;
const DY = AY / AL;
const NX = -DY;
const NY = DX;
const GROOVES = [0, -0.34, -0.6, -0.84];
const MOUTH_U = 0.04;
const MOUTH = { x: 566, y: 638 };

function halfWidth(u) {
  if (u < -0.02) return 0;
  if (u < 0.05) return 26 + 340 * u;
  if (u < 0.12) return 43 - 150 * (u - 0.05);
  if (u < 0.2) return 34 + 480 * (u - 0.12);
  if (u < 0.34) return 72 + 150 * (u - 0.2);
  return Math.max(3, 92 - 145 * (u - 0.34));
}
function spine(u) {
  return { x: HEAD.x + AX * u, y: HEAD.y + AY * u };
}
function flank(u, v) {
  const p = spine(u);
  const w = halfWidth(u) * v;
  return { x: p.x + NX * w, y: p.y + NY * w };
}

function beadR(d, t) {
  if (t <= d.birth) return 0;
  const grown = 4 + 7.5 * Math.sqrt(Math.max(0, Math.min(1, (Math.min(t, d.slide) - d.birth) / 2.8)));
  if (t <= d.slide) return grown;
  const base = 4 + 7.5 * Math.sqrt(Math.max(0, Math.min(1, (d.slide - d.birth) / 2.8)));
  const swell = Math.min(1, (t - d.slide) / 0.25);
  return base + base * 0.55 * swell;
}

const LEGS = [
  { a: 0.1, v: 0.8, k: [600, 616], f: [596, 650] },
  { a: 0.16, v: 0.8, k: [652, 618], f: [656, 653] },
  { a: 0.32, v: 0.85, k: [750, 601], f: [737, 655] },
  { a: 0.62, v: 0.75, k: [957, 336], f: [1006, 384] },
  { a: 0.7, v: 0.75, k: [988, 300], f: [1040, 352] },
];

const WISPS = 9;
const wisps = [];
for (let i = 0; i < WISPS; i++) {
  const front = i < 3;
  wisps.push({
    x0: rand() * 1720,
    y: front ? 636 + rand() * 58 : 468 + rand() * 128,
    w: 420 + rand() * 420,
    h: 90 + rand() * 110,
    sp: 14 + rand() * 22,
    a: (front ? 0.12 : 0.22) + rand() * 0.2,
    front,
  });
}
const STREAKS = 5;
const streaks = [];
for (let i = 0; i < STREAKS; i++) {
  streaks.push({ x0: rand() * 700, y: 190 + rand() * 230, sp: 70 + rand() * 60, len: 130 + rand() * 90, a: 0.3 + rand() * 0.25 });
}

let W = 1;
let H = 1;
let U = 1;
let OX = 0;
let OY = 0;
let Q = 1;
let bg = null;
let body = null;
let fogA = null;
let fogB = null;
let lastMsg = '';
let lastStage = '';
let lastOpacity = 1;

function makeSprite(wCss, hCss, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(wCss * DPR));
  c.height = Math.max(1, Math.round(hCss * DPR));
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(g);
  return c;
}

function fillRidge(g, pts, style, X, Y, S) {
  g.beginPath();
  g.moveTo(X(pts[0][0]), Y(pts[0][1]));
  for (let i = 1; i < pts.length; i++) g.lineTo(X(pts[i][0]), Y(pts[i][1]));
  g.lineTo(X(1280), H + 40);
  g.lineTo(X(0), H + 40);
  g.closePath();
  g.fillStyle = style;
  g.fill();
}

function paintBackdrop(g) {
  const X = (x) => OX + x * U;
  const Y = (y) => OY + y * U;
  const S = (v) => v * U;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#e9cbd6');
  sky.addColorStop(0.45, '#f3d5ae');
  sky.addColorStop(0.78, '#f8c893');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  const gx = X(1150);
  const gy = Y(415);
  const glow = g.createRadialGradient(gx, gy, 0, gx, gy, S(300));
  glow.addColorStop(0, 'rgba(255,214,160,0.85)');
  glow.addColorStop(1, 'rgba(255,214,160,0)');
  g.fillStyle = glow;
  g.fillRect(gx - S(300), gy - S(300), S(600), S(600));
  g.beginPath();
  g.arc(gx, gy, S(42), 0, Math.PI * 2);
  g.fillStyle = '#ffdca6';
  g.fill();

  fillRidge(g, [[0, 522], [220, 510], [520, 506], [860, 512], [1120, 500], [1280, 506]], '#eeb483', X, Y, S);
  const mid = g.createLinearGradient(0, Y(540), 0, Y(660));
  mid.addColorStop(0, '#e39a5e');
  mid.addColorStop(1, '#c97e46');
  fillRidge(g, [[0, 572], [340, 552], [720, 566], [1020, 542], [1280, 552]], mid, X, Y, S);
  g.globalAlpha = 0.5;
  g.drawImage(fogA, X(-120), Y(520), S(1560), S(170));
  g.globalAlpha = 0.35;
  g.drawImage(fogA, X(200), Y(560), S(1400), S(150));
  g.globalAlpha = 1;
  const fore = g.createLinearGradient(0, Y(600), 0, H);
  fore.addColorStop(0, '#b2683a');
  fore.addColorStop(1, '#7c4522');
  fillRidge(g, [[0, 610], [300, 624], [520, 648], [700, 656], [900, 606], [1120, 556], [1280, 528]], fore, X, Y, S);
  g.beginPath();
  g.moveTo(X(0), Y(610));
  for (let i = 1; i < 7; i++) g.lineTo(X([[300, 624], [520, 648], [700, 656], [900, 606], [1120, 556], [1280, 528]][i - 1][0]), Y([[300, 624], [520, 648], [700, 656], [900, 606], [1120, 556], [1280, 528]][i - 1][1]));
  g.strokeStyle = 'rgba(255,205,150,0.55)';
  g.lineWidth = Math.max(1.5, S(2.5));
  g.stroke();
  g.beginPath();
  g.ellipse(X(770), Y(648), S(240), S(20), 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(60,28,14,0.3)';
  g.fill();
  const pebbles = [[180, 668, 9], [340, 690, 6], [470, 700, 11], [1180, 640, 7], [1090, 680, 5]];
  for (const [px, py, pr] of pebbles) {
    g.beginPath();
    g.ellipse(X(px), Y(py), S(pr), S(pr * 0.55), 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(58,30,16,0.7)';
    g.fill();
  }
}

function paintBody(g) {
  g.save();
  g.scale(U, U);
  g.translate(-435, -115);
  const up = [];
  const dn = [];
  for (let u = -0.06; u <= 1.0001; u += 0.02) {
    up.push(flank(u, -1));
    dn.push(flank(u, 1));
  }
  g.beginPath();
  g.moveTo(up[0].x, up[0].y);
  for (const p of up) g.lineTo(p.x, p.y);
  for (let i = dn.length - 1; i >= 0; i--) g.lineTo(dn[i].x, dn[i].y);
  g.closePath();
  const grad = g.createLinearGradient(435, 115, 1125, 750);
  grad.addColorStop(0, '#241d24');
  grad.addColorStop(0.5, '#15121a');
  grad.addColorStop(1, '#0e0c12');
  g.fillStyle = grad;
  g.fill();
  g.save();
  g.clip();
  for (let u = 0.17; u < 0.98; u += 0.031) {
    const rows = [-0.2, -0.42, -0.63, -0.83];
    for (let ri = 0; ri < rows.length; ri++) {
      const h = (Math.sin(u * 91 + ri * 37) + 1) / 2;
      const p = flank(u, rows[ri] + (h - 0.5) * 0.07);
      g.beginPath();
      g.arc(p.x, p.y, 2.4 + h * 1.8, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,228,205,' + (0.05 + h * 0.09).toFixed(3) + ')';
      g.fill();
    }
    for (const vv of [0.42, 0.68]) {
      const h2 = (Math.sin(u * 57 + vv * 11) + 1) / 2;
      const p2 = flank(u, vv);
      g.beginPath();
      g.arc(p2.x, p2.y, 2 + h2 * 1.4, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,228,205,0.05)';
      g.fill();
    }
  }
  g.lineCap = 'round';
  for (const v of GROOVES) {
    g.beginPath();
    for (let u = 0.16; u <= 0.97; u += 0.04) {
      const p = flank(u, v + Math.sin(u * 40) * 0.015);
      if (u <= 0.16) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    }
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.lineWidth = 6;
    g.stroke();
  }
  g.beginPath();
  g.moveTo(flank(0.16, 0).x, flank(0.16, 0).y);
  g.lineTo(flank(0.97, 0).x, flank(0.97, 0).y);
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.lineWidth = 3;
  g.stroke();
  g.restore();

  g.beginPath();
  g.moveTo(up[0].x, up[0].y);
  for (const p of up) g.lineTo(p.x, p.y);
  g.strokeStyle = 'rgba(255,196,150,0.4)';
  g.lineWidth = 3.2;
  g.stroke();

  const ang = Math.atan2(DY, DX);
  g.save();
  g.translate(552, 596);
  g.rotate(ang);
  g.beginPath();
  g.ellipse(0, 0, 38, 33, 0, 0, Math.PI * 2);
  g.fillStyle = '#191419';
  g.fill();
  g.strokeStyle = '#0d0a10';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(-34, 8, 8, -0.4, 1.3);
  g.stroke();
  g.beginPath();
  g.arc(-34, 18, 7, -0.6, 1.1);
  g.stroke();
  g.restore();
  g.beginPath();
  g.arc(546, 580, 4.2, 0, Math.PI * 2);
  g.fillStyle = '#05040a';
  g.fill();
  g.beginPath();
  g.arc(544, 578, 1.3, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fill();
  g.restore();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  U = Math.min(W / DESIGN_W, H / DESIGN_H);
  OX = (W - DESIGN_W * U) / 2;
  OY = (H - DESIGN_H * U) / 2;
  Q = DPR * U;

  fogA = makeSprite(320 * U, 150 * U, (g) => {
    const r = g.createRadialGradient(160, 75, 0, 160, 75, 150);
    r.addColorStop(0, 'rgba(252,226,200,0.95)');
    r.addColorStop(1, 'rgba(252,226,200,0)');
    g.fillStyle = r;
    g.save();
    g.translate(160, 75);
    g.scale(1, 0.45);
    g.beginPath();
    g.arc(0, 0, 150, 0, Math.PI * 2);
    g.fill();
    g.restore();
  });
  fogB = makeSprite(280 * U, 44 * U, (g) => {
    const r = g.createRadialGradient(140, 22, 0, 140, 22, 138);
    r.addColorStop(0, 'rgba(226,186,176,0.9)');
    r.addColorStop(1, 'rgba(226,186,176,0)');
    g.fillStyle = r;
    g.save();
    g.translate(140, 22);
    g.scale(1, 0.16);
    g.beginPath();
    g.arc(0, 0, 138, 0, Math.PI * 2);
    g.fill();
    g.restore();
  });
  bg = makeSprite(W, H, paintBackdrop);
  body = makeSprite(690 * U, 635 * U, paintBody);
}

function beadCircle(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(208,232,244,0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fill();
}

function drawDrop(d, t, r) {
  const g = GROOVES[d.groove];
  if (t > d.release) {
    const k1 = Math.max(0, Math.min(1, (t - d.release) / RUN_TIME));
    const k = k1 * k1;
    const u1 = d.u + (MOUTH_U - d.u) * k;
    const k0 = Math.max(0, Math.min(1, (t - 0.16 - d.release) / RUN_TIME));
    const u0 = d.u + (MOUTH_U - d.u) * k0 * k0;
    const p1 = flank(u1, g);
    const p0 = flank(u0, g);
    const y1 = p1.y - r * 0.4;
    const y0 = p0.y - r * 0.4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(214,236,247,0.9)';
    ctx.lineWidth = r * 1.4;
    ctx.beginPath();
    ctx.moveTo(p0.x, y0);
    ctx.lineTo(p1.x, y1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = r * 0.45;
    ctx.beginPath();
    ctx.moveTo(p0.x, y0);
    ctx.lineTo(p1.x, y1);
    ctx.stroke();
    beadCircle(p1.x, y1, r);
  } else {
    const p = flank(d.u, g);
    beadCircle(p.x - NX * r * 0.5, p.y - NY * r * 0.5, r);
  }
}

function drawHarvestEffects(t, drunk) {
  // Wet patch growing under the mouth agrees with the drunk count.
  const prx = 8 + drunk * 1.1;
  ctx.beginPath();
  ctx.ellipse(MOUTH.x + 2, MOUTH.y + 4, prx, prx * 0.24, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(52,26,14,0.6)';
  ctx.fill();
  // Ripples and falling drips for each drop that just arrived.
  for (const d of drops) {
    if (t <= d.arrive) continue;
    const age = t - d.arrive;
    if (age > 0.7) continue;
    const a = 0.5 * (1 - age / 0.7);
    ctx.strokeStyle = 'rgba(224,244,252,' + a.toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(MOUTH.x, MOUTH.y, 5 + age * 44, (5 + age * 44) * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (age < 0.3) {
      const gp = flank(0.05, GROOVES[d.groove]);
      const k = age / 0.3;
      ctx.beginPath();
      ctx.arc(gp.x + (MOUTH.x - gp.x) * k, gp.y + (MOUTH.y - gp.y) * k, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(214,238,248,0.95)';
      ctx.fill();
    }
  }
}

function drawLegs(t) {
  ctx.strokeStyle = '#171216';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const l of LEGS) {
    const p = flank(l.a, l.v);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(l.k[0], l.k[1]);
    ctx.lineTo(l.f[0], l.f[1]);
    ctx.stroke();
  }
  const sway = Math.sin(t * 2.2) * 4;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(548, 582);
  ctx.quadraticCurveTo(520, 556, 500 + sway, 536);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(556, 578);
  ctx.quadraticCurveTo(536, 548, 524 + sway, 520);
  ctx.stroke();
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const fade = Math.min(1, (LOOP - t) / FADE);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
  ctx.setTransform(Q, 0, 0, Q, OX * Q, OY * Q);

  for (const w of wisps) {
    if (w.front) continue;
    const x = (((w.x0 - t * w.sp) % 1720) + 1720) % 1720 - 220;
    ctx.globalAlpha = w.a;
    ctx.drawImage(fogA, x, w.y - w.h / 2, w.w, w.h);
  }
  ctx.globalAlpha = 1;

  let beads = 0;
  let drunk = 0;
  let grams = 0;
  for (const d of drops) {
    if (t > d.birth) {
      const r = beadR(d, t);
      const rc = beadR(d, Math.min(t, d.arrive));
      grams += (rc / 11.5) * (rc / 11.5) * 0.012;
      if (t > d.arrive) drunk++;
      else beads++;
    }
  }

  drawHarvestEffects(t, drunk);
  drawLegs(t);
  ctx.drawImage(body, 435, 115, 690, 635);
  for (const d of drops) {
    if (t > d.birth && t <= d.arrive) drawDrop(d, t, beadR(d, t));
  }

  for (const w of wisps) {
    if (!w.front) continue;
    const x = (((w.x0 - t * w.sp) % 1720) + 1720) % 1720 - 220;
    ctx.globalAlpha = w.a;
    ctx.drawImage(fogA, x, w.y - w.h / 2, w.w, w.h);
  }
  for (const s of streaks) {
    const x = (((s.x0 - t * s.sp) % 700) + 700) % 700 - 260;
    ctx.globalAlpha = s.a;
    ctx.drawImage(fogB, x, s.y - 20, s.len, 40);
  }
  ctx.globalAlpha = 1;

  // Annotation: the label's dot lands on a groove of the shell.
  ctx.strokeStyle = 'rgba(74,44,24,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1000, 158);
  ctx.lineTo(932, 286);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(930.6, 288, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#1f6fb0';
  ctx.fill();
  ctx.fillStyle = '#4a2c18';
  ctx.font = '600 15px "Inter Var", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('scale grooves', 995, 152);
  ctx.textAlign = 'left';

  const op = Math.round(fade * 100) / 100;
  if (op !== lastOpacity) {
    canvas.style.opacity = String(op);
    lastOpacity = op;
  }
  const stage = t < 3.2 ? 'HEAD-STAND' : t < 5.4 ? 'BEADING' : t < 6.4 ? 'COALESCING' : 'DRINKING';
  const msg = '· drops ' + beads + ' · ' + grams.toFixed(2) + ' g';
  if (msg !== lastMsg) {
    readoutEl.textContent = msg;
    lastMsg = msg;
  }
  if (stage !== lastStage) {
    stageEl.textContent = stage;
    lastStage = stage;
  }
}

layout();
render(0);
function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
new ResizeObserver(layout).observe(hero);
