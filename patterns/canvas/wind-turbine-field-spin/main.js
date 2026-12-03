/**
 * Wind turbine field. The whole scene is a pure function of the clock: wind speed is a
 * sum of slow sines, every rotor spins at a speed proportional to it, and clouds and
 * wind streaks ride the same gust field across three coastal ridges. Nothing is
 * stateful, so the page is fully composed on its first frame and resize only re-measures.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_WIND = 8.6;   // m/s the gust field swings around
const GUST_AMP = 2.6;    // how far the wind rises and falls each cycle
const RPM_AT_10 = 1.5;   // rotor revolutions per second at 10 m/s
const RPM_MIN = 0.3;     // idle revolutions per second so blades never stall
const STREAK_COUNT = 22; // drifting wind streaks
const CLOUD_SPEED = 9;   // px/s the clouds drift
// x is 0..1 across the stage, d is depth (0 far ridge, 1 near ridge), p a phase offset.
const TURBINES = [
  { x: 0.47, d: 0.0, p: 0.0 },
  { x: 0.57, d: 0.0, p: 1.1 },
  { x: 0.69, d: 0.05, p: 2.3 },
  { x: 0.84, d: 0.0, p: 0.7 },
  { x: 0.95, d: 0.1, p: 1.9 },
  { x: 0.53, d: 0.45, p: 2.8 },
  { x: 0.67, d: 0.5, p: 0.3 },
  { x: 0.81, d: 0.45, p: 1.6 },
  { x: 0.96, d: 0.5, p: 2.1 },
  { x: 0.62, d: 1.0, p: 0.9 },
  { x: 0.78, d: 1.0, p: 2.5 },
  { x: 0.93, d: 1.0, p: 1.4 },
];
const RIDGES = [
  { base: 0.5, amp: 0.05, f1: 4.2, f2: 1.7, p1: 1.3, p2: 4.2, fill: '#c9dabf' },
  { base: 0.63, amp: 0.055, f1: 3.1, f2: 1.3, p1: 2.6, p2: 0.8, fill: '#a3c394' },
  { base: 0.78, amp: 0.06, f1: 2.2, f2: 0.9, p1: 0.4, p2: 2.2, fill: '#7cab72' },
];
// ---------------------------------------------------------------------------------------------

// Deterministic pseudo-random in [0, 1) so every load looks the same.
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const STREAKS = [];
for (let i = 0; i < STREAK_COUNT; i++) {
  STREAKS.push({ x0: hash(i * 2.7) * 2400, y: 0.1 + hash(i * 5.3) * 0.36, len: 60 + hash(i * 9.1) * 90 });
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let sky = null;
let sunGlow = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sky = ctx.createLinearGradient(0, 0, 0, H * 0.9);
  sky.addColorStop(0, '#c7e0ec');
  sky.addColorStop(0.55, '#e4eef0');
  sky.addColorStop(1, '#f1f1e2');
  // The sun's halo is drawn once to a small offscreen canvas and blitted every frame.
  sunGlow = document.createElement('canvas');
  sunGlow.width = 256;
  sunGlow.height = 256;
  const sctx = sunGlow.getContext('2d');
  const g = sctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, 'rgba(255, 226, 158, 0.9)');
  g.addColorStop(0.4, 'rgba(255, 232, 180, 0.35)');
  g.addColorStop(1, 'rgba(255, 236, 190, 0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, 256, 256);
}

const windAt = (t) => BASE_WIND + GUST_AMP * Math.sin(t * 0.21) + GUST_AMP * 0.55 * Math.sin(t * 0.077 + 1.7);
const ridgeY = (r, xf) => r.base + r.amp * (Math.sin(xf * r.f1 + r.p1) * 0.62 + Math.sin(xf * r.f2 + r.p2) * 0.38);
const rpmOf = (wind) => Math.max(RPM_MIN, (wind / 10) * RPM_AT_10);
const ridgeOf = (tb) => RIDGES[tb.d < 0.3 ? 0 : tb.d < 0.75 ? 1 : 2];

function drawRidge(r, tint) {
  ctx.beginPath();
  ctx.moveTo(-4, H + 4);
  for (let x = -4; x <= W + 28; x += 26) ctx.lineTo(x, ridgeY(r, x / W) * H);
  ctx.lineTo(W + 4, H + 4);
  ctx.closePath();
  ctx.fillStyle = tint || r.fill;
  ctx.fill();
}

function drawTurbine(tb, t, wind) {
  const s = 0.3 + tb.d * 0.7;
  const x = tb.x * W;
  const gy = ridgeY(ridgeOf(tb), tb.x) * H + 3;
  const hubY = gy - 250 * s;
  ctx.globalAlpha = 0.78 + tb.d * 0.22;
  // Tower
  ctx.beginPath();
  ctx.moveTo(x - 6.5 * s, gy);
  ctx.lineTo(x - 2.6 * s, hubY);
  ctx.lineTo(x + 2.6 * s, hubY);
  ctx.lineTo(x + 6.5 * s, gy);
  ctx.closePath();
  ctx.fillStyle = '#f1f6f8';
  ctx.fill();
  ctx.strokeStyle = 'rgba(88, 112, 126, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Nacelle
  ctx.beginPath();
  ctx.roundRect(x - 13 * s, hubY - 7 * s, 29 * s, 14 * s, 4 * s);
  ctx.fillStyle = '#f1f6f8';
  ctx.fill();
  ctx.stroke();
  // Three blades, each spinning at the wind-proportional rate.
  const R = 122 * s;
  const rpm = rpmOf(wind);
  for (let k = 0; k < 3; k++) {
    const a = tb.p + t * Math.PI * 2 * rpm + (k * Math.PI * 2) / 3;
    ctx.save();
    ctx.translate(x, hubY);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(9 * s, -3 * s);
    ctx.quadraticCurveTo(R * 0.45, -8.5 * s, R, -2 * s);
    ctx.quadraticCurveTo(R * 0.5, 5 * s, 9 * s, 3 * s);
    ctx.closePath();
    ctx.fillStyle = '#f8fbfc';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Hub
  ctx.beginPath();
  ctx.arc(x, hubY, 6.5 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#e7eef1';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, hubY, 2.2 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#5c7482';
  ctx.fill();
  ctx.globalAlpha = 1;
}

function render(nowMs) {
  const t = nowMs / 1000;
  const wind = windAt(t);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun
  const sx = W * 0.815;
  const sy = H * 0.16;
  ctx.drawImage(sunGlow, sx - 95, sy - 95, 190, 190);
  ctx.beginPath();
  ctx.arc(sx, sy, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe2a0';
  ctx.fill();

  // Clouds
  ctx.fillStyle = 'rgba(252, 250, 245, 0.85)';
  for (let k = 0; k < 4; k++) {
    const span = W + 640;
    const cx = ((((k * 530 + k * 170) - t * CLOUD_SPEED) % span) + span) % span - 320;
    const cy = H * (0.1 + hash(k * 7.7) * 0.13);
    const cw = 70 + hash(k * 3.3) * 70;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, cw * 0.32, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.55, cy + cw * 0.1, cw * 0.6, cw * 0.24, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.5, cy + cw * 0.12, cw * 0.5, cw * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ridges and the turbines standing on them, far to near.
  for (let r = 0; r < 3; r++) {
    drawRidge(RIDGES[r]);
    for (let i = 0; i < TURBINES.length; i++) {
      const tb = TURBINES[i];
      if (ridgeOf(tb) === RIDGES[r]) drawTurbine(tb, t, wind);
    }
  }
  // Foreground meadow band
  drawRidge({ base: 0.9, amp: 0.015, f1: 1.7, f2: 0.7, p1: 2.2, p2: 0.5 }, '#699e60');

  // Wind streaks riding the same gusts
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  for (let i = 0; i < STREAKS.length; i++) {
    const st = STREAKS[i];
    const sp = (26 + st.len * 0.85) * (0.5 + wind / 15);
    const span = W + 360;
    const x = ((((st.x0) + t * sp) % span) + span) % span - 180;
    const y = st.y * H + Math.sin(x * 0.012 + st.x0) * 7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + st.len * 0.5, y - 9, x + st.len, y);
    ctx.globalAlpha = 0.22 + 0.3 * (st.len / 150);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Live wind and output readout
  ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  const label = `WIND ${wind.toFixed(1)} M/S   ·   FARM OUTPUT ${(wind * 5.3).toFixed(0)} MW`;
  ctx.fillStyle = '#3f5b6b';
  ctx.fillText(label, W - 46, H - 44);
  ctx.fillStyle = '#2f9e5f';
  ctx.beginPath();
  ctx.arc(W - 46 - ctx.measureText(label).width - 16, H - 48.5, 4, 0, Math.PI * 2);
  ctx.fill();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
