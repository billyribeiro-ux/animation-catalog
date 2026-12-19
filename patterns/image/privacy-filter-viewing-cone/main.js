/**
 * A monitor behind a micro-louver privacy filter. With no viewer in front of it the plate
 * sits near-black; the image only clears inside a narrow corridor that tracks the pointer,
 * falling back to black at the shoulders. Brightness per screen column comes from the
 * viewing angle between that column and the pointer, so the readout and the drawing share
 * one value.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VIEW_DIST = 460; // px, nominal eye distance the cone is drawn for
const FULL_DEG = 15; // deg off the pointer axis that stays fully clear
const DARK_DEG = 34; // deg off the pointer axis where the filter is fully black
const FLOOR = 0.08; // brightness the shoulders keep
const STANDBY = 0.1; // near-black with no viewer at the screen, as the copy promises
const FOLLOW = 9; // corridor follow rate toward the pointer
const RAMP = 8; // rate the screen clears once a viewer arrives
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleEl = document.querySelector('[data-angle]');
const corrEl = document.querySelector('[data-corr]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let screen = { x: 100, y: 100, w: 400, h: 240 };
let screenCX = 300;
let deskY = 400;
let plateC = null;
let compC = null;
let compCtx = null;
let vignetteC = null;
let poolC = null;
let ready = false;
let px = null;
let active = false;
let corridorX = null;
let view = 0;
let lastNow = 0;
let angleText = '—';
let corrText = 'standby';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w * DPR));
  c.height = Math.max(2, Math.round(h * DPR));
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  return [c, g];
}

const img = new Image();
img.decoding = 'async';
img.onload = () => {
  ready = true;
  buildPlate();
};
img.onerror = () => {
  ready = true;
  buildPlate();
};
img.src = '/assets/depth-color.jpg';

function buildPlate() {
  if (!ready || screen.w < 10) return;
  const [c, g] = makeCanvas(screen.w, screen.h);
  const iw = img.naturalWidth || 900;
  const ih = img.naturalHeight || 560;
  const s = Math.max(screen.w / iw, screen.h / ih);
  const dw = iw * s;
  const dh = ih * s;
  if (img.complete && img.naturalWidth) {
    g.drawImage(img, (screen.w - dw) / 2, (screen.h - dh) / 2, dw, dh);
  } else {
    const grad = g.createLinearGradient(0, 0, 0, screen.h);
    grad.addColorStop(0, '#31435e');
    grad.addColorStop(0.55, '#6a5a58');
    grad.addColorStop(1, '#222c3a');
    g.fillStyle = grad;
    g.fillRect(0, 0, screen.w, screen.h);
  }
  plateC = c;
  const comp = makeCanvas(screen.w, screen.h);
  compC = comp[0];
  compCtx = comp[1];
}

function buildStatics() {
  const [v] = makeCanvas(W, H);
  vignetteC = v;
  const vg = vignetteC.getContext('2d');
  vg.setTransform(DPR, 0, 0, DPR, 0, 0);
  const r = Math.max(W, H) * 0.75;
  const grad = vg.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, r);
  grad.addColorStop(0.55, 'rgba(5,7,9,0)');
  grad.addColorStop(1, 'rgba(5,7,9,0.55)');
  vg.fillStyle = grad;
  vg.fillRect(0, 0, W, H);

  const [p] = makeCanvas(128, 64);
  poolC = p;
  const pg = poolC.getContext('2d');
  const pgrad = pg.createRadialGradient(64, 32, 0, 64, 32, 64);
  pgrad.addColorStop(0, 'rgba(214,222,232,0.10)');
  pgrad.addColorStop(1, 'rgba(214,222,232,0)');
  pg.fillStyle = pgrad;
  pg.fillRect(0, 0, 128, 64);
}

function corridorValue(x) {
  const ang = Math.abs((Math.atan2(x - corridorX, VIEW_DIST) * 180) / Math.PI);
  let b;
  if (ang <= FULL_DEG) b = 1;
  else if (ang >= DARK_DEG) b = FLOOR;
  else {
    const f = (ang - FULL_DEG) / (DARK_DEG - FULL_DEG);
    b = FLOOR + (1 - FLOOR) * (1 - f * f * (3 - 2 * f));
  }
  return b * view + STANDBY * (1 - view);
}

function drawChip(text, colour) {
  ctx.font = `500 12px 'Inter Var'`;
  ctx.letterSpacing = '1.2px';
  const tw = ctx.measureText(text).width;
  const x = screen.x + 16;
  const y = screen.y + 14;
  ctx.fillStyle = 'rgba(9,11,15,0.82)';
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, tw + 24, 26, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.fillText(text, x + 12, y + 17);
  ctx.letterSpacing = '0px';
}

function render(nowMs) {
  if (!compC) return;
  const dt = lastNow ? Math.min(0.1, (nowMs - lastNow) / 1000) : 0.016;
  lastNow = nowMs;

  const target = px === null ? screenCX : clamp(px, screen.x + 70, screen.x + screen.w - 70);
  if (corridorX === null) corridorX = screenCX;
  corridorX += (target - corridorX) * (1 - Math.exp(-dt * FOLLOW));
  view += ((active ? 1 : 0) - view) * (1 - Math.exp(-dt * RAMP));

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const wall = ctx.createLinearGradient(0, 0, 0, deskY);
  wall.addColorStop(0, '#1d2126');
  wall.addColorStop(1, '#171a1f');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, deskY);
  ctx.fillStyle = '#12151a';
  ctx.fillRect(0, deskY, W, H - deskY);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, deskY, W, 1);
  ctx.drawImage(poolC, screenCX - 280, deskY - 40, 560, 150);

  // viewing cone projected on the desk: it travels with the viewer
  const eyeY = H * 0.965;
  const sBot = screen.y + screen.h;
  const wb = Math.tan((FULL_DEG * Math.PI) / 180) * (eyeY - sBot);
  const spread = 170;
  ctx.fillStyle = 'rgba(240,236,224,0.045)';
  ctx.beginPath();
  ctx.moveTo(corridorX - wb, sBot);
  ctx.lineTo(corridorX + wb, sBot);
  ctx.lineTo(corridorX + spread, eyeY);
  ctx.lineTo(corridorX - spread, eyeY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,236,224,0.22)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(corridorX - wb, sBot);
  ctx.lineTo(corridorX - spread, eyeY);
  ctx.moveTo(corridorX + wb, sBot);
  ctx.lineTo(corridorX + spread, eyeY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(corridorX, eyeY - 4, 3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(240,236,224,0.5)';
  ctx.fill();
  ctx.font = `400 10px 'Inter Var'`;
  ctx.letterSpacing = '1px';
  ctx.fillStyle = '#8a93a0';
  ctx.fillText('VIEWING CONE ±15°', screenCX + spread + 14, eyeY - 8);
  ctx.letterSpacing = '0px';

  // monitor body
  const bezel = { x: screen.x - 16, y: screen.y - 14, w: screen.w + 32, h: screen.h + 52 };
  const bezelBottom = bezel.y + bezel.h;
  ctx.save();
  ctx.shadowColor = 'rgba(4,6,8,0.6)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#0b0d10';
  ctx.beginPath();
  ctx.roundRect(bezel.x, bezel.y, bezel.w, bezel.h, 14);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bezel.x + 0.5, bezel.y + 0.5, bezel.w - 1, bezel.h - 1, 14);
  ctx.stroke();

  // the plate under the filter: image multiplied by the corridor brightness
  compCtx.globalCompositeOperation = 'source-over';
  compCtx.clearRect(0, 0, screen.w, screen.h);
  compCtx.drawImage(plateC, 0, 0, screen.w, screen.h);
  compCtx.globalCompositeOperation = 'multiply';
  const lut = compCtx.createLinearGradient(0, 0, screen.w, 0);
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const v = corridorValue(screen.x + (screen.w * i) / n);
    const b = Math.round(255 * v);
    lut.addColorStop(i / n, `rgb(${b},${b},${b})`);
  }
  compCtx.fillStyle = lut;
  compCtx.fillRect(0, 0, screen.w, screen.h);
  compCtx.globalCompositeOperation = 'source-over';
  ctx.drawImage(compC, screen.x, screen.y, screen.w, screen.h);

  ctx.save();
  ctx.beginPath();
  ctx.rect(screen.x, screen.y, screen.w, screen.h);
  ctx.clip();
  const sheen = ctx.createLinearGradient(screen.x + screen.w, screen.y, screen.x, screen.y + screen.h * 0.7);
  sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(screen.x, screen.y, screen.w, screen.h);
  ctx.restore();

  const deg = (Math.atan2(corridorX - screenCX, VIEW_DIST) * 180) / Math.PI;
  if (view > 0.5) {
    drawChip(`CORRIDOR CLEAR · OFF-AXIS ${Math.abs(deg).toFixed(1)}°`, '#dfe6ee');
  } else {
    drawChip('STANDBY — NO VIEWER IN CONE', '#8a94a2');
  }

  // chin: brand and angle ruler
  ctx.font = `500 10px 'Inter Var'`;
  ctx.letterSpacing = '2px';
  ctx.fillStyle = '#79828d';
  ctx.textAlign = 'center';
  ctx.fillText('LOUVRE Q32 · PRIVACY FILTER', screenCX, screen.y + screen.h + 15);
  ctx.textAlign = 'left';
  ctx.letterSpacing = '0px';
  const ry = screen.y + screen.h + 27;
  const rx0 = screen.x + 26;
  const rx1 = screen.x + screen.w - 26;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rx0, ry);
  ctx.lineTo(rx1, ry);
  ctx.stroke();
  const degToX = (d) => rx0 + ((d + 45) / 90) * (rx1 - rx0);
  const zoneL = degToX(clamp(deg - FULL_DEG, -45, 45));
  const zoneR = degToX(clamp(deg + FULL_DEG, -45, 45));
  ctx.fillStyle = 'rgba(232,221,196,0.18)';
  ctx.beginPath();
  ctx.roundRect(zoneL, ry - 5, Math.max(4, zoneR - zoneL), 10, 3);
  ctx.fill();
  for (let d = -45; d <= 45; d += 15) {
    const x = degToX(d);
    ctx.strokeStyle = '#5f6873';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, ry + 5);
    ctx.lineTo(x, ry + 10);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8ddc4';
  ctx.beginPath();
  ctx.roundRect(degToX(clamp(deg, -45, 45)) - 2, ry - 7, 4, 14, 2);
  ctx.fill();

  // stand
  ctx.fillStyle = '#0d0f12';
  ctx.fillRect(screenCX - 46, bezelBottom - 1, 92, H * 0.078);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(screenCX - 46, bezelBottom - 1, 1, H * 0.078);
  ctx.save();
  ctx.shadowColor = 'rgba(4,6,8,0.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#0d0f12';
  ctx.beginPath();
  ctx.roundRect(screenCX - 150, H * 0.878, 300, 14, 6);
  ctx.fill();
  ctx.restore();

  ctx.drawImage(vignetteC, 0, 0, W, H);

  const aTxt = view > 0.5 ? `${Math.abs(deg).toFixed(1)}°` : '—';
  const cTxt = view > 0.5 ? 'clear' : 'standby';
  if (aTxt !== angleText) {
    angleEl.textContent = aTxt;
    angleText = aTxt;
  }
  if (cTxt !== corrText) {
    corrEl.textContent = cTxt;
    corrText = cTxt;
  }
}

function layout() {
  W = Math.max(360, hero.clientWidth);
  H = Math.max(280, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  screen = { x: W * 0.345, y: H * 0.21, w: W * 0.545, h: H * 0.54 };
  screenCX = screen.x + screen.w / 2;
  deskY = H * 0.83;
  corridorX = null;
  buildPlate();
  buildStatics();
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

hero.addEventListener('pointermove', (e) => {
  const r = hero.getBoundingClientRect();
  px = e.clientX - r.left;
  active = true;
});
hero.addEventListener('pointerleave', () => {
  active = false;
});

window.addEventListener('resize', layout);

document.fonts.load('500 12px "Inter Var"')
  .then(() => document.fonts.ready)
  .then(() => {
    layout();
    requestAnimationFrame(frame);
  });
