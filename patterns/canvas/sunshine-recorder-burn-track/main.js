/**
 * Campbell-Stokes sunshine recorder. The sun arcs across the sky; the glass sphere
 * focuses it to one burning point on the record card behind it, and the charred track
 * accretes along the card as the day passes, thick at noon. The burn is drawn
 * incrementally onto an offscreen card, so the frame loop only blits it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RISE_MS = 300; // sun clears the horizon
const SET_MS = 4600; // sun touches the horizon again
const LOOP_MS = 7000;
const DAY_START_H = 5.5; // first solar time on the chip
const DAY_HOURS = 13; // length of the recorded day
const CARD_FROM = 0.05; // sun-arc fraction that maps to the card's east end
const CARD_TO = 0.95; // sun-arc fraction that maps to the card's west end
const PHI_EAST = 152; // card end angles around the sphere, 90 = top
const PHI_WEST = 28;
const SPHERE_R = 105; // glass radius at 720p
const SMOKE_INT = 300; // ms between smoke puffs at the burning point
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const timeEl = document.querySelector('[data-time]');
const sunEl = document.querySelector('[data-sun]');
const cardEl = document.querySelector('[data-card]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DEG = Math.PI / 180;

const C_TOP_N = [157, 192, 220];
const C_TOP_E = [78, 72, 112];
const C_BOT_N = [242, 230, 194];
const C_BOT_E = [226, 149, 92];

let W = 1;
let H = 1;
let u = 1;
let cx = 0;
let cy = 0;
let Rs = 105;
let R_in = 123;
let R_out = 145;
let Rc = 134;
let horizonY = 659;
let baseTop = 616;
let cardCanvas = null;
let cardCtx = null;
let cardSize = 0;
let burnF = 0;
let prevTt = 0;
let lastSmokeT = -1;
const smoke = [];

function mix(a, b, k) {
  return (
    'rgb(' +
    Math.round(a[0] + (b[0] - a[0]) * k) +
    ',' +
    Math.round(a[1] + (b[1] - a[1]) * k) +
    ',' +
    Math.round(a[2] + (b[2] - a[2]) * k) +
    ')'
  );
}

function buildCard() {
  cardSize = Math.ceil(2 * (R_out + 34 * u));
  cardCanvas.width = cardSize * 2;
  cardCanvas.height = cardSize * 2;
  const c2 = cardCtx;
  c2.setTransform(2, 0, 0, 2, 0, 0);
  const C = cardSize / 2;
  c2.clearRect(0, 0, cardSize, cardSize);
  const grad = c2.createLinearGradient(C - Rc, C + Rc * 0.8, C + Rc, C - Rc * 0.8);
  grad.addColorStop(0, '#f2e4c1');
  grad.addColorStop(1, '#e2c795');
  c2.beginPath();
  c2.arc(C, C, R_out, -PHI_EAST * DEG, -PHI_WEST * DEG);
  c2.arc(C, C, R_in, -PHI_WEST * DEG, -PHI_EAST * DEG, true);
  c2.closePath();
  c2.fillStyle = grad;
  c2.fill();
  c2.strokeStyle = 'rgba(122,88,44,0.16)';
  c2.lineWidth = 1;
  for (let k = 1; k <= 3; k++) {
    const rr = R_in + ((R_out - R_in) * k) / 4;
    c2.beginPath();
    c2.arc(C, C, rr, -PHI_EAST * DEG, -PHI_WEST * DEG);
    c2.stroke();
  }
  // Hour ticks ruled along the outer edge of the card.
  c2.strokeStyle = 'rgba(110,78,40,0.4)';
  c2.lineWidth = 1.4;
  for (let h = 6; h <= 18; h++) {
    const p = (h - DAY_START_H) / DAY_HOURS;
    const f = (p - CARD_FROM) / (CARD_TO - CARD_FROM);
    if (f < 0 || f > 1) continue;
    const a = -(PHI_EAST - (PHI_EAST - PHI_WEST) * f) * DEG;
    c2.beginPath();
    c2.moveTo(C + (R_out - 2) * Math.cos(a), C + (R_out - 2) * Math.sin(a));
    c2.lineTo(C + (R_out + 5) * Math.cos(a), C + (R_out + 5) * Math.sin(a));
    c2.stroke();
  }
  // Brass clips at the two ends.
  [PHI_EAST, PHI_WEST].forEach((phi) => {
    const a = -phi * DEG;
    c2.save();
    c2.translate(C + Rc * Math.cos(a), C + Rc * Math.sin(a));
    c2.rotate(a + Math.PI / 2);
    c2.fillStyle = '#9a7638';
    c2.fillRect(-5 * u, -(R_out - R_in) / 2 - 7 * u, 10 * u, R_out - R_in + 14 * u);
    c2.fillStyle = 'rgba(255,232,180,0.5)';
    c2.fillRect(-1.5 * u, -(R_out - R_in) / 2 - 7 * u, 3 * u, R_out - R_in + 14 * u);
    c2.restore();
  });
  burnF = 0;
}

function drawBurn(toF) {
  if (toF <= burnF) return;
  const c2 = cardCtx;
  const C = cardSize / 2;
  const steps = Math.max(1, Math.ceil(((toF - burnF) * 290) / 3));
  let prevA = -(PHI_EAST - (PHI_EAST - PHI_WEST) * burnF) * DEG;
  c2.lineCap = 'round';
  for (let i = 1; i <= steps; i++) {
    const f = burnF + ((toF - burnF) * i) / steps;
    const a = -(PHI_EAST - (PHI_EAST - PHI_WEST) * f) * DEG;
    const pSun = CARD_FROM + (CARD_TO - CARD_FROM) * f;
    const w = (2.4 + 10.5 * Math.sin(Math.PI * pSun)) * u;
    c2.strokeStyle = 'rgba(84,48,20,0.5)';
    c2.lineWidth = Math.max(8, w + 7 * u);
    c2.beginPath();
    c2.arc(C, C, Rc, prevA, a);
    c2.stroke();
    c2.strokeStyle = '#1d0f06';
    c2.lineWidth = Math.max(2.4, w);
    c2.beginPath();
    c2.arc(C, C, Rc, prevA, a);
    c2.stroke();
    prevA = a;
  }
  burnF = toF;
}

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));
  cx = W * 0.66;
  cy = H * 0.54;
  Rs = Math.max(40, SPHERE_R * u);
  R_in = Rs + 18 * u;
  R_out = Rs + 40 * u;
  Rc = Rs + 29 * u;
  horizonY = H * 0.915;
  baseTop = H * 0.855;
  cardCanvas = cardCanvas || document.createElement('canvas');
  cardCtx = cardCanvas.getContext('2d');
  buildCard();
  smoke.length = 0;
}

function render(now) {
  const t = t0 == null ? 0 : Math.max(0, now - t0);
  const tt = t % LOOP_MS;
  if (tt < prevTt) {
    buildCard();
    smoke.length = 0;
    lastSmokeT = -1;
  }
  prevTt = tt;

  const pRaw = (tt - RISE_MS) / (SET_MS - RISE_MS);
  const p = Math.max(0, Math.min(1.001, pRaw));
  const ps = Math.min(1, Math.max(0, pRaw));
  const sunUp = pRaw > -0.02 && pRaw < 1.005;
  const intensity = Math.sin(Math.PI * ps);
  const f = Math.max(0, Math.min(1, (p - CARD_FROM) / (CARD_TO - CARD_FROM)));
  const warm = (1 - intensity) * 0.9;

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, mix(C_TOP_N, C_TOP_E, warm));
  sky.addColorStop(1, mix(C_BOT_N, C_BOT_E, warm));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY);

  // Sun and its beam into the sphere
  const sx = cx - 220 * u * Math.cos(Math.PI * ps);
  const sy = horizonY - 470 * u * Math.pow(Math.sin(Math.PI * ps), 0.8);
  if (sunUp) {
    const g = ctx.createRadialGradient(sx, sy, 4 * u, sx, sy, 85 * u);
    g.addColorStop(0, 'rgba(255,244,214,0.95)');
    g.addColorStop(0.18, 'rgba(255,214,140,0.7)');
    g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - 85 * u, sy - 85 * u, 170 * u, 170 * u);
    ctx.fillStyle = '#fffbe9';
    ctx.beginPath();
    ctx.arc(sx, sy, 14 * u, 0, Math.PI * 2);
    ctx.fill();
    const phi = PHI_EAST - (PHI_EAST - PHI_WEST) * f;
    const aS = -phi * DEG;
    const spot = { x: cx + Rc * Math.cos(aS), y: cy + Rc * Math.sin(aS) };
    const beamA = (0.35 + 0.65 * intensity) * 0.13;
    ctx.strokeStyle = 'rgba(255,196,120,' + beamA.toFixed(3) + ')';
    ctx.lineWidth = 26 * u;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,140,' + (beamA * 2.1).toFixed(3) + ')';
    ctx.lineWidth = 12 * u;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(spot.x, spot.y);
    ctx.stroke();

    // Ground
    ctx.fillStyle = '#241a10';
    ctx.fillRect(0, horizonY, W, H - horizonY);
    ctx.fillStyle = 'rgba(255,190,120,0.22)';
    ctx.fillRect(0, horizonY, W, 2);

    // Pedestal, bow, card, hot spot, smoke, glass
    ctx.fillStyle = 'rgba(10,6,3,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, horizonY - 5, 95 * u, 9 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    const brass = ctx.createLinearGradient(0, cy + Rs, 0, horizonY);
    brass.addColorStop(0, '#9a7a3a');
    brass.addColorStop(1, '#5e4620');
    ctx.fillStyle = brass;
    ctx.fillRect(cx - 9 * u, cy + Rs - 4, 18 * u, baseTop - cy - Rs + 4);
    ctx.fillStyle = 'rgba(255,225,170,0.3)';
    ctx.fillRect(cx - 6 * u, cy + Rs - 4, 3 * u, baseTop - cy - Rs + 4);
    ctx.fillStyle = '#6a4f24';
    ctx.beginPath();
    ctx.roundRect(cx - 64 * u, baseTop, 128 * u, 18 * u, 4 * u);
    ctx.fill();
    ctx.fillStyle = '#54401e';
    ctx.beginPath();
    ctx.roundRect(cx - 80 * u, baseTop + 18 * u, 160 * u, 24 * u, 4 * u);
    ctx.fill();

    ctx.strokeStyle = '#8a6a2e';
    ctx.lineWidth = 8 * u;
    ctx.beginPath();
    ctx.arc(cx, cy, Rs + 9 * u, 20 * DEG, 160 * DEG);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,232,180,0.4)';
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.arc(cx, cy, Rs + 12 * u, 30 * DEG, 150 * DEG);
    ctx.stroke();

    drawBurn(f);
    ctx.drawImage(cardCanvas, cx - cardSize / 2, cy - cardSize / 2, cardSize, cardSize);

    const spotA = Math.min(1, (1.004 - p) * 40);
    if (spotA > 0.02) {
      const sg = ctx.createRadialGradient(spot.x, spot.y, 0, spot.x, spot.y, 26 * u);
      sg.addColorStop(0, 'rgba(255,252,240,0.95)');
      sg.addColorStop(0.25, 'rgba(255,214,130,0.8)');
      sg.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.globalAlpha = spotA;
      ctx.fillStyle = sg;
      ctx.fillRect(spot.x - 26 * u, spot.y - 26 * u, 52 * u, 52 * u);
      ctx.fillStyle = '#fffef4';
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, (3 + Math.sin(now * 0.02) * 0.6) * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (spotA > 0.3 && smoke.length < 40 && (lastSmokeT < 0 || tt - lastSmokeT > SMOKE_INT)) {
        smoke.push({
          x: spot.x + (Math.random() - 0.5) * 6 * u,
          y: spot.y - 6 * u,
          vx: (0.003 + Math.random() * 0.007) * u,
          vy: -(0.03 + Math.random() * 0.018) * u,
          r: (2.6 + Math.random() * 3) * u,
          born: tt,
        });
        lastSmokeT = tt;
      }
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      const age = tt - s.born;
      if (age > 1700) {
        smoke.splice(i, 1);
        continue;
      }
      const px = s.x + (s.vx + 0.002 * u * Math.sin(age / 280)) * age;
      const py = s.y + s.vy * age;
      ctx.fillStyle = 'rgba(64,44,26,' + (0.5 * (1 - age / 1700)).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(px, py, s.r * (1 + age / 850), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#241a10';
    ctx.fillRect(0, horizonY, W, H - horizonY);
    ctx.fillStyle = 'rgba(255,190,120,0.12)';
    ctx.fillRect(0, horizonY, W, 2);
    ctx.fillStyle = 'rgba(10,6,3,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, horizonY - 5, 95 * u, 9 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    const brass = ctx.createLinearGradient(0, cy + Rs, 0, horizonY);
    brass.addColorStop(0, '#8a6c30');
    brass.addColorStop(1, '#4e3a1a');
    ctx.fillStyle = brass;
    ctx.fillRect(cx - 9 * u, cy + Rs - 4, 18 * u, baseTop - cy - Rs + 4);
    ctx.fillStyle = '#5e4622';
    ctx.beginPath();
    ctx.roundRect(cx - 64 * u, baseTop, 128 * u, 18 * u, 4 * u);
    ctx.fill();
    ctx.fillStyle = '#4a381c';
    ctx.beginPath();
    ctx.roundRect(cx - 80 * u, baseTop + 18 * u, 160 * u, 24 * u, 4 * u);
    ctx.fill();
    ctx.strokeStyle = '#6e5528';
    ctx.lineWidth = 8 * u;
    ctx.beginPath();
    ctx.arc(cx, cy, Rs + 9 * u, 20 * DEG, 160 * DEG);
    ctx.stroke();
    drawBurn(f);
    ctx.drawImage(cardCanvas, cx - cardSize / 2, cy - cardSize / 2, cardSize, cardSize);
  }

  // Glass sphere over everything it fronts
  ctx.fillStyle = 'rgba(205,228,240,0.14)';
  ctx.beginPath();
  ctx.arc(cx, cy, Rs, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(238,246,252,0.72)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, Rs, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, Rs * 0.82, -160 * DEG, -108 * DEG);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, Rs * 0.82, 15 * DEG, 50 * DEG);
  ctx.stroke();
  ctx.lineCap = 'butt';

  const pc = Math.min(1, Math.max(0, p));
  const hour = DAY_START_H + DAY_HOURS * pc;
  const hh = Math.floor(hour);
  const mm = Math.floor((hour - hh) * 60);
  timeEl.textContent = hh + ':' + String(mm).padStart(2, '0');
  sunEl.textContent = (DAY_HOURS * pc).toFixed(1) + ' h';
  cardEl.textContent = f >= 0.999 ? '100% \u00b7 filed' : Math.round(f * 100) + '% burnt';
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

let t0 = null;
document.fonts.ready.then(() => {
  if (t0 == null) t0 = performance.now();
});

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
