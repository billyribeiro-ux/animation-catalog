/**
 * Whack-a-mole. Nine burrows sit on a fete lawn; each mole rises on an independent random
 * timer, looks around, and ducks again. A click whacks the nearest raised mole: it squashes
 * flat, sees stars, and a blinking "+100" puff floats up from the burrow while the score
 * chip pulses. A click on empty grass just kicks up dirt. Every hole keeps its own
 * schedule, so the board is always mid-pop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POP_TIME = 0.3; // seconds to rise
const DUCK_TIME = 0.22; // seconds to duck
const UP_MIN = 0.9; // shortest time a mole stays up
const UP_MAX = 1.7; // longest time a mole stays up
const GAP_MIN = 0.4; // shortest pause before a mole returns
const GAP_MAX = 1.6; // longest pause before a mole returns
const WHACK_SQUASH = 0.14; // seconds of squash on a hit
const WHACK_DIZZY = 0.5; // seconds of X-eyes before ducking away
const PUFF_LIFE = 0.9; // seconds a score puff floats
const SCORE_HIT = 100;
const HIT_RADIUS = 320; // px reach of a mallet swing around the click
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const scoreOut = document.querySelector('[data-score]');
const hitsOut = document.querySelector('[data-hits]');
const scoreChip = document.querySelector('[data-scorechip]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let W = 1, H = 1, u = 1;
const holes = [];
const moles = [];
const puffs = [];
for (let i = 0; i < 10; i++) puffs.push({ active: false, x: 0, y: 0, age: 0, hit: false });
let puffCursor = 0;
let score = 0;
let hits = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  holes.length = 0;
  const scales = [1.06, 0.97, 0.88];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      holes.push({
        x: W * 0.5 + (col - 1) * W * 0.2,
        y: H * 0.4 + row * H * 0.185,
        sc: scales[row],
      });
    }
  }
  while (moles.length < holes.length) {
    moles.push({
      mode: 'down',
      t0: 0,
      nextAt: 0.4 + moles.length * 0.22 + Math.random() * 0.6,
      upFor: 1,
      hole: moles.length,
    });
  }
}

const rand = (a, b) => a + Math.random() * (b - a);

function update(t) {
  for (let i = 0; i < moles.length; i++) {
    const m = moles[i];
    const e = t - m.t0;
    if (m.mode === 'down') {
      if (t >= m.nextAt) {
        m.mode = 'rise';
        m.t0 = t;
      }
    } else if (m.mode === 'rise') {
      if (e >= POP_TIME) {
        m.mode = 'up';
        m.t0 = t;
        m.upFor = rand(UP_MIN, UP_MAX);
      }
    } else if (m.mode === 'up') {
      if (e >= m.upFor) {
        m.mode = 'duck';
        m.t0 = t;
      }
    } else if (m.mode === 'duck') {
      if (e >= DUCK_TIME) {
        m.mode = 'down';
        m.nextAt = t + rand(GAP_MIN, GAP_MAX);
      }
    } else if (m.mode === 'whack') {
      if (e >= WHACK_SQUASH + WHACK_DIZZY) {
        m.mode = 'duck';
        m.t0 = t - (e - (WHACK_SQUASH + WHACK_DIZZY));
      }
    }
  }
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    if (!p.active) continue;
    p.age += 1 / 60;
    if (p.age >= PUFF_LIFE) p.active = false;
  }
}

function spawnPuff(x, y, hit) {
  const p = puffs[puffCursor];
  puffCursor = (puffCursor + 1) % puffs.length;
  p.active = true;
  p.x = x;
  p.y = y;
  p.age = 0;
  p.hit = hit;
}

function moleTopY(m) {
  const h = holes[m.hole];
  return h.y - 46 * u * h.sc;
}

function whack(x, y, t) {
  let best = null;
  let bestD = HIT_RADIUS;
  for (let i = 0; i < moles.length; i++) {
    const m = moles[i];
    if (m.mode !== 'up' && !(m.mode === 'rise' && t - m.t0 > POP_TIME * 0.5)) continue;
    const d = Math.hypot(holes[m.hole].x - x, moleTopY(m) - y);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  if (best) {
    best.mode = 'whack';
    best.t0 = t;
    score += SCORE_HIT;
    hits++;
    if (scoreOut) scoreOut.textContent = String(score);
    if (hitsOut) hitsOut.textContent = String(hits);
    if (scoreChip) {
      scoreChip.classList.remove('bump');
      void scoreChip.offsetWidth;
      scoreChip.classList.add('bump');
    }
    spawnPuff(holes[best.hole].x, holes[best.hole].y - 20 * u * holes[best.hole].sc, true);
  } else {
    spawnPuff(x, y, false);
  }
}

function drawStar(x, y, r, rot, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.45;
    const a = (i * TAU) / 10 - Math.PI / 2;
    const px2 = Math.cos(a) * rr;
    const py2 = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px2, py2);
    else ctx.lineTo(px2, py2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMole(m, t) {
  const h = holes[m.hole];
  const sc = h.sc;
  const rx = 62 * u * sc;
  const ry = 21 * u * sc;
  const BH = 118 * u * sc;

  // rise progress
  let e = 1;
  let squash = 0;
  let dizzy = false;
  if (m.mode === 'down') return;
  if (m.mode === 'rise') e = Math.min(1, (t - m.t0) / POP_TIME);
  else if (m.mode === 'up') e = 1;
  else if (m.mode === 'duck') e = 1 - Math.min(1, (t - m.t0) / DUCK_TIME);
  else if (m.mode === 'whack') {
    const we = t - m.t0;
    if (we < WHACK_SQUASH) {
      e = 1;
      squash = 1 - (we / WHACK_SQUASH) * 0.55;
    } else {
      e = 1;
      squash = 0.45;
      dizzy = we < WHACK_SQUASH + WHACK_DIZZY;
    }
  }
  const ease = e < 1 ? 1 + 2.2 * Math.pow(e - 1, 3) + 1.2 * Math.pow(e - 1, 2) : 1; // back-out overshoot
  const drop = (1 - Math.max(0, ease)) * (BH + 16 * u * sc);

  ctx.save();
  ctx.beginPath();
  ctx.rect(h.x - rx - 8, h.y - 320 * u * sc, rx * 2 + 16, 320 * u * sc + ry * 0.35);
  ctx.clip();

  ctx.translate(h.x, h.y + drop);
  ctx.scale(1 + (1 - squash) * 0 + squash * 0.3, Math.max(0.4, squash > 0 ? squash : 1));
  const bodyW = 44 * u * sc;
  const bodyH = 52 * u * sc;

  // body
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.ellipse(0, -BH * 0.42, bodyW, bodyH, 0, 0, TAU);
  ctx.fill();
  // belly
  ctx.fillStyle = '#c99b6d';
  ctx.beginPath();
  ctx.ellipse(0, -BH * 0.32, bodyW * 0.58, bodyH * 0.62, 0, 0, TAU);
  ctx.fill();
  // ears
  ctx.fillStyle = '#6e4526';
  ctx.beginPath();
  ctx.arc(-bodyW * 0.62, -BH * 0.72, 10 * u * sc, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bodyW * 0.62, -BH * 0.72, 10 * u * sc, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c99b6d';
  ctx.beginPath();
  ctx.arc(-bodyW * 0.62, -BH * 0.72, 4.5 * u * sc, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bodyW * 0.62, -BH * 0.72, 4.5 * u * sc, 0, TAU);
  ctx.fill();
  // face
  if (dizzy) {
    ctx.strokeStyle = '#1c140c';
    ctx.lineWidth = 3 * u * sc;
    for (let s = -1; s <= 1; s += 2) {
      const ex = s * bodyW * 0.34;
      const ey = -BH * 0.56;
      ctx.beginPath();
      ctx.moveTo(ex - 5 * u * sc, ey - 5 * u * sc);
      ctx.lineTo(ex + 5 * u * sc, ey + 5 * u * sc);
      ctx.moveTo(ex + 5 * u * sc, ey - 5 * u * sc);
      ctx.lineTo(ex - 5 * u * sc, ey + 5 * u * sc);
      ctx.stroke();
    }
  } else {
    const look = Math.sin(t * 1.3 + m.hole * 2.1) * 2 * u * sc;
    ctx.fillStyle = '#fdf7ee';
    ctx.beginPath();
    ctx.arc(-bodyW * 0.34, -BH * 0.56, 8 * u * sc, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bodyW * 0.34, -BH * 0.56, 8 * u * sc, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1c140c';
    ctx.beginPath();
    ctx.arc(-bodyW * 0.34 + look, -BH * 0.56, 3.4 * u * sc, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bodyW * 0.34 + look, -BH * 0.56, 3.4 * u * sc, 0, TAU);
    ctx.fill();
  }
  // nose + whiskers
  ctx.fillStyle = '#d97b8f';
  ctx.beginPath();
  ctx.ellipse(0, -BH * 0.44, 8 * u * sc, 6 * u * sc, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 20, 12, 0.55)';
  ctx.lineWidth = 1.4 * u * sc;
  for (let s = -1; s <= 1; s += 2) {
    ctx.beginPath();
    ctx.moveTo(s * 9 * u * sc, -BH * 0.44);
    ctx.lineTo(s * 26 * u * sc, -BH * 0.5);
    ctx.moveTo(s * 9 * u * sc, -BH * 0.42);
    ctx.lineTo(s * 26 * u * sc, -BH * 0.38);
    ctx.stroke();
  }
  // paws on the rim
  ctx.fillStyle = '#7a4c2a';
  ctx.beginPath();
  ctx.ellipse(-bodyW * 0.5, -BH * 0.06, 11 * u * sc, 7 * u * sc, -0.2, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(bodyW * 0.5, -BH * 0.06, 11 * u * sc, 7 * u * sc, 0.2, 0, TAU);
  ctx.fill();

  // circling stars while dizzy
  if (dizzy) {
    const we = t - m.t0 - WHACK_SQUASH;
    for (let s = 0; s < 3; s++) {
      const a = we * 6 + s * 2.1;
      drawStar(Math.cos(a) * 42 * u * sc, -BH * 0.95 + Math.sin(a) * 10 * u * sc, 6 * u * sc, a, '#ffd94d');
    }
  }
  ctx.restore();

  // front lip of the burrow
  ctx.fillStyle = '#3c2716';
  ctx.beginPath();
  ctx.ellipse(h.x, h.y + ry * 0.22, rx, ry, 0, 0, Math.PI);
  ctx.fill();
}

function drawPuffs() {
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    if (!p.active) continue;
    const q = p.age / PUFF_LIFE;
    const a = 1 - q;
    if (p.hit) {
      // star flash
      if (p.age < 0.35) {
        const pop = Math.min(1, p.age / 0.18);
        drawStar(p.x, p.y - 30 * u * pop, 18 * u * pop, 0.4, 'rgba(255, 217, 77, ' + (a * 0.9).toFixed(3) + ')');
      }
      // dirt specks
      ctx.fillStyle = 'rgba(90, 62, 34, ' + (a * 0.8).toFixed(3) + ')';
      for (let s = 0; s < 7; s++) {
        const ang = s * 0.9 + 0.4;
        const d = 14 + p.age * 120 * u;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(ang) * d, p.y + Math.sin(ang) * d * 0.6 - p.age * p.age * 300 * u, 3 * u * (1 - q * 0.5), 0, TAU);
        ctx.fill();
      }
      // score text
      const sy = p.y - 40 * u - q * 46 * u;
      ctx.globalAlpha = a;
      ctx.font = '800 ' + Math.round(22 * u) + 'px "Mona Sans Var"';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5 * u;
      ctx.strokeStyle = '#1e4a24';
      ctx.strokeText('+' + SCORE_HIT, p.x, sy);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('+' + SCORE_HIT, p.x, sy);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = 'rgba(105, 72, 40, ' + (a * 0.7).toFixed(3) + ')';
      for (let s = 0; s < 5; s++) {
        const ang = s * 1.3 + 1;
        const d = 8 + p.age * 70 * u;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(ang) * d, p.y + Math.sin(ang) * d * 0.55, 2.5 * u * (1 - q * 0.5), 0, TAU);
        ctx.fill();
      }
    }
  }
}

function render(t) {
  update(t);
  // sky
  ctx.fillStyle = '#aee1f5';
  ctx.fillRect(0, 0, W, H * 0.17);
  // clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(W * 0.16, H * 0.09, 24 * u, 0, TAU);
  ctx.arc(W * 0.2, H * 0.1, 30 * u, 0, TAU);
  ctx.arc(W * 0.24, H * 0.085, 22 * u, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W * 0.78, H * 0.06, 20 * u, 0, TAU);
  ctx.arc(W * 0.815, H * 0.065, 26 * u, 0, TAU);
  ctx.arc(W * 0.85, H * 0.058, 18 * u, 0, TAU);
  ctx.fill();
  // lawn with mowing stripes
  const grass = ctx.createLinearGradient(0, H * 0.14, 0, H);
  grass.addColorStop(0, '#93ca6e');
  grass.addColorStop(1, '#5f9c49');
  ctx.fillStyle = grass;
  ctx.fillRect(0, H * 0.15, W, H * 0.85);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(0, H * (0.22 + i * 0.16), W, H * 0.07);
  }
  // bunting
  const flagY = H * 0.035;
  ctx.strokeStyle = 'rgba(23, 51, 30, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, flagY);
  ctx.quadraticCurveTo(W * 0.5, flagY + 26 * u, W, flagY);
  ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const fx = ((i + 0.5) / 14) * W;
    const dip = Math.sin(Math.PI * ((i + 0.5) / 14)) * 26 * u;
    ctx.fillStyle = ['rgba(232, 87, 86, 0.85)', 'rgba(255, 217, 77, 0.85)', 'rgba(94, 156, 210, 0.85)', 'rgba(255, 255, 255, 0.9)'][i % 4];
    ctx.beginPath();
    ctx.moveTo(fx - 9 * u, flagY + dip);
    ctx.lineTo(fx + 9 * u, flagY + dip);
    ctx.lineTo(fx, flagY + dip + 18 * u);
    ctx.closePath();
    ctx.fill();
  }

  // burrow backs
  for (let i = 0; i < holes.length; i++) {
    const h = holes[i];
    const rx = 62 * u * h.sc;
    const ry = 21 * u * h.sc;
    ctx.fillStyle = '#6b4426';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y, rx * 1.14, ry * 1.2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2c1b0e';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y, rx, ry, 0, 0, TAU);
    ctx.fill();
  }
  // moles (each clipped to its own burrow column)
  for (let i = 0; i < moles.length; i++) drawMole(moles[i], t);
  drawPuffs();
}

window.addEventListener('pointerdown', (ev) => {
  whack(ev.clientX, ev.clientY, performance.now() / 1000);
});

let last = -1;

function frame(nowMs) {
  const t = nowMs / 1000;
  if (last < 0) last = t;
  const dt = Math.min(0.05, t - last);
  last = t;
  void dt;
  render(t);
  requestAnimationFrame(frame);
}

function start() {
  layout();
  render(0.001);
  requestAnimationFrame(frame);
}

Promise.race([
  Promise.all([
    document.fonts.load('800 22px "Mona Sans Var"'),
    document.fonts.load('500 12px "Mona Sans Var"'),
  ]).catch(() => {}),
  new Promise((res) => setTimeout(res, 750)),
]).then(start);

window.addEventListener('resize', layout);
