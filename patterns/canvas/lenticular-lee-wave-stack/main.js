/**
 * Lenticular lee-wave stack. Dusk over a snow ridge: a cap cloud sits on the summit, two
 * more lens-shaped discs rise and stack downwind of it, then a sunset wash lights the whole
 * scene while wind streaks keep streaming through the standing wave. The clouds never move;
 * the air does. Every frame is a pure function of the stage clock t, so the loop is seamless.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_A = 1.9; // seconds the single cap holds
const GROW_T = 0.8; // seconds the stack takes to build
const HOLD_B = 1.55; // seconds the full stack holds
const WASH_T = 0.55; // seconds the sunset wash takes
const HOLD_C = 1.8; // seconds the alpenglow holds
const RESET_T = 0.7; // seconds to sink back to the single cap
const LOOP = HOLD_A + GROW_T + HOLD_B + WASH_T + HOLD_C + RESET_T;

const STREAKS = 84; // wind streaks crossing the frame
const WAVELENGTH = 0.34; // standing-wave length downstream, fraction of width
const WAVE_AMP = 0.05; // standing-wave amplitude, fraction of height
const WAVE_CYCLES = 3; // whole wave phases per loop (keeps the loop seamless)
const WIND_PASSES = [4, 5]; // whole frame-widths each speed group crosses per loop

// Stack slots — x, y, width, height as fractions of the frame. Slot 0 is the summit cap.
const DISCS = [
  { x: 0.63, y: 0.19, w: 0.25, h: 0.1 },
  { x: 0.672, y: 0.126, w: 0.205, h: 0.08 },
  { x: 0.712, y: 0.076, w: 0.158, h: 0.062 },
];

// Dusk → sunset colour pairs.
const SKY = {
  top: ['#141a2c', '#2b1c3e'],
  mid: ['#2c3a58', '#7c3f58'],
  low: ['#55618a', '#e08055'],
  horizon: ['#8b90ac', '#ffc27a'],
  ground: ['#0b0f1c', '#1a1120'],
  rock: ['#1d2438', '#141a2b'],
  snowTop: ['#c3cfe6', '#ffd9c0'],
  snowLow: ['#8fa0c2', '#e8a58c'],
  cloudTop: ['#e3e9f4', '#ffe6c4'],
  cloudLow: ['#a7b3cb', '#cf8f72'],
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stackEl = document.querySelector('[data-stack]');
const phaseEl = document.querySelector('[data-phase]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
for (const key of Object.keys(SKY)) SKY[key] = [hex(SKY[key][0]), hex(SKY[key][1])];
const WARM_RIM = hex('#ffcf9e');
const ALGLOW = [255, 130, 105];
const STREAK_C = [255, 238, 214];

const mix = (pair, u) => pair[0].map((v, i) => Math.round(v + (pair[1][i] - v) * u));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (u) => {
  u = clamp01(u);
  return u * u * (3 - 2 * u);
};
const lerp = (a, b, u) => a + (b - a) * u;

let w = 1;
let h = 1;
let lastT = 0;
let lastStack = '';
let lastPhase = '';

// Streaks are fixed lanes; each speed group crosses the frame a whole number of times per
// loop, so the wrap at t = LOOP is invisible.
const streaks = [];
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < STREAKS; i++) {
  streaks.push({
    lane: 0.1 + rnd() * 0.46,
    off: rnd(),
    len: 60 + rnd() * 90,
    a: 0.26 + rnd() * 0.4,
    g: i % 2,
    amp: 0.6 + rnd() * 0.8,
  });
}

// Stage clock: build = the disc stack (0 = cap only, 1 = three discs), sun = the wash.
function stages(t) {
  const t1 = HOLD_A;
  const t3 = t1 + GROW_T + HOLD_B;
  const t5 = t3 + WASH_T + HOLD_C;
  let build = ease((t - t1) / GROW_T);
  let sun = ease((t - t3) / WASH_T);
  if (t > t5) {
    const r = (t - t5) / RESET_T;
    sun = 1 - ease(r / 0.45);
    build = 1 - ease(Math.max(0, (r - 0.45) / 0.55));
  }
  return { build: clamp01(build), sun: clamp01(sun) };
}

function drawLens(cx, cy, lw, lh, top, low, sun) {
  const hw = Math.max(12, lw / 2);
  const hh = Math.max(5, lh / 2);
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy);
  ctx.bezierCurveTo(cx - hw * 0.55, cy - hh * 1.18, cx + hw * 0.45, cy - hh * 1.28, cx + hw, cy);
  ctx.bezierCurveTo(cx + hw * 0.5, cy + hh * 1.12, cx - hw * 0.5, cy + hh * 1.05, cx - hw, cy);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, cy - hh, 0, cy + hh);
  g.addColorStop(0, rgb(top));
  g.addColorStop(1, rgb(low));
  ctx.fillStyle = g;
  ctx.fill();
  if (sun > 0.03) {
    // sun-kissed upper edge
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy);
    ctx.bezierCurveTo(cx - hw * 0.55, cy - hh * 1.18, cx + hw * 0.45, cy - hh * 1.28, cx + hw, cy);
    ctx.strokeStyle = rgb(WARM_RIM, 0.8 * sun);
    ctx.lineWidth = Math.max(1.5, lh * 0.06);
    ctx.stroke();
  }
}

function draw(t) {
  const { build, sun } = stages(t);
  const horizon = 0.86 * h;
  const apexX = 0.635 * w;
  const cloudTop = mix(SKY.cloudTop, sun);
  const cloudLow = mix(SKY.cloudLow, sun);

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, rgb(mix(SKY.top, sun)));
  sky.addColorStop(0.45, rgb(mix(SKY.mid, sun)));
  sky.addColorStop(0.74, rgb(mix(SKY.low, sun)));
  sky.addColorStop(1, rgb(mix(SKY.horizon, sun)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 1);

  // Low sun glow upwind of the peak — the light that makes the alpenglow
  const glow = ctx.createRadialGradient(0.24 * w, horizon, 0, 0.24 * w, horizon, 0.55 * w);
  glow.addColorStop(0, `rgba(255,150,84,${0.05 + 0.38 * sun})`);
  glow.addColorStop(1, 'rgba(255,150,84,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, horizon);

  // Wind streaks: fast lanes downstream of the crest, behind every cloud.
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  const span = w + 260;
  const wavePhase = (Math.PI * 2 * WAVE_CYCLES * t) / LOOP;
  for (const s of streaks) {
    const speed = (WIND_PASSES[s.g] * span) / LOOP;
    const x = ((s.off * span + speed * t) % span) - 130;
    const laneY = s.lane * h;
    ctx.strokeStyle = `rgba(${STREAK_C[0]},${STREAK_C[1]},${STREAK_C[2]},${s.a})`;
    ctx.beginPath();
    for (let k = 0; k <= 4; k++) {
      const xs = x - (s.len * k) / 4;
      let ys = laneY;
      const dx = xs - apexX;
      if (dx > 0) {
        const env = Math.min(1, dx / (0.16 * w)) * (1 - clamp01((xs - 0.92 * w) / (0.1 * w)));
        ys += WAVE_AMP * h * s.amp * env * Math.sin(wavePhase - (Math.PI * 2 * dx) / (WAVELENGTH * w));
      }
      if (k === 0) ctx.moveTo(xs, ys);
      else ctx.lineTo(xs, ys);
    }
    ctx.stroke();
  }

  // Clouds: a distant lens first (tucked behind the ridge foot), then the stack — the two
  // upper discs rise out of the cap — then the mountain in front drapes the cap on the summit.
  if (sun > 0.03) drawLens(0.905 * w, 0.795 * h, 0.13 * w, 0.045 * h, cloudTop, cloudLow, sun * 0.7);
  const p1 = ease(build / 0.7);
  const p2 = ease((build - 0.3) / 0.7);
  for (let i = 2; i >= 0; i--) {
    const slot = DISCS[i];
    const p = i === 0 ? 1 : i === 1 ? p1 : p2;
    const cx = i === 0 ? slot.x * w : lerp((slot.x - 0.02) * w, slot.x * w, p);
    const cy = i === 0 ? slot.y * h : lerp((DISCS[0].y - 0.03) * h, slot.y * h, p);
    const cw = Math.max(24, lerp(slot.w * 0.4, slot.w, p) * w);
    const ch = Math.max(10, lerp(slot.h * 0.45, slot.h, p) * h);
    ctx.globalAlpha = i === 0 ? 1 : Math.min(1, p * 1.8);
    drawLens(cx, cy, cw, ch, cloudTop, cloudLow, sun);
    ctx.globalAlpha = 1;
  }

  // Mountain: silhouette, snow above the snowline, shaded east face.
  const peak = new Path2D();
  peak.moveTo(0.44 * w, horizon);
  peak.lineTo(0.5 * w, 0.5 * h);
  peak.quadraticCurveTo(0.575 * w, 0.32 * h, apexX, 0.185 * h);
  peak.quadraticCurveTo(0.72 * w, 0.31 * h, 0.765 * w, 0.42 * h);
  peak.lineTo(0.895 * w, horizon);
  peak.closePath();
  ctx.fillStyle = rgb(mix(SKY.rock, sun));
  ctx.fill(peak);
  ctx.save();
  ctx.clip(peak);
  const snowGrad = ctx.createLinearGradient(0, 0.185 * h, 0, 0.42 * h);
  snowGrad.addColorStop(0, rgb(mix(SKY.snowTop, sun)));
  snowGrad.addColorStop(1, rgb(mix(SKY.snowLow, sun)));
  ctx.fillStyle = snowGrad;
  ctx.fillRect(0.4 * w, 0, 0.55 * w, 0.42 * h);
  if (sun > 0.02) {
    ctx.fillStyle = `rgba(${ALGLOW[0]},${ALGLOW[1]},${ALGLOW[2]},${0.3 * sun})`;
    ctx.fillRect(0.4 * w, 0, 0.55 * w, 0.4 * h);
  }
  ctx.fillStyle = 'rgba(4,6,14,0.3)';
  ctx.fillRect(apexX, 0, 0.4 * w, horizon);
  ctx.restore();

  // Rim light along the ridge
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = `rgba(${ALGLOW[0]},${ALGLOW[1]},${ALGLOW[2]},${0.22 * sun})`;
  ctx.stroke(peak);
  ctx.lineWidth = 2;
  ctx.strokeStyle =
    sun > 0.02 ? `rgba(255,168,124,${0.35 + 0.55 * sun})` : 'rgba(176,198,238,0.35)';
  ctx.stroke(peak);

  // Foreground ground and horizon haze
  ctx.fillStyle = rgb(mix(SKY.ground, sun));
  ctx.fillRect(0, horizon, w, h - horizon);
  const haze = ctx.createLinearGradient(0, horizon - 0.14 * h, 0, horizon);
  haze.addColorStop(0, 'rgba(150,166,204,0)');
  haze.addColorStop(1, sun > 0.02 ? `rgba(255,158,92,${0.3 * sun})` : 'rgba(150,166,204,0.3)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon - 0.14 * h, w, 0.14 * h);

  // Readouts follow the drawing
  const stackTxt = build < 0.5 ? '1 cap' : '3 discs';
  const phaseTxt = sun > 0.5 ? 'Alpenglow' : build > 0.5 ? 'Stacked' : 'Cap stage';
  if (stackTxt !== lastStack) {
    stackEl.textContent = stackTxt;
    lastStack = stackTxt;
  }
  if (phaseTxt !== lastPhase) {
    phaseEl.textContent = phaseTxt;
    lastPhase = phaseTxt;
  }
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

layout();
draw(0);
new ResizeObserver(() => {
  layout();
  draw(lastT);
}).observe(hero);

// The clock latches when the fonts are ready, so the gate's captures land on the stages.
let t0 = null;
function frame(now) {
  lastT = ((now - t0) / 1000) % LOOP;
  draw(lastT);
  requestAnimationFrame(frame);
}
const latch = () => {
  if (t0 !== null) return;
  t0 = performance.now();
  requestAnimationFrame(frame);
};
document.fonts.ready.then(latch);
setTimeout(latch, 1600);
