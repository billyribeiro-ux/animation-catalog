/**
 * Skywriter smoke letters. A biplane follows a compiled flight path: pen-down segments trace
 * single-stroke letterforms, pen-up segments hop between them at cruise speed. Smoke puffs
 * dropped along the pen-down parts bloom into the message, hold, fade, and the sortie loops.
 * Every frame is a pure function of the loop clock plus the puff list.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MESSAGE = 'FLY SUNDAY'; // the message spelled across the sky
const SPEED_DOWN = 300; // px/s while the pen is on the sky
const SPEED_UP = 560; // px/s between strokes and letters
const SPACING = 9; // px of travel between dropped smoke puffs
const PUFF_R = 6.5; // resting smoke puff radius, in 720p units
const PUFF_SET = 0.8; // seconds a puff takes to bloom to size
const LETTER_H = 88; // letter height, in 720p units
const TRACK = 22; // px between letters
const WORD_GAP = 46; // px used by a space
const HOLD = 4.6; // seconds the finished message holds before fading
const FADE = 1.8; // seconds the fade back to blue takes
const WARM_START = 3.2; // seconds of the sortie already flown when the page opens
// ---------------------------------------------------------------------------------------------

// Single-stroke letterforms in a 100-unit-tall cell; one array per stroke.
const GLYPHS = {
  F: [[[12, 4], [12, 96]], [[12, 4], [50, 8]], [[12, 42], [44, 42]]],
  L: [[[12, 4], [12, 96]], [[12, 96], [48, 92]]],
  Y: [[[8, 4], [30, 50]], [[52, 4], [30, 50]], [[30, 50], [30, 96]]],
  S: [[[50, 10], [38, 4], [22, 6], [14, 16], [16, 28], [28, 36], [44, 44], [52, 56], [52, 72], [44, 86], [28, 94], [14, 88]]],
  U: [[[8, 4], [8, 64], [12, 82], [24, 94], [38, 94], [48, 84], [52, 66], [52, 4]]],
  N: [[[10, 96], [10, 6]], [[10, 6], [50, 96]], [[50, 96], [50, 4]]],
  D: [[[12, 4], [12, 96]], [[12, 4], [30, 6], [44, 14], [52, 28], [55, 50], [52, 72], [44, 86], [30, 94], [12, 96]]],
  A: [[[4, 96], [28, 4]], [[28, 4], [56, 96]], [[15, 64], [44, 62]]],
};

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const statusEl = document.querySelector('[data-status]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let sky = null;
let sunSprite = null;
let cloudSprite = null;
const clouds = [];
let path = []; // flight path points: {x, y, down, d, t}
let writeEnd = 0; // loop time when the plane exits the frame
let loop = 1; // total loop length
let puffs = [];
let cursor = 0; // pointer into path, monotonic within a loop
let lastPuffD = 0; // distance when the last puff was dropped
let prevLoopT = 0;
let phaseText = '';

function buildSprites() {
  sunSprite = document.createElement('canvas');
  sunSprite.width = 260;
  sunSprite.height = 260;
  let c = sunSprite.getContext('2d');
  let g = c.createRadialGradient(130, 130, 0, 130, 130, 130);
  g.addColorStop(0, 'rgba(255, 244, 214, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 236, 190, 0.5)');
  g.addColorStop(1, 'rgba(255, 236, 190, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 260, 260);

  cloudSprite = document.createElement('canvas');
  cloudSprite.width = 340;
  cloudSprite.height = 170;
  c = cloudSprite.getContext('2d');
  let seed = 9;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 14; i++) {
    const x = 40 + rnd() * 260;
    const y = 50 + rnd() * 80;
    const r = 26 + rnd() * 54;
    g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
}

// Compile the message into a timed flight path through the current viewport.
function buildFlight() {
  path = [];
  const scale = (LETTER_H * unit) / 100;
  const widths = {};
  for (const ch of MESSAGE) {
    if (ch === ' ' || widths[ch]) continue;
    let w = 0;
    for (const stroke of GLYPHS[ch]) for (const p of stroke) w = Math.max(w, p[0]);
    widths[ch] = w * scale;
  }
  let total = 0;
  let prevLetter = false;
  for (const ch of MESSAGE) {
    if (ch === ' ') {
      total += WORD_GAP * unit;
      prevLetter = false;
      continue;
    }
    if (prevLetter) total += TRACK * unit;
    total += widths[ch];
    prevLetter = true;
  }

  const push = (x, y, down) => {
    const last = path[path.length - 1];
    const speed = (down ? SPEED_DOWN : SPEED_UP) * unit;
    if (!last) {
      path.push({ x, y, down, d: 0, t: 0 });
      return;
    }
    const dx = x - last.x;
    const dy = y - last.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / (9 * unit)));
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      path.push({ x: last.x + dx * u, y: last.y + dy * u, down, d: last.d + dist * u, t: last.t + (dist * u) / speed });
    }
  };

  const top = height * 0.55; // mid-sky row, below the copy block
  push(-170 * unit, height * 0.62, false); // entry glide from offstage, under the copy
  let x = (width - total) / 2;
  let prevCh = '';
  for (const ch of MESSAGE) {
    if (ch === ' ') {
      x += WORD_GAP * unit;
      prevCh = ' ';
      continue;
    }
    if (prevCh && prevCh !== ' ') x += TRACK * unit;
    for (const stroke of GLYPHS[ch]) {
      push(x + stroke[0][0] * scale, top + stroke[0][1] * scale, false);
      for (let i = 1; i < stroke.length; i++) push(x + stroke[i][0] * scale, top + stroke[i][1] * scale, true);
    }
    x += widths[ch];
    prevCh = ch;
  }
  push(width * 1.24, height * 0.46, false); // exit toward stage right
  writeEnd = path[path.length - 1].t;
  loop = writeEnd + HOLD + FADE;
  cursor = 0;
  spawnCursor = 0;
  lastPuffD = 0;
  puffs = [];
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.35, Math.min(width / 1280, height / 720)));
  sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#26579c');
  sky.addColorStop(0.45, '#4d86c6');
  sky.addColorStop(0.8, '#a9c8e4');
  sky.addColorStop(1, '#d7e6f2');
  clouds.length = 0;
  for (let i = 0; i < 3; i++) {
    clouds.push({ x0: ((i * 517) % 900) / 900 * width, y: height * (0.16 + 0.09 * i), s: 1.2 + i * 0.5, v: 6 + i * 3 });
  }
  buildFlight();
}

function flightAt(time) {
  while (cursor < path.length - 2 && path[cursor + 1].t <= time) cursor++;
  const a = path[cursor];
  const b = path[cursor + 1];
  const span = Math.max(1e-6, b.t - a.t);
  const u = Math.min(1, Math.max(0, (time - a.t) / span));
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    down: a.down,
    d: a.d + (b.d - a.d) * u,
    heading: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

// Position along the flight path at a travelled distance; spawnCursor keeps this monotonic.
let spawnCursor = 0;
function pathAtD(d) {
  while (spawnCursor < path.length - 2 && path[spawnCursor + 1].d < d) spawnCursor++;
  const a = path[spawnCursor];
  const b = path[spawnCursor + 1];
  const span = Math.max(1e-6, b.d - a.d);
  const u = Math.min(1, Math.max(0, (d - a.d) / span));
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, down: a.down };
}

function drawRidge() {
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#8fb4d8';
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.9);
  ctx.quadraticCurveTo(width * 0.18, height * 0.82, width * 0.4, height * 0.88);
  ctx.quadraticCurveTo(width * 0.62, height * 0.94, width * 0.8, height * 0.885);
  ctx.quadraticCurveTo(width * 0.92, height * 0.86, width, height * 0.9);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPlane(x, y, heading, lt) {
  const u = unit;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.fillStyle = '#e8ddc4'; // wings
  ctx.beginPath();
  ctx.roundRect(-13 * u, -15 * u, 24 * u, 5 * u, 2.4 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-12 * u, 9 * u, 22 * u, 5 * u, 2.4 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 30, 20, 0.8)'; // struts
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  ctx.moveTo(-8 * u, -10 * u);
  ctx.lineTo(-8 * u, 9 * u);
  ctx.moveTo(4 * u, -10 * u);
  ctx.lineTo(4 * u, 9 * u);
  ctx.stroke();
  ctx.fillStyle = '#f2e9d4'; // fuselage
  ctx.beginPath();
  ctx.roundRect(-17 * u, -3.6 * u, 33 * u, 7.2 * u, 3.6 * u);
  ctx.fill();
  ctx.fillStyle = '#c2492f'; // nose and stripe
  ctx.beginPath();
  ctx.roundRect(6 * u, -3.6 * u, 6 * u, 7.2 * u, 2 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(17 * u, 0, 4.6 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // tail fin
  ctx.moveTo(-17 * u, -3 * u);
  ctx.lineTo(-23 * u, -12 * u);
  ctx.lineTo(-20.5 * u, -12 * u);
  ctx.lineTo(-14 * u, -3.4 * u);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); // stabiliser
  ctx.roundRect(-22 * u, -1.2 * u, 9 * u, 3 * u, 1.4 * u);
  ctx.fill();
  ctx.fillStyle = '#3a2c22'; // pilot
  ctx.beginPath();
  ctx.arc(2 * u, -4.5 * u, 2.6 * u, 0, Math.PI * 2);
  ctx.fill();
  const spin = Math.abs(Math.sin(lt * 40)); // propeller
  ctx.strokeStyle = 'rgba(230, 235, 245, 0.75)';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.moveTo(19 * u, -11 * u * spin - 2 * u);
  ctx.lineTo(19 * u, 11 * u * spin + 2 * u);
  ctx.stroke();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#e6ebf5';
  ctx.beginPath();
  ctx.arc(19 * u, 0, 12 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function render(lt) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 0.85;
  ctx.drawImage(sunSprite, width * 0.82 - 170 * unit, height * 0.12 - 170 * unit, 340 * unit, 340 * unit);
  ctx.globalAlpha = 1;
  for (const cl of clouds) {
    const x = ((cl.x0 + lt * cl.v * unit) % (width + 480 * unit)) - 240 * unit;
    ctx.drawImage(cloudSprite, x - 170 * cl.s * unit, cl.y - 85 * cl.s * unit, 340 * cl.s * unit, 170 * cl.s * unit);
  }
  drawRidge();

  const flying = lt < writeEnd;
  const fadeT = lt > writeEnd + HOLD ? (lt - writeEnd - HOLD) / FADE : 0;
  const fade = Math.max(0, 1 - fadeT);

  let f = null;
  if (flying) {
    f = flightAt(lt);
    if (f.down) {
      // lay puffs by travelled distance, however far this frame jumped
      while (f.d - lastPuffD >= SPACING * unit) {
        lastPuffD += SPACING * unit;
        const p = pathAtD(lastPuffD);
        if (p.down) puffs.push({ x: p.x, y: p.y, born: lt, seed: (lastPuffD * 0.013) % 6.283 });
      }
    } else {
      lastPuffD = f.d;
    }
  }

  ctx.fillStyle = '#f6f9ff';
  for (const p of puffs) {
    const age = lt - p.born;
    const grow = Math.min(1, age / PUFF_SET);
    const r = PUFF_R * unit * (0.35 + 0.65 * grow);
    const a = 0.92 * fade * Math.min(1, age / 0.18);
    if (a <= 0.01) continue;
    const wob = Math.min(4, age * 1.6);
    const x = p.x + Math.sin(p.seed * 5 + age * 0.8) * wob;
    const y = p.y - wob * 0.6;
    ctx.globalAlpha = a * 0.55;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (flying) drawPlane(f.x, f.y, f.heading, lt);

  const text = flying ? 'Smoke up' : fadeT === 0 ? 'Message held' : 'Resetting';
  if (text !== phaseText) {
    phaseText = text;
    statusEl.textContent = text;
  }
}

// Populate the trail the plane has already flown when the page opens mid-sortie.
function backfill(lt) {
  for (const p of path) {
    if (p.t > lt) break;
    if (p.down && p.d - lastPuffD >= SPACING * unit) {
      lastPuffD += SPACING * unit;
      const q = pathAtD(lastPuffD);
      puffs.push({ x: q.x, y: q.y, born: p.t, seed: (lastPuffD * 0.013) % 6.283 });
    }
    if (!p.down) lastPuffD = p.d;
  }
}

let warmed = false;
function frame(now) {
  const t = now / 1000;
  const lt = (t + WARM_START) % loop;
  if (lt < prevLoopT) {
    puffs = [];
    cursor = 0;
    spawnCursor = 0;
    lastPuffD = 0;
  }
  prevLoopT = lt;
  if (!warmed) {
    warmed = true;
    backfill(lt);
  }
  render(lt);
  requestAnimationFrame(frame);
}

buildSprites();
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
