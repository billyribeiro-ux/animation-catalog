/**
 * Boot buff mirror shine. A chamois cloth rides the pointer across a dress boot; while it
 * rests it works small circular buffing passes, and every pass lays down wax and gloss.
 * The dull leather gradually mirrors the room — the table lamp on one side, the dusk
 * window on the other — first as a soft haze, then, with polish layers, as a sharp
 * reflection. Gloss and sharpness are painted into two alpha masks with distance-based
 * stamps, so the build-up is identical at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_RADIUS = 26;      // px radius of the cloth's circular buffing pass
const ORBIT_SPEED = 5.0;      // rad/s of the buffing orbit
const CLOTH_STIFFNESS = 10;   // how tightly the cloth follows the pointer (1/s)
const STAMP_EVERY = 7;        // px of cloth travel between gloss stamps
const GLOSS_PER_PX = 0.009;   // shine alpha laid per px of buffing travel
const DEPTH_PER_PX = 0.0035;  // polish depth laid per px of buffing travel
const STREAK_SHARE = 0.25;    // share of gloss kept when the cloth is merely passing
const HAZE_PER_RAD = 1.1;     // rad of orbiting between wax-haze puffs
const HAZE_LIFE = 1.5;        // seconds a haze puff lingers
const SAMPLE_EVERY = 0.4;     // seconds between shine read-outs
// Design space is 1280x720; the buffing zone is the chalk ring around the toe cap.
const ZONE = { x0: 560, y0: 190, w: 600, h: 420 };
const REST = { x: 860, y: 400 };
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const zoneEl = document.querySelector('[data-zone]');
const glossEl = document.querySelector('[data-gloss]');
const wordEl = document.querySelector('[data-word]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let W = 1, H = 1, U = 1, OX = 0, OY = 0;
let roomC, bootC, bootMaskC, mirrorSoft, mirrorSharp;
let shineMask, depthMask, shineX, depthX, tmpSoftC, tmpSharpC, brush, sampC;
let capCell = null, capCells = 0;
const bootPathD = buildBootPath();
const clothPathD = buildClothPath();

const pointer = { x: REST.x, y: REST.y, has: false };
const anchor = { x: REST.x, y: REST.y };
let theta = 0, clothX = REST.x, clothY = REST.y, clothRot = 0, engaged = false;
let hazes = [], squeaks = [];
let hazeAcc = 0, last = null, nowS = 0;
let sampleTimer = 0, gloss = 0, depthMean = 0;
let lastGlossTxt = '', lastWordTxt = '';

function buildBootPath() {
  const p = new Path2D();
  p.moveTo(548, 64);
  p.lineTo(836, 64);
  p.bezierCurveTo(850, 140, 846, 240, 884, 320);
  p.bezierCurveTo(936, 376, 1040, 434, 1148, 496);
  p.bezierCurveTo(1184, 520, 1172, 572, 1116, 598);
  p.lineTo(642, 608);
  p.bezierCurveTo(586, 606, 556, 572, 552, 520);
  p.closePath();
  return p;
}

function buildClothPath() {
  const p = new Path2D();
  p.moveTo(-40, -6);
  p.bezierCurveTo(-44, -26, -20, -36, 2, -32);
  p.bezierCurveTo(24, -28, 40, -30, 44, -12);
  p.bezierCurveTo(48, 4, 36, 22, 12, 26);
  p.bezierCurveTo(-12, 30, -36, 16, -40, -6);
  p.closePath();
  return p;
}

function designTransform(x) {
  x.setTransform(DPR * U, 0, 0, DPR * U, DPR * OX, DPR * OY);
}

function paintRoom(x) {
  const wg = x.createLinearGradient(0, 0, 0, 720);
  wg.addColorStop(0, '#1a221c');
  wg.addColorStop(0.72, '#131a15');
  wg.addColorStop(1, '#0e130f');
  x.fillStyle = wg;
  x.fillRect(-OX / U, -OY / U, W / U, H / U);
  let g = x.createRadialGradient(1065, 180, 40, 1065, 180, 430);
  g.addColorStop(0, 'rgba(246,217,152,0.13)');
  g.addColorStop(1, 'rgba(246,217,152,0)');
  x.fillStyle = g;
  x.fillRect(-OX / U, -OY / U, W / U, H / U);
  // wainscot rail, baseboard, floor
  x.fillStyle = '#222b23';
  x.fillRect(-OX / U, 508, W / U, 7);
  x.fillStyle = 'rgba(255,240,210,0.05)';
  x.fillRect(-OX / U, 508, W / U, 1.5);
  x.fillStyle = '#10160f';
  x.fillRect(-OX / U, 540, W / U, 18);
  const fg = x.createLinearGradient(0, 558, 0, 720);
  fg.addColorStop(0, '#1c130c');
  fg.addColorStop(1, '#120b07');
  x.fillStyle = fg;
  x.fillRect(-OX / U, 558, W / U, H / U);
  x.strokeStyle = 'rgba(0,0,0,0.35)';
  x.lineWidth = 1.5;
  [585, 620, 660, 704].forEach((fy) => {
    x.beginPath();
    x.moveTo(-OX / U, fy);
    x.lineTo(W / U, fy);
    x.stroke();
  });
  // the room's dusk window — the thing the toe cap will mirror
  x.fillStyle = '#0b0805';
  x.fillRect(892, 44, 360, 268);
  const panes = [[904, 56], [1056, 56], [904, 188], [1056, 188]];
  panes.forEach(([px, py], i) => {
    const pg = x.createLinearGradient(px, py, px + 152, py + 120);
    pg.addColorStop(0, i % 2 ? '#eec987' : '#f7dc9e');
    pg.addColorStop(1, i % 2 ? '#d9a45f' : '#e6bd74');
    x.fillStyle = pg;
    x.fillRect(px, py, 152, 120);
  });
  x.fillStyle = '#0b0805';
  x.fillRect(1040, 44, 14, 268);
  x.fillRect(892, 170, 360, 14);
  x.strokeStyle = '#0b0805';
  x.lineWidth = 12;
  x.strokeRect(898, 50, 348, 256);
  x.fillStyle = '#241a10';
  x.fillRect(880, 308, 384, 14);
  x.fillStyle = 'rgba(255,230,190,0.08)';
  x.fillRect(880, 308, 384, 2);
  // stool and table lamp — the other thing the leather will mirror
  x.strokeStyle = '#241a10';
  x.lineWidth = 5;
  x.beginPath();
  x.moveTo(140, 700);
  x.lineTo(162, 634);
  x.moveTo(202, 700);
  x.lineTo(180, 634);
  x.stroke();
  x.fillStyle = '#2a1d10';
  x.beginPath();
  x.ellipse(171, 632, 42, 9, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#3a2c18';
  x.beginPath();
  x.ellipse(171, 626, 16, 5, 0, 0, Math.PI * 2);
  x.fill();
  x.fillRect(167, 596, 8, 30);
  x.beginPath();
  x.moveTo(137, 556);
  x.lineTo(205, 556);
  x.lineTo(191, 596);
  x.lineTo(151, 596);
  x.closePath();
  x.fillStyle = '#38291a';
  x.fill();
  x.strokeStyle = '#584024';
  x.lineWidth = 2;
  x.stroke();
  x.fillStyle = 'rgba(255,217,143,0.85)';
  x.beginPath();
  x.ellipse(171, 598, 24, 7, 0, 0, Math.PI * 2);
  x.fill();
  // boot's shadow on the floor
  x.fillStyle = 'rgba(0,0,0,0.42)';
  x.beginPath();
  x.ellipse(880, 650, 310, 15, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = 'rgba(0,0,0,0.3)';
  x.beginPath();
  x.ellipse(860, 650, 230, 10, 0, 0, Math.PI * 2);
  x.fill();
}

function paintBoot(x) {
  // sole and heel
  x.fillStyle = '#17100b';
  x.beginPath();
  x.roundRect(592, 596, 104, 46, 8);
  x.fill();
  x.beginPath();
  x.moveTo(600, 602);
  x.bezierCurveTo(900, 614, 1080, 612, 1136, 600);
  x.bezierCurveTo(1172, 592, 1176, 622, 1150, 636);
  x.lineTo(640, 642);
  x.bezierCurveTo(604, 640, 592, 622, 600, 602);
  x.closePath();
  x.fill();
  // welt stitching
  x.strokeStyle = 'rgba(226,190,140,0.5)';
  x.lineWidth = 2.5;
  x.setLineDash([8, 7]);
  x.beginPath();
  x.moveTo(642, 604);
  x.quadraticCurveTo(890, 612, 1128, 600);
  x.stroke();
  x.setLineDash([]);
  // upper leather
  const ug = x.createLinearGradient(0, 64, 0, 610);
  ug.addColorStop(0, '#6e3122');
  ug.addColorStop(0.5, '#522014');
  ug.addColorStop(1, '#38130c');
  x.fillStyle = ug;
  x.fill(bootPathD);
  x.save();
  x.clip(bootPathD);
  let ao = x.createLinearGradient(0, 300, 0, 610);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(1, 'rgba(0,0,0,0.38)');
  x.fillStyle = ao;
  x.fillRect(500, 300, 700, 320);
  let tl = x.createLinearGradient(0, 64, 0, 230);
  tl.addColorStop(0, 'rgba(255,214,170,0.15)');
  tl.addColorStop(1, 'rgba(255,214,170,0)');
  x.fillStyle = tl;
  x.fillRect(500, 64, 700, 170);
  let ts = x.createRadialGradient(1050, 470, 20, 1050, 470, 160);
  ts.addColorStop(0, 'rgba(255,190,130,0.10)');
  ts.addColorStop(1, 'rgba(255,190,130,0)');
  x.fillStyle = ts;
  x.beginPath();
  x.arc(1050, 470, 160, 0, Math.PI * 2);
  x.fill();
  for (let i = 0; i < 1200; i++) {
    x.fillStyle = `rgba(16,6,3,${rand(0.05, 0.13)})`;
    x.beginPath();
    x.arc(rand(548, 1176), rand(64, 610), rand(0.8, 1.6), 0, Math.PI * 2);
    x.fill();
  }
  for (let i = 0; i < 60; i++) {
    x.strokeStyle = `rgba(20,8,4,${rand(0.05, 0.1)})`;
    x.lineWidth = 1.2;
    const gx = rand(560, 1150), gy = rand(80, 590);
    x.beginPath();
    x.moveTo(gx, gy);
    x.quadraticCurveTo(gx + rand(-20, 20), gy + rand(8, 26), gx + rand(-30, 30), gy + rand(20, 44));
    x.stroke();
  }
  // Chelsea elastic gusset with ribs
  x.fillStyle = '#1a141a';
  x.beginPath();
  x.roundRect(566, 96, 68, 216, 12);
  x.fill();
  x.strokeStyle = 'rgba(120,110,130,0.25)';
  x.lineWidth = 1.6;
  for (let rx = 574; rx <= 626; rx += 7) {
    x.beginPath();
    x.moveTo(rx, 104);
    x.lineTo(rx, 304);
    x.stroke();
  }
  x.strokeStyle = 'rgba(0,0,0,0.4)';
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(566, 96, 68, 216, 12);
  x.stroke();
  // pull tab
  x.fillStyle = '#4a1d13';
  x.beginPath();
  x.roundRect(560, 40, 58, 28, 12);
  x.fill();
  // toe cap seam
  x.strokeStyle = 'rgba(255,215,170,0.35)';
  x.lineWidth = 2;
  x.setLineDash([7, 6]);
  x.beginPath();
  x.moveTo(952, 428);
  x.quadraticCurveTo(1000, 480, 1006, 600);
  x.stroke();
  x.strokeStyle = 'rgba(255,215,170,0.18)';
  x.beginPath();
  x.moveTo(960, 426);
  x.quadraticCurveTo(1008, 478, 1014, 598);
  x.stroke();
  x.setLineDash([]);
  x.restore();
  // rim light from the lamp side
  x.strokeStyle = 'rgba(224,180,106,0.28)';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(548, 66);
  x.lineTo(552, 518);
  x.stroke();
  x.strokeStyle = 'rgba(255,210,160,0.2)';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(548, 65);
  x.lineTo(836, 65);
  x.stroke();
}

// The panorama the leather mirrors: lamp on the left, dusk window on the right.
function paintPano(x) {
  const g = x.createLinearGradient(0, 0, 0, 420);
  g.addColorStop(0, '#3a2a1a');
  g.addColorStop(0.55, '#241a10');
  g.addColorStop(1, '#15100a');
  x.fillStyle = g;
  x.fillRect(0, 0, 600, 420);
  const lg = x.createRadialGradient(105, 235, 6, 105, 235, 150);
  lg.addColorStop(0, 'rgba(255,214,142,0.95)');
  lg.addColorStop(0.35, 'rgba(240,170,90,0.5)');
  lg.addColorStop(1, 'rgba(240,170,90,0)');
  x.fillStyle = lg;
  x.beginPath();
  x.arc(105, 235, 150, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#ffe6b0';
  x.beginPath();
  x.arc(105, 235, 24, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = 'rgba(0,0,0,0.35)';
  x.fillRect(0, 310, 195, 6);
  x.fillStyle = '#0c0906';
  x.fillRect(200, 40, 360, 320);
  const panes = [[212, 52], [364, 52], [212, 184], [364, 184]];
  panes.forEach(([px, py], i) => {
    const pg = x.createLinearGradient(px, py, px + 140, py + 120);
    pg.addColorStop(0, i % 2 ? '#eec987' : '#f7dc9e');
    pg.addColorStop(1, i % 2 ? '#d9a45f' : '#e6bd74');
    x.fillStyle = pg;
    x.fillRect(px, py, 140, 120);
  });
  x.fillStyle = '#0c0906';
  x.fillRect(356, 40, 12, 320);
  x.fillRect(200, 176, 360, 12);
  x.strokeStyle = '#0c0906';
  x.lineWidth = 10;
  x.strokeRect(206, 46, 348, 308);
  x.fillStyle = 'rgba(0,0,0,0.4)';
  x.fillRect(188, 360, 384, 8);
}

function buildMirrors() {
  const pano = document.createElement('canvas');
  pano.width = ZONE.w;
  pano.height = ZONE.h;
  paintPano(pano.getContext('2d'));
  mirrorSoft = document.createElement('canvas');
  mirrorSoft.width = ZONE.w;
  mirrorSoft.height = ZONE.h;
  const sx = mirrorSoft.getContext('2d');
  sx.filter = 'blur(7px)';
  sx.drawImage(pano, 0, 0);
  sx.filter = 'none';
  mirrorSharp = document.createElement('canvas');
  mirrorSharp.width = ZONE.w;
  mirrorSharp.height = ZONE.h;
  const hx = mirrorSharp.getContext('2d');
  hx.drawImage(pano, 0, 0);
  hx.fillStyle = 'rgba(255,244,214,0.3)';
  hx.fillRect(252, 72, 112, 120);
  hx.fillRect(404, 204, 112, 120);
  hx.strokeStyle = 'rgba(255,248,228,0.5)';
  hx.lineWidth = 14;
  hx.beginPath();
  hx.moveTo(150, 330);
  hx.lineTo(430, 80);
  hx.stroke();
}

function stampBrush(xc, px, py, scale, alpha) {
  const r = 68 * scale;
  xc.globalAlpha = alpha;
  xc.drawImage(brush, px - ZONE.x0 - r, py - ZONE.y0 - r, r * 2, r * 2);
  xc.globalAlpha = 1;
}

function compSoft() {
  const x = tmpSoftC.getContext('2d');
  x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, ZONE.w, ZONE.h);
  x.drawImage(shineMask, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.drawImage(mirrorSoft, 0, 0);
  x.globalCompositeOperation = 'destination-out';
  x.drawImage(depthMask, 0, 0);
  x.globalCompositeOperation = 'source-over';
}

function compSharp() {
  const x = tmpSharpC.getContext('2d');
  x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, ZONE.w, ZONE.h);
  x.drawImage(depthMask, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.drawImage(mirrorSharp, 0, 0);
  x.globalCompositeOperation = 'source-over';
}

function inZone(px, py, pad) {
  return Math.abs(px - (ZONE.x0 + ZONE.w / 2)) < ZONE.w / 2 + pad && Math.abs(py - (ZONE.y0 + ZONE.h / 2)) < ZONE.h / 2 + pad;
}

function sample() {
  const x = sampC.getContext('2d');
  x.clearRect(0, 0, 80, 56);
  x.drawImage(shineMask, 0, 0, 80, 56);
  const sd = x.getImageData(0, 0, 80, 56).data;
  x.clearRect(0, 0, 80, 56);
  x.drawImage(depthMask, 0, 0, 80, 56);
  const dd = x.getImageData(0, 0, 80, 56).data;
  let buffed = 0, depthSum = 0;
  for (let i = 0; i < 80 * 56; i++) {
    if (!capCell[i]) continue;
    if (sd[i * 4 + 3] > 70) {
      buffed++;
      depthSum += dd[i * 4 + 3] / 255;
    }
  }
  gloss = capCells ? buffed / capCells : 0;
  depthMean = buffed ? depthSum / buffed : 0;
  const gt = String(Math.round(gloss * 100));
  if (gt !== lastGlossTxt) {
    lastGlossTxt = gt;
    glossEl.textContent = gt;
  }
  const word = buffed === 0 ? 'dull leather' : depthMean >= 0.52 ? 'mirror polish' : 'wax satin';
  if (word !== lastWordTxt) {
    lastWordTxt = word;
    wordEl.textContent = word;
  }
}

function chalk(x) {
  x.strokeStyle = 'rgba(240,230,205,0.42)';
  x.lineWidth = 1.6;
  x.setLineDash([10, 9]);
  x.beginPath();
  x.ellipse(ZONE.x0 + ZONE.w / 2, ZONE.y0 + ZONE.h / 2, ZONE.w / 2, ZONE.h / 2, 0, 0, Math.PI * 2);
  x.stroke();
  x.setLineDash([]);
  x.fillStyle = 'rgba(240,230,205,0.55)';
  x.font = '600 12px Inter, system-ui, sans-serif';
  x.textAlign = 'center';
  x.fillText('B U F F   T H E   C A P   —   S M A L L   C I R C L E S', ZONE.x0 + ZONE.w / 2, 678);
  x.textAlign = 'left';
}

function drawCloth(x) {
  x.save();
  x.fillStyle = 'rgba(0,0,0,0.38)';
  x.beginPath();
  x.ellipse(clothX + 5, clothY + 16, 46, 13, 0, 0, Math.PI * 2);
  x.fill();
  x.translate(clothX, clothY);
  x.rotate(clothRot);
  x.fillStyle = '#e8dcc4';
  x.fill(clothPathD);
  x.strokeStyle = 'rgba(120,100,70,0.55)';
  x.lineWidth = 1.5;
  x.stroke(clothPathD);
  x.strokeStyle = 'rgba(150,128,92,0.65)';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(-24, -10);
  x.quadraticCurveTo(0, 2, 24, -8);
  x.moveTo(-14, 12);
  x.quadraticCurveTo(6, 18, 26, 6);
  x.stroke();
  x.fillStyle = '#d5c3a2';
  x.beginPath();
  x.moveTo(30, -20);
  x.lineTo(44, -12);
  x.lineTo(34, -4);
  x.closePath();
  x.fill();
  x.restore();
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(roomC, 0, 0, W, H);
  // flickering lamp glow on the wall
  ctx.save();
  designTransform(ctx);
  const fl = 0.8 + 0.2 * Math.sin(nowS * 2.1) * Math.sin(nowS * 0.7);
  const g = ctx.createRadialGradient(171, 596, 8, 171, 596, 150);
  g.addColorStop(0, `rgba(255,196,120,${0.2 * fl})`);
  g.addColorStop(1, 'rgba(255,196,120,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(171, 596, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.drawImage(bootC, 0, 0, W, H);
  compSoft();
  compSharp();
  ctx.save();
  designTransform(ctx);
  ctx.save();
  ctx.clip(bootPathD);
  ctx.drawImage(tmpSoftC, ZONE.x0, ZONE.y0, ZONE.w, ZONE.h);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgba(168,112,66,0.22)';
  ctx.fillRect(ZONE.x0, ZONE.y0, ZONE.w, ZONE.h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(tmpSharpC, ZONE.x0, ZONE.y0, ZONE.w, ZONE.h);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgba(205,155,105,0.14)';
  ctx.fillRect(ZONE.x0, ZONE.y0, ZONE.w, ZONE.h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  chalk(ctx);
  hazes.forEach((h) => {
    const f = h.age / HAZE_LIFE;
    const a = 0.16 * (1 - f);
    const r = 16 + f * 30;
    ctx.fillStyle = `rgba(244,230,198,${a})`;
    ctx.beginPath();
    ctx.arc(h.x, h.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,244,214,${a * 0.9})`;
    ctx.beginPath();
    ctx.arc(h.x, h.y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  });
  squeaks.forEach((s) => {
    const a = 0.55 * (1 - s.age / 0.3);
    ctx.strokeStyle = `rgba(255,242,214,${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 10, s.a - 0.6, s.a + 0.6);
    ctx.stroke();
  });
  drawCloth(ctx);
  ctx.restore();
}

function frame(ts) {
  requestAnimationFrame(frame);
  const t = ts / 1000;
  const dt = last === null ? 0.016 : Math.min(0.1, Math.max(0.001, t - last));
  last = t;
  nowS = t;
  engaged = pointer.has && inZone(pointer.x, pointer.y, 120);
  const tx = engaged ? pointer.x : REST.x;
  const ty = engaged ? pointer.y : REST.y;
  const k = 1 - Math.exp(-dt * CLOTH_STIFFNESS);
  const nx = anchor.x + (tx - anchor.x) * k;
  const ny = anchor.y + (ty - anchor.y) * k;
  const moved = Math.hypot(nx - anchor.x, ny - anchor.y);
  if (engaged) {
    theta += ORBIT_SPEED * dt;
    hazeAcc += ORBIT_SPEED * dt;
    if (hazeAcc > HAZE_PER_RAD) {
      hazeAcc = 0;
      hazes.push({ x: clothX + rand(-20, 20), y: clothY + rand(-30, -8), age: 0 });
    }
  }
  anchor.x = nx;
  anchor.y = ny;
  const prevClothX = clothX, prevClothY = clothY;
  clothX = nx + Math.cos(theta) * ORBIT_RADIUS * (engaged ? 1 : 0);
  clothY = ny + Math.sin(theta) * ORBIT_RADIUS * 0.75 * (engaged ? 1 : 0);
  // buffing stamps laid by the cloth's own travel, so the build-up matches at any frame rate
  // (the orbit keeps buffing even while the pointer rests, which is when the gate captures)
  const cd = Math.hypot(clothX - prevClothX, clothY - prevClothY);
  if (cd > 0.5) {
    const steps = Math.max(1, Math.ceil(cd / STAMP_EVERY));
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const sx = prevClothX + (clothX - prevClothX) * f;
      const sy = prevClothY + (clothY - prevClothY) * f;
      if (engaged) {
        stampBrush(shineX, sx, sy, 1, GLOSS_PER_PX * STAMP_EVERY);
        stampBrush(depthX, sx, sy, 1, DEPTH_PER_PX * STAMP_EVERY);
      } else {
        stampBrush(shineX, sx, sy, 0.72, GLOSS_PER_PX * STAMP_EVERY * STREAK_SHARE);
        stampBrush(depthX, sx, sy, 0.72, DEPTH_PER_PX * STAMP_EVERY * STREAK_SHARE * 0.4);
      }
    }
    if (cd / dt > 480) {
      squeaks.push({
        x: prevClothX,
        y: prevClothY,
        a: Math.atan2(clothY - prevClothY, clothX - prevClothX),
        age: 0,
      });
    }
  }
  clothRot += (Math.sin(theta * 2) * 0.25 + (engaged ? Math.sin(theta) * 0.2 : 0) - clothRot) * Math.min(1, dt * 6);
  for (let i = hazes.length - 1; i >= 0; i--) {
    hazes[i].age += dt;
    hazes[i].y -= 12 * dt;
    if (hazes[i].age > HAZE_LIFE) hazes.splice(i, 1);
  }
  for (let i = squeaks.length - 1; i >= 0; i--) {
    squeaks[i].age += dt;
    if (squeaks[i].age > 0.3) squeaks.splice(i, 1);
  }
  sampleTimer += dt;
  if (sampleTimer > SAMPLE_EVERY) {
    sampleTimer = 0;
    sample();
  }
  draw();
}

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(320, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = clamp(Math.min(W / 1280, H / 720), 0.55, 1.5);
  OX = (W - 1280 * U) / 2;
  OY = (H - 720 * U) / 2;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    return c;
  };
  roomC = mk();
  bootC = mk();
  const rx = roomC.getContext('2d');
  designTransform(rx);
  paintRoom(rx);
  const bx = bootC.getContext('2d');
  designTransform(bx);
  paintBoot(bx);
  bootMaskC = mk();
  const mx = bootMaskC.getContext('2d');
  designTransform(mx);
  mx.fillStyle = '#fff';
  mx.fill(bootPathD);
  buildMirrors();
  shineMask = document.createElement('canvas');
  shineMask.width = ZONE.w;
  shineMask.height = ZONE.h;
  depthMask = document.createElement('canvas');
  depthMask.width = ZONE.w;
  depthMask.height = ZONE.h;
  shineX = shineMask.getContext('2d');
  depthX = depthMask.getContext('2d');
  tmpSoftC = document.createElement('canvas');
  tmpSoftC.width = ZONE.w;
  tmpSoftC.height = ZONE.h;
  tmpSharpC = document.createElement('canvas');
  tmpSharpC.width = ZONE.w;
  tmpSharpC.height = ZONE.h;
  brush = document.createElement('canvas');
  brush.width = 140;
  brush.height = 140;
  const bxc = brush.getContext('2d');
  const bg = bxc.createRadialGradient(70, 70, 4, 70, 70, 70);
  bg.addColorStop(0, 'rgba(255,255,255,0.9)');
  bg.addColorStop(0.45, 'rgba(255,255,255,0.5)');
  bg.addColorStop(1, 'rgba(255,255,255,0)');
  bxc.fillStyle = bg;
  bxc.beginPath();
  bxc.arc(70, 70, 70, 0, Math.PI * 2);
  bxc.fill();
  if (!sampC) {
    sampC = document.createElement('canvas');
    sampC.width = 80;
    sampC.height = 56;
  }
  // which sample cells are both inside the chalk ring and on the boot upper
  const zsx = OX + ZONE.x0 * U, zsy = OY + ZONE.y0 * U;
  const zsw = ZONE.w * U, zsh = ZONE.h * U;
  capCell = new Array(80 * 56).fill(false);
  capCells = 0;
  const si = sampC.getContext('2d');
  si.clearRect(0, 0, 80, 56);
  si.drawImage(bootMaskC, zsx * DPR, zsy * DPR, zsw * DPR, zsh * DPR, 0, 0, 80, 56);
  const bd = si.getImageData(0, 0, 80, 56).data;
  for (let iy = 0; iy < 56; iy++) {
    for (let ix = 0; ix < 80; ix++) {
      const i = iy * 80 + ix;
      const ex = ((ix + 0.5) / 80) * 2 - 1;
      const ey = ((iy + 0.5) / 56) * 2 - 1;
      if (ex * ex + ey * ey <= 1 && bd[i * 4 + 3] > 120) {
        capCell[i] = true;
        capCells++;
      }
    }
  }
  zoneEl.style.left = `${zsx}px`;
  zoneEl.style.top = `${zsy}px`;
  zoneEl.style.width = `${zsw}px`;
  zoneEl.style.height = `${zsh}px`;
  gloss = 0;
  depthMean = 0;
  hazes = [];
  squeaks = [];
  sample();
}

window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX - OX) / U;
  pointer.y = (e.clientY - OY) / U;
  pointer.has = true;
}, { passive: true });

new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
