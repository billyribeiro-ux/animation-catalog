/**
 * Wind-up kitchen timer. The dial angle is a pure function of the page clock: the ring
 * twists past its mark to wind the spring, ticks back minute by minute with a rocking
 * escapement and tick flashes, and at zero the hammer rings and the whole case shivers
 * under radiating arcs. The hub numeral and the chips are read off the same angle, so
 * dial, numeral and copy always agree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MINUTES = 20;        // minutes the ring is wound to
const WIND_FROM = 0.25;    // second the winding twist starts
const WIND_LEN = 0.75;     // seconds the winding twist takes
const RECOIL_LEN = 0.35;   // seconds of spring recoil after the twist
const TICK_LEN = 0.0975;   // seconds between escapement ticks while it unwinds
const RING_HOLD = 1.05;    // seconds the ring-out stays visible at zero
const STEP_DEG = 6;        // dial degrees per minute
// ---------------------------------------------------------------------------------------------

const WIND_TO = WIND_FROM + WIND_LEN;
const UNWIND_AT = WIND_TO + RECOIL_LEN;
const DING_AT = UNWIND_AT + MINUTES * TICK_LEN;
const LOOP = DING_AT + RING_HOLD + 0.6;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function angleAt(c) {
  if (c < WIND_FROM) return 0;
  if (c < WIND_TO) {
    const p = (c - WIND_FROM) / WIND_LEN;
    const s = p * p * (3 - 2 * p);
    return MINUTES * STEP_DEG * s + 5 * Math.sin(Math.PI * p);
  }
  if (c < UNWIND_AT) {
    const d = c - WIND_TO;
    return MINUTES * STEP_DEG + 3.5 * Math.sin(d * 26) * Math.exp(-d * 7);
  }
  if (c < DING_AT) {
    const steps = (c - UNWIND_AT) / TICK_LEN;
    const base = Math.floor(steps);
    const frac = steps - base;
    const move = Math.min(1, frac / 0.32);
    const rem = Math.max(0, MINUTES - (base + move));
    const bounce = 1.4 * Math.max(0, 1 - frac / 0.25);
    return rem * STEP_DEG + bounce;
  }
  return 0;
}

const scene = document.querySelector('[data-scene]');
const ctx = scene.getContext('2d');
const statusChip = document.querySelector('[data-status]');
const statusWord = document.querySelector('[data-status-word]');
const remEl = document.querySelector('[data-remaining]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function layout() {
  const box = scene.getBoundingClientRect();
  W = Math.max(320, Math.round(box.width));
  H = Math.max(240, Math.round(box.height));
  scene.width = Math.round(W * DPR);
  scene.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(layout).observe(scene);
layout();

let t0 = null;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

function render(nowMs) {
  const c = t0 ? clamp((nowMs - t0) / 1000, 0, LOOP) : 0;
  const angle = angleAt(c);
  const remaining = clamp(Math.round(angle / STEP_DEG), 0, MINUTES);
  const ringing = c >= DING_AT && c < DING_AT + RING_HOLD;
  const winding = c >= WIND_FROM && c < UNWIND_AT;
  const timing = c >= UNWIND_AT && c < DING_AT;
  const mode = ringing ? 'ringing' : timing ? 'timing' : winding ? 'winding' : 'set';
  const modeWord = ringing ? 'Ringing' : timing ? 'Timing' : winding ? 'Winding' : 'Set';

  if (statusWord.textContent !== modeWord) statusWord.textContent = modeWord;
  statusChip.dataset.mode = mode;
  const remWord = String(remaining);
  if (remEl.textContent !== remWord) remEl.textContent = remWord;

  const u = clamp(Math.min(W / 1280, H / 720), 0.55, 1.35);
  const compact = W < 700 || H < 420;
  const R = compact ? Math.min(H * 0.3, W * 0.32) : Math.min(H * 0.31, W * 0.235);
  const cx = compact ? W * 0.5 : W * 0.64;
  const cy = compact ? H * 0.63 : H * 0.53;

  // escapement tick state
  let tickPhase = -1;
  let tickSide = 1;
  if (timing) {
    const steps = (c - UNWIND_AT) / TICK_LEN;
    const base = Math.floor(steps);
    const frac = steps - base;
    tickSide = base % 2 ? 1 : -1;
    if (frac < 0.32) tickPhase = frac / 0.32;
  }

  ctx.fillStyle = '#efe6d3';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 2.1);
  g.addColorStop(0, 'rgba(255, 244, 214, 0.8)');
  g.addColorStop(1, 'rgba(255, 244, 214, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(63, 50, 30, 0.14)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + R + 30 * u, R * 0.92, 13 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // case shake at zero
  let dx = 0;
  let dy = 0;
  if (c >= DING_AT) {
    const dt = c - DING_AT;
    const k = Math.exp(-dt * 2.6);
    dx = 3.0 * Math.sin(c * 72) * k;
    dy = 2.0 * Math.sin(c * 61 + 1) * k;
  }
  ctx.save();
  ctx.translate(dx, dy);

  // bezel and face
  ctx.beginPath();
  ctx.arc(cx, cy, R + 9 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#d9d0bd';
  ctx.fill();
  ctx.strokeStyle = '#6b6152';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.fillStyle = '#b3a88f';
  for (let i = 0; i < 3; i++) {
    const a = ((90 + i * 120) * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (R + 4.5 * u), cy + Math.sin(a) * (R + 4.5 * u), 2.6 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = '#f7f1e3';
  ctx.fill();
  ctx.strokeStyle = '#2b241a';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();

  // rotating dial ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-angle * Math.PI) / 180);
  ctx.strokeStyle = '#3a3227';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  for (let k = 0; k < 60; k++) {
    if (k % 5 === 0) continue;
    const a = (k * STEP_DEG * Math.PI) / 180;
    ctx.moveTo(Math.sin(a) * R * 0.8, -Math.cos(a) * R * 0.8);
    ctx.lineTo(Math.sin(a) * R * 0.865, -Math.cos(a) * R * 0.865);
  }
  ctx.stroke();
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  for (let k = 0; k < 60; k += 5) {
    const a = (k * STEP_DEG * Math.PI) / 180;
    ctx.moveTo(Math.sin(a) * R * 0.8, -Math.cos(a) * R * 0.8);
    ctx.lineTo(Math.sin(a) * R * 0.905, -Math.cos(a) * R * 0.905);
  }
  ctx.stroke();
  ctx.fillStyle = '#3a3227';
  ctx.font = `600 ${Math.round(19 * u)}px Lora, Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let k = 0; k < 60; k += 5) {
    const a = (k * STEP_DEG * Math.PI) / 180;
    ctx.fillText(String(k), Math.sin(a) * R * 0.705, -Math.cos(a) * R * 0.705);
  }
  ctx.restore();

  // fixed index mark at the top
  ctx.fillStyle = '#b8451a';
  ctx.beginPath();
  ctx.moveTo(cx - 9 * u, cy - R + 7 * u);
  ctx.lineTo(cx + 9 * u, cy - R + 7 * u);
  ctx.lineTo(cx, cy - R + 27 * u);
  ctx.closePath();
  ctx.fill();

  // spring tension arc around the hub
  const wind = clamp(angle / (MINUTES * STEP_DEG), 0, 1);
  if (wind > 0.01) {
    ctx.strokeStyle = 'rgba(138, 90, 43, 0.9)';
    ctx.lineWidth = 4 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const a0 = (110 * Math.PI) / 180;
    ctx.arc(cx, cy, R * 0.26, a0, a0 + wind * 3.8);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // hub with the remaining-minutes numeral
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.4, 0, Math.PI * 2);
  ctx.fillStyle = '#fbf6ea';
  ctx.fill();
  ctx.strokeStyle = '#2b241a';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.335, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(43, 36, 26, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#2b241a';
  ctx.font = `600 ${Math.round(R * 0.21)}px Inter, ui-sans-serif, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(remaining), cx, cy - R * 0.05);
  ctx.fillStyle = '#8a6a3f';
  ctx.font = `600 ${Math.round(11 * u)}px Inter, ui-sans-serif, sans-serif`;
  ctx.fillText('MINUTES', cx, cy + R * 0.18);

  // escapement pallet rocking above the dial
  let leverA = 0;
  if (tickPhase >= 0) leverA = 13 * Math.sin(tickPhase * Math.PI) * tickSide;
  else if (c >= DING_AT) {
    const dt = c - DING_AT;
    leverA = 8 * Math.sin(c * 55) * Math.exp(-dt * 3);
  }
  const pvX2 = cx + R * 0.36;
  const pvY2 = cy - R * 0.4;
  const armA = ((-135 + leverA) * Math.PI) / 180;
  const aX = pvX2 + Math.cos(armA) * R * 0.1;
  const aY = pvY2 + Math.sin(armA) * R * 0.1;
  ctx.strokeStyle = '#4a4036';
  ctx.lineWidth = 3.2 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pvX2, pvY2);
  ctx.lineTo(aX, aY);
  for (const s of [-0.5, 0.5]) {
    ctx.moveTo(aX, aY);
    ctx.lineTo(aX + Math.cos(armA + s) * R * 0.045, aY + Math.sin(armA + s) * R * 0.045);
  }
  ctx.stroke();
  ctx.fillStyle = '#4a4036';
  ctx.beginPath();
  ctx.arc(pvX2, pvY2, 3 * u, 0, Math.PI * 2);
  ctx.fill();

  // tick flashes under the index mark
  if (tickPhase >= 0) {
    const alpha = (1 - tickPhase) * 0.85;
    ctx.strokeStyle = `rgba(184, 69, 26, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2.5 * u;
    for (const rr of [R * 0.075, R * 0.115]) {
      ctx.beginPath();
      ctx.arc(cx, cy - R + 27 * u, rr, Math.PI * 0.28, Math.PI * 0.72);
      ctx.stroke();
    }
  }

  // bell dome and hammer
  const domeX = cx + Math.sin((40 * Math.PI) / 180) * R * 0.7;
  const domeY = cy - Math.cos((40 * Math.PI) / 180) * R * 0.7;
  ctx.beginPath();
  ctx.arc(domeX, domeY, R * 0.095, 0, Math.PI * 2);
  ctx.fillStyle = '#cdc3ad';
  ctx.fill();
  ctx.strokeStyle = '#6b6152';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  const hpX = cx + Math.sin((62 * Math.PI) / 180) * R * 0.62;
  const hpY = cy - Math.cos((62 * Math.PI) / 180) * R * 0.62;
  let swing = 0;
  if (c >= DING_AT) swing = 16 * Math.sin((c - DING_AT) * 40) * Math.exp(-(c - DING_AT) * 3.5);
  const restA = Math.atan2(domeY - hpY, domeX - hpX);
  const hA = restA + (swing * Math.PI) / 180;
  const heX = hpX + Math.cos(hA) * R * 0.24;
  const heY = hpY + Math.sin(hA) * R * 0.24;
  ctx.strokeStyle = '#4a4036';
  ctx.lineWidth = 3.5 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hpX, hpY);
  ctx.lineTo(heX, heY);
  ctx.stroke();
  ctx.fillStyle = '#6b6152';
  ctx.beginPath();
  ctx.arc(heX, heY, 5.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a4036';
  ctx.beginPath();
  ctx.arc(hpX, hpY, 3 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'butt';

  // ring-out arcs
  if (c >= DING_AT) {
    const dt = c - DING_AT;
    const alpha = Math.exp(-dt * 2.2);
    if (alpha > 0.03) {
      ctx.strokeStyle = `rgba(184, 69, 26, ${alpha.toFixed(3)})`;
      ctx.lineCap = 'round';
      ctx.lineWidth = 3 * u;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(domeX, domeY, (R * 0.13 + i * R * 0.09) * (1 + dt * 0.55), -1.75, -0.25);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
  }

  ctx.restore();
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
