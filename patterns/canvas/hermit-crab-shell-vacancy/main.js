/**
 * Hermit-crab vacancy chain. Four crabs queue by size on a sandy stage beside five spiral
 * shells (the fresh, empty one on the left). Every pose is a pure function of the loop
 * clock: the queue holds, all crabs hop one shell up the line in the same beat, the ranks
 * settle with the smallest shell left empty, then the crabs walk back and the queue
 * re-forms.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.0;         // seconds for the whole chain to run and re-form
const SWAP_START = 2.6;   // loop time when the simultaneous hop begins
const HOP = 1.7;          // seconds a crab spends in the air
const HOP_STAGGER = 0.05; // seconds between crabs (they still read as one beat)
const WALK_START = 7.7;   // loop time when the crabs walk back to re-form the queue
const WALK = 1.0;         // seconds a crab's walk back takes
const WALK_STAGGER = 0.1;
const SHELL_RADII = [118, 106, 90, 76, 62]; // px at 720p: the new shell first, then descending
const SPACING = 1.25;     // centre gap between neighbouring shells, in shell radii
const CRABS = 4;
const HOP_HEIGHT = 84;    // px at 720p
const FLOOR = 0.83;       // sand line, as a share of the stage height
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const SPECK_COLS = ['rgba(122, 92, 54, 0.22)', 'rgba(122, 92, 54, 0.34)', 'rgba(255, 250, 238, 0.4)', 'rgba(255, 250, 238, 0.55)'];
const WHORLS = [[0, 0, 1], [0.4, -0.38, 0.64], [0.68, -0.68, 0.4], [0.88, -0.92, 0.22]];

let W = 1, H = 1, U = 1, floorY = 0;
let slots = [], standQ = [], standS = [], crabR = [], states = [];
let skyGrad, seaGrad, sandGrad, wetGrad, sunGrad;
const shellGrads = [], bodyGrads = [];
let speckles = [], pebbles = [], fragments = [], glints = [], puffs = [];

let seed = 11;
function rnd() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.6, Math.min(1.2, Math.min(W / 1280, H / 720)));
  floorY = Math.round(H * FLOOR);

  const radii = SHELL_RADII.map((r) => Math.max(9, r * U));
  const gaps = [];
  let span = radii[0] + radii[4];
  for (let i = 0; i < 4; i++) {
    gaps[i] = (radii[i] + radii[i + 1]) * SPACING + 14 * U;
    span += gaps[i];
  }
  let x = Math.max(6, (W - span) / 2) + radii[0];
  slots = [];
  for (let i = 0; i < 5; i++) {
    slots.push({ x, y: floorY - radii[i] * 0.55, r: radii[i] });
    if (i < 4) x += gaps[i];
  }
  crabR = [];
  standQ = [];
  standS = [];
  for (let i = 0; i < CRABS; i++) {
    crabR.push(Math.max(12, slots[i + 1].r * 0.55));
    standQ.push({ x: slots[i + 1].x - slots[i + 1].r * 0.72, y: floorY });
    standS.push({ x: Math.max(crabR[i] * 1.7 + 4, slots[i].x - slots[i].r * 1.35), y: floorY });
  }
  states = [];
  for (let i = 0; i < CRABS; i++) states.push({ x: 0, y: 0, mode: 0, tilt: 0, walk: 0, air: 0 });

  skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.43);
  skyGrad.addColorStop(0, '#f7f1e1');
  skyGrad.addColorStop(1, '#efdfba');
  seaGrad = ctx.createLinearGradient(0, H * 0.3, 0, H * 0.42);
  seaGrad.addColorStop(0, '#cde4d6');
  seaGrad.addColorStop(1, '#aacfc0');
  sandGrad = ctx.createLinearGradient(0, H * 0.42, 0, H);
  sandGrad.addColorStop(0, '#e8d6ab');
  sandGrad.addColorStop(1, '#dabd87');
  wetGrad = ctx.createLinearGradient(0, H * 0.42, 0, H * 0.55);
  wetGrad.addColorStop(0, 'rgba(178, 146, 98, 0.5)');
  wetGrad.addColorStop(1, 'rgba(178, 146, 98, 0)');
  sunGrad = ctx.createRadialGradient(W * 0.8, H * 0.13, 0, W * 0.8, H * 0.13, H * 0.34);
  sunGrad.addColorStop(0, 'rgba(255, 243, 210, 0.95)');
  sunGrad.addColorStop(1, 'rgba(255, 243, 210, 0)');
  shellGrads.length = 0;
  for (let i = 0; i < 5; i++) {
    const g = ctx.createLinearGradient(slots[i].x - slots[i].r, slots[i].y - slots[i].r, slots[i].x + slots[i].r, slots[i].y + slots[i].r);
    g.addColorStop(0, '#e7bd8a');
    g.addColorStop(1, '#a87e4c');
    shellGrads.push(g);
  }
  bodyGrads.length = 0;
  for (let i = 0; i < CRABS; i++) {
    const r = crabR[i];
    const g = ctx.createLinearGradient(-r, -r * 1.6, r, 0);
    g.addColorStop(0, '#d9562a');
    g.addColorStop(1, '#93300f');
    bodyGrads.push(g);
  }

  seed = 11;
  speckles = [];
  for (let i = 0; i < 230; i++) {
    speckles.push({ x: rnd() * W, y: H * (0.44 + rnd() * 0.54), r: (0.8 + rnd() * 1.8) * U, c: SPECK_COLS[i % 4] });
  }
  pebbles = [];
  for (let i = 0; i < 14; i++) {
    pebbles.push({ x: rnd() * W, y: H * (0.58 + rnd() * 0.36), r: (4 + rnd() * 7) * U, t: rnd() });
  }
  fragments = [];
  for (let i = 0; i < 9; i++) {
    fragments.push({ x: rnd() * W, y: H * (0.55 + rnd() * 0.38), rot: rnd() * TAU, r: (5 + rnd() * 7) * U });
  }
  glints = [];
  for (let i = 0; i < 26; i++) {
    glints.push({ x: rnd() * W, y: H * (0.43 + rnd() * 0.075), w: (10 + rnd() * 26) * U, p: rnd() * TAU });
  }
  puffs = [];
  for (let i = 0; i < CRABS; i++) {
    const tH = SWAP_START + i * HOP_STAGGER;
    puffs.push({ x: standQ[i].x, y: floorY, b: tH, k: i * 3 });
    puffs.push({ x: standS[i].x, y: floorY, b: tH + HOP, k: i * 3 + 1 });
    for (let s = 0; s < 3; s++) {
      puffs.push({
        x: standS[i].x + ((standQ[i].x - standS[i].x) * (s + 1)) / 4,
        y: floorY,
        b: WALK_START + i * WALK_STAGGER + 0.15 + s * 0.28,
        k: i * 3 + 2,
      });
    }
  }
}

function crabState(i, t) {
  const s = states[i];
  const tHop = SWAP_START + i * HOP_STAGGER;
  const tLand = tHop + HOP;
  const tWalk = WALK_START + i * WALK_STAGGER;
  const a = standQ[i];
  const b = standS[i];
  const bob = Math.abs(Math.sin(t * 2.6 + i * 1.7)) * 3 * U;
  if (t < tHop) {
    s.x = a.x;
    s.y = a.y - bob;
    s.mode = 0;
    s.tilt = 0;
    s.walk = 0;
    s.air = 0;
  } else if (t < tLand) {
    const k = (t - tHop) / HOP;
    s.air = Math.sin(Math.PI * k);
    s.x = a.x + (b.x - a.x) * k;
    s.y = a.y - s.air * HOP_HEIGHT * U;
    s.mode = 2;
    s.tilt = -0.3 * Math.cos(Math.PI * k);
    s.walk = 0;
  } else if (t < tWalk) {
    s.x = b.x;
    s.y = b.y - bob * 0.6;
    s.mode = 0;
    s.tilt = 0;
    s.walk = 0;
    s.air = 0;
  } else {
    const k = Math.min(1, (t - tWalk) / WALK);
    s.x = b.x + (a.x - b.x) * k;
    s.y = b.y - bob * 0.5;
    s.mode = 1;
    s.tilt = 0;
    s.walk = (t - tWalk) * 13;
    s.air = 0;
  }
}

function drawShell(i, t) {
  const s = slots[i];
  ctx.save();
  ctx.translate(s.x, s.y);
  for (let w = 0; w < 4; w++) {
    const ox = WHORLS[w][0] * s.r;
    const oy = WHORLS[w][1] * s.r;
    const wr = WHORLS[w][2] * s.r;
    ctx.beginPath();
    ctx.arc(ox, oy, wr, 0, TAU);
    ctx.fillStyle = shellGrads[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 74, 38, 0.72)';
    ctx.lineWidth = Math.max(1.5, s.r * 0.055);
    ctx.beginPath();
    ctx.arc(ox, oy, wr * 0.72, 2.2, 4.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox, oy, wr * 0.4, 2.6, 4.9);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(-s.r * 0.62, s.r * 0.18);
  ctx.rotate(-0.5);
  ctx.beginPath();
  ctx.ellipse(0, 0, s.r * 0.34, s.r * 0.25, 0, 0, TAU);
  ctx.fillStyle = '#4a3018';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, s.r, 0, TAU);
  ctx.strokeStyle = 'rgba(110, 74, 38, 0.6)';
  ctx.lineWidth = Math.max(1.5, s.r * 0.05);
  ctx.stroke();
  if (i === 0) {
    const ph = (t % 1.6) / 1.6;
    const a = ph < 0.4 ? Math.sin((ph / 0.4) * Math.PI) : 0;
    if (a > 0) {
      const gx = s.r * 0.4;
      const gy = -s.r * 1.02;
      const L = s.r * 0.42 * a;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.globalAlpha = a;
      ctx.lineWidth = Math.max(1.5, s.r * 0.07);
      ctx.beginPath();
      ctx.moveTo(gx - L, gy);
      ctx.lineTo(gx + L, gy);
      ctx.moveTo(gx, gy - L);
      ctx.lineTo(gx, gy + L);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

function drawPuff(p, t) {
  const age = t - p.b;
  if (age <= 0 || age > 0.6) return;
  const k = age / 0.6;
  const y = p.y - 4 * U;
  ctx.globalAlpha = 0.45 * (1 - k);
  ctx.strokeStyle = '#8a6a40';
  ctx.lineWidth = Math.max(1.5, 2.2 * U * (1 - k));
  ctx.beginPath();
  ctx.arc(p.x, y, (6 + 60 * k) * U, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#8a6a40';
  for (let j = 0; j < 5; j++) {
    const a = -2.9 + ((p.k * 7 + j * 13) % 10) * 0.28;
    const d = (8 + 52 * k) * U;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, Math.max(0.5, 2.4 * U * (1 - k)), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTag(t) {
  let a = 1;
  if (t >= SWAP_START) a = Math.max(0, 1 - (t - SWAP_START) / 0.3);
  if (a <= 0) return;
  const s0 = slots[0];
  const ax = s0.x + s0.r * 0.18;
  const ay = s0.y - s0.r * 0.98;
  const tx = s0.x + s0.r * 0.45;
  const ty = s0.y - s0.r * 0.42;
  const sway = Math.sin(t * 1.4) * 0.05;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = '#7c5836';
  ctx.lineWidth = Math.max(1.2, 1.8 * U);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.translate(tx, ty);
  ctx.rotate(0.16 + sway);
  const w = 92 * U;
  const h = 24 * U;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, 5 * U);
  else ctx.rect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = 'rgba(250, 244, 228, 0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(96, 66, 30, 0.55)';
  ctx.lineWidth = Math.max(1.2, 1.6 * U);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-w / 2 + 8 * U, 0, 2.6 * U, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#7c4a16';
  ctx.font = `600 ${Math.round(10.5 * U)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = `${Math.round(2 * U)}px`;
  ctx.fillText('NEW SHELL', 2 * U, 0.5 * U);
  ctx.letterSpacing = '0px';
  ctx.restore();
}

function drawHopArc(i, t) {
  const tHop = SWAP_START + i * HOP_STAGGER;
  const tLand = tHop + HOP;
  let a = 0;
  if (t >= tHop && t < tLand) a = Math.min(1, (t - tHop) / 0.22);
  else if (t >= tLand && t < tLand + 0.45) a = 1 - (t - tLand) / 0.45;
  if (a <= 0) return;
  const p0 = standQ[i];
  const p1 = standS[i];
  ctx.save();
  ctx.globalAlpha = 0.6 * a;
  ctx.strokeStyle = '#8a5a26';
  ctx.lineWidth = Math.max(1.5, 2.2 * U);
  ctx.lineCap = 'round';
  ctx.setLineDash([9 * U, 9 * U]);
  ctx.lineDashOffset = -((t % 2) * 55 * U);
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y - 6 * U);
  ctx.quadraticCurveTo((p0.x + p1.x) / 2, p0.y - 2 * HOP_HEIGHT * U, p1.x, p1.y - 6 * U);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawShadow(i) {
  const s = states[i];
  if (s.mode !== 2 || s.air <= 0.02) return;
  const r = crabR[i];
  const shrink = 1.35 - 0.5 * s.air;
  ctx.save();
  ctx.globalAlpha = 0.32 * (1 - 0.72 * s.air);
  ctx.fillStyle = '#5a3c1e';
  ctx.beginPath();
  ctx.ellipse(s.x, floorY + 2 * U, r * shrink, r * shrink * 0.26, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawPennant(t) {
  let a = 0;
  if (t >= 5.0 && t < 7.7) a = Math.min(1, (t - 5.0) / 0.5);
  else if (t >= 7.7 && t < 8.1) a = 1 - (t - 7.7) / 0.4;
  if (a <= 0) return;
  const s4 = slots[4];
  const bx = s4.x + s4.r * 1.15;
  const top = floorY - 78 * U;
  const flut = Math.sin(t * 6) * 4 * U;
  ctx.strokeStyle = '#7c5836';
  ctx.lineWidth = Math.max(2, 3 * U);
  ctx.beginPath();
  ctx.moveTo(bx, floorY);
  ctx.lineTo(bx, top);
  ctx.stroke();
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.moveTo(bx, top);
  ctx.lineTo(bx - 44 * U + flut, top + 12 * U);
  ctx.lineTo(bx, top + 24 * U);
  ctx.closePath();
  ctx.fillStyle = '#d94f30';
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawCrab(i, t) {
  const s = states[i];
  const r = crabR[i];
  const ink = '#5d1d0a';
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.tilt);
  ctx.scale(-1, 1); // face left, toward the new shell
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // legs
  ctx.strokeStyle = '#a83512';
  ctx.lineWidth = Math.max(2, r * 0.15);
  for (let side = -1; side <= 1; side += 2) {
    for (let leg = 0; leg < 3; leg++) {
      const hx = side * r * 0.5;
      const hy = -r * 0.5;
      let fx, fy;
      if (s.mode === 2) {
        const fl = Math.sin(t * 15 + leg * 2.3 + (side > 0 ? 0 : 2.1)) * r * 0.07;
        fx = -r * (0.5 + leg * 0.3) + side * r * 0.05 + fl;
        fy = -r * 0.1 + leg * r * 0.2;
      } else if (s.mode === 1) {
        const ph = s.walk + leg * 2.1 + (side > 0 ? Math.PI : 0);
        fx = side * (r * 0.95 + leg * r * 0.3) + Math.sin(ph) * r * 0.24;
        fy = -Math.max(0, Math.cos(ph)) * r * 0.16;
      } else {
        fx = side * (r * 1.05 + leg * r * 0.3);
        fy = 0;
      }
      const kx = (hx + fx) / 2;
      const ky = (hy + fy) / 2 - r * 0.34;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(kx, ky);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }
  }

  // claws
  const raise = s.mode === 0 ? Math.pow(Math.max(0, Math.sin(t * 0.9 + i * 2.3)), 3) : 0;
  const clawY = s.mode === 2 ? -r * 0.65 : -r * 0.8 - raise * r * 0.55;
  const clawX = s.mode === 2 ? r * 0.95 : r * 1.2;
  ctx.strokeStyle = '#a83512';
  ctx.lineWidth = Math.max(2.5, r * 0.18);
  ctx.beginPath();
  ctx.moveTo(r * 0.6, -r * 0.7);
  ctx.quadraticCurveTo(r * 0.95, -r * 0.85, clawX, clawY + r * 0.1);
  ctx.stroke();
  ctx.save();
  ctx.translate(clawX, clawY);
  ctx.rotate(-0.5 - raise * 0.4);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.34, r * 0.2, 0, 0, TAU);
  ctx.fillStyle = '#e8a13b';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(r * 0.12, -r * 0.19);
  ctx.lineTo(r * 0.3, r * 0.16);
  ctx.stroke();
  ctx.restore();

  // body
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.72, r, r * 0.68, 0, 0, TAU);
  ctx.fillStyle = bodyGrads[i];
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 214, 170, 0.4)';
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath();
  ctx.arc(-r * 0.1, -r * 0.85, r * 0.55, -2.6, -0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-r * 0.1, -r * 0.8, r * 0.3, -2.9, -0.4);
  ctx.stroke();

  // eye stalks
  const sway = Math.sin(t * 3 + i * 1.3) * r * 0.05;
  ctx.strokeStyle = '#e8c9a0';
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  for (let side = -1; side <= 1; side += 2) {
    ctx.beginPath();
    ctx.moveTo(side * r * 0.28, -r * 1.22);
    ctx.quadraticCurveTo(side * r * 0.4 + sway, -r * 1.5, side * r * 0.4 + sway * 1.6, -r * 1.72);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(side * r * 0.4 + sway * 1.6, -r * 1.78, r * 0.15, 0, TAU);
    ctx.fillStyle = '#2b1408';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(side * r * 0.36 + sway * 1.6, -r * 1.82, r * 0.05, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  ctx.restore();
}

function movedCount(t) {
  let n = 0;
  for (let i = 0; i < CRABS; i++) {
    if (t >= SWAP_START + i * HOP_STAGGER + HOP) n++;
  }
  return n;
}

let chipCache = '';
function updateChip(t) {
  let s;
  if (t < SWAP_START) s = 'RANKED 4 OF 4 · AWAITING THE SWAP';
  else if (t < SWAP_START + HOP_STAGGER * 3 + HOP) s = 'SWAP UNDERWAY · MOVED ' + movedCount(t) + ' OF 4';
  else if (t < WALK_START) s = 'RANKS SETTLED · VACANCY AT SHELL 5';
  else s = 'TIDE TURNING · THE QUEUE RE-FORMS';
  if (s !== chipCache) {
    chip.textContent = s;
    chipCache = s;
  }
}

function render(now) {
  const t = now % LOOP;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H * 0.45);
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, W, H * 0.45);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, H * 0.3, W, H * 0.13);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2 * U;
  for (let s = 0; s < 2; s++) {
    ctx.beginPath();
    const yb = H * (0.335 + s * 0.04);
    for (let px = 0; px <= W + 26; px += 26) {
      const yy = yb + Math.sin(px * 0.012 + t * (0.7 + s * 0.35) + s * 2.1) * 2.5 * U;
      if (px === 0) ctx.moveTo(px, yy);
      else ctx.lineTo(px, yy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = sandGrad;
  ctx.fillRect(0, H * 0.42, W, H * 0.58);
  ctx.fillStyle = wetGrad;
  ctx.fillRect(0, H * 0.42, W, H * 0.13);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillRect(0, H * 0.42 - 1.5 * U, W, 2.2 * U);
  ctx.fillStyle = '#fffdf4';
  for (let i = 0; i < glints.length; i++) {
    const g = glints[i];
    ctx.globalAlpha = 0.12 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.8 + g.p));
    ctx.fillRect(g.x, g.y, g.w, 1.8 * U);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < speckles.length; i++) {
    const sp = speckles[i];
    ctx.fillStyle = sp.c;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.r, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < pebbles.length; i++) {
    const p = pebbles[i];
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.62, 0, 0, TAU);
    ctx.fillStyle = p.t > 0.5 ? '#c4a678' : '#b19264';
    ctx.fill();
    ctx.strokeStyle = 'rgba(122, 92, 54, 0.4)';
    ctx.lineWidth = 1.2 * U;
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.8)';
  ctx.lineWidth = 2.4 * U;
  for (let i = 0; i < fragments.length; i++) {
    const f = fragments[i];
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, f.rot, f.rot + 1.9);
    ctx.stroke();
  }
  drawPennant(t);
  for (let i = 0; i < 5; i++) drawShell(i, t);
  drawTag(t);
  for (let i = 0; i < CRABS; i++) crabState(i, t);
  for (let i = 0; i < CRABS; i++) drawHopArc(i, t);
  for (let i = 0; i < CRABS; i++) drawShadow(i);
  for (let i = 0; i < puffs.length; i++) drawPuff(puffs[i], t);
  for (let i = CRABS - 1; i >= 0; i--) drawCrab(i, t);
  updateChip(t);
}

layout();
new ResizeObserver(layout).observe(hero);

let t0 = -1;
function frame(now) {
  if (t0 < 0) t0 = now;
  render((now - t0) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
