/**
 * Sea otter cracking an urchin on a chest anvil.
 *
 * One cycle: the otter surfaces from the kelp bed with an urchin in her paws, sets a
 * granite rock on her chest, raises the urchin and slams it down (shards and droplets
 * burst on impact), then floats back eating the cracked halves while the fragments drift
 * off, and dips for the next urchin. Pose, tilt, water line and every particle are a pure
 * function of the loop clock; the chip text is derived from the same stage values that
 * draw the picture.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RAISE_AT = 1.75;    // seconds when the strike sequence begins
const IMPACT_AT = 2.18;   // seconds when the urchin hits the anvil
const MEAL_AT = 3.1;      // seconds when the meal pose starts
const RESET_AT = 4.75;    // seconds when the shells drift off and she dips again
const LOOP = 5.9;         // seconds of one full cycle
const URCHIN_R = 40;      // urchin radius, scaled px
const GRAV = 420;         // px/s^2 on shards and droplets
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const detailEl = document.querySelector('[data-detail]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0, H = 0, u = 1, ox = 0, oby = 0, yW = 0, BL = 0, BH = 0;
let rockCx = 0, rockCy = 0, rockTopY = 0;
let skyGrad = null, waterGrad = null, sunGrad = null, vignGrad = null;
let kelp = [], plankton = [], shards = [], drops = [], crumbs = [], bubbles = [], rings = [];
let t0 = null, prevNow = 0, prevT = -1, jetClock = 0, crumbClock = 0, ringClock = 0.6, seedR = 41;
let lastStage = '', lastDetail = '';

const rnd = () => {
  seedR = (seedR * 16807) % 2147483647;
  return seedR / 2147483647;
};
const lerp = (a, b, s) => a + (b - a) * s;
const smooth = (s) => (s <= 0 ? 0 : s >= 1 ? 1 : s * s * (3 - 2 * s));
const clamp01 = (s) => Math.max(0, Math.min(1, s));

function layout() {
  W = Math.max(360, hero.clientWidth);
  H = Math.max(280, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.6, Math.min(1.2, Math.min(W / 1280, H / 720)));
  ox = W * 0.63;
  oby = H * 0.375;
  yW = H * 0.34;
  BL = H * 0.64;
  BH = H * 0.187;
  rockCx = -10 * u;
  rockCy = -(BH * 0.5) - 42 * u;
  rockTopY = rockCy - 42 * u;
  skyGrad = ctx.createLinearGradient(0, 0, 0, yW + 8);
  skyGrad.addColorStop(0, '#dcebef');
  skyGrad.addColorStop(1, '#f4e9d2');
  waterGrad = ctx.createLinearGradient(0, yW, 0, H);
  waterGrad.addColorStop(0, '#2c6b74');
  waterGrad.addColorStop(1, '#0c313c');
  sunGrad = ctx.createRadialGradient(W * 0.84, H * 0.1, 8, W * 0.84, H * 0.1, H * 0.3);
  sunGrad.addColorStop(0, 'rgba(255, 246, 218, 0.55)');
  sunGrad.addColorStop(1, 'rgba(255, 246, 218, 0)');
  vignGrad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.44, W / 2, H / 2, Math.max(W, H) * 0.78);
  vignGrad.addColorStop(0, 'rgba(6, 20, 26, 0)');
  vignGrad.addColorStop(1, 'rgba(6, 20, 26, 0.4)');
  kelp = [];
  const bxs = [0.06, 0.16, 0.3, 0.52, 0.7, 0.86, 0.95];
  const lens = [0.5, 0.44, 0.58, 0.42, 0.55, 0.47, 0.6];
  for (let i = 0; i < 7; i++) {
    kelp.push({ bx: W * bxs[i], len: H * lens[i], ph: i * 1.7, front: i === 1 || i === 5 });
  }
  plankton = [];
  for (let i = 0; i < 26; i++) plankton.push({ x: rnd() * W, y: yW + rnd() * (H - yW), r: 0.8 + rnd() * 1.4, sp: 0.4 + rnd() * 0.8, ph: rnd() * TAU });
  shards = [];
  for (let i = 0; i < 30; i++) shards.push({ x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, life: 0, kind: 0, size: 0 });
  drops = [];
  for (let i = 0; i < 12; i++) drops.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  crumbs = [];
  for (let i = 0; i < 6; i++) crumbs.push({ x: 0, y: 0, vy: 0, life: 0 });
  bubbles = [];
  for (let i = 0; i < 26; i++) bubbles.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, r: 0, ph: 0 });
  rings = [];
  for (let i = 0; i < 3; i++) rings.push({ x: 0, y: 0, age: -1 });
}

function spawnShard(x, y) {
  for (let i = 0; i < shards.length; i++) {
    const s = shards[i];
    if (s.life <= 0) {
      s.x = x; s.y = y;
      s.vx = (rnd() - 0.5) * 320;
      s.vy = -(150 + rnd() * 130);
      s.rot = rnd() * TAU;
      s.vr = (rnd() - 0.5) * 14;
      s.life = 1;
      s.kind = i % 3;
      s.size = (3 + rnd() * 6) * u;
      return;
    }
  }
}

function spawnDrop(x, y) {
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    if (d.life <= 0) {
      d.x = x; d.y = y;
      d.vx = (rnd() - 0.5) * 240;
      d.vy = -(160 + rnd() * 120);
      d.life = 1;
      return;
    }
  }
}

function burst(x, y) {
  for (let i = 0; i < 14; i++) spawnShard(x, y);
  for (let i = 0; i < 8; i++) spawnDrop(x, y);
}

function drawUrchin(x, y, r, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#16101f';
  ctx.lineWidth = 3.2 * u;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU + spin * 0.07;
    const r0 = r * 0.52;
    const r1 = r * (0.92 + 0.18 * Math.sin(i * 3.7));
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.quadraticCurveTo(Math.cos(a + 0.1) * r * 0.75, Math.sin(a + 0.1) * r * 0.75, Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, TAU);
  ctx.fillStyle = '#1e1528';
  ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.5, 0, Math.PI);
  ctx.fillStyle = '#b3503c';
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawHalf(x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // dark spiny dome
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, TAU);
  ctx.closePath();
  ctx.fillStyle = '#241b2e';
  ctx.fill();
  ctx.strokeStyle = '#120c18';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.strokeStyle = '#16101f';
  ctx.lineWidth = 2.6 * u;
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + ((i + 0.5) / 5) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
    ctx.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1);
    ctx.stroke();
  }
  // wide pale cut face, seen from above
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.94, r * 0.52, 0, 0, TAU);
  ctx.fillStyle = '#f2e4c4';
  ctx.fill();
  ctx.strokeStyle = '#d9c49a';
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();
  // red gonad mass, off centre
  ctx.beginPath();
  ctx.ellipse(-r * 0.2, -r * 0.06, r * 0.32, r * 0.24, -0.25, 0, TAU);
  ctx.fillStyle = '#c65f4a';
  ctx.fill();
  ctx.restore();
}

function drawRock() {
  const w = 128 * u;
  const h = 84 * u;
  ctx.save();
  ctx.translate(rockCx, rockCy);
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 20 * u);
  ctx.fillStyle = '#8d8a82';
  ctx.fill();
  ctx.strokeStyle = '#5d5a55';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, -h * 0.42);
  ctx.lineTo(w * 0.1, -h * 0.1);
  ctx.lineTo(-w * 0.05, h * 0.3);
  ctx.strokeStyle = '#a3a099';
  ctx.lineWidth = 7 * u;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.18, -h * 0.36);
  ctx.lineTo(w * 0.4, h * 0.05);
  ctx.strokeStyle = '#6f6c66';
  ctx.lineWidth = 5 * u;
  ctx.stroke();
  ctx.restore();
}

function drawOtter(tilt, dy, paw, leftPaw, urchinLocal, halvesAlpha, drift, piece, mealQ) {
  ctx.save();
  ctx.translate(ox, oby + dy);
  ctx.rotate(tilt);
  // hind flippers and tail
  ctx.save();
  ctx.translate(BL * 0.42, BH * 0.3);
  ctx.rotate(0.5);
  ctx.beginPath();
  ctx.ellipse(0, 0, 34 * u, 16 * u, 0, 0, TAU);
  ctx.fillStyle = '#3a2a1c';
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(BL * 0.38, BH * 0.44);
  ctx.rotate(0.85);
  ctx.beginPath();
  ctx.ellipse(0, 0, 30 * u, 14 * u, 0, 0, TAU);
  ctx.fillStyle = '#33241a';
  ctx.fill();
  ctx.restore();
  // body
  ctx.beginPath();
  ctx.ellipse(0, 0, BL / 2, BH / 2, 0, 0, TAU);
  ctx.fillStyle = '#4a3527';
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 20, 12, 0.55)';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();
  // lighter up-facing belly
  ctx.beginPath();
  ctx.ellipse(0, -BH * 0.18, BL * 0.36, BH * 0.34, 0, 0, TAU);
  ctx.fillStyle = 'rgba(122, 92, 64, 0.9)';
  ctx.fill();
  // ear
  ctx.beginPath();
  ctx.arc(-BL * 0.36, -BH * 0.52, 9 * u, 0, TAU);
  ctx.fillStyle = '#3a2a1c';
  ctx.fill();
  // head
  ctx.beginPath();
  ctx.arc(-BL * 0.415, -BH * 0.16, H * 0.07, 0, TAU);
  ctx.fillStyle = '#4a3527';
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 20, 12, 0.55)';
  ctx.stroke();
  // muzzle
  ctx.save();
  ctx.translate(-BL * 0.52, -BH * 0.3);
  ctx.rotate(-0.3);
  ctx.beginPath();
  ctx.ellipse(0, 0, 30 * u, 22 * u, 0, 0, TAU);
  ctx.fillStyle = '#e8d7bd';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(-BL * 0.545, -BH * 0.33, 6 * u, 0, TAU);
  ctx.fillStyle = '#241811';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-BL * 0.455, -BH * 0.34, 5.5 * u, 0, TAU);
  ctx.fillStyle = '#1c1208';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-BL * 0.455 + 2 * u, -BH * 0.34 - 2 * u, 1.8 * u, 0, TAU);
  ctx.fillStyle = 'rgba(240, 240, 240, 0.85)';
  ctx.fill();
  // whiskers
  ctx.strokeStyle = 'rgba(240, 230, 215, 0.7)';
  ctx.lineWidth = 1.5 * u;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-BL * 0.52, -BH * 0.26 + i * 5 * u);
    ctx.quadraticCurveTo(-BL * 0.58, -BH * 0.2 + i * 7 * u, -BL * 0.63, -BH * 0.12 + i * 8 * u);
    ctx.stroke();
  }
  // rock anvil on the chest
  drawRock();
  // cracked halves on the rock, drifting off late in the cycle
  if (halvesAlpha > 0.01) {
    ctx.globalAlpha = halvesAlpha;
    drawHalf(-30 * u + drift * 150 * u, rockTopY - 2 * u + drift * 95 * u, 34 * u, -0.12);
    drawHalf(16 * u + drift * 190 * u, rockTopY + 2 * u + drift * 120 * u, 30 * u, 0.1);
    ctx.globalAlpha = 1;
  }
  // urchin (whole, in her paws or on the rock)
  if (urchinLocal) drawUrchin(urchinLocal[0], urchinLocal[1], URCHIN_R * u, t0 === null ? 0 : (performance.now() - t0) / 1000);
  // left arm
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a3527';
  ctx.lineWidth = 15 * u;
  ctx.beginPath();
  ctx.moveTo(-BL * 0.16, -BH * 0.4);
  ctx.quadraticCurveTo((-BL * 0.16 + leftPaw[0]) / 2 - 10 * u, (-BH * 0.4 + leftPaw[1]) / 2 + 18 * u, leftPaw[0], leftPaw[1]);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(leftPaw[0], leftPaw[1], 12 * u, 0, TAU);
  ctx.fillStyle = '#33241a';
  ctx.fill();
  // right arm with paw
  const sx = BL * 0.1;
  const sy = -BH * 0.42;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo((sx + paw[0]) / 2 + 22 * u, (sy + paw[1]) / 2 + 28 * u, paw[0], paw[1]);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(paw[0], paw[1], 12 * u, 0, TAU);
  ctx.fillStyle = '#33241a';
  ctx.fill();
  if (piece) {
    ctx.save();
    ctx.translate(paw[0], paw[1] - 14 * u - (mealQ < 1 ? 0 : Math.sin((t0 === null ? 0 : (performance.now() - t0) / 1000) * 9) * 3 * u));
    ctx.beginPath();
    ctx.moveTo(-8 * u, -6 * u);
    ctx.lineTo(9 * u, -2 * u);
    ctx.lineTo(-2 * u, 8 * u);
    ctx.closePath();
    ctx.fillStyle = '#f2e4c4';
    ctx.fill();
    ctx.strokeStyle = '#c65f4a';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawKelp(t, frond, alpha) {
  const k = frond;
  const baseX = k.bx;
  const midX = baseX + Math.sin(t * 0.9 + k.ph) * 30 * u;
  const tipX = baseX + Math.sin(t * 0.7 + k.ph * 1.3) * 46 * u;
  const tipY = H - k.len;
  const widths = [12, 7, 3];
  const cols = ['#55611f', '#6d7a2f', '#828f3a'];
  ctx.globalAlpha = alpha;
  for (let pass = 0; pass < 3; pass++) {
    ctx.strokeStyle = cols[pass];
    ctx.lineWidth = widths[pass] * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, H + 8);
    ctx.quadraticCurveTo(midX, H - k.len * 0.55, tipX, tipY);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(130, 143, 58, 0.8)';
  ctx.lineWidth = 2.4 * u;
  for (let i = 0; i < 6; i++) {
    const s = 0.3 + i * 0.12;
    const p = quad(baseX, H + 8, midX, H - k.len * 0.55, tipX, tipY, s);
    const sgn = i % 2 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + sgn * 16 * u, p.y - 10 * u);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const q1 = { x: 0, y: 0 };
function quad(ax, ay, bx, by, cx, cy, s) {
  const m = 1 - s;
  q1.x = m * m * ax + 2 * m * s * bx + s * s * cx;
  q1.y = m * m * ay + 2 * m * s * by + s * s * cy;
  return q1;
}

function render(now) {
  const dt = Math.max(0.001, Math.min(0.1, (now - prevNow) / 1000 || 0.016));
  prevNow = now;
  const t = t0 === null ? 0 : ((now - t0) / 1000) % LOOP;
  const tiltC = Math.cos(0), tiltS = Math.sin(0);

  // stage
  let mode = 0, tilt = 0, dy = 0, halvesAlpha = 0, drift = 0, piece = false, mealQ = 1;
  let paw = [34 * u, -84 * u];
  let leftPaw = [-58 * u, -80 * u];
  let urchinLocal = [-20 * u, -(BH * 0.5) - URCHIN_R * u * 0.55];
  const chest = [-20 * u, -(BH * 0.5) - URCHIN_R * u * 0.55];
  if (t < RAISE_AT) {
    mode = 0;
    const s2 = smooth(t / RAISE_AT);
    tilt = 0.2 * (1 - s2);
    dy = H * 0.053 * (1 - s2);
    leftPaw = [-58 * u, -80 * u];
  } else if (t < MEAL_AT) {
    mode = 1;
    tilt = 0.05 * (1 - Math.min(1, (t - RAISE_AT) / 0.3));
    leftPaw = [-44 * u, rockTopY - 6 * u];
    const raised = [86 * u, -160 * u];
    const rockEdge = [-2 * u, rockTopY + 2 * u];
    const beside = [52 * u, rockTopY + 4 * u];
    const above = [80 * u, -204 * u];
    const onRock = [-10 * u, rockTopY - URCHIN_R * u];
    if (t < IMPACT_AT) {
      halvesAlpha = 0;
      if (t < 2.0) {
        const q = smooth((t - RAISE_AT) / 0.25);
        paw = [lerp(34 * u, raised[0], q), lerp(-84 * u, raised[1], q)];
        urchinLocal = [lerp(chest[0], above[0], q), lerp(chest[1], above[1], q)];
      } else {
        const q = clamp01((t - 2.0) / (IMPACT_AT - 2.0));
        const q2 = q * q;
        paw = [lerp(raised[0], rockEdge[0], q2), lerp(raised[1], rockEdge[1], q2)];
        urchinLocal = [lerp(above[0], onRock[0], q2), lerp(above[1], onRock[1], q2)];
      }
    } else {
      halvesAlpha = 1;
      urchinLocal = null;
      paw = beside;
    }
  } else if (t < RESET_AT) {
    mode = 2;
    halvesAlpha = 1;
    urchinLocal = null;
    leftPaw = [-44 * u, rockTopY - 6 * u];
    const mouth = [-206 * u, -30 * u];
    const beside = [52 * u, rockTopY + 4 * u];
    mealQ = clamp01((t - MEAL_AT) / 0.28);
    const q = smooth(mealQ);
    paw = [lerp(beside[0], mouth[0], q), lerp(beside[1], mouth[1], q)];
    piece = mealQ > 0.5;
  } else {
    mode = 3;
    const q = (t - RESET_AT) / (LOOP - RESET_AT);
    drift = q;
    halvesAlpha = Math.max(0, 1 - q * 1.4);
    urchinLocal = null;
    piece = false;
    const mouth = [-206 * u, -30 * u];
    const q1s = smooth(clamp01(q / 0.3));
    paw = [lerp(mouth[0], 34 * u, q1s), lerp(mouth[1], -84 * u, q1s)];
    leftPaw = [-44 * u, rockTopY - 6 * u];
    tilt = 0.2 * smooth((q - 0.5) / 0.5);
    dy = H * 0.053 * smooth((q - 0.5) / 0.5);
    const nq = clamp01((q - 0.55) / 0.45);
    if (nq > 0) {
      urchinLocal = [lerp(40 * u, chest[0], smooth(nq)), lerp(H * 0.1, chest[1], smooth(nq))];
    }
  }

  // impact burst, once per cycle
  if (t0 !== null && t >= IMPACT_AT && prevT >= 0 && prevT < IMPACT_AT) {
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    const wx = ox + rockCx * c - rockTopY * s;
    const wy = oby + dy + rockCx * s + rockTopY * c;
    burst(wx, wy);
  }
  prevT = t;

  // sky, sun, gulls
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, yW + 8);
  ctx.fillStyle = sunGrad;
  ctx.fillRect(W * 0.6, 0, W * 0.4, H * 0.32);
  ctx.strokeStyle = 'rgba(70, 90, 96, 0.7)';
  ctx.lineWidth = 2 * u;
  ctx.lineCap = 'round';
  const gull = (x, y, s) => {
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.7, x, y);
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.7, x + s, y);
    ctx.stroke();
  };
  gull(W * 0.2, H * 0.1, 11 * u);
  gull(W * 0.26, H * 0.14, 8 * u);
  // water
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, yW, W, H - yW);
  // light shafts below the surface
  ctx.fillStyle = 'rgba(214, 240, 240, 0.05)';
  for (let i = 0; i < 3; i++) {
    const x = W * (0.24 + i * 0.22);
    const w = W * 0.05;
    ctx.beginPath();
    ctx.moveTo(x - w, yW);
    ctx.lineTo(x + w, yW);
    ctx.lineTo(x + w * 2.4, H);
    ctx.lineTo(x - w * 2.4, H);
    ctx.closePath();
    ctx.fill();
  }
  // plankton
  ctx.fillStyle = 'rgba(200, 228, 232, 0.28)';
  for (let i = 0; i < plankton.length; i++) {
    const p = plankton[i];
    p.y -= p.sp * 6 * dt;
    p.x += Math.sin(t * 0.4 + p.ph) * 5 * dt;
    if (p.y < yW) p.y = H;
    if (p.x < -4) p.x = W + 4;
    else if (p.x > W + 4) p.x = -4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, TAU);
    ctx.fill();
  }
  // kelp behind
  for (let i = 0; i < kelp.length; i++) if (!kelp[i].front) drawKelp(t, kelp[i], 1);
  // the otter
  drawOtter(tilt, dy, paw, leftPaw, urchinLocal, halvesAlpha, drift, piece, mealQ);
  // shards and droplets
  for (let i = 0; i < shards.length; i++) {
    const s = shards[i];
    if (s.life <= 0) continue;
    s.life -= dt / 0.85;
    if (s.life <= 0) continue;
    s.vy += GRAV * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.vr * dt;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.globalAlpha = Math.min(1, s.life * 2.2);
    if (s.kind === 0) {
      ctx.beginPath();
      ctx.moveTo(-s.size, -s.size * 0.5);
      ctx.lineTo(s.size, -s.size * 0.3);
      ctx.lineTo(-s.size * 0.2, s.size * 0.7);
      ctx.closePath();
      ctx.fillStyle = '#241b2e';
      ctx.fill();
      ctx.strokeStyle = '#c65f4a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (s.kind === 1) {
      ctx.strokeStyle = '#14101c';
      ctx.lineWidth = 2.6 * u;
      ctx.beginPath();
      ctx.moveTo(-s.size, 0);
      ctx.lineTo(s.size, s.size * 0.4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, s.size * 0.4, 0, TAU);
      ctx.fillStyle = '#2a2136';
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(240, 250, 252, 0.85)';
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    if (d.life <= 0) continue;
    d.life -= dt / 0.55;
    if (d.life <= 0) continue;
    d.vy += GRAV * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    ctx.globalAlpha = Math.min(1, d.life * 1.8);
    ctx.beginPath();
    ctx.arc(d.x, d.y, 2.4 * u, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // impact flash
  const ft = t - IMPACT_AT;
  if (t0 !== null && ft >= 0 && ft < 0.35) {
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    const wx = ox + rockCx * c - rockTopY * s;
    const wy = oby + dy + rockCx * s + rockTopY * c;
    const p = ft / 0.35;
    ctx.globalAlpha = 0.16 * (1 - p);
    ctx.fillStyle = '#fff8ea';
    ctx.beginPath();
    ctx.arc(wx, wy, 40 * u, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.45 * (1 - p);
    ctx.strokeStyle = '#fff8ea';
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.arc(wx, wy, (14 + p * 190) * u, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // kelp in front
  for (let i = 0; i < kelp.length; i++) if (kelp[i].front) drawKelp(t, kelp[i], 0.95);
  // underwater tint over everything below the surface
  ctx.fillStyle = 'rgba(22, 70, 80, 0.28)';
  ctx.fillRect(0, yW, W, H - yW);
  // surface line, drawn twice for a soft edge
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? 'rgba(240, 250, 250, 0.28)' : 'rgba(240, 250, 250, 0.55)';
    ctx.lineWidth = (pass === 0 ? 4 : 2.2) * u;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 32) {
      const y = yW + Math.sin(x * 0.018 + t * 1.1) * 2.5 * u + (pass === 0 ? 2 : 0);
      if (x === -10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // rings at the waterline
  ringClock -= dt;
  if (ringClock <= 0) {
    for (let i = 0; i < rings.length; i++) {
      if (rings[i].age < 0) {
        rings[i].x = ox + (rnd() - 0.5) * 320 * u;
        rings[i].y = yW + 6;
        rings[i].age = 0;
        break;
      }
    }
    ringClock = 1.8;
  }
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    if (r.age < 0) continue;
    r.age += dt;
    const p = r.age / 1.7;
    if (p >= 1) {
      r.age = -1;
      continue;
    }
    ctx.strokeStyle = 'rgba(240, 250, 252, ' + (1 - p) * 0.3 + ')';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, (10 + p * 90) * u, (3 + p * 20) * u, 0, 0, TAU);
    ctx.stroke();
  }
  // bubbles from the flippers while she moves
  jetClock -= dt;
  if (jetClock <= 0 && (mode === 0 || (mode === 3 && urchinLocal))) {
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    const lx = BL * 0.44;
    const ly = BH * 0.34;
    const wx = ox + lx * c - ly * s;
    const wy = oby + dy + lx * s + ly * c;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < bubbles.length; j++) {
        const b = bubbles[j];
        if (b.life <= 0) {
          b.x = wx + (rnd() - 0.5) * 30 * u;
          b.y = wy;
          b.vx = (rnd() - 0.5) * 16;
          b.vy = -(50 + rnd() * 40);
          b.r = (1.6 + rnd() * 3) * u;
          b.ph = rnd() * TAU;
          b.life = 1;
          break;
        }
      }
    }
    jetClock = 0.08;
  }
  ctx.strokeStyle = 'rgba(224, 242, 248, 0.9)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    if (b.life <= 0) continue;
    b.life -= dt / 1.6;
    if (b.life <= 0) continue;
    b.y += b.vy * dt;
    b.x += (b.vx + Math.sin(t * 7 + b.ph) * 14) * dt;
    if (b.y < yW) b.life = 0;
    ctx.globalAlpha = Math.min(1, b.life) * 0.8;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // crumbs from the meal
  crumbClock -= dt;
  if (crumbClock <= 0 && mode === 2 && mealQ >= 1) {
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    const lx = -206 * u;
    const ly = -34 * u;
    const wx = ox + lx * c - ly * s;
    const wy = oby + dy + lx * s + ly * c;
    for (let j = 0; j < crumbs.length; j++) {
      const cr = crumbs[j];
      if (cr.life <= 0) {
        cr.x = wx + (rnd() - 0.5) * 14 * u;
        cr.y = wy;
        cr.vy = 60 + rnd() * 30;
        cr.life = 1;
        break;
      }
    }
    crumbClock = 0.45;
  }
  ctx.fillStyle = '#e8d7bd';
  for (let i = 0; i < crumbs.length; i++) {
    const cr = crumbs[i];
    if (cr.life <= 0) continue;
    cr.life -= dt / 0.8;
    if (cr.life <= 0) continue;
    cr.y += cr.vy * dt;
    if (cr.y > yW + 6) cr.life = 0;
    ctx.globalAlpha = Math.min(1, cr.life) * 0.85;
    ctx.beginPath();
    ctx.arc(cr.x, cr.y, 2.2 * u, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // vignette
  ctx.fillStyle = vignGrad;
  ctx.fillRect(0, 0, W, H);

  // chip text, derived from the same stage values
  let stage = 'BACK FROM THE DIVE';
  let detail = 'urchin: whole';
  if (mode === 1) {
    stage = 'THE STRIKE';
    detail = t < IMPACT_AT ? 'urchin: whole' : 'urchin: cracked';
  } else if (mode === 2) {
    stage = 'FLOATING MEAL';
    detail = 'urchin: half eaten';
  } else if (mode === 3) {
    stage = 'TIDE OVER';
    detail = 'shells drift off';
  }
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
  prevT = -1;
  requestAnimationFrame(frame);
});

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(() => layout()).observe(hero);
