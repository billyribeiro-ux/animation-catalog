/**
 * Cutaway four-stroke engine on a blueprint ground.
 *
 * A slow clock turns the crank; slider-crank kinematics place each piston, cam timing lifts
 * the poppet valves over their stroke, and ignition flashes the plug at the top of every
 * compression stroke. A 720-degree phase dial tracks where the cycle is.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CRANK_RPS = 1 / 6.5; // crank revolutions per second (slow-motion cutaway speed)
const VALVE_LIFT = 26; // px of valve lift at u = 1
const SPARK_FLASH = 1.15; // seconds the spark stays bright
const BORE = 128; // px at u = 1
const STROKE = 118; // px at u = 1
const GRID_STEP = 44; // blueprint grid pitch, px
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleOut = document.querySelector('[data-angle]');
const phase1Out = document.querySelector('[data-phase1]');
const phase2Out = document.querySelector('[data-phase2]');
const rpmOut = document.querySelector('[data-rpm]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TAU = Math.PI * 2;
const CYCLE = 4 * Math.PI; // crank radians per four-stroke cycle
const PHASES = ['INTAKE', 'COMPRESSION', 'POWER', 'EXHAUST'];
const PHASE_COLORS = ['#5aa7ff', '#e8c35a', '#ff6a2a', '#8d99a6'];
const STEEL = 'rgba(158, 183, 208, 0.85)';
const STEEL_DIM = 'rgba(158, 183, 208, 0.45)';

let W = 1;
let H = 1;
let u = 1;
let bg = null;
let glowSprite = null;
const ignAt = [-99, -99];
const lastPhase = [-1, -1];

function makeRadial(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  u = Math.max(0.6, Math.min(1.25, Math.min(W, H) / 720));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#0a1220';
  g.fillRect(0, 0, W, H);
  for (let x = 0; x <= W; x += GRID_STEP) {
    g.strokeStyle = x % (GRID_STEP * 4) === 0 ? 'rgba(96, 138, 190, 0.12)' : 'rgba(96, 138, 190, 0.06)';
    g.beginPath();
    g.moveTo(x + 0.5, 0);
    g.lineTo(x + 0.5, H);
    g.stroke();
  }
  for (let y = 0; y <= H; y += GRID_STEP) {
    g.strokeStyle = y % (GRID_STEP * 4) === 0 ? 'rgba(96, 138, 190, 0.12)' : 'rgba(96, 138, 190, 0.06)';
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(W, y + 0.5);
    g.stroke();
  }
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(6, 10, 18, 0)');
  vg.addColorStop(1, 'rgba(4, 7, 13, 0.55)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  glowSprite = makeRadial(160, [
    [0, 'rgba(255, 190, 90, 0.85)'],
    [0.35, 'rgba(255, 140, 50, 0.35)'],
    [1, 'rgba(255, 140, 50, 0)'],
  ]);
}

function engine() {
  const R = (STROKE / 2) * u;
  return {
    R,
    ROD: STROKE * 1.62 * u,
    pistonH: STROKE * 0.46 * u,
    crankY: H * 0.72,
    ex: Math.max(W * 0.44, Math.min(W * 0.6, W - 330 * u)),
    bore: BORE * u,
    c1x: 0,
    c2x: 0,
    headY: 0,
    headTop: 0,
  };
}

function cylState(phi, e) {
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  const d = e.R * c + Math.sqrt(e.ROD * e.ROD - e.R * e.R * s * s);
  const mod = ((phi % CYCLE) + CYCLE) % CYCLE;
  return {
    pinY: e.crankY - d, // piston pin (wrist pin), vertical above the crank
    pinX: e.R * s, // crank pin offset from the crank axis
    pinYc: e.crankY - e.R * c, // crank pin height
    phase: Math.min(3, Math.floor(mod / Math.PI)),
    local: ((phi % Math.PI) + Math.PI) % Math.PI / Math.PI,
  };
}

function valveLift(st, which, e) {
  const wanted = which === 'intake' ? 0 : 3;
  if (st.phase !== wanted) return 0;
  const win = Math.max(0, Math.min(1, (st.local - 0.04) / 0.9));
  return VALVE_LIFT * u * Math.pow(Math.sin(Math.PI * win), 1.3);
}

function drawBlock(e) {
  const spanL = e.c1x - e.bore * 0.8;
  const spanR = e.c2x + e.bore * 0.8;
  ctx.fillStyle = 'rgba(120, 148, 178, 0.16)';
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(spanL, e.headTop, spanR - spanL, e.headY - e.headTop, 8 * u);
  ctx.fill();
  ctx.stroke();
  for (const cx of [e.c1x, e.c2x]) {
    const wallBot = e.crankY - e.R - 10 * u;
    ctx.fillStyle = 'rgba(120, 148, 178, 0.13)';
    ctx.strokeStyle = STEEL_DIM;
    ctx.lineWidth = 1.2;
    for (const side of [-1, 1]) {
      const wx = cx + side * (e.bore / 2 + 3.5 * u);
      ctx.beginPath();
      ctx.roundRect(wx - 3.5 * u, e.headY, 7 * u, wallBot - e.headY, 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  const L = e.c1x - e.bore * 0.95;
  const Rt = e.c2x + e.bore * 0.95;
  ctx.strokeStyle = 'rgba(158, 183, 208, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(L, e.headTop - 16 * u, Rt - L, e.crankY + e.R * 1.75 - (e.headTop - 16 * u), 14 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(e.ex, e.crankY, e.R * 1.5, 0, Math.PI);
  ctx.fillStyle = 'rgba(26, 38, 54, 0.5)';
  ctx.fill();
  ctx.stroke();
}

function drawGas(cx, e, st, spark) {
  const crownY = st.pinY - e.pistonH * 0.55;
  const hgt = Math.max(0, crownY - e.headY - 2 * u);
  let fill;
  if (st.phase === 0) fill = `rgba(90, 167, 255, ${0.05 + 0.06 * st.local})`;
  else if (st.phase === 1) fill = `rgba(232, 195, 90, ${0.05 + 0.09 * st.local})`;
  else if (st.phase === 2) fill = `rgba(255, 116, 42, ${0.14 + 0.3 * Math.exp(-st.local * 2)})`;
  else fill = `rgba(160, 166, 176, ${0.14 * (1 - st.local)})`;
  ctx.fillStyle = fill;
  ctx.fillRect(cx - e.bore * 0.45, e.headY, e.bore * 0.9, hgt);
  if (spark > 0.02 && hgt > 4) {
    ctx.globalAlpha = Math.min(1, spark);
    ctx.drawImage(glowSprite, cx - 45 * u, e.headY + 8 * u - 45 * u, 90 * u, 90 * u);
    ctx.globalAlpha = 1;
  }
}

function drawPiston(cx, e, st) {
  const crownY = st.pinY - e.pistonH * 0.55;
  const grad = ctx.createLinearGradient(0, crownY, 0, crownY + e.pistonH);
  grad.addColorStop(0, '#cfd9e4');
  grad.addColorStop(1, '#8595a6');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(cx - e.bore * 0.47, crownY, e.bore * 0.94, e.pistonH, 4 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 30, 42, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - e.bore * 0.47, crownY + 6 * u);
  ctx.lineTo(cx + e.bore * 0.47, crownY + 6 * u);
  ctx.moveTo(cx - e.bore * 0.47, crownY + 11 * u);
  ctx.lineTo(cx + e.bore * 0.47, crownY + 11 * u);
  ctx.stroke();
  ctx.fillStyle = '#2a3a4c';
  ctx.beginPath();
  ctx.arc(cx, st.pinY, 6.5 * u, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawValve(cx, e, lift, accent) {
  const vx = cx + (accent === '#5aa7ff' ? -e.bore * 0.3 : e.bore * 0.3);
  const stemTop = e.headTop - 34 * u + lift;
  const discY = e.headY + 2 * u + lift;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(vx, stemTop);
  ctx.lineTo(vx, discY);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(vx - 17 * u, discY, 34 * u, 7 * u, 2.5 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(158, 183, 208, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const coils = 5;
  const top = stemTop + 6 * u;
  for (let k = 0; k <= coils; k++) {
    const y = top + ((e.headTop - top) * k) / coils;
    const x = vx + (k % 2 === 0 ? -7 : 7) * u;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  return vx;
}

function drawPlug(cx, e, t, spark) {
  ctx.fillStyle = '#dfe6ee';
  ctx.fillRect(cx - 5 * u, e.headTop + 3 * u, 10 * u, e.headY - e.headTop - 9 * u);
  ctx.fillStyle = '#9aa8b6';
  ctx.fillRect(cx - 7 * u, e.headTop + (e.headY - e.headTop) * 0.45, 14 * u, 5 * u);
  ctx.strokeStyle = '#8d99a6';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.moveTo(cx, e.headY + 2 * u);
  ctx.lineTo(cx, e.headY + 7 * u);
  ctx.stroke();
  if (spark > 0.02) {
    ctx.strokeStyle = `rgba(255, 215, 106, ${spark})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let y = e.headY + 7 * u;
    ctx.moveTo(cx, y);
    for (let k = 1; k <= 3; k++) {
      const wob = Math.sin(t * 47 + k * 13.7) * 7 * u;
      ctx.lineTo(cx + wob, y + 5 * u);
      y += 5 * u;
    }
    ctx.stroke();
  }
}

function drawCrank(e, st1, st2) {
  ctx.fillStyle = 'rgba(52, 68, 86, 0.88)';
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(e.ex, e.crankY, e.R * 0.95, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(e.ex, e.crankY, e.R * 0.55, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#5d7186';
  ctx.lineWidth = 16 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(e.c1x + st1.pinX, st1.pinYc);
  ctx.lineTo(e.c2x + st2.pinX, st2.pinYc);
  ctx.stroke();
  ctx.lineCap = 'butt';
  for (const pair of [[e.c1x, st1], [e.c2x, st2]]) {
    const cx = pair[0];
    const st = pair[1];
    ctx.strokeStyle = '#b6c4d4';
    ctx.lineWidth = 9 * u;
    ctx.beginPath();
    ctx.moveTo(cx + st.pinX, st.pinYc);
    ctx.lineTo(cx, st.pinY);
    ctx.stroke();
    ctx.fillStyle = '#b6c4d4';
    ctx.strokeStyle = '#2a3a4c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx + st.pinX, st.pinYc, 9 * u, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2a3a4c';
    ctx.beginPath();
    ctx.arc(cx + st.pinX, st.pinYc, 4 * u, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#22303e';
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(e.ex, e.crankY, 11 * u, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

function label(text, ax, ay, side) {
  const elx = ax + side * 46 * u;
  ctx.strokeStyle = 'rgba(140, 165, 190, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(elx, ay);
  ctx.lineTo(elx + side * 14 * u, ay);
  ctx.stroke();
  ctx.fillStyle = 'rgba(150, 172, 196, 0.85)';
  ctx.font = `500 ${Math.round(10.5 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = side > 0 ? 'left' : 'right';
  ctx.fillText(text, elx + side * 20 * u, ay + 3.5 * u);
  ctx.textAlign = 'left';
}

function drawDial(e, phi, phase) {
  const dx = Math.max(120 * u, e.c1x - e.bore * 0.95 - 130 * u);
  const dy = H * 0.72;
  const r = 50 * u;
  for (let k = 0; k < 4; k++) {
    ctx.strokeStyle = PHASE_COLORS[k];
    ctx.lineWidth = 9 * u;
    ctx.beginPath();
    ctx.arc(dx, dy, r, -Math.PI / 2 + (k * Math.PI) / 2, -Math.PI / 2 + ((k + 1) * Math.PI) / 2);
    ctx.stroke();
  }
  const na = -Math.PI / 2 + ((((phi % CYCLE) + CYCLE) % CYCLE) / CYCLE) * TAU;
  ctx.strokeStyle = '#eef3f8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(dx, dy);
  ctx.lineTo(dx + Math.cos(na) * r * 0.78, dy + Math.sin(na) * r * 0.78);
  ctx.stroke();
  ctx.fillStyle = '#eef3f8';
  ctx.beginPath();
  ctx.arc(dx, dy, 3.5 * u, 0, TAU);
  ctx.fill();
  ctx.font = `600 ${Math.round(12 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = PHASE_COLORS[phase];
  ctx.textAlign = 'center';
  ctx.fillText(PHASES[phase], dx, dy + r + 22 * u);
  ctx.textAlign = 'left';
}

function render(t) {
  ctx.drawImage(bg, 0, 0, W, H);
  const e = engine();
  e.c1x = e.ex - e.bore * 0.75;
  e.c2x = e.ex + e.bore * 0.75;
  e.headY = e.crankY - e.R - e.ROD - e.pistonH * 0.55 - 6 * u;
  e.headTop = e.headY - 44 * u;
  const th = t * TAU * CRANK_RPS;
  const states = [cylState(th, e), cylState(th + Math.PI, e)];
  const sparks = [];

  drawBlock(e);
  for (let k = 0; k < 2; k++) {
    const st = states[k];
    if (st.phase === 2 && lastPhase[k] !== 2) ignAt[k] = t;
    lastPhase[k] = st.phase;
    const age = t - ignAt[k];
    sparks[k] = age >= 0 && age < SPARK_FLASH ? Math.pow(1 - age / SPARK_FLASH, 2) : 0;
    drawGas(k === 0 ? e.c1x : e.c2x, e, st, sparks[k]);
    drawPiston(k === 0 ? e.c1x : e.c2x, e, st);
  }
  drawCrank(e, states[0], states[1]);
  const viX = drawValve(e.c1x, e, valveLift(states[0], 'intake', e), '#5aa7ff');
  const veX = drawValve(e.c1x, e, valveLift(states[0], 'exhaust', e), '#e08a52');
  drawPlug(e.c1x, e, t, sparks[0]);
  drawValve(e.c2x, e, valveLift(states[1], 'intake', e), '#5aa7ff');
  drawValve(e.c2x, e, valveLift(states[1], 'exhaust', e), '#e08a52');
  drawPlug(e.c2x, e, t, sparks[1]);

  label('INTAKE VALVE', viX - 17 * u, e.headTop - 26 * u, -1);
  label('SPARK PLUG', e.c1x + 8 * u, e.headTop + 10 * u, 1);
  label('EXHAUST VALVE', veX + 17 * u, e.headTop - 4 * u, 1);
  label('PISTON', e.c2x + e.bore * 0.47, states[1].pinY - e.pistonH * 0.2, 1);
  label('CRANKSHAFT', e.ex - e.R * 0.7, e.crankY + e.R * 0.72, -1);
  drawDial(e, th, states[0].phase);

  ctx.fillStyle = 'rgba(140, 165, 190, 0.6)';
  ctx.font = `500 ${Math.round(11 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText('FOUR-STROKE · 720° CYCLE · CUTAWAY SPEED', Math.max(30, W - 420 * u), H - 24 * u);

  angleOut.textContent = String(Math.round(((((th % CYCLE) + CYCLE) % CYCLE) / Math.PI) * 180)).padStart(3, '0') + '°';
  phase1Out.textContent = PHASES[states[0].phase];
  phase2Out.textContent = PHASES[states[1].phase];
  rpmOut.textContent = (CRANK_RPS * 60).toFixed(1);
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
render(0.001);
requestAnimationFrame(frame);
