/**
 * EEG montage. Eight stacked channels scroll leftward like clinical chart paper, each a
 * pure function of absolute time: alpha bursts that swell and fade, slow delta, muscle
 * noise, a sharp wave every so often, and blink artifacts on the frontal leads. Because
 * every sample is computed from the clock, the paper is full on the first frame and
 * resize never loses the trace.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHANNELS = ['Fp1', 'Fp2', 'F7', 'F3', 'Cz', 'P4', 'O1', 'O2'];
const SCROLL_SPEED = 90;   // px/s the paper streams leftward
const ALPHA_HZ = 9.5;      // the alpha rhythm
const ALPHA_PX = 16;       // px amplitude of a full alpha burst
const SPIKE_PX = 24;       // px height of an occasional sharp wave
const BLINK_PX = 20;       // px of the frontal blink artifact
// ---------------------------------------------------------------------------------------------

const PAPER = '#f5f1e8';
const GRID = 'rgba(163, 59, 46, 0.14)';
const INK = '#26251f';
const TRACE = '#141f38';
const RED = '#a33b2e';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let top = 0;
let bottom = 0;
let chH = 0;
let labelX = 0;
let traceX = 0;

// Smooth 0..1 swell of the alpha rhythm, slow and channel-dependent.
const alphaEnv = (t, ch) => {
  const s = Math.sin(t * 0.13 + ch * 1.7) * 0.5 + 0.5;
  return s * s * (3 - 2 * s);
};

// One channel's sample in px at an absolute time t (negative = the past).
function sample(ch, t) {
  let v = 0;
  // Alpha bursts, strongest on the parietal/occipital channels.
  const env = alphaEnv(t, ch) * (0.45 + (ch % 3) * 0.22);
  v += Math.sin(t * Math.PI * 2 * ALPHA_HZ + ch * 2.1) * ALPHA_PX * env;
  // Slow delta underneath.
  v += Math.sin(t * Math.PI * 2 * 1.7 + ch * 1.3) * 4.5 * (0.5 + 0.5 * Math.sin(t * 0.05 + ch));
  // Muscle noise.
  v += Math.sin(t * 47.3 + ch * 7.7) * 1.6 + Math.sin(t * 89.1 + ch) * 1.1;
  // A sharp wave every ~13 s, offset per channel.
  const dt2 = (t - ch * 3.1) % 13.7;
  const dts = dt2 < 0 ? dt2 + 13.7 : dt2;
  v += SPIKE_PX * Math.exp(-((dts / 0.016) ** 2));
  v -= SPIKE_PX * 0.5 * Math.exp(-(((dts - 0.06) / 0.03) ** 2));
  // Blink artifact on the two frontal leads, every 9 s.
  if (ch < 2) {
    const dtb = (t - ch * 0.9) % 9;
    const d2 = dtb < 0 ? dtb + 9 : dtb;
    v -= BLINK_PX * Math.exp(-((d2 / 0.28) ** 2));
  }
  return v;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  top = Math.round(H * 0.44);
  bottom = H - 58;
  chH = (bottom - top) / CHANNELS.length;
  labelX = 20;
  traceX = 86;
}

function render(nowMs) {
  const t = nowMs / 1000;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // Header rule and running header, like a chart recorder.
  const ruleY = Math.round(H * 0.415);
  ctx.fillStyle = RED;
  ctx.fillRect(20, ruleY, W - 40, 1.5);
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = RED;
  const secs = Math.floor(t);
  ctx.fillText(`EEG 08-CH · REF Cz · 30 MM/S · LFF 1 HZ · TC 0.3 S · ELAPSED ${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`, W - 24, ruleY - 10);

  // The trace band on slightly toned paper.
  ctx.fillStyle = 'rgba(163, 59, 46, 0.03)';
  ctx.fillRect(traceX, top, W - traceX - 24, bottom - top);

  // Chart grid: second lines scroll with the paper; channel baselines stay put.
  ctx.strokeStyle = GRID;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const phase = (t * SCROLL_SPEED) % (SCROLL_SPEED * 1);
  for (let x = traceX - phase; x < W - 24; x += SCROLL_SPEED) {
    ctx.moveTo(x + 0.5, top);
    ctx.lineTo(x + 0.5, bottom);
  }
  for (let i = 0; i <= CHANNELS.length; i++) {
    const y = top + i * chH + 0.5;
    ctx.moveTo(traceX, y);
    ctx.lineTo(W - 24, y);
  }
  ctx.stroke();

  // Event markers: "EC" (eyes closed) every 18 s of recorded time, scrolling by.
  ctx.setLineDash([3, 4]);
  ctx.strokeStyle = 'rgba(163, 59, 46, 0.5)';
  ctx.beginPath();
  const k0 = Math.floor((t - (W - traceX) / SCROLL_SPEED) / 18) + 1;
  const k1 = Math.floor(t / 18);
  for (let k = k0; k <= k1; k++) {
    const te = k * 18;
    const x = W - 24 - (t - te) * SCROLL_SPEED;
    if (x < traceX) continue;
    ctx.moveTo(x + 0.5, top);
    ctx.lineTo(x + 0.5, bottom);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = RED;
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  for (let k = k0; k <= k1; k++) {
    const te = k * 18;
    const x = W - 24 - (t - te) * SCROLL_SPEED;
    if (x < traceX + 10) continue;
    ctx.fillText('EC', x, top + 12);
  }

  // Eight waveforms, each sampled straight off the clock.
  ctx.strokeStyle = TRACE;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  for (let c = 0; c < CHANNELS.length; c++) {
    const mid = top + (c + 0.5) * chH;
    ctx.beginPath();
    const step = 3;
    for (let x = traceX; x <= W - 24; x += step) {
      const y = mid - sample(c, t - (W - 24 - x) / SCROLL_SPEED);
      if (x === traceX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Channel label chip at the left of its row.
    ctx.fillStyle = 'rgba(245, 241, 232, 0.92)';
    ctx.fillRect(labelX - 4, mid - 10, 56, 20);
    ctx.strokeStyle = 'rgba(38, 37, 31, 0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(labelX - 4.5, mid - 10.5, 57, 21);
    ctx.fillStyle = INK;
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(CHANNELS[c], labelX + 24, mid + 0.5);
  }

  // Footer note.
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(38, 37, 31, 0.55)';
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('EC = EYES CLOSED · SPIKES MARKED PER LEAD · PAPER 30 MM/S', 20, H - 24);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
