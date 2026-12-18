/**
 * Pitcher plant ant slide — a self-running canvas loop. An ant strolls the nectar-slicked
 * peristome of a pitcher plant, loses its footing, toboggans down into the digestive pool
 * and sinks while an enzyme cloud blooms. Every pose is a pure function of the loop clock,
 * so the page can be warm-started and the gate's captures land on planned stages.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.6; // seconds in one stroll-slide-sink cycle
const STROLL_END = 1.8; // rim stroll runs until here
const SLIP_END = 1.9; // footing fails on the gloss
const SLIDE_END = 2.9; // toboggan down the peristome
const SINK_END = 5.1; // sinking under the enzyme cloud
const HOLD_END = 5.9; // submerged hold, then fade and restart
const WALK_A0 = 0.9; // stroll start angle on the rim ellipse
const WALK_A1 = 2.4; // slip angle on the rim ellipse
const ANT_SIZE = 1.6; // ant scale
const CAM_X = 380; // close-up camera on the mouth: rim, peristome and pool
const CAM_Y = 252;
const CAM_ZOOM = 3.6; // the ant spans about a third of the frame height
const CLOUD_BLOBS = 12; // enzyme puffs in the pool
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const rand = (s) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-stage]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let offX = 0;
let offY = 0;
let backdrop = null;

// Peristome geometry in 1280x720 design space.
const MOUTH = { x: 390, y: 240, rx: 200, ry: 76 };
const SLIDE = [
  [242, 298],
  [268, 270],
  [330, 256],
  [388, 246],
];

// Camera shared by the backdrop and the live layer: world close-up centred on the mouth.
function camXform() {
  const s = DPR * unit * CAM_ZOOM;
  return [s, 0, 0, s, DPR * (width / 2 - CAM_X * unit * CAM_ZOOM), DPR * (height / 2 - CAM_Y * unit * CAM_ZOOM)];
}

function rimPoint(a) {
  return [MOUTH.x + MOUTH.rx * Math.cos(a), MOUTH.y + MOUTH.ry * Math.sin(a) * 0.94 + 10];
}
function rimTangent(a) {
  return Math.atan2(MOUTH.ry * 0.94 * Math.cos(a), -MOUTH.rx * Math.sin(a));
}
function bez(p, u) {
  const v = 1 - u;
  const a = v * v * v;
  const b = 3 * v * v * u;
  const c = 3 * v * u * u;
  const d = u * u * u;
  return [
    a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0],
    a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1],
  ];
}
function bezTan(p, u) {
  const v = 1 - u;
  return Math.atan2(
    3 * v * v * (p[1][1] - p[0][1]) + 6 * v * u * (p[2][1] - p[1][1]) + 3 * u * u * (p[3][1] - p[2][1]),
    3 * v * v * (p[1][0] - p[0][0]) + 6 * v * u * (p[2][0] - p[1][0]) + 3 * u * u * (p[3][0] - p[2][0])
  );
}

function makeSprite(r, g, b) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(48, 48, 4, 48, 48, 48);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.85)`);
  grad.addColorStop(0.45, `rgba(${r},${g},${b},0.38)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 96, 96);
  return c;
}
const enzymeSprite = makeSprite(214, 226, 158);
const haloSprite = makeSprite(244, 208, 156);

function leafSilhouette(b, x, y, len, tilt, color) {
  b.save();
  b.translate(x, y);
  b.rotate(tilt);
  b.fillStyle = color;
  b.beginPath();
  b.moveTo(0, 0);
  b.quadraticCurveTo(len * 0.45, -len * 0.28, len, 0);
  b.quadraticCurveTo(len * 0.45, len * 0.28, 0, 0);
  b.fill();
  b.restore();
}

function buildBackdrop() {
  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const b = backdrop.getContext('2d');
  b.setTransform(...camXform());
  const halfW = width / (2 * unit * CAM_ZOOM) + 40;
  const halfH = height / (2 * unit * CAM_ZOOM) + 40;
  const ox = CAM_X - halfW;
  const oy = CAM_Y - halfH;

  const wash = b.createLinearGradient(0, oy, 0, oy + halfH * 2);
  wash.addColorStop(0, '#0c170c');
  wash.addColorStop(0.55, '#13250f');
  wash.addColorStop(1, '#0a140a');
  b.fillStyle = wash;
  b.fillRect(ox, oy, halfW * 2, halfH * 2);

  leafSilhouette(b, 236, 178, 150, -0.35, '#0d1c0c');
  leafSilhouette(b, 470, 168, 160, 0.45, '#0d1d0c');
  leafSilhouette(b, 222, 314, 150, 0.85, '#0c1a0b');

  // Tendril from above into the lid anchor.
  b.strokeStyle = '#557f3f';
  b.lineWidth = 6;
  b.beginPath();
  b.moveTo(296, 56);
  b.quadraticCurveTo(288, 108, 330, 132);
  b.stroke();

  // Pitcher body.
  b.beginPath();
  b.moveTo(300, 706);
  b.bezierCurveTo(234, 610, 228, 500, 260, 418);
  b.bezierCurveTo(288, 348, 330, 300, 354, 256);
  b.lineTo(428, 256);
  b.bezierCurveTo(452, 300, 494, 348, 522, 418);
  b.bezierCurveTo(554, 500, 548, 610, 482, 706);
  b.closePath();
  const body = b.createLinearGradient(0, 250, 0, 710);
  body.addColorStop(0, '#a4402a');
  body.addColorStop(0.3, '#7e3a26');
  body.addColorStop(0.62, '#4e5c2b');
  body.addColorStop(1, '#31501e');
  b.fillStyle = body;
  b.fill();

  // Veins following the wall curvature.
  b.strokeStyle = 'rgba(28,42,16,0.5)';
  b.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    b.beginPath();
    b.moveTo(298 + i * 18.4, 700);
    b.bezierCurveTo(248 + i * 18.4, 560, 270 + i * 16.4, 420, 352 + i * 7.4, 262);
    b.stroke();
  }
  // Speckles on the upper cup.
  b.fillStyle = 'rgba(238,196,150,0.15)';
  for (let i = 0; i < 26; i++) {
    const sx = 288 + rand(i + 2) * 214;
    const sy = 300 + rand(i + 31) * 130;
    b.beginPath();
    b.arc(sx, sy, 1.4 + rand(i + 60) * 1.8, 0, TAU);
    b.fill();
  }

  // Peristome plate and stripes.
  b.beginPath();
  b.ellipse(MOUTH.x, MOUTH.y, MOUTH.rx, MOUTH.ry, 0, 0, TAU);
  b.fillStyle = '#c9d69c';
  b.fill();
  b.strokeStyle = 'rgba(96,116,52,0.75)';
  b.lineWidth = 2.4;
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU;
    if (Math.sin(a) < -0.18) continue;
    b.beginPath();
    b.moveTo(MOUTH.x + 146 * Math.cos(a), MOUTH.y + 56 * Math.sin(a));
    b.lineTo(MOUTH.x + MOUTH.rx * Math.cos(a), MOUTH.y + MOUTH.ry * Math.sin(a));
    b.stroke();
  }
  // Treacherous gloss: two held highlights plus nectar beads.
  b.lineCap = 'round';
  b.strokeStyle = 'rgba(255,246,214,0.65)';
  b.lineWidth = 3.6;
  b.beginPath();
  b.ellipse(MOUTH.x, MOUTH.y, 172, 64, 0, 0.55, 1.35);
  b.stroke();
  b.strokeStyle = 'rgba(255,246,214,0.38)';
  b.beginPath();
  b.ellipse(MOUTH.x, MOUTH.y, 178, 68, 0, 2.1, 2.5);
  b.stroke();
  b.fillStyle = 'rgba(233,194,106,0.95)';
  [0.9, 2.3].forEach((a) => {
    b.beginPath();
    b.arc(MOUTH.x + 158 * Math.cos(a), MOUTH.y + 62 * Math.sin(a), 4.5, 0, TAU);
    b.fill();
  });

  // Digestive pool.
  b.beginPath();
  b.ellipse(MOUTH.x, MOUTH.y, 146, 56, 0, 0, TAU);
  b.save();
  b.clip();
  const pool = b.createLinearGradient(0, 184, 0, 296);
  pool.addColorStop(0, '#5c1d19');
  pool.addColorStop(1, '#340f0d');
  b.fillStyle = pool;
  b.fillRect(240, 180, 300, 124);
  b.strokeStyle = 'rgba(20,6,6,0.5)';
  b.lineWidth = 9;
  b.beginPath();
  b.ellipse(MOUTH.x, MOUTH.y - 4, 140, 50, 0, -2.6, -0.6);
  b.stroke();
  b.strokeStyle = 'rgba(236,164,110,0.42)';
  b.lineWidth = 3;
  b.beginPath();
  b.ellipse(MOUTH.x, MOUTH.y, 132, 48, 0, -1.05, -0.35);
  b.stroke();
  b.restore();

  const vig = b.createRadialGradient(CAM_X, CAM_Y, Math.min(halfW, halfH) * 0.6, CAM_X, CAM_Y, (halfW + halfH) * 0.85);
  vig.addColorStop(0, 'rgba(6,12,6,0)');
  vig.addColorStop(1, 'rgba(6,12,6,0.55)');
  b.fillStyle = vig;
  b.fillRect(ox, oy, halfW * 2, halfH * 2);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  unit = clamp(Math.min(width / 1280, height / 720), 0.7, 1.35);
  offX = Math.round((width - 1280 * unit) / 2);
  offY = Math.round((height - 720 * unit) / 2);
  buildBackdrop();
}

function drawAnt(x, y, ang, gait, belly, scale, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(scale, scale * (belly ? -1 : 1));
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = '#170d05';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let p = 0; p < 3; p++) {
    for (let side = -1; side <= 1; side += 2) {
      const ph = gait + p * 2.1 + (side > 0 ? Math.PI : 0);
      const lift = Math.sin(ph);
      const a1 = side * (1.15 + p * 0.42) - lift * 0.5;
      const kx = -1 + p * 2.5;
      const mx = kx + Math.cos(a1) * 9;
      const my = Math.sin(a1) * 9;
      const fx = mx + Math.cos(a1 - side * 0.5) * 9;
      const fy = my + Math.sin(a1 - side * 0.5) * 11 - Math.max(0, lift) * 3;
      ctx.beginPath();
      ctx.moveTo(kx, 0);
      ctx.lineTo(mx, my);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#241505';
  ctx.beginPath();
  ctx.ellipse(-15, 0, 11, 7.2, 0.08, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-1, 0, 6, 5, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(10, 0.5, 5.4, 4.4, -0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(214,160,96,0.4)';
  ctx.beginPath();
  ctx.ellipse(-17, -2.5, 4.5, 2.2, 0.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#170d05';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(17, -1);
  ctx.quadraticCurveTo(24, -8, 28, -6);
  ctx.moveTo(17, -1);
  ctx.quadraticCurveTo(25, -2, 30, 1);
  ctx.stroke();
  ctx.restore();
}

function antPose(t) {
  if (t < STROLL_END) {
    const a = lerp(WALK_A0, WALK_A1, t / STROLL_END);
    const [x, y] = rimPoint(a);
    return { x, y, ang: rimTangent(a), gait: t * 9, belly: false, scale: ANT_SIZE, alpha: 1, streaks: false };
  }
  if (t < SLIP_END) {
    const [x, y] = rimPoint(WALK_A1 + Math.sin(t * 42) * 0.014);
    return {
      x, y,
      ang: rimTangent(WALK_A1) + Math.sin(t * 40) * 0.38,
      gait: t * 22, belly: false, scale: ANT_SIZE, alpha: 1, streaks: false,
    };
  }
  if (t < SLIDE_END) {
    const u = (t - SLIP_END) / (SLIDE_END - SLIP_END);
    const uu = u * 0.75 + u * u * 0.25;
    const [x, y] = bez(SLIDE, uu);
    return {
      x, y,
      ang: bezTan(SLIDE, uu) + Math.PI,
      gait: t * 16, belly: true, scale: ANT_SIZE * 0.94, alpha: 1, streaks: true, u: uu,
    };
  }
  const v = clamp((t - SLIDE_END) / (SINK_END - SLIDE_END), 0, 1);
  const dissolved = clamp((t - SINK_END) / 0.8, 0, 1);
  return {
    x: lerp(380, 392, v),
    y: lerp(246, 254, v),
    ang: lerp(2.2, 1.1, Math.min(1, v * 1.6)) + Math.sin(t * 2) * 0.08,
    gait: t * 4,
    belly: true,
    scale: ANT_SIZE,
    alpha: Math.max(0, 1 - 0.5 * v - 0.45 * dissolved),
    streaks: false,
    sink: v,
  };
}

function stageText(t) {
  if (t < STROLL_END) return 'RIM STROLL · NECTAR GLOSS';
  if (t < SLIP_END) return 'FOOTING FAILS';
  if (t < SLIDE_END) return 'TOBOGGAN · DOWN THE PERISTOME';
  if (t < 3.3) return 'SPLASH';
  if (t < SINK_END) return 'SINKING · ENZYMES CLOUD';
  if (t < HOLD_END) return 'SUBMERGED';
  return 'POOL NO. 3 · RESET';
}

let chipText = '';
function setChip(text) {
  if (text !== chipText) {
    chipText = text;
    chip.textContent = text;
  }
}

function render(t) {
  let alpha = 1;
  if (t < 0.25) alpha = t / 0.25;
  else if (t > HOLD_END) alpha = Math.max(0, 1 - (t - HOLD_END) / (LOOP - HOLD_END));

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = alpha;
  ctx.drawImage(backdrop, 0, 0, canvas.width, canvas.height);
  ctx.setTransform(...camXform());

  // Swaying lid.
  ctx.save();
  ctx.translate(330, 132);
  ctx.rotate(Math.sin(t * 1.3) * 0.025);
  const lid = ctx.createLinearGradient(-130, -60, 40, 8);
  lid.addColorStop(0, '#4a7a36');
  lid.addColorStop(1, '#2f5524');
  ctx.fillStyle = lid;
  ctx.beginPath();
  ctx.ellipse(-44, -26, 88, 34, -0.55, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,44,18,0.6)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-46, -22, -110, -46);
  ctx.stroke();
  ctx.restore();

  // Ambient bokeh motes.
  for (let i = 0; i < 5; i++) {
    const bx = 70 + rand(i + 5) * 560;
    const by = 730 - ((t * 13 + rand(i + 9) * 720) % 740);
    ctx.fillStyle = `rgba(214,232,180,${0.06 + 0.04 * Math.sin(t + i)})`;
    ctx.beginPath();
    ctx.arc(bx, by, 5 + rand(i + 12) * 5, 0, TAU);
    ctx.fill();
  }

  const pose = antPose(t);

  // Splash ripples and droplets.
  if (t > 2.9 && t < 3.9) {
    for (let k = 0; k < 2; k++) {
      const rr = (t - 2.9 - k * 0.18) / 0.55;
      if (rr < 0 || rr > 1) continue;
      ctx.strokeStyle = `rgba(242,217,168,${0.5 * (1 - rr)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(388, 246, 18 + rr * 72, (18 + rr * 72) * 0.38, 0, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const tau = (t - 2.9) / 0.55;
      if (tau < 0 || tau > 1) continue;
      const dx = (rand(i + 3) - 0.5) * 60;
      const dy = -110 - rand(i + 17) * 60;
      ctx.fillStyle = `rgba(200,106,74,${0.9 * (1 - tau)})`;
      ctx.beginPath();
      ctx.arc(388 + dx * tau + 14 * (rand(i) - 0.5), 246 + dy * tau + 320 * tau * tau, 2.6, 0, TAU);
      ctx.fill();
    }
  }

  // Slide streaks along the toboggan path.
  if (pose.streaks) {
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.6;
    for (let k = 1; k <= 6; k++) {
      const u1 = pose.u - k * 0.1;
      if (u1 <= 0.04) break;
      const [x1, y1] = bez(SLIDE, Math.max(0, u1 - 0.07));
      const [x2, y2] = bez(SLIDE, u1);
      ctx.strokeStyle = `rgba(246,231,196,${0.7 * (1 - k / 7)})`;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  // Submersion halo, enzyme cloud and bubbles.
  if (pose.sink !== undefined && pose.sink > 0.02) {
    const v = pose.sink;
    const hs = (50 + 30 * v) * 1.8;
    ctx.globalAlpha = alpha * 0.55 * v;
    ctx.drawImage(haloSprite, pose.x - hs / 2, pose.y - hs / 2, hs, hs);
    ctx.globalAlpha = alpha;
    for (let i = 0; i < CLOUD_BLOBS; i++) {
      const born = 3.15 + i * 0.06;
      if (t < born) continue;
      const q = clamp((t - born) / 2.4, 0, 1);
      const dir = rand(i) * TAU;
      const dist = 10 + q * 84 * (0.6 + 0.5 * rand(i + 7));
      const bx = pose.x + Math.cos(dir) * dist;
      const by = pose.y + Math.sin(dir) * dist * 0.45 - q * 8;
      const bs = (13 + q * 28) * 1.9;
      ctx.globalAlpha = alpha * (q < 1 ? 0.42 * (1 - q * 0.5) : 0.2);
      ctx.drawImage(enzymeSprite, bx - bs / 2, by - bs / 2, bs, bs);
    }
    ctx.globalAlpha = alpha;
    for (let i = 0; i < 6; i++) {
      const q = (t * 0.8 + i * 0.37) % 1;
      const bx = pose.x + (rand(i) - 0.5) * 44 * q;
      const by = pose.y + 8 - q * 30;
      ctx.fillStyle = `rgba(240,220,180,${0.6 * (1 - q)})`;
      ctx.beginPath();
      ctx.arc(bx, by, 1 + 2.4 * (1 - q), 0, TAU);
      ctx.fill();
    }
  }

  drawAnt(pose.x, pose.y, pose.ang, pose.gait, pose.belly, pose.scale, pose.alpha);
  ctx.globalAlpha = 1;
  setChip(stageText(t));
}

let epoch = null;
document.fonts.ready.then(() => {
  epoch = performance.now();
});

function frame(now) {
  const t = epoch === null ? 0 : ((now - epoch) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
