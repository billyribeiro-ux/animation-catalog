/**
 * Music box. A pinned brass cylinder turns under a comb; each pin that reaches the top of
 * its travel releases its tooth, the tooth vibrates like a struck reed, and a drawn note
 * glyph lifts off the strike and drifts away. Rivet rows on the barrel and the sweeping
 * pins carry the rotation; everything is a function of the clock, so the tune loops forever
 * without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RPM = 8; // cylinder speed, revolutions per minute
const MELODY = [0, 4, 4, 6, 6, 4, 3, 2, 1, 1, 2, 3, 4, 4, 3, 3]; // tooth each pin strikes, one revolution
const TEETH = 20; // teeth in the comb
const TWANG_HZ = 14; // frequency of a struck tooth's vibration
const TWANG_DECAY = 0.55; // seconds for a tooth to fall silent
const TWANG_AMP = 7; // tip travel of a vibrating tooth, px at unit scale
const NOTE_LIFE = 3.2; // seconds a released note floats
const NOTE_RISE = 34; // upward drift of a note, px/s at unit scale
const MAX_NOTES = 22;
const RIVET_COLS = 14; // rivet columns on the barrel (two rows)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const revOut = document.querySelector('[data-rev]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const OMEGA = (RPM * TAU) / 60; // cylinder angular speed, rad/s
const REV = TAU / OMEGA; // seconds per revolution

let W = 1, H = 1, u = 1, ax0 = 0, ax1 = 0, axisY = 0, Rc = 40, barY = 0;
const teeth = [];
const pins = [];
const notes = [];
for (let i = 0; i < MAX_NOTES; i++) notes.push({ active: false, x: 0, y: 0, age: 0, kind: 0, sway: 0 });
let noteCursor = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  axisY = H * 0.64;
  ax0 = W * 0.3;
  ax1 = W * 0.86;
  Rc = Math.min(Math.max(H * 0.105, 40), 78);
  buildComb();
  buildPins();
}

function buildComb() {
  teeth.length = 0;
  const tipY = axisY - Rc - 6 * u;
  const maxLen = Math.min(H * 0.125, 92 * u);
  for (let i = 0; i < TEETH; i++) {
    const x = ax0 + (ax1 - ax0) * (0.04 + 0.92 * ((i + 0.5) / TEETH));
    const len = (0.55 + 0.45 * Math.sin((Math.PI * (i + 0.5)) / TEETH)) * maxLen;
    teeth.push({ x, tipY, topY: tipY - len, hitAt: -9 });
  }
  barY = tipY - maxLen - 24 * u;
}

function buildPins() {
  pins.length = 0;
  const n = MELODY.length;
  for (let k = 0; k < n; k++) {
    const a0 = -((TAU * (k + 1)) / n) - 0.5;
    pins.push({
      x: ax0 + (ax1 - ax0) * (0.06 + 0.88 * ((k + 0.5) / n)),
      a0,
      tooth: MELODY[k] % TEETH,
      next: -a0 / OMEGA,
    });
  }
}

function spawnNote(x, y) {
  const n = notes[noteCursor];
  noteCursor = (noteCursor + 1) % MAX_NOTES;
  n.active = true;
  n.x = x + (Math.random() * 8 - 4) * u;
  n.y = y;
  n.age = 0;
  n.kind = Math.random() < 0.35 ? 1 : 0;
  n.sway = Math.random() * TAU;
}

function drawNote(n) {
  const a = Math.max(0, 1 - n.age / NOTE_LIFE);
  const s = u * 1.35 * (1 + n.age * 0.05);
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.rotate(Math.sin(n.age * 2 + n.sway) * 0.12);
  ctx.scale(s, s);
  ctx.globalAlpha = a * 0.92;
  ctx.fillStyle = '#33230e';
  ctx.strokeStyle = '#33230e';
  if (n.kind === 0) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.6, 4.1, -0.38, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(5, -1);
    ctx.lineTo(5, -24);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(5, -24);
    ctx.quadraticCurveTo(12, -21, 13.5, -13.5);
    ctx.quadraticCurveTo(11, -17.5, 5, -17);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.2, 3.9, -0.38, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(12.5, 2.5, 5.2, 3.9, -0.38, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(4.7, -1);
    ctx.lineTo(4.7, -23);
    ctx.moveTo(17.2, 1.5);
    ctx.lineTo(17.2, -20.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4.7, -23);
    ctx.lineTo(17.2, -20.5);
    ctx.lineTo(17.2, -16.5);
    ctx.lineTo(4.7, -19);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function render(t, dt) {
  // advance strikes
  for (let k = 0; k < pins.length; k++) {
    const pin = pins[k];
    while (t >= pin.next) {
      const tooth = teeth[pin.tooth];
      tooth.hitAt = t;
      spawnNote(tooth.x, tooth.tipY - 14 * u);
      pin.next += REV;
    }
  }
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (!n.active) continue;
    n.age += dt;
    if (n.age >= NOTE_LIFE) {
      n.active = false;
      continue;
    }
    n.y -= NOTE_RISE * u * (0.85 + 0.3 * Math.sin(n.age * 2.4 + n.sway)) * dt;
    n.x += Math.sin(n.age * 1.8 + n.sway) * 10 * u * dt;
  }

  // paper backdrop
  ctx.fillStyle = '#f3ecdb';
  ctx.fillRect(0, 0, W, H);
  const light = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, Math.max(W, H) * 0.62);
  light.addColorStop(0, 'rgba(255, 252, 240, 0.85)');
  light.addColorStop(1, 'rgba(255, 252, 240, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.42, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(80, 60, 30, 0)');
  vig.addColorStop(1, 'rgba(80, 60, 30, 0.2)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(43, 33, 24, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(W * 0.58, axisY, Rc * 3.1, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W * 0.58, axisY, Rc * 3.8, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(43, 33, 24, 0.06)';
  ctx.font = 'italic 300 ' + Math.round(110 * u) + 'px "Lora Var"';
  ctx.textAlign = 'center';
  ctx.fillText('Musique', W * 0.58, H * 0.24);
  ctx.textAlign = 'left';

  // wooden base plank
  const plankX = ax0 - 52 * u;
  const plankY = axisY + Rc + 12 * u;
  const plankW = ax1 - ax0 + 132 * u;
  ctx.fillStyle = 'rgba(43, 33, 24, 0.16)';
  ctx.beginPath();
  ctx.ellipse(ax0 + (ax1 - ax0) / 2, plankY + 40 * u, plankW * 0.52, 7 * u, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#6b4226';
  ctx.beginPath();
  ctx.roundRect(plankX, plankY, plankW, 38 * u, 8 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(48, 28, 12, 0.4)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const gy = plankY + (5 + i * 4.6) * u;
    ctx.beginPath();
    ctx.moveTo(plankX + 8 * u, gy);
    ctx.bezierCurveTo(plankX + plankW * 0.3, gy + 2 * u, plankX + plankW * 0.6, gy - 2 * u, plankX + plankW - 8 * u, gy);
    ctx.stroke();
  }
  // plaque
  const plW = 148 * u;
  ctx.fillStyle = '#4d3418';
  ctx.beginPath();
  ctx.roundRect(plankX + plankW - plW - 16 * u, plankY + 10 * u, plW, 18 * u, 4 * u);
  ctx.fill();
  ctx.fillStyle = '#d9b06a';
  ctx.font = '500 ' + Math.round(10 * u) + 'px "Mona Sans Var"';
  ctx.textAlign = 'center';
  ctx.fillText('No. 7 — Valse', plankX + plankW - plW / 2 - 16 * u, plankY + 23 * u);
  ctx.textAlign = 'left';

  // end brackets + axle stubs
  ctx.fillStyle = '#4d3418';
  ctx.beginPath();
  ctx.roundRect(ax0 - 30 * u, barY + 8 * u, 20 * u, plankY - barY - 8 * u, 5 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(ax1 + 10 * u, barY + 8 * u, 20 * u, plankY - barY - 8 * u, 5 * u);
  ctx.fill();
  ctx.fillStyle = '#33230e';
  ctx.beginPath();
  ctx.arc(ax0 - 20 * u, axisY, 4.5 * u, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ax1 + 20 * u, axisY, 4.5 * u, 0, TAU);
  ctx.fill();

  // comb backing panel (gives the teeth contrast)
  const combTop = barY + 16 * u;
  const combBottom = axisY - Rc - 2 * u;
  ctx.fillStyle = 'rgba(62, 44, 18, 0.16)';
  ctx.beginPath();
  ctx.roundRect(ax0 - 12 * u, combTop, ax1 - ax0 + 24 * u, combBottom - combTop, 8 * u);
  ctx.fill();

  // comb bar + screws
  ctx.fillStyle = '#77582a';
  ctx.beginPath();
  ctx.roundRect(ax0 - 16 * u, barY, ax1 - ax0 + 32 * u, 16 * u, 5 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(62, 44, 18, 0.6)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#4d3418';
  ctx.beginPath();
  ctx.arc(ax0 - 7 * u, barY + 8 * u, 3.2 * u, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ax1 + 7 * u, barY + 8 * u, 3.2 * u, 0, TAU);
  ctx.fill();

  // teeth
  for (let i = 0; i < TEETH; i++) {
    const tooth = teeth[i];
    const age = t - tooth.hitAt;
    const wob = age >= 0 && age < 4 ? TWANG_AMP * u * Math.exp(-age / TWANG_DECAY) * Math.sin(TAU * TWANG_HZ * age) : 0;
    const tipX = tooth.x + wob;
    ctx.fillStyle = '#a8823a';
    ctx.strokeStyle = 'rgba(62, 44, 18, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tooth.x - 4.2 * u, combTop);
    ctx.lineTo(tooth.x + 4.2 * u, combTop);
    ctx.lineTo(tipX + 2.2 * u, tooth.tipY);
    ctx.lineTo(tipX - 2.2 * u, tooth.tipY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6e4f1c';
    ctx.beginPath();
    ctx.arc(tipX, tooth.tipY + 2 * u, 3.2 * u, 0, TAU);
    ctx.fill();
    if (age >= 0 && age < 0.22) {
      ctx.globalAlpha = (1 - age / 0.22) * 0.6;
      ctx.strokeStyle = '#a4531f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tipX, tooth.tipY - 4 * u, (6 + 12 * (age / 0.22)) * u, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // rivet rows on the barrel (they sweep vertically as the cylinder turns)
  for (let row = 0; row < 2; row++) {
    const f = row === 0 ? 0.52 : 0.8;
    const off = row * 0.22 + 0.6;
    for (let j = 0; j < RIVET_COLS; j++) {
      const a = OMEGA * t + j * (TAU / RIVET_COLS) + off;
      const s = Math.sin(a);
      if (s < -0.15) continue;
      const x = ax0 + ((j + 0.5) / RIVET_COLS) * (ax1 - ax0);
      const y = axisY - Math.cos(a) * Rc * f;
      ctx.fillStyle = 'rgba(74, 56, 24, ' + (0.22 + 0.5 * Math.max(0, s)).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(x, y, 2.4 * u, 0, TAU);
      ctx.fill();
    }
  }

  // pins on the far side of the cylinder
  ctx.lineWidth = 2.6 * u;
  ctx.strokeStyle = 'rgba(70, 50, 20, 0.6)';
  ctx.beginPath();
  for (let k = 0; k < pins.length; k++) {
    const a = pins[k].a0 + OMEGA * t;
    const c = Math.cos(a);
    if (Math.sin(a) >= 0) continue;
    const x = pins[k].x;
    ctx.moveTo(x, axisY - c * Rc);
    ctx.lineTo(x, axisY - c * (Rc + 9 * u));
  }
  ctx.stroke();

  // cylinder body
  const body = ctx.createLinearGradient(0, axisY - Rc, 0, axisY + Rc);
  body.addColorStop(0, '#c39a4e');
  body.addColorStop(0.16, '#eccc8d');
  body.addColorStop(0.45, '#97753a');
  body.addColorStop(1, '#54401c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(ax0, axisY - Rc, ax1 - ax0, Rc * 2, Rc);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(ax0 + 2 * u, axisY, 10 * u, Rc - 2 * u, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(ax1 - 2 * u, axisY, 10 * u, Rc - 2 * u, 0, 0, TAU);
  ctx.fill();

  // rotating mark on the right end face
  const discA = OMEGA * t;
  const mx = ax1 + Math.sin(discA) * 9 * u;
  const my = axisY - Math.cos(discA) * (Rc - 10 * u);
  ctx.strokeStyle = 'rgba(51, 35, 14, 0.8)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(ax1, axisY);
  ctx.lineTo(mx, my);
  ctx.stroke();
  ctx.fillStyle = '#f6dfa0';
  ctx.beginPath();
  ctx.arc(mx, my, 3 * u, 0, TAU);
  ctx.fill();

  // pins on the near side — bright rods with round heads
  ctx.lineWidth = 3.4 * u;
  ctx.lineCap = 'round';
  for (let k = 0; k < pins.length; k++) {
    const a = pins[k].a0 + OMEGA * t;
    const c = Math.cos(a);
    const z = Math.sin(a);
    if (z < 0) continue;
    const x = pins[k].x;
    const y0 = axisY - c * Rc;
    const y1 = axisY - c * (Rc + 9 * u);
    ctx.strokeStyle = 'rgb(' + Math.round(160 + 80 * z) + ', ' + Math.round(120 + 90 * z) + ', ' + Math.round(55 + 85 * z) + ')';
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.stroke();
    ctx.fillStyle = '#f6dfa0';
    ctx.beginPath();
    ctx.arc(x, y1, 2.2 * u, 0, TAU);
    ctx.fill();
  }
  ctx.lineCap = 'butt';

  // released notes
  for (let i = 0; i < notes.length; i++) {
    if (notes[i].active) drawNote(notes[i]);
  }

  if (revOut) {
    revOut.textContent = String(Math.floor((OMEGA * t) / TAU) % 1000).padStart(3, '0');
  }
}

let last = -1;

function frame(nowMs) {
  const t = nowMs / 1000;
  if (last < 0) last = t;
  const dt = Math.min(0.05, Math.max(0.0005, t - last));
  last = t;
  render(t, dt);
  requestAnimationFrame(frame);
}

function start() {
  layout();
  render(0.001, 0.016);
  requestAnimationFrame(frame);
}

Promise.race([
  Promise.all([
    document.fonts.load('500 12px "Mona Sans Var"'),
    document.fonts.load('italic 300 110px "Lora Var"'),
  ]).catch(() => {}),
  new Promise((res) => setTimeout(res, 750)),
]).then(start);

window.addEventListener('resize', layout);
