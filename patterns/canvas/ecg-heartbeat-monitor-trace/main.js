/**
 * ECG monitor. A write beam sweeps left to right drawing the PQRST waveform onto a
 * persistent phosphor screen, erasing a lane just ahead of itself, and wraps around.
 * The waveform is a pure function of the clock (a sum of gaussians per beat), so the
 * screen can be pre-filled at load and the page is complete on its first frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BPM = 68;            // resting heart rate on the dial
const SWEEP_SPEED = 150;   // px/s the write beam travels
const ERASE_GAP = 34;      // px of fresh screen ahead of the beam
const SPIKE_PX = 74;       // height of the R wave in px
const HR_WANDER = 2.4;     // bpm the displayed rate drifts around BPM
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let tx = 0;
let ty = 0;
let tw = 0;
let th = 0;
let grid = null;
let screen = null;
let sctx = null;
let beamGlow = null;
let prevSx = 0;

// One cardiac cycle as a sum of gaussians: P bump, Q dip, R spike, S dip, T wave.
function beat(p) {
  let v = 0;
  v += 0.12 * Math.exp(-(((p - 0.1) / 0.022) ** 2));
  v -= 0.08 * Math.exp(-(((p - 0.19) / 0.008) ** 2));
  v += 1.0 * Math.exp(-(((p - 0.215) / 0.01) ** 2));
  v -= 0.22 * Math.exp(-(((p - 0.25) / 0.01) ** 2));
  v += 0.28 * Math.exp(-(((p - 0.45) / 0.035) ** 2));
  return v;
}

// Waveform value in "millivolts" at an absolute time t (negative t = the past).
function waveAt(t) {
  const p = ((t * BPM) / 60) % 1;
  return beat(p) + Math.sin(t * 0.7) * 0.02;
}

const yOf = (v) => th * 0.62 - v * SPIKE_PX;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  tx = 48;
  ty = Math.round(H * 0.42);
  tw = Math.max(10, W - 96);
  th = Math.max(10, Math.round(H * 0.34));

  // Grid sheet: minor 1 mm squares, major 5 mm.
  grid = document.createElement('canvas');
  grid.width = Math.round(tw * DPR);
  grid.height = Math.round(th * DPR);
  const gctx = grid.getContext('2d');
  gctx.scale(DPR, DPR);
  gctx.fillStyle = '#071710';
  gctx.fillRect(0, 0, tw, th);
  gctx.strokeStyle = 'rgba(61, 255, 142, 0.10)';
  gctx.lineWidth = 1;
  gctx.beginPath();
  for (let x = 0; x <= tw; x += 8) { gctx.moveTo(x + 0.5, 0); gctx.lineTo(x + 0.5, th); }
  for (let y = 0; y <= th; y += 8) { gctx.moveTo(0, y + 0.5); gctx.lineTo(tw, y + 0.5); }
  gctx.stroke();
  gctx.strokeStyle = 'rgba(61, 255, 142, 0.22)';
  gctx.beginPath();
  for (let x = 0; x <= tw; x += 40) { gctx.moveTo(x + 0.5, 0); gctx.lineTo(x + 0.5, th); }
  for (let y = 0; y <= th; y += 40) { gctx.moveTo(0, y + 0.5); gctx.lineTo(tw, y + 0.5); }
  gctx.stroke();

  // The persistent phosphor screen the beam writes onto.
  screen = document.createElement('canvas');
  screen.width = grid.width;
  screen.height = grid.height;
  sctx = screen.getContext('2d');
  sctx.scale(DPR, DPR);
  sctx.lineJoin = 'round';
  // Pre-fill the whole screen so the first frame shows a full trace already in motion.
  sctx.strokeStyle = '#3dff8e';
  sctx.lineWidth = 2;
  sctx.beginPath();
  for (let x = 0; x <= tw; x++) {
    const v = waveAt(-(tw - x) / SWEEP_SPEED);
    if (x === 0) sctx.moveTo(x, yOf(v));
    else sctx.lineTo(x, yOf(v));
  }
  sctx.stroke();
  prevSx = 0;

  // Small glow sprite for the beam head.
  beamGlow = document.createElement('canvas');
  beamGlow.width = 48;
  beamGlow.height = 48;
  const bctx = beamGlow.getContext('2d');
  const g = bctx.createRadialGradient(24, 24, 2, 24, 24, 24);
  g.addColorStop(0, 'rgba(190, 255, 214, 0.95)');
  g.addColorStop(0.35, 'rgba(61, 255, 142, 0.5)');
  g.addColorStop(1, 'rgba(61, 255, 142, 0)');
  bctx.fillStyle = g;
  bctx.fillRect(0, 0, 48, 48);
}

// Advance the write beam from prevSx to sx, erasing ahead and drawing behind.
function sweep(from, to, tEnd) {
  const eraseFrom = to + 2;
  const eraseTo = to + 2 + ERASE_GAP;
  sctx.clearRect(eraseFrom, 0, eraseTo - eraseFrom, th);
  if (to > from) {
    sctx.strokeStyle = '#3dff8e';
    sctx.lineWidth = 2;
    sctx.beginPath();
    for (let x = from; x <= to; x++) {
      const v = waveAt(tEnd - (to - x) / SWEEP_SPEED);
      if (x === from) sctx.moveTo(x, yOf(v));
      else sctx.lineTo(x, yOf(v));
    }
    sctx.stroke();
  }
}

function render(nowMs) {
  const t = nowMs / 1000;
  const sx = (t * SWEEP_SPEED) % tw;
  if (sx >= prevSx) {
    sweep(prevSx, sx, t);
  } else {
    // Wrapped: finish the row, then start the new one from the left edge.
    sweep(prevSx, tw, t);
    sctx.clearRect(0, 0, Math.max(0, sx + 2 - tw + tw - tw + 2) * 0 + (sx + 2), th);
    sweep(0, sx, t);
  }
  prevSx = sx;

  // Composite: grid, then the written trace, then overlays.
  ctx.fillStyle = '#050c08';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(grid, tx, ty, tw, th);
  ctx.drawImage(screen, tx, ty, tw, th);

  // Beam head with its glow.
  const bx = tx + sx;
  const by = ty + yOf(waveAt(t));
  ctx.drawImage(beamGlow, bx - 24, by - 24, 48, 48);
  ctx.beginPath();
  ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = '#dcffe9';
  ctx.fill();

  // Numerics column on the right.
  const nx = W - 176;
  const hr = Math.round(BPM + HR_WANDER * Math.sin(t * 0.9));
  const beatP = ((t * BPM) / 60) % 1;
  const flash = Math.max(0, 1 - beatP * 3.2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#5f8f76';
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('HEART RATE', nx, ty + 18);
  ctx.fillStyle = '#3dff8e';
  ctx.font = '600 64px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(String(hr), nx, ty + 76);
  ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('BPM', nx, ty + 94);
  // Pulse lamp: flashes with every R wave (period ~0.9 s at 68 bpm).
  const lampX = nx + 122;
  const lampY = ty + 52;
  ctx.globalAlpha = 0.25 + flash * 0.75;
  ctx.beginPath();
  ctx.arc(lampX, lampY, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#3dff8e';
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#5f8f76';
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('SpO2', nx, ty + 126);
  ctx.fillStyle = '#d9efe2';
  ctx.font = '600 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${Math.round(98 + Math.sin(t * 0.3))}`, nx, ty + 150);
  ctx.fillStyle = '#5f8f76';
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('RESP', nx, ty + 176);
  ctx.fillStyle = '#d9efe2';
  ctx.font = '600 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${Math.round(16 + Math.sin(t * 0.21))}`, nx, ty + 200);

  // Status bar under the trace.
  ctx.fillStyle = '#41705a';
  ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('LEAD II · 25 MM/S · GAIN 10 MM/MV · ALARMS ON', tx, ty + th + 26);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
