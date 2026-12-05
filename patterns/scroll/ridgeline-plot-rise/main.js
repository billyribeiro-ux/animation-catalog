/**
 * Ridgeline (joyplot) rise. Twelve yearly temperature distributions are stacked with heavy
 * overlap; scroll advances the series front row first, each ridge growing from a flat base
 * to full amplitude while its year label lights up, cresting, then settling. The whole frame
 * is a pure function of scroll progress, drawn on a 2D canvas.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_YEAR = 2008;
const ROWS = 12;
const ROW_SPACING = 40; // px between row baselines
const BASE_Y0 = 604; // px baseline of the front (bottom) row
const PLOT_LEFT = 150;
const PLOT_RIGHT = 1230;
const V_MIN = -3.2; // °C domain edges
const V_MAX = 3.2;
const RISE_START = 0.02; // timeline second the first row starts rising
const RISE_STEP = 0.072; // timeline seconds between rows
const RISE_WINDOW = 0.17; // timeline seconds for one row to crest
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const bell = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));

// One mixture of three bumps per year; the mean drifts warmer as the years pass.
const rows = [];
for (let i = 0; i < ROWS; i++) {
  const mean = -0.5 + i * 0.21;
  const bumps = [
    { c: mean, w: 0.5, a: 1.0 + 0.04 * i },
    { c: mean + 0.8 + i * 0.03, w: 0.34, a: 0.42 + 0.03 * i },
    { c: mean - 1.0, w: 0.38, a: 0.3 },
  ];
  const baseY = BASE_Y0 - i * ROW_SPACING;
  const amp = Math.min(86 + 3 * i, baseY - 80);
  let peak = -Infinity;
  for (let s = 0; s <= 60; s++) {
    const v = V_MIN + ((V_MAX - V_MIN) * s) / 60;
    const shape = bumps.reduce((sum, b) => sum + b.a * bell(v, b.c, b.w), 0);
    peak = Math.max(peak, mean + shape * 0.85);
  }
  rows.push({ year: FIRST_YEAR + i, mean, bumps, baseY, amp, peak, start: RISE_START + i * RISE_STEP });
}

const X = (v) => PLOT_LEFT + ((v - V_MIN) / (V_MAX - V_MIN)) * (PLOT_RIGHT - PLOT_LEFT);

let width = 1;
let height = 1;
let progress = 0;

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(progress);
}

function draw(p) {
  progress = p;
  ctx.fillStyle = '#0b0d10';
  ctx.fillRect(0, 0, width, height);

  // Value axis along the bottom.
  ctx.textAlign = 'center';
  ctx.font = `400 11px ${MONO}`;
  for (let v = -2; v <= 2; v++) {
    const x = X(v);
    ctx.strokeStyle = 'rgba(232, 237, 244, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 636);
    ctx.lineTo(x, 648);
    ctx.stroke();
    ctx.fillStyle = '#55637a';
    ctx.fillText(`${v > 0 ? '+' : ''}${v}°`, x, 666);
  }

  // Which row is cresting right now (or the last one to have finished).
  let active = 0;
  for (let i = 0; i < rows.length; i++) if (p >= rows[i].start) active = i;

  // Draw from the back (top) forward so nearer rows overlap the ones behind them.
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    const local = Math.max(0, Math.min(1, (p - row.start) / RISE_WINDOW));
    const reveal = local * local * (3 - 2 * local);
    const cresting = local > 0 && local < 1;

    const samples = 96;
    const curve = [];
    for (let s = 0; s <= samples; s++) {
      const v = V_MIN + ((V_MAX - V_MIN) * s) / samples;
      const shape = row.bumps.reduce((sum, b) => sum + b.a * bell(v, b.c, b.w), 0);
      curve.push([X(v), row.baseY - shape * row.amp * reveal]);
    }

    ctx.beginPath();
    ctx.moveTo(curve[0][0], row.baseY);
    for (const [x, y] of curve) ctx.lineTo(x, y);
    ctx.lineTo(curve[curve.length - 1][0], row.baseY);
    ctx.closePath();
    ctx.fillStyle = cresting ? 'rgba(255, 138, 74, 0.10)' : 'rgba(240, 196, 158, 0.08)';
    ctx.fill();

    ctx.beginPath();
    for (let s = 0; s < curve.length; s++) {
      const [x, y] = curve[s];
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = cresting ? '#ff8a4a' : 'rgba(248, 214, 184, 0.85)';
    ctx.lineWidth = cresting ? 1.8 : 1.3;
    ctx.stroke();

    // Year label at the left of the row's baseline.
    ctx.textAlign = 'right';
    ctx.font = `500 12px ${MONO}`;
    ctx.fillStyle = cresting ? '#ff8a4a' : local >= 1 ? '#cdd6df' : '#454e5a';
    ctx.fillText(String(row.year), 138, row.baseY + 4);
  }

  // Header readout: the row currently cresting and its peak anomaly.
  const activeRow = rows[active];
  const activeLocal = Math.max(0, Math.min(1, (p - activeRow.start) / RISE_WINDOW));
  ctx.textAlign = 'right';
  ctx.font = `600 24px ${MONO}`;
  ctx.fillStyle = activeLocal > 0 && activeLocal < 1 ? '#ff8a4a' : '#e8edf4';
  ctx.fillText(`${activeRow.year} · +${activeRow.peak.toFixed(1)} °C`, 1212, 92);
  ctx.font = `400 11px ${MONO}`;
  ctx.fillStyle = '#55637a';
  ctx.fillText('peak anomaly', 1212, 112);
}

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', resize);
resize();
