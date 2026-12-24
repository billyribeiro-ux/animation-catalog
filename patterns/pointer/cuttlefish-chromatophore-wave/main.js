/**
 * Chromatophore waves on a cuttlefish. Pointer stillness opens a field of pigment sacs in
 * expanding bands from where the pointer rests; a fast pointer jump starts a second wave
 * while the first drains. The skin is a static field of sacs and every frame reads each
 * sac's opening straight off the wave list, so stills can never disagree with the readout.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_SPEED = 320; // px/s the activation front crosses the skin
const BAND_WIDTH = 84; // px of skin held fully open behind the front
const LAUNCH_DELAY = 0.26; // s of pointer stillness before a wave launches
const LAUNCH_GAP = 0.62; // s between two launches
const RESIDUE = 0.42; // pigment the bands leave as they drain
const RESIDUE_DECAY = 3.0; // s the residue takes to drain away
const CELL_STEP = 24; // px between neighbouring sacs
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const outDisplay = document.querySelector('[data-display]');
const outWaves = document.querySelector('[data-waves]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

// Body geometry in a 1280x720 design space.
const MANTLE = { cx: 820, cy: 430, rx: 380, ry: 160 };
const HEAD = { cx: 420, cy: 440, rx: 96, ry: 88 };
const EYE = { x: 402, y: 422, r: 33 };

let seed = 20260412;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

// Chromatophore sacs: a jittered grid sampled inside mantle and head.
const cells = [];
for (let x = MANTLE.cx - MANTLE.rx + 16; x <= MANTLE.cx + MANTLE.rx - 16; x += CELL_STEP) {
  for (let y = MANTLE.cy - MANTLE.ry + 13; y <= MANTLE.cy + MANTLE.ry - 13; y += CELL_STEP) {
    const jx = x + (rnd() - 0.5) * 10;
    const jy = y + (rnd() - 0.5) * 10;
    const nx = (jx - MANTLE.cx) / (MANTLE.rx - 18);
    const ny = (jy - MANTLE.cy) / (MANTLE.ry - 14);
    if (nx * nx + ny * ny < 1) cells.push({ x: jx, y: jy, r: 3.5 + rnd() * 5 });
  }
}
for (let x = HEAD.cx - 84; x <= HEAD.cx + 84; x += CELL_STEP) {
  for (let y = HEAD.cy - 76; y <= HEAD.cy + 76; y += CELL_STEP) {
    const jx = x + (rnd() - 0.5) * 10;
    const jy = y + (rnd() - 0.5) * 10;
    const nx = (jx - HEAD.cx) / 84;
    const ny = (jy - HEAD.cy) / 76;
    if (nx * nx + ny * ny < 1) cells.push({ x: jx, y: jy, r: 3.5 + rnd() * 5 });
  }
}

// Static base mottling under the sacs.
const blotches = [];
for (let i = 0; i < 90; i++) {
  const inHead = rnd() < 0.2;
  const a = rnd() * TAU;
  const rr = Math.sqrt(rnd());
  const bx = inHead ? HEAD.cx + Math.cos(a) * 82 * rr : MANTLE.cx + Math.cos(a) * MANTLE.rx * 0.86 * rr;
  const by = inHead ? HEAD.cy + Math.sin(a) * 74 * rr : MANTLE.cy + Math.sin(a) * MANTLE.ry * 0.84 * rr;
  blotches.push({ x: bx, y: by, rx: 9 + rnd() * 22, ry: 5 + rnd() * 12, rot: rnd() * TAU, a: 0.12 + rnd() * 0.12 });
}

const snow = [];
for (let i = 0; i < 46; i++) snow.push({ x: rnd() * 1280, y: rnd() * 720, s: 0.8 + rnd() * 1.7, v: 5 + rnd() * 12 });
const pebbles = [];
for (let i = 0; i < 26; i++) pebbles.push({ x: 40 + rnd() * 1200, y: 644 + rnd() * 56, r: 3 + rnd() * 7 });

const waves = [];
let pointerX = -1;
let pointerY = -1;
let pointerIn = false;
let lastMove = -10;
let lastLaunch = -10;
let launchX = 0;
let launchY = 0;
let vw = 1;
let vh = 1;
let unit = 1;
let ox = 0;
let oy = 0;
const water = document.createElement('canvas');

function setText(el, v) {
  if (el.textContent !== v) el.textContent = v;
}

function paintWater() {
  water.width = canvas.width;
  water.height = canvas.height;
  const w = water.getContext('2d');
  const g = w.createLinearGradient(0, 0, 0, water.height);
  g.addColorStop(0, '#041b21');
  g.addColorStop(0.45, '#0a323b');
  g.addColorStop(0.8, '#0e414c');
  g.addColorStop(1, '#0d3a44');
  w.fillStyle = g;
  w.fillRect(0, 0, water.width, water.height);
  for (const [x, wd, a] of [[0.58, 210, 0.05], [0.78, 140, 0.04], [0.38, 90, 0.035]]) {
    w.fillStyle = `rgba(150, 225, 214, ${a})`;
    w.beginPath();
    w.moveTo(water.width * x, 0);
    w.lineTo(water.width * x + wd, 0);
    w.lineTo(water.width * (x + 0.16) + wd * 1.6, water.height);
    w.lineTo(water.width * (x + 0.16) - wd * 0.4, water.height);
    w.closePath();
    w.fill();
  }
  const sandTop = water.height * 0.855;
  w.fillStyle = '#d3c7a2';
  w.beginPath();
  w.moveTo(0, water.height);
  w.lineTo(0, sandTop + 14);
  w.quadraticCurveTo(water.width * 0.5, sandTop - 10, water.width, sandTop + 8);
  w.lineTo(water.width, water.height);
  w.closePath();
  w.fill();
  w.fillStyle = 'rgba(160, 144, 104, 0.35)';
  for (let i = 0; i < 40; i++) {
    const mx = rnd() * 1280;
    const my = 632 + rnd() * 66;
    w.beginPath();
    w.ellipse(ox + mx * unit, oy + my * unit, (10 + rnd() * 26) * unit, (3 + rnd() * 6) * unit, 0, 0, TAU);
    w.fill();
  }
  w.fillStyle = 'rgba(122, 106, 74, 0.55)';
  for (const p of pebbles) {
    w.beginPath();
    w.ellipse(ox + p.x * unit, oy + p.y * unit, p.r * unit, p.r * 0.6 * unit, 0, 0, TAU);
    w.fill();
  }
  const bx = vw * 0.115;
  const by = vh * 0.9;
  const bw = 165 * unit;
  w.strokeStyle = '#4a4231';
  w.lineWidth = Math.max(1.5, 2 * unit);
  w.beginPath();
  w.moveTo(bx, by);
  w.lineTo(bx + bw, by);
  w.moveTo(bx, by - 5 * unit);
  w.lineTo(bx, by + 5 * unit);
  w.moveTo(bx + bw, by - 5 * unit);
  w.lineTo(bx + bw, by + 5 * unit);
  w.stroke();
  w.fillStyle = '#4a4231';
  w.font = `700 ${Math.max(8, Math.round(11 * unit))}px "Inter Var"`;
  w.fillText('5 CM — LIFE SIZE', bx + bw + 8 * unit, by + 4 * unit);
}

function resize() {
  vw = Math.max(1, hero.clientWidth);
  vh = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
  unit = Math.min(vw / 1280, vh / 720);
  ox = (vw - 1280 * unit) / 2;
  oy = (vh - 720 * unit) / 2;
  paintWater();
}

function finRibbon(top, now) {
  const N = 42;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const ang = top ? Math.PI + t * Math.PI : t * Math.PI;
    const rip = Math.sin(t * 8.5 + now * 2.2 + (top ? 0 : 1.4)) * 7;
    const ex = MANTLE.cx + Math.cos(ang) * (MANTLE.rx + 24);
    const ey = MANTLE.cy + Math.sin(ang) * (MANTLE.ry + 20) + (top ? -Math.abs(rip) : Math.abs(rip));
    if (i === 0) ctx.moveTo(ex, ey);
    else ctx.lineTo(ex, ey);
  }
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    const ang = top ? Math.PI + t * Math.PI : t * Math.PI;
    ctx.lineTo(MANTLE.cx + Math.cos(ang) * (MANTLE.rx - 30), MANTLE.cy + Math.sin(ang) * (MANTLE.ry - 16));
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(219, 203, 166, 0.34)';
  ctx.fill();
}

function strokeLimb(x0, y0, cxp, cyp, x1, y1, width, dash) {
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = '#d6c5a1';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cxp, cyp, x1, y1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70, 50, 30, 0.5)';
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cxp, cyp, x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawLimbs() {
  for (const [x0, y0, cxp, cyp, x1, y1] of [[370, 440, 250, 440, 146, 468], [372, 452, 258, 466, 162, 492]]) {
    strokeLimb(x0, y0, cxp, cyp, x1, y1, 6, [5, 8]);
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#d6c5a1';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 7, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(82, 62, 38, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  const arms = [
    [378, 420, 280, 470, 206, 528],
    [376, 432, 274, 486, 198, 540],
    [374, 444, 276, 500, 216, 552],
    [374, 456, 284, 512, 242, 560],
    [376, 468, 298, 520, 274, 562],
    [380, 478, 322, 528, 316, 558],
    [386, 486, 348, 530, 360, 550],
    [394, 492, 374, 528, 402, 540],
  ];
  for (const [x0, y0, cxp, cyp, x1, y1] of arms) strokeLimb(x0, y0, cxp, cyp, x1, y1, 13, [6, 10]);
}

function drawCreature(now) {
  finRibbon(true, now);
  finRibbon(false, now);
  drawLimbs();

  const g = ctx.createRadialGradient(MANTLE.cx - 90, MANTLE.cy - 70, 40, MANTLE.cx, MANTLE.cy, 430);
  g.addColorStop(0, '#e4d5b4');
  g.addColorStop(0.6, '#d6c5a0');
  g.addColorStop(1, '#c3ae83');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(MANTLE.cx, MANTLE.cy, MANTLE.rx, MANTLE.ry, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(82, 62, 38, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const hg = ctx.createRadialGradient(HEAD.cx - 30, HEAD.cy - 30, 20, HEAD.cx, HEAD.cy, 150);
  hg.addColorStop(0, '#e2d3b2');
  hg.addColorStop(1, '#cbb894');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.ellipse(HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(82, 62, 38, 0.45)';
  ctx.stroke();

  ctx.fillStyle = '#e8d9b4';
  ctx.beginPath();
  ctx.arc(EYE.x, EYE.y, EYE.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 44, 26, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = '#20160d';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(EYE.x - 13, EYE.y - 9);
  ctx.lineTo(EYE.x - 6, EYE.y + 7);
  ctx.lineTo(EYE.x, EYE.y - 7);
  ctx.lineTo(EYE.x + 6, EYE.y + 7);
  ctx.lineTo(EYE.x + 13, EYE.y - 9);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(EYE.x - 11, EYE.y - 13, 3.5, 0, TAU);
  ctx.fill();

  for (const b of blotches) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    ctx.fillStyle = `rgba(122, 94, 60, ${b.a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.rx, b.ry, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // sacs open where a wave front has passed
  for (const c of cells) {
    let a = 0;
    for (const wv of waves) {
      const age = now - wv.t0;
      if (age < 0) continue;
      const d = Math.hypot(c.x - wv.x, c.y - wv.y);
      const front = WAVE_SPEED * age;
      if (front <= d) continue;
      const past = front - d;
      const ring = Math.floor(d / 30) % 2 === 0 ? 1 : 0.3;
      let v;
      if (past < BAND_WIDTH) v = Math.min(1, past / 26) * ring;
      else v = RESIDUE * ring * Math.max(0, 1 - (past - BAND_WIDTH) / (RESIDUE_DECAY * WAVE_SPEED));
      if (v > a) a = v;
    }
    if (a < 0.04) continue;
    const r = c.r * (0.55 + 1.05 * a);
    ctx.fillStyle = `rgba(30, 19, 12, ${(a * 0.92).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, TAU);
    ctx.fill();
    if (a > 0.55) {
      ctx.fillStyle = `rgba(10, 6, 3, ${(0.5 * a).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 0.5, 0, TAU);
      ctx.fill();
    }
  }
}

function frame(nowMs) {
  const now = Math.max(0, nowMs) / 1000;
  if (pointerIn && pointerX >= 0 && now - lastMove >= LAUNCH_DELAY && now - lastLaunch >= LAUNCH_GAP && waves.length < 3) {
    if (Math.hypot(pointerX - launchX, pointerY - launchY) > 30) {
      waves.push({ x: pointerX, y: pointerY, t0: now });
      lastLaunch = now;
      launchX = pointerX;
      launchY = pointerY;
    }
  }
  while (waves.length && now - waves[0].t0 > 8.5) waves.shift();

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(water, 0, 0, vw, vh);
  ctx.translate(ox, oy);
  ctx.scale(unit, unit);

  ctx.fillStyle = 'rgba(207, 227, 221, 0.22)';
  for (const f of snow) {
    const y = (f.y + now * f.v) % 745 - 12;
    ctx.beginPath();
    ctx.arc(f.x, y, f.s, 0, TAU);
    ctx.fill();
  }

  drawCreature(now);

  setText(outWaves, String(waves.length).padStart(2, '0'));
  setText(outDisplay, waves.length === 0 ? 'QUIET' : waves.length === 1 ? 'WAVE ROLLING' : 'WAVES CROSSING');
  requestAnimationFrame(frame);
}

hero.addEventListener('pointermove', (e) => {
  pointerX = (e.clientX - ox) / unit;
  pointerY = (e.clientY - oy) / unit;
  pointerIn = true;
  lastMove = performance.now() / 1000;
});
hero.addEventListener('pointerleave', () => {
  pointerIn = false;
});
window.addEventListener('resize', resize);

resize();
if (document.fonts && document.fonts.load) document.fonts.load('700 12px "Inter Var"').catch(() => {});
requestAnimationFrame(frame);
