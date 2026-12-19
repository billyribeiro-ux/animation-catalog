/**
 * Match strike & burn down.
 *
 * An open matchbook lies on a dark table, its striker ridge along the top edge. Press the
 * red head of the loose match and drag it left across the ridge: scraping flares the
 * phosphorus, and from then on the burn eats along the stick — the further the drag (and
 * the longer the hold), the more of the stick chars away, shedding smoke, until only a
 * stub is left. Pausing the drag once it is lit sets the match down on the ridge, where it
 * burns in place; scraping on past it only chars the stick further. A brisk side-to-side
 * shake of the lit match snuffs it early.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STICK_LEN = 150;     // px of matchstick behind the head, at 1280x720
const GRAB_RADIUS = 170;   // px around the stick's held end that grabs it
const IGNITE_AFTER = 85;   // px of scraping across the ridge that lights it
const BURN_FROM = 150;     // px of scraping where the char starts to eat back from the head end
const FULLBURN_DRAG = 130; // px more of scraping from there that reaches the stub
const STUB_SHARE = 0.92;   // share of the stick a full drag burns away
const BURN_RATE = 0.1;     // extra burn per second once lit
const SET_DOWN_MS = 150;   // pointer idle that sets a lit match down to burn in place
const SHAKE_SPEED = 2000;  // px/s side-to-side sweep that snuffs it
const SHAKE_FLIPS = 3;     // direction reversals, within half a second
const TIP_LEAN_GAIN = 0.00035; // flame radians per px/s of drag motion
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const dotEl = document.querySelector('[data-dot]');
const stage = document.querySelector('[data-stage]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2, H = 2, k = 1, RY = 2, rl = 0, rr = 0, headStartX = 0, snapped = false;
const tail = { x: 0, y: 0 };
let grabbed = false, lastX = 0, lastY = 0, lastMoveT = -1;
let scrape = 0, headMinX = 0, lit = false, igniteT = -10, timeBurn = 0, burnFrac = 0, stubT = -1, pinned = false;
let shaken = false, flameLean = 0, pvx = 0, lastSign = 0, flips = 0, lastFlipT = -10;
let lastPuff = -10, lastFlameX = 0, lastFlameY = 0, chipText = '', dotColor = '';
const sparks = [], puffs = [], motes = [], grainLines = [], speckles = [];

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  k = Math.max(0.7, Math.min(1.15, Math.min(W / 1280, H / 720)));
  RY = Math.round(H * 0.5);
  rl = Math.round(W * 0.5 - 470 * k);
  rr = Math.round(W * 0.5 - 30 * k);
  headStartX = Math.round(W * 0.5 - STICK_LEN * k);
  if (!snapped) {
    tail.x = W * 0.5;
    tail.y = RY;
    headMinX = headStartX;
    snapped = true;
  }
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  grainLines.length = 0;
  for (let i = 0; i < 18; i++) grainLines.push({ x: rnd() * W, y: rnd() * H, len: 60 + rnd() * 180 });
  speckles.length = 0;
  for (let i = 0; i < 70; i++) speckles.push({ x: rl + rnd() * (rr - rl), y: RY - 13 + rnd() * 26, d: rnd() > 0.5 });
  motes.length = 0;
  for (let i = 0; i < 14; i++) motes.push({ x: rnd() * W, y: rnd() * H, ph: rnd() * 6.28, sp: 3 + rnd() * 6 });
}
layout();
window.addEventListener('resize', layout);

const ignAt = () => IGNITE_AFTER * k;
const fullAt = () => FULLBURN_DRAG * k;
const stickL = () => STICK_LEN * k;
const flamePos = () => ({ x: tail.x - stickL() + burnFrac * stickL(), y: tail.y - 5 * k });

function ignite(t) {
  lit = true;
  igniteT = t;
  const f = flamePos();
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
      const sp = 160 + Math.random() * 340;
      sparks.push({ x: f.x, y: f.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, born: t, life: 0.5 + Math.random() * 0.45 });
    }
}

function shakeOut(t) {
  if (!lit) return;
  lit = false;
  shaken = true;
  stubT = t;
  const f = flamePos();
  for (let i = 0; i < 9; i++) {
    puffs.push({ x: f.x + (Math.random() * 14 - 7), y: f.y - 10, born: t + Math.random() * 0.25, ph: Math.random() * 6.28 });
  }
}

function onDown(e) {
  const dTail = Math.hypot(e.clientX - tail.x, e.clientY - tail.y);
  const dHead = burnFrac < 0.02 ? Math.hypot(e.clientX - (tail.x - stickL()), e.clientY - tail.y) : Infinity;
  if (dTail < GRAB_RADIUS * k || dHead < 90 * k) {
    grabbed = true;
    pinned = false; // a fresh grip may drag the burning match again
    lastX = e.clientX;
    lastY = e.clientY;
    lastMoveT = e.timeStamp;
  }
}
function onMove(e) {
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  if (lastMoveT >= 0) {
    const dtMs = Math.max(4, e.timeStamp - lastMoveT);
    const speed = (Math.hypot(dx, dy) / dtMs) * 1000;
    pvx += (speed * Math.sign(dx || 1) - pvx) * 0.5;
    if (lit && Math.abs(dx) > 2) {
      const s = Math.sign(dx);
      if (lastSign && s !== lastSign && speed > SHAKE_SPEED * 0.6) {
        if (e.timeStamp / 1000 - lastFlipT > 0.5) flips = 0;
        flips++;
        lastFlipT = e.timeStamp / 1000;
        if (flips >= SHAKE_FLIPS && speed > SHAKE_SPEED) shakeOut(e.timeStamp / 1000);
      }
      lastSign = s;
    }
  }
  lastX = e.clientX;
  lastY = e.clientY;
  lastMoveT = e.timeStamp;
  if (grabbed && !pinned) {
    tail.x = e.clientX;
    tail.y = e.clientY;
  }
  if (grabbed) {
    const headX = tail.x - stickL();
    if (Math.abs(tail.y - RY) < 26 && headX >= rl - 12 && headX <= rr + 12) {
      scrape += Math.abs(dx);
      headMinX = Math.min(headMinX, headX);
      if (!lit && scrape >= ignAt()) ignite(e.timeStamp / 1000);
    }
  }
}
function onUp() {
  grabbed = false;
}
stage.addEventListener('pointerdown', onDown);
stage.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);

function flameLayer(h, w, fill) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-w, -h * 0.3, -w * 0.52, -h * 0.84, 0, -h);
  ctx.bezierCurveTo(w * 0.52, -h * 0.84, w, -h * 0.3, 0, 0);
  ctx.fillStyle = fill;
  ctx.fill();
}

let prev = 0;
function frame(ts) {
  const t = ts / 1000;
  const dt = Math.min(0.1, Math.max(0.001, (t - prev) || 0.016));
  prev = t;

  pvx *= Math.exp(-dt * 5);
  // the drag's scrape chars the stick back from the head end; only once lit, so an
  // unlit scrape never shows char
  const dragBurn = lit ? Math.max(0, Math.min(1, (scrape - BURN_FROM) / fullAt())) * STUB_SHARE : 0;
  if (lit) timeBurn = Math.min(1, timeBurn + BURN_RATE * dt);
  burnFrac = Math.max(0, Math.min(1, Math.max(dragBurn, timeBurn)));
  // a lit match whose drag pauses is set down on the ridge and burns where it lies, so
  // the burn is seen travelling along a stick that stays where it was
  if (lit && grabbed && !pinned && t * 1000 - lastMoveT > SET_DOWN_MS) {
    pinned = true;
    tail.y = RY;
  }
  if (lit && burnFrac >= 1) { lit = false; stubT = t; }
  const leanTarget = Math.max(-0.32, Math.min(0.32, -pvx * TIP_LEAN_GAIN));
  flameLean += (leanTarget - flameLean) * Math.min(1, dt * 6);

  const f = flamePos();
  const flareAge = t - igniteT;
  const flareOn = flareAge >= 0 && flareAge < 0.8;
  let flameSize = 1 - burnFrac * 0.62;
  if (flareOn) flameSize = Math.min(1.15, flameSize + 0.3 * (1 - flareAge / 0.8));
  lastFlameX = f.x;
  lastFlameY = f.y;
  // deep in the burn the charred stub smokes harder, so the later plume plainly outgrows the flare's
  const smokeBoost = Math.max(0, burnFrac - 0.3);
  const smokeLift = Math.min(1, smokeBoost / 0.4);

  if (lit && t - lastPuff > 0.1 - 0.05 * smokeLift) {
    puffs.push({ x: f.x + (Math.random() * 8 - 4), y: f.y - (30 + 58 * flameSize) * k * 0.9, born: t, ph: Math.random() * 6.28 });
    lastPuff = t;
  }
  if (!lit && stubT > 0 && t - stubT < 2.4 && t - lastPuff > 0.14) {
    puffs.push({ x: lastFlameX + (Math.random() * 6 - 3), y: lastFlameY - 16, born: t, ph: Math.random() * 6.28 });
    lastPuff = t;
  }
  for (let i = puffs.length - 1; i >= 0; i--) if (t - puffs[i].born > 1.3 + 0.9 * smokeBoost) puffs.splice(i, 1);
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.vy += 900 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (t - s.born > s.life) sparks.splice(i, 1);
  }

  // ---- draw: table ----
  ctx.fillStyle = '#1a1410';
  ctx.fillRect(0, 0, W, H);
  const pool = ctx.createRadialGradient(W * 0.36, RY + 40, 0, W * 0.36, RY + 40, 430 * k);
  pool.addColorStop(0, 'rgba(255, 178, 107, 0.1)');
  pool.addColorStop(1, 'rgba(255, 178, 107, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(240, 220, 180, 0.05)';
  ctx.lineWidth = 1;
  for (const g of grainLines) {
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + g.len, g.y);
    ctx.stroke();
  }

  // ---- the matchbook ----
  const bx = rl - 24 * k;
  const by = RY - 118 * k;
  const bw = rr - rl + 88 * k;
  const bh = 212 * k;
  ctx.save();
  ctx.translate(bx + bw / 2, by + bh / 2);
  ctx.rotate(-0.026);
  ctx.beginPath();
  ctx.ellipse(0, bh / 2 + 10, bw * 0.55, 16 * k, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fill();
  ctx.fillStyle = '#26301f';
  ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
  ctx.strokeStyle = '#161d10';
  ctx.lineWidth = 2;
  ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
  ctx.fillStyle = '#e9dfc4';
  ctx.fillRect(-bw / 2 + 12 * k, -bh / 2 + 12 * k, bw - 24 * k, bh - 24 * k);
  ctx.fillStyle = 'rgba(90, 83, 68, 0.5)';
  ctx.fillRect(-bw / 2 + 26 * k, -bh / 2 + 26 * k, 120 * k, 3);
  ctx.fillRect(-bw / 2 + 26 * k, -bh / 2 + 36 * k, 84 * k, 3);
  // a row of unused matches under a staple
  for (let i = 0; i < 5; i++) {
    const mx = -bw / 2 + 42 * k + i * 58 * k;
    const my = RY - 62 * k - (by + bh / 2) - 8 * k + (i % 2) * 4;
    ctx.fillStyle = '#efe3c0';
    ctx.beginPath();
    ctx.roundRect(mx, my, 64 * k, 8 * k, 4 * k);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx + 5 * k, my + 4 * k, 8.5 * k, 0, Math.PI * 2);
    ctx.fillStyle = '#a5301f';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx + 2 * k, my + 1.5 * k, 2.5 * k, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 210, 190, 0.6)';
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(143, 143, 148, 0.85)';
  ctx.fillRect(bw / 2 - 56 * k, -bh / 2 + 26 * k, 13 * k, 22 * k);
  ctx.restore();

  // striker ridge
  ctx.fillStyle = '#241a12';
  ctx.fillRect(rl, RY - 14 * k, rr - rl, 28 * k);
  ctx.strokeStyle = 'rgba(15, 10, 6, 0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(rl, RY - 14 * k, rr - rl, 28 * k);
  for (const s of speckles) {
    ctx.fillStyle = s.d ? 'rgba(15, 10, 6, 0.55)' : 'rgba(74, 56, 42, 0.5)';
    ctx.fillRect(s.x, s.y, 2.5, 2.5);
  }
  const scorchW = headStartX - Math.max(rl, headMinX);
  if (scorchW > 2) {
    ctx.fillStyle = 'rgba(8, 5, 2, 0.72)';
    ctx.fillRect(Math.max(rl, headMinX), RY - 14 * k, scorchW, 28 * k);
  }

  // folded front cover with its printed band
  ctx.save();
  ctx.translate(bx + bw / 2, RY + 100 * k + 37 * k);
  ctx.rotate(0.02);
  ctx.fillStyle = '#2e3a26';
  ctx.fillRect(-bw / 2 + 6 * k, -37 * k, bw - 12 * k, 74 * k);
  ctx.strokeStyle = '#1f2818';
  ctx.lineWidth = 2;
  ctx.strokeRect(-bw / 2 + 6 * k, -37 * k, bw - 12 * k, 74 * k);
  ctx.fillStyle = '#7e2f28';
  ctx.fillRect(-100 * k, -13 * k, 200 * k, 26 * k);
  ctx.fillStyle = 'rgba(240, 230, 205, 0.9)';
  for (let i = 0; i < 5; i++) ctx.fillRect(-70 * k + i * 34 * k, -6 * k, 12 * k, 12 * k);
  ctx.restore();

  // burnt matches and ash on the table
  for (const [dx, dy, cream] of [[rl + 30, RY + 210 * k, 26], [rl + 140, RY + 228 * k, 14]]) {
    ctx.fillStyle = '#141009';
    ctx.beginPath();
    ctx.roundRect(dx, dy, 92 * k, 7 * k, 3 * k);
    ctx.fill();
    ctx.fillStyle = '#d9c49a';
    ctx.fillRect(dx + 92 * k - cream * k, dy, cream * k, 7 * k);
  }
  ctx.fillStyle = 'rgba(200, 190, 170, 0.25)';
  for (let i = 0; i < 10; i++) {
    ctx.fillRect(rl + 20 + ((i * 37) % 220), RY + 200 * k + ((i * 23) % 60), 2, 2);
  }

  // dust motes
  for (const m of motes) {
    const mx = m.x + Math.sin(t * 0.4 + m.ph) * 30;
    const my = (m.y - t * m.sp + H * 2) % H;
    ctx.beginPath();
    ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(236, 220, 190, 0.13)';
    ctx.fill();
  }

  // ---- the loose match ----
  const L = stickL();
  const visL = L * (1 - burnFrac);
  const charW = burnFrac * L;
  // as the burn works down the stick, the charred stretch swells and ash-blooms so the
  // burnt-back stub reads against the scorched ridge behind it
  const charRead = Math.max(0, Math.min(1, (burnFrac - 0.35) / 0.25));
  if (charW > 1) {
    ctx.fillStyle = '#161009';
    ctx.fillRect(tail.x - L, tail.y - 4.5 * k, charW, 9 * k);
    ctx.fillStyle = '#22180e';
    for (let i = 0; i < 5; i++) {
      const jx = tail.x - L + (i + 0.5) * (charW / 5);
      ctx.fillRect(jx, tail.y - (i % 2 ? 5.5 : 4) * k, charW / 6, 2.5 * k);
    }
    if (charRead > 0) {
      const chH = 13 * k;
      ctx.fillStyle = '#322820';
      ctx.fillRect(tail.x - L, tail.y - chH / 2, charW, chH);
      ctx.fillStyle = '#140d07';
      for (let i = 0; i < 7; i++) {
        const jx = tail.x - L + (i + 0.5) * (charW / 7);
        ctx.fillRect(jx - 1.2, tail.y - chH / 2 + (i % 2 ? 2.5 : 4.5) * k, 2.4, chH * 0.5);
      }
      ctx.fillStyle = `rgba(154, 142, 122, ${0.4 * charRead})`;
      ctx.fillRect(tail.x - L, tail.y - chH / 2, charW, 2 * k);
      ctx.fillStyle = `rgba(154, 142, 122, ${0.16 * charRead})`;
      ctx.fillRect(tail.x - L, tail.y + chH / 2 - 1.5 * k, charW, 1.5 * k);
      if (lit) {
        // a last ember warmth at the burning front, where the flame stands
        const frontGrad = ctx.createRadialGradient(tail.x - visL, tail.y, 0, tail.x - visL, tail.y, 30 * k);
        frontGrad.addColorStop(0, `rgba(255, 122, 48, ${0.28 * charRead})`);
        frontGrad.addColorStop(1, 'rgba(255, 122, 48, 0)');
        ctx.fillStyle = frontGrad;
        ctx.fillRect(tail.x - visL - 30 * k, tail.y - 30 * k, 60 * k, 60 * k);
      }
    }
  }
  if (visL > 1) {
    ctx.fillStyle = '#ecd9ae';
    ctx.beginPath();
    ctx.roundRect(tail.x - visL, tail.y - 4.5 * k, visL, 9 * k, 4 * k);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 96, 60, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tail.x - visL + 3, tail.y - 1);
    ctx.lineTo(tail.x - 2, tail.y - 1);
    ctx.stroke();
  }
  if (burnFrac < 0.02) {
    ctx.beginPath();
    ctx.ellipse(tail.x - visL + 3 * k, tail.y, 8.5 * k, 11 * k, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#a5301f';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(tail.x - visL + 1 * k, tail.y - 3 * k, 3 * k, 4 * k, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 190, 170, 0.55)';
    ctx.fill();
  }

  // ---- flame, sparks, smoke ----
  if (lit && burnFrac < 1) {
    const ember = ctx.createRadialGradient(f.x, tail.y, 0, f.x, tail.y, 18 * k);
    ember.addColorStop(0, `rgba(255, 122, 48, ${0.5 * flameSize})`);
    ember.addColorStop(1, 'rgba(255, 122, 48, 0)');
    ctx.fillStyle = ember;
    ctx.fillRect(f.x - 20 * k, tail.y - 20 * k, 40 * k, 40 * k);
    const fh = (30 + 58 * flameSize) * k;
    const fw = 11 * k;
    ctx.save();
    ctx.translate(f.x, tail.y - 3 * k);
    ctx.rotate(flameLean);
    flameLayer(fh, fw, 'rgba(255, 118, 32, 0.95)');
    flameLayer(fh * 0.66, fw * 0.6, 'rgba(255, 196, 90, 0.95)');
    flameLayer(fh * 0.38, fw * 0.34, 'rgba(255, 243, 211, 0.95)');
    ctx.restore();
    if (flareOn) {
      const fp = 1 - flareAge / 0.8;
      const halo = ctx.createRadialGradient(f.x, f.y - fh * 0.5, 0, f.x, f.y - fh * 0.5, 185 * k);
      halo.addColorStop(0, `rgba(255, 217, 160, ${0.68 * fp})`);
      halo.addColorStop(1, 'rgba(255, 217, 160, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);
    }
  }
  for (const s of sparks) {
    const a = Math.max(0, 1 - (t - s.born) / s.life);
    ctx.strokeStyle = `rgba(255, 213, 128, ${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.02, s.y - s.vy * 0.02);
    ctx.stroke();
  }
  for (const p of puffs) {
    const age = t - p.born;
    if (age < 0) continue;
    const px = p.x + Math.sin(age * 2.4 + p.ph) * 8 - age * 14;
    const py = p.y - age * 90;
    const r = 4 + age * (22 + 42 * smokeBoost);
    const a = Math.max(0, 1 - age / 1.3);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(140, 146, 156, ${a * (0.35 + 0.2 * smokeLift)})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py - r * 0.15, r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(224, 228, 236, ${a * (0.6 + 0.25 * smokeLift)})`;
    ctx.fill();
  }

  // ---- status chip follows the drawing ----
  let st, dc;
  if (shaken) { st = 'shaken dead'; dc = '#57503f'; }
  else if (burnFrac >= 1) { st = 'a charred stub'; dc = '#6a6156'; }
  else if (lit) { st = flareOn ? 'phosphorus flare' : burnFrac >= 0.9 ? 'burnt to a stub' : 'burning down'; dc = '#e0813f'; }
  else if (grabbed && scrape > 6) { st = 'scraping the ridge'; dc = '#8a7f66'; }
  else { st = 'unlit — drag the head across the ridge'; dc = '#57503f'; }
  if (st !== chipText) { chipText = st; stateEl.textContent = st; }
  if (dc !== dotColor) { dotColor = dc; dotEl.style.background = dc; }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
