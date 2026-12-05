/**
 * Geneva drive, cutaway. A driver turns at constant speed; for a quarter of its revolution
 * its pin sits inside a star slot and drags the Maltese cross through exactly ninety degrees
 * (while driven, the slot direction always points at the pin, so the kinematics are exact),
 * then the locking crescent mates one of the star's concave recesses and the star is dead
 * until the next pin arrival. A stamped counter ticks each completed index.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REV = 2.7;       // seconds per driver revolution (one 90-degree index per revolution)
const START_DEG = -40; // driver angle at load, measured from the lock position
const CUTOUT = 0.92;   // recess and crescent radius as a fraction of the star radius
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const rad = (deg) => (deg * Math.PI) / 180;
const deg = (x) => (x * 180) / Math.PI;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const INK = '#223349';
const INK_EDGE = '#16233a';
const INK_SOFT = 'rgba(34,51,73,0.72)';
const RED = '#cf4a22';
const PAPER = '#f3eee1';

const G = {};
let starSpr = null;
let driverSpr = null;

// One quadrant of the Maltese cross outline: minus wall of slot k, rounded slot bottom, plus
// wall up to the recess intersection, then the concave recess arc over to the next slot.
function starPath(S) {
  const a = Math.SQRT2 * S;
  const rho = CUTOUT * S;
  const ws = 0.095 * S;
  const rf = 0.52 * S;
  const p = new Path2D();
  for (let k = 0; k < 4; k++) {
    const q = rad(k * 90);
    const q2 = q + Math.PI / 2;
    const ux = Math.cos(q), uy = Math.sin(q);
    const nx = -uy, ny = ux;
    const cx = Math.cos(q + Math.PI / 4) * a;
    const cy = Math.sin(q + Math.PI / 4) * a;
    // where the recess circle crosses a slot wall: wall = polar(q, t) + n̂ * side * ws
    const meet = (uu, ss, side) => {
      const bx = -Math.sin(uu) * side * ws;
      const by = Math.cos(uu) * side * ws;
      const wx = bx - cx, wy = by - cy;
      const b = Math.cos(uu) * wx + Math.sin(uu) * wy;
      const disc = Math.max(0, b * b - (wx * wx + wy * wy - rho * rho));
      const t = -b + Math.sqrt(disc);
      return { x: Math.cos(uu) * t + bx, y: Math.sin(uu) * t + by };
    };
    const mL = { x: ux * S - nx * ws, y: uy * S - ny * ws };
    if (k === 0) p.moveTo(mL.x, mL.y);
    else p.lineTo(mL.x, mL.y);
    p.lineTo(ux * rf - nx * ws, uy * rf - ny * ws);
    p.arc(ux * rf, uy * rf, ws, q - Math.PI / 2, q + Math.PI / 2, true);
    p.lineTo(ux * rf + nx * ws, uy * rf + ny * ws);
    const pk = meet(q, ux, 1);
    p.lineTo(pk.x, pk.y);
    const pk2 = meet(q2, ux, -1);
    const norm = (x) => ((x % TAU) + TAU) % TAU;
    const a0 = norm(Math.atan2(pk.y - cy, pk.x - cx));
    const a1 = norm(Math.atan2(pk2.y - cy, pk2.x - cx));
    const mid = norm(Math.atan2(-cy, -cx));
    const grows = a1 > a0 ? mid > a0 && mid < a1 : mid > a0 || mid < a1;
    p.arc(cx, cy, rho, a0, a1, !grows);
  }
  p.closePath();
  return p;
}

function buildStar(S) {
  const pad = 14;
  const size = Math.ceil((S + pad) * 2);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  const path = starPath(S);
  g.fillStyle = INK;
  g.fill(path);
  g.strokeStyle = INK_EDGE;
  g.lineWidth = 3;
  g.stroke(path);
  g.beginPath();
  g.arc(0, 0, 0.3 * S, 0, TAU);
  g.fillStyle = INK;
  g.fill();
  g.strokeStyle = 'rgba(243,238,225,0.85)';
  g.lineWidth = 2.5;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 0.055 * S, 0, TAU);
  g.fillStyle = PAPER;
  g.fill();
  return c;
}

function buildDriver(S) {
  const pad = 14;
  const size = Math.ceil((S * 1.18 + pad) * 2);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  g.strokeStyle = INK_EDGE;
  g.lineWidth = 3;
  const rho = CUTOUT * S;
  g.beginPath();
  g.arc(0, 0, rho, rad(128), rad(232), false);
  g.arc(0, 0, 0.42 * S, rad(232), rad(128), true);
  g.closePath();
  g.fillStyle = INK;
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 0.46 * S, 0, TAU);
  g.fillStyle = INK;
  g.fill();
  g.stroke();
  g.beginPath();
  g.roundRect(0.3 * S, -0.055 * S, 0.64 * S, 0.11 * S, 0.05 * S);
  g.fillStyle = INK;
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(S, 0, 0.078 * S, 0, TAU);
  g.fillStyle = RED;
  g.fill();
  g.strokeStyle = '#8f2f12';
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 0.16 * S, 0, TAU);
  g.fillStyle = INK;
  g.fill();
  g.strokeStyle = 'rgba(243,238,225,0.85)';
  g.lineWidth = 2.5;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 0.05 * S, 0, TAU);
  g.fillStyle = PAPER;
  g.fill();
  return c;
}

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const u = Math.min(1.5, Math.max(0.62, Math.min(w / 1280, h / 720)));
  G.w = w;
  G.h = h;
  G.u = u;
  G.S = Math.min(h * 0.32, w * 0.18);
  G.D = { x: w * 0.52, y: h * 0.55 };
  G.St = { x: G.D.x + Math.SQRT2 * G.S, y: G.D.y };
  starSpr = buildStar(G.S);
  driverSpr = buildDriver(G.S);
}

function render(now) {
  const { w, h, u, S } = G;
  const D = G.D, St = G.St;
  ctx.clearRect(0, 0, w, h);

  const Phi = START_DEG + (360 / REV) * now;
  const wrap = ((Phi % 360) + 540) % 360 - 180;
  const engaged = Math.abs(wrap) <= 45;
  const m = Math.floor((Phi + 45) / 360);
  const phi = deg(Math.atan2(Math.sin(rad(Phi)), Math.cos(rad(Phi)) - Math.SQRT2));
  const theta = engaged ? phi - 90 * m : 135 - 90 * m;
  const count = Phi < 45 ? 0 : Math.floor((Phi - 45) / 360) + 1; // one index completes at Phi = 45 + 360k
  const omega = 360 / REV;
  const tauDone = wrap > 45 ? (wrap - 45) / omega : 99;
  const jolt = Math.exp(-tauDone * 6);
  const echo = tauDone < 0.5 ? Math.exp(-tauDone * 5) : 0;

  // centreline between the pivots, pin-path circle, pivots
  ctx.setLineDash([8 * u, 8 * u]);
  ctx.strokeStyle = 'rgba(34,51,73,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(D.x - S * 0.55, D.y);
  ctx.lineTo(St.x + S * 0.35, St.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(D.x, D.y, S, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const c of [D, St]) {
    ctx.strokeStyle = 'rgba(34,51,73,0.55)';
    ctx.beginPath();
    ctx.moveTo(c.x - 10 * u, c.y);
    ctx.lineTo(c.x + 10 * u, c.y);
    ctx.moveTo(c.x, c.y - 10 * u);
    ctx.lineTo(c.x, c.y + 10 * u);
    ctx.stroke();
  }

  // soft ground shadows
  ctx.fillStyle = 'rgba(60,48,30,0.14)';
  ctx.beginPath();
  ctx.ellipse(D.x, D.y + S * 0.62, S * 0.62, 12 * u, 0, 0, TAU);
  ctx.ellipse(St.x, St.y + S * 1.12, S * 1.1, 14 * u, 0, 0, TAU);
  ctx.fill();

  // star, with a short motion echo just after an index snaps home
  const half = starSpr.width / 2;
  if (echo > 0.02) {
    for (let i = 1; i <= 2; i++) {
      ctx.save();
      ctx.translate(St.x, St.y);
      ctx.rotate(rad(theta + i * 5));
      ctx.globalAlpha = 0.16 / i;
      ctx.drawImage(starSpr, -half, -half);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(St.x, St.y);
  ctx.rotate(rad(theta));
  ctx.drawImage(starSpr, -half, -half);
  ctx.restore();

  // pulse at the driving slot while the pin is in it
  if (engaged) {
    const mx = St.x + Math.cos(rad(theta)) * S;
    const my = St.y + Math.sin(rad(theta)) * S;
    ctx.globalAlpha = 0.4 + 0.3 * Math.sin(now * 10);
    ctx.strokeStyle = RED;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mx, my, 20 * u, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // driver
  const dhalf = driverSpr.width / 2;
  ctx.save();
  ctx.translate(D.x, D.y);
  ctx.rotate(rad(Phi));
  ctx.drawImage(driverSpr, -dhalf, -dhalf);
  ctx.restore();

  // pin marker follows the pin
  const px = D.x + Math.cos(rad(Phi)) * S;
  const py = D.y + Math.sin(rad(Phi)) * S;
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(px, py, 4 * u, 0, TAU);
  ctx.fill();
  ctx.font = `600 ${12 * u}px "Inter Var"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('PIN', px + 14 * u, py - 14 * u);

  // annotations under each wheel
  ctx.font = `500 ${12 * u}px "Inter Var"`;
  ctx.letterSpacing = `${2 * u}px`;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK_SOFT;
  ctx.fillText(`DRIVER · 1 REV / ${REV.toFixed(1)} S`, D.x, D.y + S * 0.92 + 30 * u);
  ctx.fillText('GENEVA STAR · 90° PER INDEX', St.x, St.y + S + 34 * u);
  ctx.strokeStyle = 'rgba(34,51,73,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(D.x, D.y + S * 0.92 + 4 * u);
  ctx.lineTo(D.x, D.y + S * 0.92 + 20 * u);
  ctx.moveTo(St.x, St.y + S + 6 * u);
  ctx.lineTo(St.x, St.y + S + 22 * u);
  ctx.stroke();
  ctx.letterSpacing = '0px';

  // stamped counter, jolted by each index
  const pw = 190 * u, ph = 108 * u;
  const pxc = St.x;
  const pyc = Math.max(ph / 2 + 20 * u, St.y - S - 70 * u);
  ctx.save();
  ctx.translate(pxc, pyc + jolt * 5 * u);
  ctx.fillStyle = '#eae2cd';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 10 * u);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `500 ${11 * u}px "Inter Var"`;
  ctx.letterSpacing = `${3 * u}px`;
  ctx.fillStyle = 'rgba(34,51,73,0.6)';
  ctx.fillText('INDEX', 0, -ph / 2 + 22 * u);
  ctx.letterSpacing = '0px';
  ctx.font = `700 ${52 * u}px "Mona Sans Var"`;
  ctx.fillStyle = INK;
  ctx.fillText(String(count).padStart(2, '0'), -8 * u, ph / 2 - 26 * u);
  if (jolt > 0.04) {
    ctx.globalAlpha = jolt;
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(pw / 2 - 26 * u, ph / 2 - 30 * u, 7 * u, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // state line
  ctx.font = `600 ${13 * u}px "Inter Var"`;
  ctx.letterSpacing = `${2.5 * u}px`;
  ctx.textAlign = 'center';
  ctx.fillStyle = engaged ? RED : INK_SOFT;
  ctx.fillText(engaged ? 'INDEXING · PIN IN SLOT' : 'LOCKED · CRESCENT ENGAGED', (D.x + St.x) / 2, h - 22 * u);
  ctx.letterSpacing = '0px';
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

await Promise.all([
  document.fonts.load('700 52px "Mona Sans Var"'),
  document.fonts.load('600 13px "Inter Var"'),
  document.fonts.load('500 12px "Inter Var"'),
]);
layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
