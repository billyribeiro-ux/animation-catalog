/**
 * Maple sugaring on canvas 2D. One loop clock drives the whole season: the spile drips sap
 * into a hanging bucket, the stone arch lights, steam columns billow off the evaporator pan,
 * the level falls and the sap deepens from pale gold to amber syrup, which draws off into a
 * steel pail before a FINISHED board is stamped on a hanging sign. Every gradient is built
 * once in a fixed 1280x720 design space; the canvas cover-fits the window and no heavy
 * allocations happen inside the frame loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 16; // seconds in one sap-to-syrup cycle
const T_BOIL = 2.4; // the arch lights and steam starts
const T_FINISH = 6.6; // amber deepens, draw-off begins
const T_DONE = 8.0; // finished syrup, stamp lands
const T_HOLD = 15.2; // the finished scene holds before the wrap
const DRIP_PERIOD = 0.9; // seconds between sap drops
const DRIP_FALL = 0.55; // fraction of a cycle a drop spends falling
const DRIP_ON = 8.0; // the spile runs until the syrup is finished
const STEAM_KEYS = [[0, 0], [2.4, 0], [3.3, 1], [5.4, 1], [6.6, 0.42], [8.0, 0.13], [15.2, 0.13], [16, 0]];
const COLOUR_KEYS = [
  [0, 242, 228, 189], [2.4, 242, 228, 189], [4.6, 236, 200, 110],
  [6.6, 207, 141, 51], [8.0, 169, 92, 20], [16, 169, 92, 20],
];
const FIRE_KEYS = [[0, 0], [2.4, 0], [2.9, 1], [16, 1]];
const LEVEL_KEYS = [[0, 0.96], [2.4, 0.96], [6.6, 0.64], [8.0, 0.34], [16, 0.34]];
const BUBBLE_KEYS = [[0, 0], [2.5, 0], [2.9, 1], [6.2, 1], [6.6, 0.25], [8.0, 0], [16, 0]];
const BUCKET_KEYS = [[0, 0.45], [7.8, 0.88], [16, 0.88]];
const PAIL_KEYS = [[6.7, 0], [7.9, 1], [16, 1]];
const STAMP_KEYS = [[8.0, 0], [8.2, 1], [16, 1]];
// ---------------------------------------------------------------------------------------------

function keyed(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      const f = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
      return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * f;
    }
  }
  return keys[keys.length - 1][1];
}
function keyedRGB(keys, t) {
  if (t <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      const f = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
      return [
        Math.round(keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * f),
        Math.round(keys[i - 1][2] + (keys[i][2] - keys[i - 1][2]) * f),
        Math.round(keys[i - 1][3] + (keys[i][3] - keys[i - 1][3]) * f),
      ];
    }
  }
  return keys[keys.length - 1].slice(1);
}
function seg(t, a, b) {
  const f = (t - a) / (b - a);
  return f < 0 ? 0 : f > 1 ? 1 : f;
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function line(x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chips = {
  stage: document.querySelector('[data-stage]'),
  pan: document.querySelector('[data-pan]'),
  grade: document.querySelector('[data-grade]'),
  syrup: document.querySelector('[data-syrup]'),
};
const chipCache = {};
function setChip(el, key, text) {
  if (chipCache[key] !== text) {
    chipCache[key] = text;
    el.textContent = text;
  }
}

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let K = 1;
let OX = 0;
let OY = 0;
function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  K = Math.max(W / 1280, H / 720);
  OX = (W - 1280 * K) / 2;
  OY = (H - 720 * K) / 2;
}
new ResizeObserver(layout).observe(hero);
layout();

const skyGrad = ctx.createLinearGradient(0, 0, 0, 560);
skyGrad.addColorStop(0, '#b6c6d5');
skyGrad.addColorStop(1, '#e9eff5');
const sunGrad = ctx.createRadialGradient(1150, 110, 20, 1150, 110, 320);
sunGrad.addColorStop(0, 'rgba(247,233,201,0.5)');
sunGrad.addColorStop(1, 'rgba(247,233,201,0)');
const fireGrad = ctx.createRadialGradient(878, 552, 10, 878, 552, 210);
fireGrad.addColorStop(0, 'rgba(255,158,64,0.5)');
fireGrad.addColorStop(0.5, 'rgba(255,130,40,0.2)');
fireGrad.addColorStop(1, 'rgba(255,120,30,0)');

if (document.fonts && document.fonts.load) document.fonts.load('700 22px "Mona Sans Var"').catch(() => {});

const COLUMNS = [772, 896, 1020];

function drawTreeline() {
  for (let i = 0; i < 15; i++) {
    const x = 14 + i * 88 + (i % 3) * 12;
    const h = 64 + ((i * 37) % 46);
    const w = 44 + ((i * 23) % 26);
    ctx.fillStyle = i % 2 ? '#48606b' : '#3e525e';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, 572);
    ctx.lineTo(x - w * 0.18, 572 - h * 0.62);
    ctx.lineTo(x - w * 0.3, 572 - h * 0.62);
    ctx.lineTo(x - w * 0.06, 572 - h);
    ctx.lineTo(x + w * 0.2, 572 - h * 0.6);
    ctx.lineTo(x + w * 0.1, 572 - h * 0.6);
    ctx.lineTo(x + w / 2, 572);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGround() {
  ctx.fillStyle = '#eef4f8';
  ctx.fillRect(0, 556, 1280, 168);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(0, 556, 1280, 8);
  ctx.fillStyle = 'rgba(130,152,170,0.3)';
  ctx.beginPath();
  ctx.ellipse(890, 586, 280, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(210, 600, 170, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 26; i++) {
    const x = 40 + ((i * 173) % 1200);
    const y = 598 + ((i * 89) % 112);
    ctx.beginPath();
    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShed() {
  // back wall with an open front
  ctx.fillStyle = '#7b6448';
  ctx.fillRect(620, 344, 540, 236);
  ctx.strokeStyle = 'rgba(58,44,26,0.5)';
  ctx.lineWidth = 2;
  for (let x = 656; x < 1160; x += 36) line(x, 346, x, 578);
  ctx.fillStyle = '#3a2d21';
  ctx.fillRect(652, 352, 476, 226);
  // chimney (behind the roof)
  ctx.fillStyle = '#565b60';
  ctx.fillRect(1018, 70, 54, 246);
  ctx.fillStyle = 'rgba(30,34,38,0.35)';
  ctx.fillRect(1018, 130, 54, 6);
  ctx.fillRect(1018, 190, 54, 6);
  ctx.fillRect(1018, 250, 54, 6);
  ctx.fillStyle = '#62676c';
  ctx.fillRect(1008, 60, 74, 12);
  ctx.fillStyle = '#f4f8fb';
  ctx.fillRect(1006, 53, 78, 9);
  // tin roof with a snow band
  ctx.fillStyle = '#4b5157';
  ctx.beginPath();
  ctx.moveTo(596, 352);
  ctx.lineTo(704, 294);
  ctx.lineTo(1188, 310);
  ctx.lineTo(1188, 352);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f4f8fb';
  ctx.lineWidth = 13;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(592, 348);
  ctx.lineTo(704, 290);
  ctx.lineTo(1194, 306);
  ctx.stroke();
  ctx.lineWidth = 2;
}

function drawArch(fire, level, col, bubbles, t) {
  // stone arch
  ctx.fillStyle = '#8e8676';
  ctx.fillRect(690, 452, 374, 128);
  ctx.strokeStyle = 'rgba(74,68,58,0.5)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 5; r++) {
    const y = 452 + r * 28;
    line(690, y, 1064, y);
    for (let x = 690 + (r % 2 ? 34 : 68); x < 1064; x += 68) line(x, y, x, Math.min(580, y + 28));
  }
  ctx.fillStyle = '#7a7264';
  ctx.fillRect(682, 570, 390, 12);
  // firebox opening
  const opening = () => {
    ctx.beginPath();
    ctx.moveTo(800, 578);
    ctx.lineTo(800, 508);
    ctx.quadraticCurveTo(800, 480, 878, 480);
    ctx.quadraticCurveTo(956, 480, 956, 508);
    ctx.lineTo(956, 578);
    ctx.closePath();
  };
  ctx.fillStyle = '#201811';
  opening();
  ctx.fill();
  if (fire > 0.02) {
    ctx.save();
    opening();
    ctx.clip();
    for (let i = 0; i < 5; i++) {
      const fx = 816 + i * 31 + Math.sin(t * 9 + i * 2.1) * 3;
      const fh = 52 + Math.sin(t * 12.6 + i * 2.6) * 14;
      ctx.fillStyle = 'rgba(216,88,30,0.9)';
      ctx.beginPath();
      ctx.moveTo(fx - 12, 578);
      ctx.quadraticCurveTo(fx - 8, 578 - fh * 0.6, fx, 578 - fh);
      ctx.quadraticCurveTo(fx + 8, 578 - fh * 0.6, fx + 12, 578);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(244,176,64,0.9)';
      ctx.beginPath();
      ctx.moveTo(fx - 6, 578);
      ctx.quadraticCurveTo(fx - 4, 578 - fh * 0.4, fx + Math.sin(t * 11 + i) * 2, 578 - fh * 0.72);
      ctx.quadraticCurveTo(fx + 4, 578 - fh * 0.4, fx + 6, 578);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  // evaporator pan
  ctx.fillStyle = '#6d747b';
  ctx.fillRect(658, 350, 424, 106);
  ctx.fillStyle = '#8d959c';
  ctx.fillRect(658, 350, 424, 7);
  ctx.fillStyle = 'rgba(30,36,42,0.5)';
  ctx.fillRect(658, 448, 424, 8);
  ctx.fillStyle = '#535a61';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(676 + i * 62, 443, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const sy = 428 - 62 * level;
  ctx.save();
  ctx.beginPath();
  ctx.rect(668, 358, 404, 76);
  ctx.clip();
  ctx.fillStyle = '#574636';
  ctx.fillRect(668, 358, 404, 80);
  ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
  ctx.fillRect(668, sy, 404, 436 - sy);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(668, sy, 404, 3);
  if (bubbles > 0.02) {
    ctx.strokeStyle = `rgba(255,244,214,${0.75 * bubbles})`;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 16; i++) {
      const bx = 678 + ((i * 25.3) % 384);
      const ph = (t * 1.3 + i * 0.19) % 1;
      ctx.beginPath();
      ctx.arc(bx, sy + 2 - ph * 9, 1.6 + ph * 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  // fire glow
  if (fire > 0.02) {
    ctx.globalAlpha = fire;
    ctx.fillStyle = fireGrad;
    ctx.fillRect(668, 400, 420, 200);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = '#5c5348';
  ctx.lineWidth = 5;
  opening();
  ctx.stroke();
  ctx.lineWidth = 2;
}

function drawSteam(steamI, baseY, t) {
  if (steamI <= 0.01) return;
  for (let c = 0; c < COLUMNS.length; c++) {
    const bx = COLUMNS[c];
    for (let k = 0; k < 22; k++) {
      const cyc = ((t * 0.16 + k / 22 + c * 0.37) % 1 + 1) % 1;
      const y = baseY - 8 - cyc * (baseY - 48);
      const x = bx + cyc * 78 + Math.sin(cyc * 6.2 + c * 2 + k) * 13;
      const r = 13 + cyc * 30;
      const a = steamI * Math.sin(Math.PI * cyc) * 0.5;
      ctx.fillStyle = `rgba(186,200,212,${a * 0.6})`;
      ctx.beginPath();
      ctx.ellipse(x + 3, y + 4, r * 0.9, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(253,254,255,${a})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // chimney plume
  for (let k = 0; k < 9; k++) {
    const cyc = (t * 0.22 + k / 9) % 1;
    const y = 58 - cyc * 36;
    const x = 1045 + cyc * 95 + Math.sin(cyc * 5 + k) * 8;
    const r = 10 + cyc * 26;
    const a = steamI * Math.sin(Math.PI * cyc) * 0.55;
    ctx.fillStyle = `rgba(186,200,212,${a * 0.6})`;
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 4, r * 0.9, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(253,254,255,${a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree() {
  ctx.fillStyle = '#4d3d2c';
  ctx.beginPath();
  ctx.moveTo(146, 712);
  ctx.bezierCurveTo(176, 520, 186, 300, 190, 64);
  ctx.lineTo(222, 64);
  ctx.bezierCurveTo(228, 300, 244, 520, 274, 712);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4d3d2c';
  ctx.lineCap = 'round';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(202, 128);
  ctx.quadraticCurveTo(156, 78, 106, 50);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(208, 100);
  ctx.quadraticCurveTo(262, 60, 320, 66);
  ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(200, 154);
  ctx.quadraticCurveTo(152, 136, 110, 128);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(216, 184);
  ctx.quadraticCurveTo(288, 154, 336, 160);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40,30,18,0.45)';
  ctx.lineWidth = 3;
  line(196, 660, 200, 420);
  line(214, 700, 218, 460);
  line(236, 690, 240, 480);
  ctx.fillStyle = 'rgba(250,253,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(108, 50, 14, 4.5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(316, 64, 12, 4, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(112, 127, 11, 4, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
}

function drawSpile() {
  ctx.save();
  ctx.translate(252, 470);
  ctx.rotate(0.35);
  ctx.fillStyle = '#8a5f33';
  ctx.fillRect(-18, -5, 12, 10);
  ctx.fillStyle = '#5b6167';
  ctx.fillRect(-6, -4, 36, 8);
  ctx.restore();
}

function drawDrips(t, surfaceY) {
  if (t >= DRIP_ON) return;
  const phase = (t % DRIP_PERIOD) / DRIP_PERIOD;
  if (phase < DRIP_FALL) {
    const f = phase / DRIP_FALL;
    const x = 282 + (308 - 282) * f;
    const y = 484 + (surfaceY - 8 - 484) * f * f;
    ctx.fillStyle = '#dfc17c';
    ctx.strokeStyle = 'rgba(140,100,40,0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, 3.6, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    const g = (phase - DRIP_FALL) / (1 - DRIP_FALL);
    const r = 1.5 + 2.2 * g;
    ctx.fillStyle = '#dfc17c';
    ctx.beginPath();
    ctx.ellipse(284, 486 + r, r * 0.8, r * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBucket(level, t) {
  ctx.strokeStyle = '#77808a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(276, 516);
  ctx.quadraticCurveTo(310, 466, 344, 516);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(284, 482);
  ctx.lineTo(309, 470);
  ctx.stroke();
  ctx.fillStyle = '#a9b2b8';
  ctx.beginPath();
  ctx.moveTo(268, 514);
  ctx.lineTo(274, 618);
  ctx.lineTo(346, 618);
  ctx.lineTo(352, 514);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(284, 522, 10, 90);
  ctx.fillStyle = 'rgba(60,74,84,0.3)';
  ctx.fillRect(330, 522, 10, 90);
  ctx.fillStyle = '#8d979e';
  ctx.fillRect(272, 596, 68, 6);
  const sy = 522 + (1 - level) * 84;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(310, 513, 44, 11, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#33302a';
  ctx.fillRect(264, 500, 94, 28);
  ctx.fillStyle = '#e2cf9d';
  ctx.beginPath();
  ctx.ellipse(310, sy, 37, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(302, sy - 2, 20, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#9aa4ab';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(310, 513, 46, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  drawDrips(t, sy);
  ctx.lineWidth = 2;
}

function drawTube() {
  ctx.strokeStyle = '#6e7a80';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(354, 598);
  ctx.lineTo(470, 604);
  ctx.lineTo(600, 596);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(354, 595);
  ctx.lineTo(470, 601);
  ctx.lineTo(600, 593);
  ctx.stroke();
  ctx.fillStyle = '#5b6770';
  ctx.fillRect(596, 586, 12, 20);
  ctx.lineWidth = 2;
}

function drawPail(p) {
  ctx.save();
  ctx.translate(676, 462);
  ctx.rotate(0.9);
  ctx.fillStyle = '#5b6167';
  ctx.fillRect(0, -3.5, 26, 7);
  ctx.restore();
  ctx.strokeStyle = '#77808a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(645, 512);
  ctx.quadraticCurveTo(669, 490, 693, 512);
  ctx.stroke();
  ctx.fillStyle = '#9aa4ab';
  ctx.beginPath();
  ctx.moveTo(634, 512);
  ctx.lineTo(640, 584);
  ctx.lineTo(698, 584);
  ctx.lineTo(704, 512);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(648, 518, 8, 60);
  if (p > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(669, 513, 33, 8.5, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#201d18';
    ctx.fillRect(634, 500, 70, 30);
    const sy = 516 + (1 - p) * 62;
    ctx.fillStyle = '#a95c14';
    ctx.beginPath();
    ctx.ellipse(669, sy, 28, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = '#8d979e';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(669, 513, 35, 9.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70,80,88,0.6)';
  ctx.lineWidth = 2;
  line(638, 545, 700, 545);
}

function drawStamp(alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#8d8072';
  ctx.lineWidth = 1.6;
  line(1136, 0, 1130, 164);
  line(1216, 0, 1210, 164);
  ctx.translate(1170, 190);
  ctx.rotate(-0.05);
  ctx.fillStyle = '#6a5236';
  rr(-95, -26, 190, 52, 7); // wide enough to hold its wordmark
  ctx.fill();
  ctx.strokeStyle = '#46351f';
  ctx.lineWidth = 3;
  rr(-87, -18, 174, 36, 4);
  ctx.stroke();
  ctx.fillStyle = '#f3e4cf';
  ctx.font = '700 18px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISHED · RICH', 0, 1);
  ctx.fillStyle = '#46351f';
  ctx.beginPath();
  ctx.arc(-81, 0, 3, 0, Math.PI * 2);
  ctx.arc(81, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2;
}

function drawDrifts() {
  const drift = (x, y, rx, ry) => {
    ctx.fillStyle = '#f5f9fc';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(164,190,210,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  };
  drift(150, 730, 330, 60);
  drift(700, 742, 430, 64);
  drift(1210, 734, 280, 56);
}

function stageName(t) {
  return t < 2.4 ? 'SAP RUN' : t < 6.6 ? 'THE BOIL' : t < 8.0 ? 'FINISHING' : 'FINISHED';
}

function render(t) {
  const level = keyed(LEVEL_KEYS, t);
  const col = keyedRGB(COLOUR_KEYS, t);
  const steamI = keyed(STEAM_KEYS, t);
  const fire = keyed(FIRE_KEYS, t);
  const bubbles = keyed(BUBBLE_KEYS, t);
  const bucketL = keyed(BUCKET_KEYS, t);
  const pail = keyed(PAIL_KEYS, t);
  const stampK = keyed(STAMP_KEYS, t);

  ctx.setTransform(DPR * K, 0, 0, DPR * K, DPR * OX, DPR * OY);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-4, -4, 1288, 728);
  ctx.fillStyle = sunGrad;
  ctx.fillRect(820, -220, 660, 660);
  drawTreeline();
  drawGround();
  drawShed();
  drawArch(fire, level, col, bubbles, t);
  drawSteam(steamI, 428 - 62 * level, t);
  drawTube();
  drawTree();
  drawSpile();
  drawBucket(bucketL, t);
  drawPail(pail);
  drawStamp(stampK);
  drawDrifts();

  const veil = Math.max(1 - Math.min(1, t / 0.55), Math.max(0, (t - T_HOLD) / 0.75));
  if (veil > 0.004) {
    ctx.globalAlpha = Math.min(1, veil);
    ctx.fillStyle = '#dfe7ee';
    ctx.fillRect(-4, -4, 1288, 728);
    ctx.globalAlpha = 1;
  }

  setChip(chips.stage, 'stage', stageName(t));
  setChip(chips.pan, 'pan', Math.round(level * 100) + '%');
  setChip(chips.grade, 'grade', t < 6.0 ? 'GOLDEN' : t < 8.0 ? 'AMBER' : 'RICH');
  setChip(chips.syrup, 'syrup', (pail * 12).toFixed(1) + ' L');
}

let t0 = null;
function frame(nowMs) {
  if (t0 === null) t0 = nowMs;
  const t = ((nowMs - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}
render(0);
requestAnimationFrame(frame);
