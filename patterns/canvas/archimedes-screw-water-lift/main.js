/**
 * Archimedes screw. The crank turns a solid brass helix inside a glass barrel; big bright
 * pockets of water ride the lowest trough up the barrel, fade out at the top mouth and
 * spill as a steady stream into the wooden mill race, whose overshot wheel turns and
 * drips. The screw starts empty — the first pocket climbs the whole barrel, the chain
 * follows, and the spill settles into its loop. Everything is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const OMEGA = 4.4; // crank speed, radians per second
const TURNS = 3; // helix turns along the barrel
const CLIMB = 230; // px/s a pocket travels along the axis
const POCKETS = 5; // water pockets cycling through the barrel
const WHEEL_W = 1.3; // mill wheel speed, radians per second
const STREAM_WIGGLE = 6; // px of wiggle in the spill stream
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SANS = '"Inter Var", "Inter", sans-serif';

let W = 1;
let H = 1;
const G = {};

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
let seed = 23;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const STARS = Array.from({ length: 42 }, () => ({
  x: rand(),
  y: rand() * 0.62,
  r: 0.8 + rand() * 1.4,
  tw: rand() * 6.28,
}));

const pocketSprite = makePocket();

function makeGlow(colour) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  grd.addColorStop(0, colour);
  grd.addColorStop(0.4, `${colour}88`);
  grd.addColorStop(1, `${colour}00`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 96, 96);
  return c;
}

function makePocket() {
  const c = document.createElement('canvas');
  c.width = 176;
  c.height = 104;
  const g = c.getContext('2d');
  const glow = g.createRadialGradient(88, 52, 8, 88, 52, 84);
  glow.addColorStop(0, 'rgba(159, 232, 255, 0.85)');
  glow.addColorStop(0.55, 'rgba(120, 200, 240, 0.35)');
  glow.addColorStop(1, 'rgba(120, 200, 240, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 176, 104);
  const body = g.createLinearGradient(0, 22, 0, 82);
  body.addColorStop(0, '#e6fbff');
  body.addColorStop(0.45, '#8ad9f4');
  body.addColorStop(1, '#2e9cc4');
  g.fillStyle = body;
  g.beginPath();
  g.roundRect(22, 30, 132, 44, 22);
  g.fill();
  g.strokeStyle = 'rgba(230, 251, 255, 0.9)';
  g.lineWidth = 2.5;
  g.stroke();
  g.fillStyle = 'rgba(255, 255, 255, 0.9)';
  g.beginPath();
  g.ellipse(62, 40, 22, 7, -0.12, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.75)';
  g.beginPath();
  g.arc(118, 62, 4, 0, Math.PI * 2);
  g.arc(96, 66, 2.6, 0, Math.PI * 2);
  g.fill();
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  G.A = { x: W * 0.155, y: H * 0.875 };
  G.B = { x: W * 0.845, y: H * 0.225 };
  G.dx = G.B.x - G.A.x;
  G.dy = G.B.y - G.A.y;
  G.L = Math.hypot(G.dx, G.dy);
  G.ang = Math.atan2(G.dy, G.dx);
  G.R = H * 0.1;
  G.pitch = G.L / TURNS;
  G.period = G.L + G.pitch;
  G.crank = { x: G.A.x + 14, y: G.A.y + 46 };
  G.pool = { x0: W * 0.015, x1: W * 0.36, surf: H * 0.858, bed: H * 0.97 };
  G.ground = H * 0.885;
  G.channel = { x0: G.B.x + W * 0.01, x1: W * 0.985, y: H * 0.315, h: H * 0.055 };
  G.wheel = { x: W * 0.94, y: H * 0.55, r: H * 0.082 };
}

function axisPoint(a) {
  return { x: G.A.x + G.dx * (a / G.L), y: G.A.y + G.dy * (a / G.L) };
}

function render(t) {
  drawSky(t);
  drawGround();
  drawPool(t);
  drawSupports();
  drawScrew(t);
  drawChannel(t);
  drawWheel(t);
}

function drawSky(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1e3149');
  sky.addColorStop(0.55, '#31465c');
  sky.addColorStop(0.82, '#5e535a');
  sky.addColorStop(1, '#4a3e44');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#dfe6ff';
  STARS.forEach((st) => {
    ctx.globalAlpha = 0.35 + 0.45 * Math.sin(t * 1.8 + st.tw);
    ctx.beginPath();
    ctx.arc(st.x * W, st.y * H, st.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.drawImage(makeGlow('#e8ecff'), W * 0.88 - 56, H * 0.1 - 56, 112, 112);
  ctx.fillStyle = '#eef0ff';
  ctx.beginPath();
  ctx.arc(W * 0.88, H * 0.1, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e3149';
  ctx.beginPath();
  ctx.arc(W * 0.88 + 7, H * 0.1 - 4, 16, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround() {
  ctx.fillStyle = '#101c22';
  ctx.fillRect(0, G.ground, W, H - G.ground);
  ctx.strokeStyle = 'rgba(159, 232, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, G.ground + 0.5);
  ctx.lineTo(W, G.ground + 0.5);
  ctx.stroke();
  ctx.fillStyle = '#0b141a';
  ctx.beginPath();
  ctx.ellipse(W * 0.62, G.ground + 11, 96, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(W * 0.4, G.ground + 17, 62, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPool(t) {
  ctx.fillStyle = '#12303c';
  ctx.beginPath();
  ctx.moveTo(G.pool.x0, G.pool.surf);
  ctx.lineTo(G.pool.x1, G.pool.surf);
  ctx.lineTo(G.pool.x1, G.pool.bed);
  ctx.lineTo(G.pool.x0, G.pool.bed);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(159, 232, 255, 0.45)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let x = G.pool.x0; x <= G.pool.x1; x += 16) {
    const y = G.pool.surf + Math.sin(x * 0.05 + t * 1.9) * 2.2;
    if (x === G.pool.x0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(159, 232, 255, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const gx = G.pool.x0 + 26 + i * ((G.pool.x1 - G.pool.x0 - 44) / 4);
    const off = Math.sin(t * 1.2 + i * 2.2) * 8;
    ctx.beginPath();
    ctx.moveTo(gx + off, G.pool.surf + 13 + i * 10);
    ctx.lineTo(gx + off + 28, G.pool.surf + 13 + i * 10);
    ctx.stroke();
  }
  const mouth = axisPoint(G.L * 0.012);
  ctx.strokeStyle = 'rgba(190, 240, 255, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    const r = 18 + i * 14 + Math.sin(t * 2.4 + i * 2) * 3;
    ctx.beginPath();
    ctx.ellipse(mouth.x + 8, G.pool.surf + 6, r, r * 0.32, 0, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }
}

function drawSupports() {
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 9;
  [0.3, 0.62, 0.84].forEach((u) => {
    const p = axisPoint(u * G.L);
    const by = { x: p.x + Math.sin(G.ang + Math.PI / 2) * G.R, y: p.y - Math.cos(G.ang + Math.PI / 2) * G.R };
    ctx.beginPath();
    ctx.moveTo(by.x - 18, G.ground);
    ctx.lineTo(by.x, by.y);
    ctx.lineTo(by.x + 18, G.ground);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.moveTo(G.crank.x - 26, G.ground);
  ctx.lineTo(G.crank.x, G.crank.y + 14);
  ctx.lineTo(G.crank.x + 26, G.ground);
  ctx.stroke();
}

/* --- the screw barrel ----------------------------------------------------------------------- */

function drawScrew(t) {
  const crank = t * OMEGA;
  ctx.save();
  ctx.translate(G.A.x, G.A.y);
  ctx.rotate(G.ang);

  // solid glass barrel
  const glass = ctx.createLinearGradient(0, -G.R, 0, G.R);
  glass.addColorStop(0, 'rgba(185, 230, 246, 0.3)');
  glass.addColorStop(0.4, 'rgba(150, 210, 235, 0.14)');
  glass.addColorStop(1, 'rgba(90, 160, 190, 0.22)');
  ctx.fillStyle = glass;
  ctx.fillRect(0, -G.R, G.L, G.R * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.fillRect(10, -G.R * 0.72, G.L - 20, G.R * 0.2);
  ctx.fillStyle = 'rgba(16, 50, 70, 0.16)';
  ctx.fillRect(10, G.R * 0.45, G.L - 20, G.R * 0.3);
  ctx.strokeStyle = 'rgba(170, 225, 245, 0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -G.R);
  ctx.lineTo(G.L, -G.R);
  ctx.moveTo(0, G.R);
  ctx.lineTo(G.L, G.R);
  ctx.stroke();
  ctx.fillStyle = 'rgba(150, 210, 235, 0.3)';
  ctx.strokeStyle = 'rgba(190, 235, 250, 0.85)';
  ctx.lineWidth = 3;
  [0, G.L].forEach((x) => {
    ctx.beginPath();
    ctx.ellipse(x, 0, G.R * 0.26, G.R, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // blades behind the water
  strandPass(crank, false);
  // water pockets
  drawPockets(t);
  // blades in front of the water, with a bright top edge
  strandPass(crank, true);

  ctx.restore();
  drawCrank(crank);
  drawSpill(t);
}

function strandPass(crank, front) {
  const segs = [];
  let run = null;
  for (let s = 0; s <= 72; s++) {
    const a = (s / 72) * G.L;
    const phi = (a / G.pitch) * Math.PI * 2 - crank;
    const c = Math.cos(phi);
    const y = Math.sin(phi) * G.R * 0.94;
    const ok = front ? c >= 0 : c < 0;
    if (ok) {
      if (!run) run = [];
      run.push([a, y]);
    } else if (run) {
      segs.push(run);
      run = null;
    }
  }
  if (run) segs.push(run);
  ctx.lineCap = 'round';
  segs.forEach((pts) => {
    ctx.strokeStyle = front ? '#d8b25e' : 'rgba(122, 94, 38, 0.85)';
    ctx.lineWidth = front ? 17 : 14;
    ctx.beginPath();
    pts.forEach(([a, y], i) => {
      if (i === 0) ctx.moveTo(a, y);
      else ctx.lineTo(a, y);
    });
    ctx.stroke();
    if (front) {
      ctx.strokeStyle = '#f2d488';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  });
  ctx.lineCap = 'butt';
}

function drawPockets(t) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(4, -G.R, G.L - 8, G.R * 2);
  ctx.clip();
  const spacing = G.period / POCKETS;
  for (let i = 0; i < POCKETS; i++) {
    const raw = -60 + CLIMB * t - i * spacing;
    const a = ((raw % G.period) + G.period) % G.period;
    if (a > G.L) continue;
    const fade = Math.min(clamp(a / 50), clamp((G.L - a) / 50));
    if (fade <= 0.02) continue;
    const off = -G.R * 0.5 + Math.sin(t * 2 + i) * 3;
    ctx.globalAlpha = fade;
    ctx.drawImage(pocketSprite, a - 88, off - 52, 176, 104);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawCrank(crank) {
  const r = G.R * 0.85;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(109, 84, 36, 0.5)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(G.crank.x, G.crank.y, r, crank - 0.7, crank - 0.14);
  ctx.stroke();
  ctx.strokeStyle = '#6d5424';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(G.crank.x, G.crank.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#a97e35';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(G.crank.x, G.crank.y, r - 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#3a2c14';
  ctx.lineWidth = 6;
  for (let k = 0; k < 4; k++) {
    const a = crank + (k / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(G.crank.x, G.crank.y);
    ctx.lineTo(G.crank.x + Math.cos(a) * r, G.crank.y + Math.sin(a) * r);
    ctx.stroke();
    if (k === 0) {
      ctx.fillStyle = '#d8b25e';
      ctx.beginPath();
      ctx.arc(G.crank.x + Math.cos(a) * (r + 12), G.crank.y + Math.sin(a) * (r + 12), 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#241a0c';
  ctx.beginPath();
  ctx.arc(G.crank.x, G.crank.y, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(216, 178, 94, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(G.crank.x, G.crank.y);
  ctx.lineTo(G.A.x, G.A.y);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawSpill(t) {
  const firstSpill = (G.L + 60) / CLIMB;
  const a = clamp((t - firstSpill) / 0.5);
  if (a <= 0.01) return;
  const sx = G.B.x + Math.cos(G.ang) * G.R * 0.3;
  const sy = G.B.y + Math.sin(G.ang) * G.R * 0.3;
  const ex = G.channel.x0 + (G.channel.x1 - G.channel.x0) * 0.3;
  const ey = G.channel.y + G.channel.h * 0.55;
  const wig = Math.sin(t * 7) * STREAM_WIGGLE;
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(159, 232, 255, ${a * (0.5 + 0.15 * Math.sin(t * 9))})`;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(sx + 16 + wig, sy + (ey - sy) * 0.45, ex + wig * 0.5, ey);
  ctx.stroke();
  ctx.strokeStyle = `rgba(230, 250, 255, ${a * 0.5})`;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  const age = (t * 1.1) % 1;
  ctx.strokeStyle = `rgba(190, 240, 255, ${a * (1 - age) * 0.5})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(ex, ey + 4, 8 + age * 26, 3 + age * 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  const glug = (((CLIMB * t - (G.L + 60)) % G.period) + G.period) % G.period;
  if (glug < 70) {
    const gp = glug / 70;
    const gx = sx + (ex - sx) * gp;
    const gy = sy + (ey - sy) * gp + 130 * gp * gp * 0.4;
    ctx.fillStyle = `rgba(200, 242, 255, ${a * 0.95})`;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 7, 10 * (1 - gp * 0.4), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineCap = 'butt';
}

function drawChannel(t) {
  const c = G.channel;
  ctx.fillStyle = '#4a3418';
  ctx.beginPath();
  ctx.moveTo(c.x0 - 6, c.y - 5);
  ctx.lineTo(c.x1 + 10, c.y - 1);
  ctx.lineTo(c.x1 + 10, c.y + c.h + 9);
  ctx.lineTo(c.x0 - 6, c.y + c.h + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c1e0c';
  ctx.fillRect(c.x0 - 6, c.y + c.h - 1, c.x1 - c.x0 + 16, 6);
  ctx.fillStyle = '#12303c';
  ctx.fillRect(c.x0 - 2, c.y + 4, c.x1 - c.x0 + 8, c.h - 7);
  ctx.strokeStyle = 'rgba(159, 232, 255, 0.8)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([18, 14]);
  ctx.lineDashOffset = -t * 140;
  ctx.beginPath();
  ctx.moveTo(c.x0 + 4, c.y + c.h * 0.45);
  ctx.lineTo(c.x1, c.y + c.h * 0.45);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(234, 244, 251, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(c.x0, c.y + 4);
  ctx.lineTo(c.x1 + 6, c.y + 3);
  ctx.stroke();
  ctx.strokeStyle = '#33240f';
  ctx.lineWidth = 7;
  const legX = c.x0 + (c.x1 - c.x0) * 0.45;
  ctx.beginPath();
  ctx.moveTo(legX, c.y + c.h + 4);
  ctx.lineTo(legX - 10, G.ground);
  ctx.moveTo(legX + 26, c.y + c.h + 4);
  ctx.lineTo(legX + 34, G.ground);
  ctx.stroke();
}

function drawWheel(t) {
  const w = G.wheel;
  const ang = t * WHEEL_W;
  ctx.strokeStyle = '#33240f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(w.x - 32, G.ground);
  ctx.lineTo(w.x, w.y + 10);
  ctx.lineTo(w.x + 32, G.ground);
  ctx.stroke();
  const pourX = G.channel.x1 + 4;
  ctx.strokeStyle = 'rgba(159, 232, 255, 0.75)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pourX, G.channel.y + G.channel.h);
  ctx.quadraticCurveTo(pourX + 5, (G.channel.y + w.y - w.r) * 0.5, w.x + w.r * 0.72, w.y - w.r * 0.72);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#6d5424';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 6;
  for (let k = 0; k < 8; k++) {
    const a = ang + (k / 8) * Math.PI * 2;
    const px = w.x + Math.cos(a) * w.r;
    const py = w.y + Math.sin(a) * w.r;
    ctx.strokeStyle = '#4a3418';
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.fillStyle = '#8a6a2f';
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillRect(-18, -3.5, 36, 8);
    ctx.fillStyle = 'rgba(216, 178, 94, 0.5)';
    ctx.fillRect(-18, -3.5, 36, 2.5);
    ctx.restore();
  }
  ctx.fillStyle = '#241a0c';
  ctx.beginPath();
  ctx.arc(w.x, w.y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 3; k++) {
    const drip = ((t * 0.9) + k * 0.37) % 1;
    const da = ang + Math.PI * (0.5 + k * 0.3);
    ctx.fillStyle = `rgba(159, 232, 255, ${0.75 * (1 - drip * 0.6)})`;
    ctx.beginPath();
    ctx.arc(w.x + Math.cos(da) * w.r + drip * 6, w.y + Math.sin(da) * w.r + drip * drip * 120, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
