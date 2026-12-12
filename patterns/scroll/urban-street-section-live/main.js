/**
 * Urban street section, live. A pinned canvas holds one cut through a city block; the scroll
 * position sets how deep the cut looks, and every level keeps a small clock-driven motion so
 * the section always reads as inhabited. Each frame is a pure function of (progress, time).
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // not used in draw, kept for the catalog knob: track height is set in CSS
const FLICKER_RATE = 2.4; // seconds per window on/off cycle
const TRAIN_SWING = 5.2; // seconds for one back-and-forth pass of the tube train
const RAT_RANGE = 88; // px the rat roams either side of the maintenance lamp
// ---------------------------------------------------------------------------------------------

const WORLD_H = 1872; // design px of the whole cut; the screen shows 720 design px of it

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthOut = document.querySelector('[data-depth]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let dw = 1280; // screen width in design px
let deco = null;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildDeco(w) {
  const rnd = mulberry(11);
  const windows = [];
  for (let c = 0; c < 6; c++)
    for (let r = 0; r < 7; r++)
      windows.push({ x: w * 0.315 + c * 40 + 7, y: 228 + r * 46, ph: ((c * 3 + r * 5) % 10) / 10 });
  for (let c = 0; c < 7; c++)
    for (let r = 0; r < 8; r++)
      windows.push({ x: w * 0.655 + c * 41 + 7, y: 192 + r * 42, ph: ((c * 7 + r * 3) % 10) / 10 });
  const fleck = [];
  const scatter = (n, y0, y1) => {
    for (let i = 0; i < n; i++) fleck.push([rnd() * w, y0 + rnd() * (y1 - y0), 1 + rnd() * 2.4]);
  };
  scatter(50, 745, 860);
  scatter(60, 1150, 1275);
  scatter(60, 1640, 1850);
  const roots = [];
  for (let i = 0; i < 7; i++) {
    const x = rnd() * w;
    const pts = [];
    for (let k = 0; k <= 4; k++) pts.push([x + (rnd() - 0.5) * 60, 745 + k * 28 + rnd() * 10]);
    roots.push(pts);
  }
  const boulders = [];
  for (let i = 0; i < 5; i++) boulders.push([rnd() * w, 1700 + rnd() * 120, 26 + rnd() * 60, 16 + rnd() * 30]);
  const fossils = [];
  for (let i = 0; i < 4; i++) fossils.push([rnd() * w, 1660 + rnd() * 170, 7 + rnd() * 6]);
  const stars = [];
  for (let i = 0; i < 16; i++) stars.push([rnd() * w, 12 + rnd() * 150, 0.6 + rnd() * 1.4, rnd() * 6]);
  return { windows, fleck, roots, boulders, fossils, stars };
}

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  const s = h / 720;
  ctx.setTransform(DPR * s, 0, 0, DPR * s, 0, 0);
  dw = w / s;
  deco = buildDeco(dw);
}

const rect = (x, y, w, h, c) => {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
};
const dot = (x, y, r, c) => {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

function drawSky(t) {
  const g = ctx.createLinearGradient(0, 0, 0, 190);
  g.addColorStop(0, '#131726');
  g.addColorStop(0.72, '#332a3d');
  g.addColorStop(1, '#4b3243');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, dw, 190);
  deco.stars.forEach(([x, y, r, ph]) => dot(x, y, r, `rgba(226,222,205,${0.35 + 0.3 * Math.sin(t * 1.4 + ph)})`));
  dot(dw * 0.885, 64, 24, 'rgba(228,222,203,0.14)');
  dot(dw * 0.885, 64, 14, '#e4decb');
}

function tank(x, baseY, w, h) {
  rect(x, baseY - h, w, h, '#575049');
  rect(x, baseY - h, w, 6, '#69615a');
  rect(x + 4, baseY - h * 0.62, w - 8, 4, '#3f3a35');
  rect(x + 4, baseY - h * 0.3, w - 8, 4, '#3f3a35');
}

function drawFlats(t) {
  rect(dw * 0.3, 210, dw * 0.32, 450, '#37303e');
  rect(dw * 0.3, 202, dw * 0.32, 10, '#453d4c');
  rect(dw * 0.64, 150, dw * 0.34, 510, '#3e3542');
  rect(dw * 0.64, 142, dw * 0.34, 10, '#4c4252');
  deco.windows.forEach((wd) => {
    const lit = (t / FLICKER_RATE + wd.ph * 7) % 1 < 0.62;
    if (lit) {
      rect(wd.x - 5, wd.y - 5, 37, 44, 'rgba(255,190,120,0.16)');
      rect(wd.x, wd.y, 27, 34, '#ffc37a');
      rect(wd.x, wd.y, 27, 5, '#ffe3b4');
    } else rect(wd.x, wd.y, 27, 34, '#191c26');
  });
  tank(dw * 0.36, 202, 44, 46);
  tank(dw * 0.85, 142, 50, 52);
  rect(dw * 0.52, 178, 22, 24, '#4a443e');
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.35 + i * 0.33) % 1;
    dot(dw * 0.525 + Math.sin(ph * 9 + i) * 8, 174 - ph * 74, 4 + ph * 9, `rgba(200,204,216,${(1 - ph) * 0.22})`);
  }
  ctx.strokeStyle = '#574e58';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dw * 0.7, 142);
  ctx.lineTo(dw * 0.7, 84);
  ctx.stroke();
  if (t % 1.8 < 0.5) {
    dot(dw * 0.7, 80, 4, '#e05a4a');
    dot(dw * 0.7, 80, 9, 'rgba(224,90,74,0.25)');
  }
}

function drawShops(t) {
  rect(0, 540, dw, 120, '#2a2432');
  rect(0, 540, dw, 6, '#463c4e');
  [
    [0.365, 0.17],
    [0.565, 0.16],
    [0.755, 0.19],
  ].forEach(([u, uw], idx) => {
    const x = dw * u;
    const w = dw * uw;
    rect(x, 560, w, 100, '#181322');
    rect(x + 8, 572, w - 16, 56, 'rgba(255,205,140,0.82)');
    for (let m = 1; m < 3; m++) rect(x + 8 + ((w - 16) / 3) * m - 2, 572, 4, 56, '#181322');
    rect(x + w / 2 - 14, 636, 28, 24, '#241d2e');
    for (let s = 0; s < 7; s++) rect(x + 4 + s * ((w - 8) / 7), 550, (w - 8) / 7 - 2, 12, s % 2 ? '#d8cfc0' : '#8a4a3a');
    const on = idx === 1 ? 0.45 + 0.4 * Math.sin(t * 8.5) : 0.62;
    rect(x + 10, 544, w - 20, 6, idx === 1 ? `rgba(106,223,200,${on})` : `rgba(216,178,74,${on})`);
  });
}

function drawStreet(t) {
  rect(0, 660, dw, 75, '#262a33');
  rect(0, 660, dw, 8, '#3d434f');
  for (let x = 20; x < dw; x += 64) rect(x, 702, 30, 5, 'rgba(202,191,158,0.75)');
  [
    [0.78, 96],
    [0.9, 84],
  ].forEach(([u, len]) => {
    const x = dw * u;
    rect(x, 668, len, 22, '#171a22');
    rect(x + len * 0.2, 658, len * 0.5, 12, '#171a22');
    rect(x + len * 0.24, 660, len * 0.42, 8, '#2c3140');
  });
  dot(dw * 0.47, 676, 9, '#1d2129');
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.3 + i * 0.5) % 1;
    dot(dw * 0.47 + Math.sin(ph * 7) * 5, 668 - ph * 52, 4 + ph * 7, `rgba(200,204,216,${(1 - ph) * 0.14})`);
  }
  rect(dw * 0.68, 620, 4, 40, '#171a22');
  rect(dw * 0.68 - 8, 616, 20, 6, '#171a22');
  dot(dw * 0.68, 622, 3.5, '#ffd9a0');
  dot(dw * 0.68, 700, 30, 'rgba(255,217,160,0.1)');
}

function drawSoil() {
  rect(0, 735, dw, 135, '#2e2418');
  rect(0, 735, dw, 4, '#4a3a24');
  ctx.strokeStyle = '#4a3820';
  ctx.lineWidth = 2;
  deco.roots.forEach((pts) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    pts.forEach((pt) => ctx.lineTo(pt[0], pt[1]));
    ctx.stroke();
  });
  rect(0, 786, dw, 12, '#4e5a66');
  for (let x = 30; x < dw; x += 90) rect(x, 786, 8, 12, '#39434d');
  rect(0, 830, dw, 9, 'rgba(160,124,52,0.85)');
  deco.fleck.filter((f) => f[1] < 900).forEach(([x, y, r]) => dot(x, y, r, '#241c12'));
}

const DUCT_COLORS = ['#d96a38', '#38b0a0', '#d4b03e', '#4a78c4', '#58a048', '#c44e5e'];

function drawDucts(t) {
  rect(0, 870, dw, 120, '#54545c');
  rect(6, 886, dw - 12, 88, '#191b22');
  DUCT_COLORS.forEach((c, i) => {
    const y = 894 + i * 13;
    rect(6, y, dw - 12, 9, c);
    rect(6, y, dw - 12, 3, 'rgba(255,255,255,0.28)');
    for (let k = 0; k < 3; k++) {
      const x = (((i * 230 + k * 260 + t * 76) % (dw + 140)) + dw + 140) % (dw + 140) - 70;
      rect(x - 8, y + 1, 26, 7, 'rgba(255,248,216,0.28)');
      rect(x, y + 2, 11, 5, '#fff8d8');
    }
  });
  rect(dw * 0.62, 892, 36, 74, '#5a5a62');
  rect(dw * 0.62 + 4, 898, 28, 62, '#46464e');
}

function drawTube(t) {
  rect(0, 990, dw, 150, '#1a1518');
  ctx.fillStyle = '#0f1018';
  ctx.beginPath();
  ctx.moveTo(dw * 0.05, 1140);
  ctx.lineTo(dw * 0.05, 1060);
  ctx.quadraticCurveTo(dw * 0.5, 980, dw * 0.95, 1060);
  ctx.lineTo(dw * 0.95, 1140);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a3038';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(dw * 0.05, 1146);
  ctx.lineTo(dw * 0.05, 1060);
  ctx.quadraticCurveTo(dw * 0.5, 972, dw * 0.95, 1060);
  ctx.lineTo(dw * 0.95, 1146);
  ctx.stroke();
  rect(dw * 0.05, 1096, dw * 0.9, 44, '#241f1c');
  for (let x = dw * 0.06; x < dw * 0.95; x += 26) rect(x, 1098, 5, 40, '#3a2e26');
  rect(dw * 0.05, 1102, dw * 0.9, 3, '#84848e');
  rect(dw * 0.05, 1112, dw * 0.9, 3, '#84848e');
  const ang = (t * Math.PI * 2) / TRAIN_SWING;
  const cx = dw * 0.5 + Math.sin(ang) * dw * 0.3;
  const dir = Math.cos(ang) >= 0 ? 1 : -1;
  ctx.fillStyle = '#b6b8c2';
  ctx.beginPath();
  ctx.roundRect(cx - 150, 1040, 300, 60, 10);
  ctx.fill();
  rect(cx - 150, 1050, 300, 8, '#c44e5e');
  for (let k = 0; k < 5; k++) rect(cx - 120 + k * 52, 1062, 34, 22, '#ffe2a6');
  dot(cx + dir * 146, 1094, 5, '#fff2c8');
  dot(cx + dir * 158, 1094, 12, 'rgba(255,242,200,0.22)');
  rect(cx - 120, 1098, 60, 12, '#1c1e26');
  rect(cx + 60, 1098, 60, 12, '#1c1e26');
}

function drawClay() {
  rect(0, 1140, dw, 145, '#3a2a1c');
  rect(0, 1140, dw, 4, '#4e3a26');
  deco.fleck.filter((f) => f[1] >= 1150 && f[1] < 1290).forEach(([x, y, r]) => dot(x, y, r, '#2c1f12'));
  for (let x = 0; x < dw; x += 210) rect(x, 1190 + (x % 90), 120, 3, '#2e2214');
}

function drawSewer(t) {
  rect(0, 1285, dw, 335, '#33261a');
  ctx.fillStyle = '#16110c';
  ctx.beginPath();
  ctx.moveTo(dw * 0.12, 1560);
  ctx.lineTo(dw * 0.12, 1360);
  ctx.quadraticCurveTo(dw * 0.5, 1286, dw * 0.9, 1360);
  ctx.lineTo(dw * 0.9, 1560);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a4130';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(dw * 0.12, 1566);
  ctx.lineTo(dw * 0.12, 1360);
  ctx.quadraticCurveTo(dw * 0.5, 1278, dw * 0.9, 1360);
  ctx.lineTo(dw * 0.9, 1566);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30,20,12,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const x = (1 - u) * (1 - u) * dw * 0.12 + 2 * (1 - u) * u * dw * 0.5 + u * u * dw * 0.9;
    const y = (1 - u) * (1 - u) * 1360 + 2 * (1 - u) * u * 1278 + u * u * 1360;
    ctx.beginPath();
    ctx.moveTo(x, y - 10);
    ctx.lineTo(x, y + 10);
    ctx.stroke();
  }
  rect(dw * 0.12, 1490, dw * 0.78, 36, '#463c32');
  rect(dw * 0.12, 1490, dw * 0.78, 4, '#5c4e40');
  rect(dw * 0.12, 1526, dw * 0.78, 34, '#26343c');
  rect(dw * 0.12, 1526, dw * 0.78, 3, '#4a7078');
  for (let k = 0; k < 9; k++) {
    const x = ((((k * 97 + t * 46) % (dw * 0.78)) + dw * 0.78) % (dw * 0.78)) + dw * 0.12;
    rect(x, 1534, 14, 3, `rgba(122,178,186,${0.35 + 0.3 * Math.sin(t * 3 + k)})`);
  }
  const lampX = dw * 0.72;
  rect(lampX - 2.5, 1400, 5, 90, '#241d14');
  rect(lampX - 12, 1388, 24, 16, '#2a2118');
  rect(lampX - 7, 1392, 14, 8, '#ffd990');
  dot(lampX, 1396, 34, 'rgba(255,217,144,0.26)');
  ctx.fillStyle = 'rgba(255,205,120,0.2)';
  ctx.beginPath();
  ctx.moveTo(lampX - 9, 1404);
  ctx.lineTo(lampX - 120, 1490);
  ctx.lineTo(lampX + 120, 1490);
  ctx.lineTo(lampX + 9, 1404);
  ctx.closePath();
  ctx.fill();
  rect(lampX - 120, 1488, 240, 4, 'rgba(255,205,120,0.28)');
  const rx = lampX + Math.sin(t * 0.55) * RAT_RANGE;
  const dirn = Math.cos(t * 0.55) >= 0 ? 1 : -1;
  ctx.fillStyle = '#17140f';
  ctx.beginPath();
  ctx.ellipse(rx, 1481, 19, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(rx + dirn * 17, 1478, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  dot(rx + dirn * 21, 1472.5, 2.6, '#17140f');
  ctx.strokeStyle = 'rgba(255,205,140,0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(rx - dirn * 2, 1478, 13, 5.5, 0, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.strokeStyle = '#17140f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(rx - dirn * 14, 1483);
  ctx.quadraticCurveTo(rx - dirn * 26, 1487, rx - dirn * 30, 1480);
  ctx.stroke();
  rect(lampX - 60, 1480, 10, 6, '#241d14');
  rect(lampX + 44, 1482, 8, 5, '#241d14');
}

function drawBedrock() {
  const g = ctx.createLinearGradient(0, 1620, 0, 1872);
  g.addColorStop(0, '#241b12');
  g.addColorStop(1, '#15100a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 1620, dw, 252);
  rect(0, 1620, dw, 4, '#3a2e1e');
  deco.boulders.forEach(([x, y, rx, ry]) => {
    ctx.fillStyle = '#33281c';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#463826';
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.2, y - ry * 0.35, rx * 0.5, ry * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = '#3f3222';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dw * 0.1, 1872);
  ctx.lineTo(dw * 0.42, 1700);
  ctx.lineTo(dw * 0.62, 1730);
  ctx.lineTo(dw * 0.9, 1624);
  ctx.stroke();
  deco.fossils.forEach(([x, y, r]) => {
    ctx.strokeStyle = '#4a3c28';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0.6, 4.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0.6, 4.2);
    ctx.stroke();
  });
  deco.fleck.filter((f) => f[1] >= 1640).forEach(([x, y, r]) => dot(x, y, r, '#0f0b06'));
}

let lastP = -1;
function frame(now) {
  const t = now / 1000;
  const range = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const p = Math.min(1, Math.max(0, (window.scrollY || 0) / range));
  const cam = p * (WORLD_H - 720);
  ctx.clearRect(0, 0, dw, 720);
  ctx.save();
  ctx.translate(0, -cam);
  drawSky(t);
  drawFlats(t);
  drawShops(t);
  drawStreet(t);
  drawSoil();
  drawDucts(t);
  drawTube(t);
  drawClay();
  drawSewer(t);
  drawBedrock();
  ctx.restore();
  if (p !== lastP) {
    lastP = p;
    depthOut.textContent = `− ${String(Math.round(p * 34)).padStart(3, '0')} m`;
  }
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
