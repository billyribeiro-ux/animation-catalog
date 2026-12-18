/**
 * Theremin stage. The cursor is the player's hand: its distance to the vertical pitch
 * antenna sets the pitch rings and the height of the waveform, and a note held near the
 * antenna builds a tone field that swells halos over the volume loop. The instrument is
 * placed on load and every frame is a pure function of the clock and the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NEAR = 560;             // px from the pitch antenna that counts as a full tone
const RING_SPEED = 210;       // px/s a pitch ring expands
const RING_MAX = 290;         // px radius where a ring dies
const RING_PERIOD_FAR = 1.7;  // seconds between rings with the hand far
const RING_PERIOD_NEAR = 0.34;
const BREATH_PERIOD = 2.3;    // seconds of the waveform breath
const HAND_EASE = 7;          // how quickly the hand follows the pointer
const SUSTAIN_RISE = 1.15;    // seconds near the antenna to reach the full tone field
const SUSTAIN_FALL = 1.7;     // seconds to quiet down again
const WAVE_Y = 250;           // centre line of the waveform
// ---------------------------------------------------------------------------------------------

const DESIGN_W = 1280;
const DESIGN_H = 720;
const ANT = { x: 384, top: 96, base: 470 };
const LOOP = { x: 568, y: 452, rx: 84, ry: 20 };
const CAB = { x: 250, y: 470, w: 510, h: 214 };
const WAVE_X0 = 96;
const WAVE_X1 = 700;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pitchEl = document.querySelector('[data-pitch]');
const volEl = document.querySelector('[data-vol]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let viewW = 1;
let viewH = 1;
let S = 1;
let ox = 0;
let oy = 0;

function layout() {
  viewW = Math.max(1, hero.clientWidth);
  viewH = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  S = Math.min(viewW / DESIGN_W, viewH / DESIGN_H);
  ox = (viewW - DESIGN_W * S) / 2;
  oy = (viewH - DESIGN_H * S) / 2;
}
layout();

// The hand rests low on the right, far from the antenna, so the idle stage is quiet and
// the first hover (the page centre) reads as a clear step nearer the instrument.
const hand = { x: 1104, y: 612, tx: 1104, ty: 612 };
function setTarget(clientX, clientY) {
  const box = canvas.getBoundingClientRect();
  hand.tx = Math.max(-60, Math.min(DESIGN_W + 60, (clientX - box.left - ox) / S));
  hand.ty = Math.max(-60, Math.min(DESIGN_H + 60, (clientY - box.top - oy) / S));
}
window.addEventListener('pointermove', (e) => setTarget(e.clientX, e.clientY));

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Distance from a point to the vertical antenna segment.
function antennaDistance(x, y) {
  const dy = y < ANT.top ? ANT.top - y : y > ANT.base ? y - ANT.base : 0;
  return Math.hypot(Math.abs(x - ANT.x), dy);
}

const rings = [];
const halos = [];
let nextRing = 0;
let nextHalo = 0;
let sustain = 0;
let last = -1;
let shown = { pitch: -1, vol: -1 };

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.08, t - last);
  last = t;

  // The hand follows the pointer; proximity to the antenna sets the tone.
  const k = 1 - Math.exp(-dt * HAND_EASE);
  hand.x += (hand.tx - hand.x) * k;
  hand.y += (hand.ty - hand.y) * k;
  const d = antennaDistance(hand.x, hand.y);
  const act = Math.pow(clamp01(1 - d / NEAR), 1.35);
  sustain = act > 0.45
    ? Math.min(1, sustain + dt / SUSTAIN_RISE)
    : Math.max(0, sustain - dt / SUSTAIN_FALL);

  // Pitch rings bloom from the antenna cap; halos swell once the note is held.
  const drive = Math.max(act, sustain * 0.85);
  const period = RING_PERIOD_FAR + (RING_PERIOD_NEAR - RING_PERIOD_FAR) * drive;
  if (t >= nextRing) {
    rings.push({ born: t, s: 0.3 + 0.7 * drive });
    nextRing = t + period;
  }
  while (rings.length && (t - rings[0].born) * RING_SPEED > RING_MAX) rings.shift();
  if (sustain > 0.25) {
    if (t >= nextHalo) {
      halos.push({ born: t });
      nextHalo = t + 0.5;
    }
  } else {
    nextHalo = Math.max(nextHalo, t);
  }
  while (halos.length && (t - halos[0].born) * 150 > 210) halos.shift();

  // The readout tells the truth about the field.
  const pitch = Math.round(180 + act * 540);
  const vol = Math.round(18 + sustain * 74);
  if (pitch !== shown.pitch) {
    pitchEl.textContent = String(pitch);
    shown.pitch = pitch;
  }
  if (vol !== shown.vol) {
    volEl.textContent = String(vol);
    shown.vol = vol;
  }

  draw(t, act, sustain);
  requestAnimationFrame(frame);
}

function draw(t, act, sustain) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const bg = ctx.createLinearGradient(0, 0, 0, viewH);
  bg.addColorStop(0, '#0b0c12');
  bg.addColorStop(0.62, '#12141d');
  bg.addColorStop(1, '#171a24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(S, S);

  // Warm floor glow under the instrument.
  let g = ctx.createRadialGradient(500, 700, 10, 500, 700, 430);
  g.addColorStop(0, 'rgba(201, 160, 106, 0.16)');
  g.addColorStop(1, 'rgba(201, 160, 106, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 240, DESIGN_W, DESIGN_H - 240);

  // The tone field: a wash that grows with the sustained note.
  if (sustain > 0.02) {
    g = ctx.createRadialGradient(ANT.x, ANT.top, 20, ANT.x, ANT.top, 520);
    g.addColorStop(0, 'rgba(111, 199, 255, ' + (0.12 * sustain).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(111, 199, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  }

  // Pitch rings.
  ctx.lineWidth = 2;
  for (const ring of rings) {
    const r = Math.max(0, (t - ring.born) * RING_SPEED);
    const a = ring.s * (1 - r / RING_MAX) * 0.6;
    if (a <= 0.01) continue;
    ctx.strokeStyle = 'rgba(127, 216, 255, ' + a.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(ANT.x, ANT.top, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Volume halos over the loop.
  for (const halo of halos) {
    const r = Math.max(0, (t - halo.born) * 150);
    const a = sustain * (1 - r / 210) * 0.5;
    if (a <= 0.01) continue;
    ctx.strokeStyle = 'rgba(255, 186, 122, ' + a.toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(LOOP.x, LOOP.y, r, r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Waveform, breathing.
  const breath = 0.78 + 0.22 * Math.sin((Math.PI * 2 * t) / BREATH_PERIOD);
  const amp = (10 + act * 58) * breath;
  const freqK = 0.011 + act * 0.012;
  const speed = 1.7 + act * 2.4;
  ctx.beginPath();
  for (let x = WAVE_X0; x <= WAVE_X1; x += 6) {
    const y = WAVE_Y
      + Math.sin(x * freqK + t * speed) * amp
      + Math.sin(x * freqK * 2.7 - t * speed * 1.4) * amp * 0.32;
    if (x === WAVE_X0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(111, 199, 255, 0.26)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(196, 233, 255, 0.9)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Instrument shadow.
  ctx.fillStyle = 'rgba(5, 6, 10, 0.55)';
  ctx.beginPath();
  ctx.ellipse(CAB.x + CAB.w / 2, CAB.y + CAB.h + 16, CAB.w * 0.56, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cabinet: walnut console with brass knobs, speaker slits and a plate.
  const wood = ctx.createLinearGradient(0, CAB.y, 0, CAB.y + CAB.h);
  wood.addColorStop(0, '#33241a');
  wood.addColorStop(0.5, '#241811');
  wood.addColorStop(1, '#170e09');
  ctx.beginPath();
  ctx.roundRect(CAB.x, CAB.y, CAB.w, CAB.h, 12);
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 160, 106, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 214, 170, 0.18)';
  ctx.beginPath();
  ctx.moveTo(CAB.x + 10, CAB.y + 1);
  ctx.lineTo(CAB.x + CAB.w - 10, CAB.y + 1);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const kx = CAB.x + 52 + i * 46;
    const ky = CAB.y + 64;
    const kg = ctx.createRadialGradient(kx - 3, ky - 3, 1, kx, ky, 12);
    kg.addColorStop(0, '#e8c890');
    kg.addColorStop(1, '#8a6a40');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.arc(kx, ky, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c9a06a';
  ctx.beginPath();
  ctx.roundRect(CAB.x + 330, CAB.y + 34, 84, 20, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10, 6, 4, 0.7)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const sx = CAB.x + 336 + i * 26;
    ctx.beginPath();
    ctx.moveTo(sx, CAB.y + 120);
    ctx.lineTo(sx, CAB.y + 186);
    ctx.stroke();
  }

  // Volume loop: a brass ring standing off the cabinet on a stem.
  ctx.strokeStyle = '#8a6a40';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(LOOP.x, LOOP.y + LOOP.ry);
  ctx.lineTo(LOOP.x, CAB.y);
  ctx.stroke();
  ctx.strokeStyle = '#c9a06a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(LOOP.x, LOOP.y, LOOP.rx, LOOP.ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 226, 180, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(LOOP.x, LOOP.y - 2, LOOP.rx - 3, LOOP.ry - 3, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Pitch antenna: a steel rod with a bright cap.
  const rod = ctx.createLinearGradient(ANT.x - 3, 0, ANT.x + 3, 0);
  rod.addColorStop(0, '#6d7885');
  rod.addColorStop(0.5, '#e6edf4');
  rod.addColorStop(1, '#58616d');
  ctx.strokeStyle = rod;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(ANT.x, ANT.base);
  ctx.lineTo(ANT.x, ANT.top + 8);
  ctx.stroke();
  const cap = ctx.createRadialGradient(ANT.x - 2, ANT.top - 2, 1, ANT.x, ANT.top, 9);
  cap.addColorStop(0, '#ffffff');
  cap.addColorStop(1, '#9fb4c6');
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.arc(ANT.x, ANT.top, 8, 0, Math.PI * 2);
  ctx.fill();

  // Field line from the hand to the antenna cap.
  if (act > 0.03) {
    ctx.setLineDash([3, 9]);
    ctx.strokeStyle = 'rgba(127, 216, 255, ' + (0.55 * act).toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hand.x, hand.y);
    ctx.quadraticCurveTo((hand.x + ANT.x) / 2 + 46, (hand.y + ANT.top) / 2 - 30, ANT.x, ANT.top);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // The hand: a soft glow with a bright core and a pulsing ring.
  g = ctx.createRadialGradient(hand.x, hand.y, 4, hand.x, hand.y, 95);
  g.addColorStop(0, 'rgba(210, 240, 255, ' + (0.3 + act * 0.3).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(210, 240, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, 95, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(240, 250, 255, 0.95)';
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127, 216, 255, ' + (0.4 + act * 0.4).toFixed(3) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, 24 + Math.sin(t * 4) * 3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

window.addEventListener('resize', layout);
frame(performance.now());
