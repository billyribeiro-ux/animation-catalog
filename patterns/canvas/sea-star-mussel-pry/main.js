/**
 * Sea star prying a mussel.
 *
 * A tide-pool scene. The sea star drapes five arms over a mussel, tube feet extend and
 * anchor to both valves (fixed anchor points in valve-local coordinates, so they ride the
 * shells), then the arms tension and lift while the gape widens and the everted stomach
 * descends into the gap. The gape readout in the chip is converted from the same gape
 * value that rotates the valves, and the feet count is the number of feet actually drawn
 * anchored, so copy and drawing always agree. Every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PULL_AT = 1.7;      // seconds when the pull begins
const FEED_AT = 3.0;      // seconds when the stomach everts
const RELEASE_AT = 4.5;   // seconds when the star lets go
const LOOP = 5.8;         // seconds of one cycle
const MAX_GAPE = 30;      // widest gape at the shell rear, in scaled px
const FEET_PER_ARM = 6;   // tube feet per arm
const EXTEND_T = 0.9;     // seconds the feet take to anchor at the cycle start
const GAPE_MM = 6.2;      // real-world gape the widest frame stands for
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const detailEl = document.querySelector('[data-detail]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0, H = 0, u = 1, mx = 0, my = 0, L = 0, V = 0, DS = 0;
let pivot = { x: 0, y: 0 }, sc0 = { x: 0, y: 0 };
let arms = [], anchors = [], bg = null, causticRows = [];
let rings = [], ringClock = 1.2, seedR = 23;
let t0 = null, prevNow = 0;
let lastStage = '', lastDetail = '';
let gape = 0;

const rnd = () => {
  seedR = (seedR * 16807) % 2147483647;
  return seedR / 2147483647;
};
const q0 = { x: 0, y: 0 };
function quad(ax, ay, bx, by, cx, cy, s) {
  const m = 1 - s;
  q0.x = m * m * ax + 2 * m * s * bx + s * s * cx;
  q0.y = m * m * ay + 2 * m * s * by + s * s * cy;
  return q0;
}

function layout() {
  W = Math.max(360, hero.clientWidth);
  H = Math.max(280, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.6, Math.min(1.2, Math.min(W / 1280, H / 720)));
  mx = W * 0.585;
  my = H * 0.63;
  L = H * 0.4;
  V = H * 0.235;
  DS = 64 * u;
  pivot = { x: mx - L * 0.46, y: my - V * 0.42 };
  sc0 = { x: mx + 6 * u, y: my - V * 0.52 };
  buildArms();
  buildAnchors();
  buildBackground();
  causticRows = [];
  for (let i = 0; i < 7; i++) {
    causticRows.push({ y: H * (0.14 + i * 0.088), amp: (6 + (i % 3) * 3) * u, sp: 1.1 + i * 0.13, ph: i * 2.1 });
  }
  rings = [];
  for (let i = 0; i < 3; i++) rings.push({ x: 0, y: 0, age: -1 });
}

function buildArms() {
  const tips = [[30, 150], [215, 55], [185, -95], [-150, -95], [-190, 60]];
  arms = tips.map((tp, k) => {
    const tip = { x: mx + tp[0] * u, y: my + tp[1] * u };
    const mid = { x: (sc0.x + tip.x) / 2, y: (sc0.y + tip.y) / 2 };
    const dx = tip.x - sc0.x;
    const dy = tip.y - sc0.y;
    const dl = Math.hypot(dx, dy) || 1;
    const sgn = k % 2 ? 1 : -1;
    const ctrl = { x: mid.x - (dy / dl) * 26 * u * sgn, y: mid.y + (dx / dl) * 26 * u * sgn };
    return {
      tip, ctrl,
      relTip: { x: tip.x - sc0.x, y: tip.y - sc0.y },
      relCtrl: { x: ctrl.x - sc0.x, y: ctrl.y - sc0.y },
    };
  });
}

function buildAnchors() {
  anchors = [[], [], [], [], []];
  const near = (k, lx, ly) => anchors[k].push({ kind: 'near', x: lx * u, y: ly * u });
  const far = (k, lx, ly) => anchors[k].push({ kind: 'far', x: lx * u, y: ly * u });
  const rock = (k, x, y) => anchors[k].push({ kind: 'rock', x: x * u, y: y * u });
  near(0, 60, 120); near(0, 105, 142); near(0, 150, 144); near(0, 195, 122); near(0, 235, 82); near(0, 253, 30);
  near(1, 232, 60); near(1, 252, 22); near(1, 262, -10);
  rock(1, mx + 200, my + 120); rock(1, mx + 240, my + 96); rock(1, mx + 258, my + 58);
  far(2, 180, -20); far(2, 220, -30); far(2, 250, -25); far(2, 150, 30); far(2, 120, 72); far(2, 92, 102);
  far(3, 60, -10); far(3, 102, 12); far(3, 142, 42); far(3, 40, 42); far(3, 22, 82); far(3, 82, 112);
  near(4, 20, 62); near(4, 46, 102); near(4, 72, 132);
  rock(4, mx - 170, my + 118); rock(4, mx - 132, my + 130); rock(4, mx - 92, my + 136);
}

function buildBackground() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bg.getContext('2d');
  g.scale(DPR, DPR);
  const water = g.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, '#1f5c60');
  water.addColorStop(0.6, '#15474d');
  water.addColorStop(1, '#0e3a41');
  g.fillStyle = water;
  g.fillRect(0, 0, W, H);
  // rock shelf with boulders
  g.fillStyle = '#7e6e52';
  g.fillRect(0, H * 0.74, W, H * 0.26);
  const hump = (x, y, r, top, deep) => {
    g.beginPath();
    g.arc(x, y, r, Math.PI, 0);
    g.fillStyle = top;
    g.fill();
    g.beginPath();
    g.arc(x, y + r * 0.28, r * 0.96, Math.PI * 1.05, Math.PI * 1.95);
    g.strokeStyle = deep;
    g.lineWidth = 3;
    g.stroke();
  };
  hump(W * 0.3, H * 0.78, H * 0.12, '#948262', '#5e5140');
  hump(mx, H * 0.8, H * 0.14, '#9c8a6a', '#5e5140');
  hump(W * 0.88, H * 0.79, H * 0.11, '#8d7c5e', '#5e5140');
  // sand flecks
  for (let i = 0; i < 120; i++) {
    g.globalAlpha = 0.14 + rnd() * 0.22;
    g.fillStyle = '#c9b591';
    g.beginPath();
    g.arc(rnd() * W, H * (0.75 + rnd() * 0.24), 1 + rnd() * 1.8, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  // anemones
  const anemone = (x, y, r) => {
    g.strokeStyle = '#e29480';
    g.lineWidth = 2.4;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4);
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9);
      g.stroke();
    }
    g.beginPath();
    g.arc(x, y, r * 0.5, 0, TAU);
    g.fillStyle = '#b85a4e';
    g.fill();
  };
  anemone(W * 0.16, H * 0.8, 16 * u);
  anemone(W * 0.8, H * 0.84, 13 * u);
  // submerged tint
  g.fillStyle = 'rgba(23, 86, 90, 0.18)';
  g.fillRect(0, H * 0.7, W, H * 0.3);
}

function valvePath(g, s) {
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(38 * s, 95 * s, 110 * s, 148 * s);
  g.quadraticCurveTo(190 * s, 112 * s, 265 * s, -17 * s);
  g.closePath();
}

function drawMussel(a) {
  const s = u;
  // far valve
  ctx.save();
  ctx.translate(pivot.x + 10 * u, pivot.y - 14 * u);
  ctx.rotate(-0.45 * a);
  valvePath(ctx, s);
  ctx.fillStyle = '#1b2e44';
  ctx.fill();
  ctx.strokeStyle = '#0f1f30';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();
  ctx.restore();
  // flesh in the gape
  if (a > 0.012) {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cf = Math.cos(-0.45 * a);
    const sf = Math.sin(-0.45 * a);
    const rx = 265 * s;
    const ry = -17 * s;
    const nrx = pivot.x + rx * ca - ry * sa;
    const nry = pivot.y + rx * sa + ry * ca;
    const frx = pivot.x + 10 * u + rx * cf - ry * sf;
    const fry = pivot.y - 14 * u + rx * sf + ry * cf;
    ctx.beginPath();
    ctx.moveTo(pivot.x + 10 * u, pivot.y - 14 * u);
    ctx.lineTo(frx, fry);
    ctx.lineTo(nrx, nry);
    ctx.closePath();
    ctx.fillStyle = '#e9dab4';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pivot.x + ((frx + nrx) / 2 - pivot.x) * 0.62, pivot.y + ((fry + nry) / 2 - pivot.y) * 0.62, 15 * u, 0, TAU);
    ctx.fillStyle = '#c8a061';
    ctx.fill();
    ctx.strokeStyle = 'rgba(138, 90, 52, 0.6)';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(frx, fry);
    ctx.lineTo(nrx, nry);
    ctx.strokeStyle = 'rgba(13, 22, 32, 0.45)';
    ctx.lineWidth = 3 * u;
    ctx.stroke();
  }
  // near valve
  ctx.save();
  ctx.translate(pivot.x, pivot.y);
  ctx.rotate(a);
  valvePath(ctx, s);
  ctx.fillStyle = '#2c4560';
  ctx.fill();
  ctx.strokeStyle = '#16283c';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(38 * s, 95 * s, 110 * s, 148 * s);
  ctx.strokeStyle = 'rgba(190, 214, 228, 0.22)';
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(46 * s, 60 * s);
  ctx.quadraticCurveTo(120 * s, 92 * s, 200 * s, 60 * s);
  ctx.strokeStyle = 'rgba(14, 26, 40, 0.5)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.restore();
  // shadow on the rock
  ctx.beginPath();
  ctx.ellipse(mx, my + V * 0.52, L * 0.44, 10 * u, 0, 0, TAU);
  ctx.fillStyle = 'rgba(10, 24, 26, 0.28)';
  ctx.fill();
}

function drawStar(sc, tension) {
  ctx.lineJoin = 'round';
  for (let k = 0; k < 5; k++) {
    const arm = arms[k];
    const tx = sc.x + arm.relTip.x * (1 - 0.1 * tension);
    const ty = sc.y + arm.relTip.y * (1 - 0.1 * tension) - tension * 24 * u * 0.35;
    const cxp = sc.x + arm.relCtrl.x * (1 - 0.3 * tension);
    const cyp = sc.y + arm.relCtrl.y * (1 - 0.3 * tension);
    const th = Math.atan2(ty - sc.y, tx - sc.x);
    const len = Math.hypot(tx - sc.x, ty - sc.y);
    const ax = sc.x + Math.cos(th - 0.38) * DS * 0.92;
    const ay = sc.y + Math.sin(th - 0.38) * DS * 0.92;
    const bx = sc.x + Math.cos(th + 0.38) * DS * 0.92;
    const by = sc.y + Math.sin(th + 0.38) * DS * 0.92;
    const c1x = sc.x + Math.cos(th - 0.17) * (DS + len * 0.42);
    const c1y = sc.y + Math.sin(th - 0.17) * (DS + len * 0.42);
    const c2x = sc.x + Math.cos(th + 0.17) * (DS + len * 0.42);
    const c2y = sc.y + Math.sin(th + 0.17) * (DS + len * 0.42);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(c1x, c1y, tx, ty);
    ctx.quadraticCurveTo(c2x, c2y, bx, by);
    ctx.closePath();
    ctx.fillStyle = '#df7247';
    ctx.fill();
    ctx.strokeStyle = '#a34826';
    ctx.lineWidth = 3 * u;
    ctx.stroke();
    // ossicle dots
    ctx.fillStyle = 'rgba(184, 90, 48, 0.85)';
    for (let i = 0; i < 8; i++) {
      const s = 0.3 + 0.085 * i;
      const p = quad(sc.x, sc.y, cxp, cyp, tx, ty, s);
      const px = p.x - ((ty - sc.y) / len) * (i % 2 ? 9 : -9) * u;
      const py = p.y + ((tx - sc.x) / len) * (i % 2 ? 9 : -9) * u;
      ctx.beginPath();
      ctx.arc(px, py, 2.4 * u, 0, TAU);
      ctx.fill();
    }
    arm.geo = [sc.x, sc.y, cxp, cyp, tx, ty];
  }
  ctx.beginPath();
  ctx.arc(sc.x, sc.y, DS, 0, TAU);
  ctx.fillStyle = '#df7247';
  ctx.fill();
  ctx.strokeStyle = '#a34826';
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sc.x + 12 * u, sc.y - 10 * u, 6 * u, 0, TAU);
  ctx.fillStyle = '#b85a30';
  ctx.fill();
}

function drawFeet(sc, tension, ext, dt) {
  const a = (gape / (74 * u)) * 0.2;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const cf = Math.cos(-0.45 * a);
  const sf = Math.sin(-0.45 * a);
  let anchored = 0;
  ctx.lineCap = 'round';
  for (let k = 0; k < 5; k++) {
    const geo = arms[k].geo;
    for (let i = 0; i < FEET_PER_ARM; i++) {
      const an = anchors[k][i];
      const s = 0.34 + (0.6 * i) / (FEET_PER_ARM - 1);
      const p = quad(geo[0], geo[1], geo[2], geo[3], geo[4], geo[5], s);
      const dx = geo[4] - geo[0];
      const dy = geo[5] - geo[1];
      const dl = Math.hypot(dx, dy) || 1;
      const sgn = i % 2 ? 1 : -1;
      const topX = p.x - (dy / dl) * 12 * u * sgn;
      const topY = p.y + (dx / dl) * 12 * u * sgn;
      let axp = an.x;
      let ayp = an.y;
      if (an.kind === 'near') {
        axp = pivot.x + an.x * ca - an.y * sa;
        ayp = pivot.y + an.x * sa + an.y * ca;
      } else if (an.kind === 'far') {
        axp = pivot.x + 10 * u + an.x * cf - an.y * sf;
        ayp = pivot.y - 14 * u + an.x * sf + an.y * cf;
      }
      const e = Math.max(0, Math.min(1, ext * (FEET_PER_ARM + 1) - i));
      if (e > 0.98) anchored++;
      const ex = topX + (axp - topX) * e;
      const ey = topY + (ayp - topY) * e;
      const mxp = (topX + ex) / 2;
      const myp = (topY + ey) / 2 + (12 * (1 - tension) + 6) * u;
      ctx.strokeStyle = 'rgba(243, 231, 195, 0.88)';
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(mxp, myp, ex, ey);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex, ey, (2.6 + 2.2 * e) * u, 0, TAU);
      ctx.fillStyle = 'rgba(246, 233, 200, ' + (0.45 + 0.5 * e) + ')';
      ctx.fill();
      if (e > 0.98) {
        ctx.beginPath();
        ctx.arc(ex, ey, 1.6 * u, 0, TAU);
        ctx.fillStyle = '#c9b48a';
        ctx.fill();
      }
    }
  }
  return anchored;
}

function drawStomach(sc, ev, t) {
  if (ev < 0.02) return;
  const pulse = 1 + 0.05 * Math.sin(t * 3.1);
  const w = (26 + 22 * ev) * u * pulse;
  const len = 105 * ev * u;
  const gx = mx + L * 0.24 * u;
  const gy = my + 26 * u;
  const ox = sc.x;
  const oy = sc.y + DS * 0.75;
  ctx.beginPath();
  ctx.moveTo(ox - 18 * u, oy);
  ctx.bezierCurveTo(ox - 30 * u, oy + len * 0.5, gx - w - 6 * u, gy - len * 0.5, gx - w * 0.5, gy);
  ctx.quadraticCurveTo(gx - w * 0.16, gy + 12 * u * pulse, gx + w * 0.16, gy + 10 * u * pulse);
  ctx.quadraticCurveTo(gx + w * 0.5, gy + 12 * u * pulse, gx + w * 0.5, gy);
  ctx.bezierCurveTo(gx + w + 6 * u, gy - len * 0.5, ox + 30 * u, oy + len * 0.5, ox + 18 * u, oy);
  ctx.closePath();
  ctx.fillStyle = 'rgba(245, 224, 198, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(198, 124, 88, 0.9)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(198, 124, 88, 0.35)';
  for (let i = 0; i < 3; i++) {
    const yy = oy + len * (0.3 + i * 0.2);
    ctx.beginPath();
    ctx.moveTo(ox - 12 * u, yy);
    ctx.quadraticCurveTo((ox + gx) / 2, yy + 8 * u, gx - w * 0.2, yy);
    ctx.stroke();
  }
}

function caustics(alpha, t, dph) {
  ctx.strokeStyle = 'rgba(224, 246, 238, ' + alpha + ')';
  ctx.lineWidth = 2.5 * u;
  for (let i = 0; i < causticRows.length; i++) {
    const row = causticRows[i];
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 46) {
      const y = row.y + Math.sin(x * 0.017 + t * row.sp + row.ph + dph) * row.amp;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawRings(dt) {
  ringClock -= dt;
  if (ringClock <= 0) {
    for (let i = 0; i < rings.length; i++) {
      if (rings[i].age < 0) {
        rings[i].x = mx + (rnd() - 0.5) * 200 * u;
        rings[i].y = my + V * 0.5;
        rings[i].age = 0;
        break;
      }
    }
    ringClock = 2.2;
  }
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    if (r.age < 0) continue;
    r.age += dt;
    const p = r.age / 1.6;
    if (p >= 1) {
      r.age = -1;
      continue;
    }
    const rx = (10 + p * 80) * u;
    ctx.strokeStyle = 'rgba(230, 246, 240, ' + (1 - p) * 0.28 + ')';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, rx, rx * 0.32, 0, 0, TAU);
    ctx.stroke();
  }
}

function render(now) {
  const dt = Math.max(0.001, Math.min(0.1, (now - prevNow) / 1000 || 0.016));
  prevNow = now;
  const t = t0 === null ? 0 : ((now - t0) / 1000) % LOOP;

  let mode = 0, tension = 0.15, gapeV = 0, ev = 0, ext = 1;
  if (t < PULL_AT) {
    mode = 0;
    ext = Math.min(1, t / EXTEND_T);
    tension = 0.15 + 0.1 * ext;
  } else if (t < FEED_AT) {
    mode = 1;
    const p = (t - PULL_AT) / (FEED_AT - PULL_AT);
    gapeV = MAX_GAPE * Math.min(1, p / 0.42);
    if (p > 0.45) gapeV += Math.sin(t * 26) * 1.6 * Math.min(1, (p - 0.45) / 0.2);
    tension = Math.min(1, p / 0.35);
  } else if (t < RELEASE_AT) {
    mode = 2;
    const p = (t - FEED_AT) / (RELEASE_AT - FEED_AT);
    gapeV = MAX_GAPE;
    tension = 1;
    const e = Math.min(1, p / 0.3);
    ev = 1 - (1 - e) * (1 - e) * (1 - e);
  } else {
    mode = 3;
    const q = (t - RELEASE_AT) / (LOOP - RELEASE_AT);
    ev = Math.max(0, 1 - q / 0.22);
    gapeV = MAX_GAPE * Math.max(0, 1 - (q - 0.1) / 0.5);
    tension = Math.max(0.15, 1 - q / 0.55);
    ext = Math.max(0, 1 - (q - 0.45) / 0.4);
  }
  gape = gapeV * u;
  const lift = tension * 24 * u;
  const sc = { x: sc0.x, y: sc0.y - lift };

  ctx.drawImage(bg, 0, 0, W, H);
  drawRings(dt);
  caustics(0.1, t, 0);
  drawMussel((gape / (74 * u)) * 0.2);
  drawStomach(sc, ev, t);
  drawStar(sc, tension);
  const anchored = drawFeet(sc, tension, ext, dt);
  caustics(0.05, t, 2.6);

  const names = ['GRIP', 'THE PULL', 'FEEDING', 'RELEASE'];
  const stage = names[mode];
  const detail = 'GAPE ' + ((gapeV / MAX_GAPE) * GAPE_MM).toFixed(1) + ' mm · FEET ' + anchored + '/' + FEET_PER_ARM * 5;
  if (stage !== lastStage) {
    stageEl.textContent = stage;
    lastStage = stage;
  }
  if (detail !== lastDetail) {
    detailEl.textContent = detail;
    lastDetail = detail;
  }
}

layout();
render(performance.now());

const fontsReady = document.fonts.ready.catch(() => {});
fontsReady.then(() => {
  layout();
  t0 = performance.now();
  prevNow = t0;
  requestAnimationFrame(frame);
});

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(() => layout()).observe(hero);
