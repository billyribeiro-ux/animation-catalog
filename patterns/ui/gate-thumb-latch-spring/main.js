/**
 * Garden gate thumb latch. The whole cycle is a pure function of the loop clock: a thumb
 * descends onto the lever and presses it, the counterweighted bar lifts out of the catch on
 * the post, the oak gate swings free, swings back, and the spring snaps the bar into the
 * catch as the gate seats. The leaf foreshortens about its hinge as it opens, so the garden
 * beyond shows through the widening gap.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 5.4; // seconds for the full latch cycle
const PRESS_AT = 0.9; // thumb reaches the lever
const PRESS_DUR = 0.8; // seconds the lever takes to press fully down
const RELEASE_AT = 1.9; // thumb leaves, the spring pulls the bar most of the way home
const SWING_AT = 2.0; // the gate starts to swing
const SWING_DUR = 0.85;
const SWING_DEG = 48; // how far the gate swings open
const RETURN_AT = 3.05; // the gate starts back
const RETURN_DUR = 0.6; // seats at RETURN_AT + RETURN_DUR
const SNAP_AT = 3.65; // the spring snaps the bar into the catch
const SNAP_DUR = 0.23;
const REBOUND_END = 4.25;
// ----------------------------------------------------------------------------------------------

const HINGE_X = 595;
const LEAF_W = 500;
const LEAF_TOP = 214;
const LEAF_BOT = 692;
const LEAN = 36; // how far the free edge drops at full open, in px

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, p) => a + (b - a) * p;
const easeOutQuad = (x) => 1 - (1 - x) * (1 - x);
const easeOutCubic = (x) => 1 - (1 - x) ** 3;
const easeInQuad = (x) => x * x;
const easeInOutQuad = (x) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2);
const smooth = (x) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const angleEl = document.querySelector('[data-angle]');

function gateAngle(t) {
  if (t < SWING_AT) return 0;
  if (t < SWING_AT + SWING_DUR) return SWING_DEG * easeOutCubic((t - SWING_AT) / SWING_DUR);
  if (t < RETURN_AT) return SWING_DEG;
  if (t < RETURN_AT + RETURN_DUR) return SWING_DEG * (1 - easeInOutQuad((t - RETURN_AT) / RETURN_DUR));
  return 0;
}

function leverAt(t) {
  if (t < PRESS_AT) return 0;
  if (t < RELEASE_AT) return easeInOutQuad((t - PRESS_AT) / PRESS_DUR);
  if (t < RELEASE_AT + 0.25) return 1 - easeOutQuad((t - RELEASE_AT) / 0.25);
  return 0;
}

// Bar lift, 0..1 (1 = 26 px at the tip). The returning leaf pushes the tip over the catch
// lip, then the spring snaps it down into the mouth.
function barLift(t, thetaDeg) {
  let lift = 0;
  if (t < PRESS_AT) lift = 0;
  else if (t < RELEASE_AT) lift = easeInOutQuad((t - PRESS_AT) / PRESS_DUR);
  else if (t < RELEASE_AT + 0.18) lift = 1 - easeOutQuad((t - RELEASE_AT) / 0.18) * 0.95;
  else if (t < 2.4) {
    const q = (t - 2.08) / 0.32;
    lift = q > 0 ? 0.05 * Math.abs(Math.sin(q * Math.PI * 3)) * (1 - q) : 0;
  }
  if (t > RETURN_AT && thetaDeg < 10) lift = Math.max(lift, smooth((10 - thetaDeg) / 10) * 0.42);
  if (t >= SNAP_AT && t < SNAP_AT + SNAP_DUR) {
    lift = 0.42 * (1 - easeInQuad((t - SNAP_AT) / SNAP_DUR));
  } else if (t >= SNAP_AT + SNAP_DUR && t < REBOUND_END) {
    const q = (t - SNAP_AT - SNAP_DUR) / (REBOUND_END - SNAP_AT - SNAP_DUR);
    lift = 0.12 * Math.abs(Math.sin(q * Math.PI * 2)) * (1 - q);
  }
  return lift;
}

function statusFor(t) {
  if (t < PRESS_AT) return 'LATCHED · BAR SEATED';
  if (t < RELEASE_AT) return 'THUMB ON LEVER · BAR LIFTING';
  if (t < RETURN_AT) return 'GATE SWINGS FREE';
  if (t < 3.45) return 'RETURNING TO THE POST';
  if (t < 4.3) return 'SPRING SNAPS THE BAR HOME';
  return 'LATCHED · BAR SEATED';
}

// Leaf-local point mapped through the swing about the hinge, with a slight lean toward the
// viewer that grows toward the bottom edge.
function leafPoint(lx, ly, thetaDeg) {
  const a = (thetaDeg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [HINGE_X + lx * c, ly + (lx / LEAF_W) * s * LEAN * ((ly - LEAF_TOP) / (LEAF_BOT - LEAF_TOP))];
}

function rot2(vx, vy, a) {
  return [vx * Math.cos(a) - vy * Math.sin(a), vx * Math.sin(a) + vy * Math.cos(a)];
}

let width = 2;
let height = 2;
let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;
let lastStatus = '';
let lastAngle = '';

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  scale = Math.min(width / 1280, height / 720);
  ox = (width - 1280 * scale) / 2;
  oy = (height - 720 * scale) / 2;
}

function drawQuad(p1, p2, p3, p4, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(p1[0], p1[1]);
  ctx.lineTo(p2[0], p2[1]);
  ctx.lineTo(p3[0], p3[1]);
  ctx.lineTo(p4[0], p4[1]);
  ctx.closePath();
  ctx.fill();
}

function drawGarden() {
  ctx.fillStyle = '#f2ecda';
  ctx.fillRect(0, 0, 1280, 560);
  // Far hedge.
  ctx.fillStyle = '#b6c193';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(60 + i * 150, 536, 110, 44, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#a3b184';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(130 + i * 150, 548, 90, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground and path.
  ctx.fillStyle = '#dcd1b2';
  ctx.fillRect(0, 540, 1280, 180);
  ctx.fillStyle = '#cfc19e';
  ctx.beginPath();
  ctx.moveTo(360, 720);
  ctx.quadraticCurveTo(600, 600, 850, 556);
  ctx.lineTo(980, 556);
  ctx.quadraticCurveTo(760, 640, 620, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c2b493';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse(480 + i * 62 + Math.sin(i * 2.2) * 18, 700 - i * 22, 24 - i * 2, 8 - i * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass tufts.
  ctx.strokeStyle = '#a8a06f';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const gx = 40 + ((i * 197) % 1200);
    const gy = 590 + ((i * 83) % 120);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 4, gy - 10);
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 3, gy - 12);
    ctx.stroke();
  }
}

function drawPosts() {
  const post = (x0) => {
    ctx.fillStyle = '#b3aa98';
    ctx.fillRect(x0, 170, 70, 530);
    ctx.strokeStyle = '#97917f';
    ctx.lineWidth = 2;
    for (let y = 250; y < 700; y += 90) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + 70, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#a79e8b';
    ctx.fillRect(x0 - 10, 152, 90, 24);
    ctx.strokeStyle = '#8f8875';
    ctx.strokeRect(x0 - 10, 152, 90, 24);
  };
  post(520);
  post(1100);
  // Catch on the right post, with its mouth facing the gate.
  ctx.fillStyle = '#1e1e24';
  ctx.fillRect(1088, 374, 26, 34);
  ctx.fillStyle = '#b3aa98';
  ctx.fillRect(1088, 384, 14, 14);
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(1088, 374, 26, 4);
}

function drawLeaf(t, thetaDeg, lift01) {
  const a = (thetaDeg * Math.PI) / 180;
  const lp = (lx, ly) => leafPoint(lx, ly, thetaDeg);
  // Planks.
  const tones = ['#8d7355', '#846a4c', '#95775a'];
  for (let i = 0; i < 6; i++) {
    const x0 = (i * LEAF_W) / 6;
    const x1 = ((i + 1) * LEAF_W) / 6;
    drawQuad(lp(x0, LEAF_TOP), lp(x1, LEAF_TOP), lp(x1, LEAF_BOT), lp(x0, LEAF_BOT), tones[i % 3]);
    ctx.strokeStyle = 'rgba(74, 58, 40, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const e1 = lp(x1, LEAF_TOP);
    const e2 = lp(x1, LEAF_BOT);
    ctx.moveTo(e1[0], e1[1]);
    ctx.lineTo(e2[0], e2[1]);
    ctx.stroke();
  }
  // Grain lines and knots.
  ctx.strokeStyle = 'rgba(107, 85, 61, 0.55)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const bx = (i * LEAF_W) / 6;
    for (let j = 0; j < 2; j++) {
      const gx = bx + 20 + j * 34;
      const g1 = lp(gx, 236);
      const g2 = lp(gx + 8, 460);
      const g3 = lp(gx + 3, 672);
      ctx.beginPath();
      ctx.moveTo(g1[0], g1[1]);
      ctx.quadraticCurveTo(g2[0], g2[1], g3[0], g3[1]);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(84, 66, 46, 0.8)';
  for (const [kx, ky] of [[126, 340], [306, 560], [470, 300]]) {
    const k1 = lp(kx, ky);
    ctx.beginPath();
    ctx.ellipse(k1[0], k1[1], 7, 11, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Horizontal ledges with nails.
  for (const [y0, y1] of [[228, 248], [658, 678]]) {
    drawQuad(lp(6, y0), lp(494, y0), lp(494, y1), lp(6, y1), '#755d43');
    ctx.fillStyle = '#2a2a30';
    for (let i = 0; i < 4; i++) {
      const n = lp(50 + i * 130, (y0 + y1) / 2);
      ctx.beginPath();
      ctx.arc(n[0], n[1], 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Strap hinges on the hanging side.
  ctx.strokeStyle = '#1e1e24';
  ctx.lineCap = 'round';
  for (const [y0, y1] of [[318, 344], [540, 562]]) {
    const h1 = lp(4, y0);
    const h2 = lp(150, y1);
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(h1[0], h1[1]);
    ctx.lineTo(h2[0], h2[1]);
    ctx.stroke();
    ctx.fillStyle = '#3c3c46';
    for (let i = 0; i < 3; i++) {
      const b = lp(24 + i * 48, y0 + ((y1 - y0) * (24 + i * 48 - 4)) / 146 + 4);
      ctx.beginPath();
      ctx.arc(b[0], b[1], 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Latch plate.
  drawQuad(lp(382, 368), lp(462, 368), lp(462, 466), lp(382, 466), '#1e1e24');
  ctx.strokeStyle = '#3a3a44';
  ctx.lineWidth = 2;
  ctx.strokeRect(lp(388, 376)[0], lp(388, 376)[1], 66, 82);
  ctx.fillStyle = '#3c3c46';
  for (const [sx, sy] of [[392, 380], [452, 380], [392, 456], [452, 456]]) {
    const s = lp(sx, sy);
    ctx.beginPath();
    ctx.arc(s[0], s[1], 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thumb lever: pivots on the plate, the pad swings down under the thumb.
  const lever = leverAt(t);
  const leverA = -0.593 * lever;
  const P = [402, 420];
  const padV = rot2(-70, -16, leverA);
  const pad = lp(P[0] + padV[0], P[1] + padV[1]);
  const rearV = rot2(26, 6, leverA);
  const rear = lp(P[0] + rearV[0], P[1] + rearV[1]);
  ctx.strokeStyle = '#1e1e24';
  ctx.lineWidth = 11;
  ctx.beginPath();
  const pivot = lp(P[0], P[1]);
  ctx.moveTo(pivot[0], pivot[1]);
  ctx.lineTo(pad[0], pad[1]);
  ctx.stroke();
  ctx.fillStyle = '#2b2b33';
  ctx.beginPath();
  ctx.arc(pad[0], pad[1], 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#57505e';
  ctx.beginPath();
  ctx.arc(pivot[0], pivot[1], 5, 0, Math.PI * 2);
  ctx.fill();

  // Counterweighted bar: long end seats in the catch, weight end drops as the tip lifts.
  const B = [452, 392];
  const phi = 0.5 * lift01;
  const tipV = rot2(54, -2, -phi);
  const heelV = rot2(-14, -2, -phi);
  const weightV = rot2(-20, 2, -phi);
  const tip = lp(B[0] + tipV[0], B[1] + tipV[1]);
  const heel = lp(B[0] + heelV[0], B[1] + heelV[1]);
  const weight = lp(B[0] + weightV[0], B[1] + weightV[1]);
  const bp = lp(B[0], B[1]);
  ctx.strokeStyle = '#1e1e24';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(heel[0], heel[1]);
  ctx.lineTo(tip[0], tip[1]);
  ctx.stroke();
  ctx.fillStyle = '#1e1e24';
  ctx.beginPath();
  ctx.arc(weight[0], weight[1], 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#57505e';
  ctx.beginPath();
  ctx.arc(bp[0], bp[1], 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Link rod from the lever's rear cam to the bar heel.
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(rear[0], rear[1]);
  ctx.lineTo(heel[0], heel[1]);
  ctx.stroke();
  // Return spring, stretched by the lift.
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#45454f';
  ctx.beginPath();
  const mount = lp(436, 406);
  ctx.moveTo(mount[0], mount[1]);
  const segs = 5;
  for (let i = 1; i <= segs; i++) {
    const q = i / segs;
    const sx = lerp(mount[0], heel[0], q);
    const sy = lerp(mount[1], heel[1], q);
    const off = (i % 2 === 0 ? 1 : -1) * 5 * (1 - lift01 * 0.4);
    ctx.lineTo(sx + off * 0.4, sy + off);
  }
  ctx.stroke();

  // Shade the leaf as it turns away, and keep the silhouette crisp.
  if (thetaDeg > 0.2) {
    const shade = 0.3 * Math.sin(a);
    drawQuad(
      lp(0, LEAF_TOP),
      lp(LEAF_W, LEAF_TOP),
      lp(LEAF_W, LEAF_BOT),
      lp(0, LEAF_BOT),
      `rgba(28, 28, 18, ${shade.toFixed(3)})`
    );
  }
  ctx.lineCap = 'butt';
  return pad;
}

function drawThumb(pad, t) {
  if (t < PRESS_AT || t > 2.35) return;
  let alpha = 1;
  let offX = 0;
  let offY = 0;
  const inP = clamp01((t - PRESS_AT) / 0.35);
  offX += (1 - easeOutCubic(inP)) * 34;
  offY += (1 - easeOutCubic(inP)) * 30;
  alpha *= inP;
  if (t > 2.0) {
    const q = clamp01((t - 2.0) / 0.35);
    offX += easeInQuad(q) * -52;
    offY += easeInQuad(q) * 40;
    alpha *= 1 - q;
  }
  const tipX = pad[0] + offX + 2;
  const tipY = pad[1] + offY + 8;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.translate(tipX, tipY);
  ctx.rotate(-0.852);
  ctx.fillStyle = '#d8a285';
  ctx.strokeStyle = '#b07a5c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-88, -14, 88, 28, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#eccdb6';
  ctx.beginPath();
  ctx.ellipse(-16, -2, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 122, 92, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-42, 0, 9, -1.2, 1.2);
  ctx.stroke();
  ctx.restore();
}

function drawWisteria(t) {
  ctx.strokeStyle = '#5a4a38';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(500, 84);
  ctx.quadraticCurveTo(760, 66, 1160, 96);
  ctx.stroke();
  ctx.fillStyle = '#7d925f';
  for (let i = 0; i < 10; i++) {
    const lx = 540 + i * 66;
    const ly = 76 + Math.sin(i * 1.4) * 8;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 16, 7, -0.5 + Math.sin(i) * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(lx + 14, ly + 6, 14, 6, 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const racemes = [560, 668, 782, 898, 1016, 1122];
  const tones = ['#a48cc9', '#8f74bd', '#7a5fae'];
  racemes.forEach((rx, i) => {
    const sway = Math.sin(t * 1.4 + i * 1.7);
    const topY = 96 + Math.sin(i * 2.1) * 6;
    ctx.strokeStyle = '#6d5a45';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx, topY);
    ctx.quadraticCurveTo(rx + sway * 4, topY + 18, rx + sway * 7, topY + 34);
    ctx.stroke();
    for (let j = 0; j < 9; j++) {
      const drop = topY + 34 + j * 13;
      const bx = rx + sway * (7 + j * 1.3) + Math.sin(j * 0.9 + i) * 3;
      const r = 7.5 - j * 0.52;
      ctx.fillStyle = tones[j % 3];
      ctx.beginPath();
      ctx.arc(bx, drop, Math.max(2.5, r), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 244, 255, 0.28)';
    const hx = rx + sway * 8;
    ctx.beginPath();
    ctx.arc(hx - 2, topY + 40, 3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.lineCap = 'butt';
}

function render(t) {
  const thetaDeg = gateAngle(t);
  const lift = barLift(t, thetaDeg);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#f1ebd9';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawGarden();
  // Gate shadow on the ground.
  ctx.fillStyle = 'rgba(60, 50, 30, 0.15)';
  ctx.beginPath();
  ctx.ellipse(845, 702, 250, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  drawPosts();
  const pad = drawLeaf(t, thetaDeg, lift);

  // Wisteria shade falling from the top of the frame.
  const shade = ctx.createLinearGradient(0, 0, 0, 320);
  shade.addColorStop(0, 'rgba(96, 78, 132, 0.16)');
  shade.addColorStop(1, 'rgba(96, 78, 132, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1280, 320);
  drawWisteria(t);

  // Motion arcs at the free edge while the gate is on the move.
  const swinging = (t > SWING_AT && t < SWING_AT + SWING_DUR) || (t > RETURN_AT && t < RETURN_AT + RETURN_DUR);
  if (swinging) {
    const p = t < RETURN_AT ? (t - SWING_AT) / SWING_DUR : (t - RETURN_AT) / RETURN_DUR;
    const a = (thetaDeg * Math.PI) / 180;
    const fx = HINGE_X + LEAF_W * Math.cos(a);
    ctx.strokeStyle = `rgba(107, 85, 61, ${(0.32 * Math.sin(Math.PI * clamp01(p))).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const r of [46, 72]) {
      ctx.beginPath();
      ctx.arc(fx - 30, 452, r, -0.9, 0.9);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  drawThumb(pad, t);
  ctx.restore();

  const status = statusFor(t);
  if (status !== lastStatus) {
    statusEl.textContent = status;
    lastStatus = status;
  }
  const angle = `GATE ${Math.round(thetaDeg)}°`;
  if (angle !== lastAngle) {
    angleEl.textContent = angle;
    lastAngle = angle;
  }
}

let t0 = null;
function tick(time) {
  render((time - t0) % LOOP);
}

layout();
render(0);
window.addEventListener('resize', () => {
  layout();
});

document.fonts.ready
  .catch(() => {})
  .then(() => {
    if (t0 !== null) return;
    t0 = gsap.ticker.time;
    render(0);
    gsap.ticker.add(tick);
  });
