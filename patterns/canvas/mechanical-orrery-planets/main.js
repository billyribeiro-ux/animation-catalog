/**
 * Mechanical orrery. Six brass arms pivot on one geared hub, each carrying a planet at
 * a radius and period matched to the real solar system (one Earth year = nine seconds),
 * over an engraved degree ring. The static engraving — orbits, ticks, hub gear — is
 * drawn once to an offscreen sheet and blitted; only the arms, planets and the epoch
 * readout move, all as a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_SECONDS = 9; // one Earth year on the dial
const PERIODS = [0.241, 0.615, 1.0, 1.881, 11.86, 29.46]; // sidereal years, Mercury..Saturn
const RADII = [0.24, 0.36, 0.48, 0.62, 0.8, 1.0]; // share of the full radius
const PHASES = [0.4, 2.2, 4.4, 0.9, 3.0, 5.5];
const NAMES = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn'];
const SIZES = [3.5, 6, 6.5, 4.5, 12, 10];
const COLORS = ['#b3a89e', '#e8ca8f', '#7fa8c9', '#c96b4a', '#d9b48a', '#e2cb93'];
// ---------------------------------------------------------------------------------------------

const BRASS = '#a87f2f';
const BRASS_HI = 'rgba(236, 210, 138, 0.7)';
const BRASS_DK = '#6e4f1d';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let R = 1;
let bg = null;
let ring = null;
let sunGlow = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W * 0.6;
  cy = H * 0.54;
  R = Math.min(W * 0.34, H * 0.38);

  // Walnut backdrop with a warm pool of light around the instrument.
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const bctx = bg.getContext('2d');
  bctx.scale(DPR, DPR);
  const g = bctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(W, H) * 0.8);
  g.addColorStop(0, '#2b1d10');
  g.addColorStop(1, '#150d07');
  bctx.fillStyle = g;
  bctx.fillRect(0, 0, W, H);

  // The engraved sheet: orbit circles, degree ticks, hub gear. Drawn once.
  const pad = 15;
  ring = document.createElement('canvas');
  ring.width = Math.round((2 * (R + pad)) * DPR);
  ring.height = ring.width;
  const rctx = ring.getContext('2d');
  rctx.scale(DPR, DPR);
  const o = R + pad;
  rctx.lineWidth = 1;
  for (let i = 0; i < RADII.length; i++) {
    rctx.beginPath();
    rctx.arc(o, o, RADII[i] * R, 0, Math.PI * 2);
    rctx.strokeStyle = 'rgba(190, 150, 70, 0.28)';
    rctx.stroke();
  }
  rctx.lineWidth = 1.5;
  rctx.strokeStyle = 'rgba(190, 150, 70, 0.5)';
  rctx.beginPath();
  rctx.arc(o, o, R, 0, Math.PI * 2);
  rctx.stroke();
  rctx.beginPath();
  rctx.arc(o, o, R * 1.05, 0, Math.PI * 2);
  rctx.stroke();
  rctx.lineWidth = 1;
  rctx.strokeStyle = 'rgba(190, 150, 70, 0.55)';
  rctx.beginPath();
  for (let a = 0; a < 360; a += 3) {
    const rad = (a * Math.PI) / 180;
    const len = a % 15 === 0 ? R * 0.045 : R * 0.02;
    rctx.moveTo(o + Math.cos(rad) * (R + 2), o + Math.sin(rad) * (R + 2));
    rctx.lineTo(o + Math.cos(rad) * (R + 2 + len), o + Math.sin(rad) * (R + 2 + len));
  }
  rctx.stroke();
  // Hub gear and nested pivots
  rctx.lineWidth = 2;
  rctx.strokeStyle = BRASS;
  rctx.beginPath();
  rctx.arc(o, o, 24, 0, Math.PI * 2);
  rctx.stroke();
  rctx.lineWidth = 2;
  rctx.beginPath();
  for (let a = 0; a < 360; a += 360 / 22) {
    const rad = (a * Math.PI) / 180;
    rctx.moveTo(o + Math.cos(rad) * 24, o + Math.sin(rad) * 24);
    rctx.lineTo(o + Math.cos(rad) * 28, o + Math.sin(rad) * 28);
  }
  rctx.stroke();
  [18, 13, 8].forEach((r2, i) => {
    rctx.beginPath();
    rctx.arc(o, o, r2, 0, Math.PI * 2);
    rctx.strokeStyle = `rgba(168, 127, 47, ${0.8 - i * 0.2})`;
    rctx.lineWidth = 1.5;
    rctx.stroke();
  });

  sunGlow = document.createElement('canvas');
  sunGlow.width = 256;
  sunGlow.height = 256;
  const sctx = sunGlow.getContext('2d');
  const sg = sctx.createRadialGradient(128, 128, 6, 128, 128, 128);
  sg.addColorStop(0, 'rgba(255, 223, 158, 0.75)');
  sg.addColorStop(0.4, 'rgba(255, 214, 130, 0.28)');
  sg.addColorStop(1, 'rgba(255, 214, 130, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 256, 256);
}

function render(nowMs) {
  const t = nowMs / 1000;
  ctx.drawImage(bg, 0, 0, W, H);
  const pad = 15;
  ctx.drawImage(ring, cx - R - pad, cy - R - pad, 2 * (R + pad), 2 * (R + pad));

  // Sun glow, breathing slowly (period ~1.8 s so a frame always lands inside a cycle).
  ctx.globalAlpha = 0.75 + 0.2 * Math.sin(t * 3.49);
  ctx.drawImage(sunGlow, cx - R * 0.42, cy - R * 0.42, R * 0.84, R * 0.84);
  ctx.globalAlpha = 1;

  for (let i = 0; i < 6; i++) {
    const rr = RADII[i] * R;
    const a = PHASES[i] + (t * Math.PI * 2) / (PERIODS[i] * ORBIT_SECONDS);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Arm, with a highlight line and a counterweight arc on the far side of the hub.
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + ca * 9, cy + sa * 9);
    ctx.lineTo(cx + ca * rr, cy + sa * rr);
    ctx.stroke();
    ctx.strokeStyle = BRASS_HI;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + ca * 11, cy + sa * 11 - 1);
    ctx.lineTo(cx + ca * (rr - 2), cy + sa * (rr - 2) - 1);
    ctx.stroke();
    ctx.strokeStyle = BRASS_DK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, rr * 0.42, a + Math.PI - 0.22, a + Math.PI + 0.22);
    ctx.stroke();

    // Planet ball with a highlight; Jupiter gets bands, Saturn gets rings.
    const px = cx + ca * rr;
    const py = cy + sa * rr;
    const pr = SIZES[i];
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fillStyle = COLORS[i];
    ctx.fill();
    if (i === 4) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(120, 80, 50, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px - pr, py - pr * 0.3);
      ctx.lineTo(px + pr, py - pr * 0.3);
      ctx.moveTo(px - pr, py + pr * 0.25);
      ctx.lineTo(px + pr, py + pr * 0.25);
      ctx.stroke();
      ctx.restore();
    }
    if (i === 5) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.4);
      ctx.scale(1, 0.42);
      ctx.strokeStyle = 'rgba(217, 192, 137, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, pr * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(217, 192, 137, 0.4)';
      ctx.beginPath();
      ctx.arc(0, 0, pr * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(px - pr * 0.3, py - pr * 0.3, pr * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 240, 214, 0.5)';
    ctx.fill();

    // Engraved-style label following each planet.
    ctx.fillStyle = 'rgba(217, 192, 122, 0.9)';
    ctx.font = 'italic 500 12px "Lora Var", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(NAMES[i], px + pr + 6, py - 8);
  }

  // Sun core over the hub.
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9b0';
  ctx.fill();
  ctx.strokeStyle = BRASS_DK;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Epoch readout
  const days = Math.floor((t * 365.25) / ORBIT_SECONDS);
  ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#b99d5e';
  ctx.textAlign = 'right';
  ctx.fillText(`EPOCH +${String(days).padStart(4, '0')} D`, W - 46, H - 46);
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(185, 157, 94, 0.6)';
  ctx.fillText('ONE EARTH YEAR = 9 S · RATIOS TRUE', W - 46, H - 28);
  ctx.textAlign = 'left';
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
