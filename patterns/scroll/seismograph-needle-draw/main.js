/**
 * Seismograph needle draw: vertical scroll advances a ruled chart roll beneath a pinned
 * pivoting stylus arm, drawing a live scrolling seismic waveform from quiet microseism
 * through main S-wave rupture into damped coda decay.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the drum feed lags behind scroll
const STYLUS_X = 920; // x coordinate where the stylus nib writes onto the paper roll
const PIVOT_X = 1142; // mechanical stylus hinge x coordinate
const BASELINE_Y = 240; // vertical center zero-line
const TOTAL_SECONDS = 60; // total seconds of seismic trace across the full scroll range
const WINDOW_SECONDS = 32; // visible seconds of history to the left of the stylus
const SAMPLE_COUNT = 260; // waveform polyline resolution
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const gridH = document.querySelector('[data-grid-h]');
const gridV = document.querySelector('[data-grid-v]');
const tracePath = document.querySelector('[data-trace]');
const traceGlow = document.querySelector('[data-trace-glow]');
const arm = document.querySelector('[data-arm]');
const armShadow = document.querySelector('[data-arm-shadow]');
const armBrass = document.querySelector('[data-arm-brass]');
const nib = document.querySelector('[data-nib]');
const nibHalo = document.querySelector('[data-nib-halo]');
const magEl = document.querySelector('[data-mag]');
const velEl = document.querySelector('[data-vel]');
const timeEl = document.querySelector('[data-time]');
const phaseEl = document.querySelector('[data-phase]');
const pctEl = document.querySelector('[data-pct]');

// Static horizontal chart ruling lines.
for (let y = 30; y <= 450; y += 30) {
  const line = document.createElementNS(SVG_NS, 'line');
  const major = (y - 240) % 90 === 0;
  line.setAttribute('x1', '0');
  line.setAttribute('y1', String(y));
  line.setAttribute('x2', '1084');
  line.setAttribute('y2', String(y));
  line.setAttribute('stroke', major ? 'rgba(35, 92, 102, 0.24)' : 'rgba(35, 92, 102, 0.1)');
  line.setAttribute('stroke-width', major ? '1.1' : '0.8');
  gridH.appendChild(line);
}

// Reusable vertical scrolling grid lines + time ticks.
const vLines = [];
const GRID_STEP_SEC = 2;
const V_COUNT = Math.ceil(WINDOW_SECONDS / GRID_STEP_SEC) + 4;
for (let i = 0; i < V_COUNT; i++) {
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('y1', '0');
  line.setAttribute('y2', '480');
  const label = document.createElementNS(SVG_NS, 'text');
  label.setAttribute('y', '466');
  label.setAttribute('fill', '#527075');
  label.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
  label.setAttribute('font-size', '10');
  gridV.append(line, label);
  vLines.push({ line, label });
}

// Deterministic synthetic seismogram: microseism -> P-wave (16s) -> S-wave main shock (28s) -> aftershock coda.
function seismicValue(t) {
  if (t < 0) return 0;
  const micro = 0.07 * Math.sin(t * 7.3) + 0.04 * Math.sin(t * 17.1);
  const pEnv = Math.exp(-(((t - 18) / 4.2) ** 2)) * 0.62;
  const pWave = pEnv * (Math.sin(t * 19.5) * 0.7 + Math.sin(t * 31.2) * 0.3);
  const sEnv = Math.exp(-(((t - 30.5) / 6.2) ** 2)) * 1.95;
  const sWave = sEnv * (Math.sin(t * 13.8) * 0.64 + Math.sin(t * 23.4) * 0.36);
  const codaEnv = t > 31 ? Math.exp(-(t - 31) * 0.09) * 0.72 : 0;
  const coda = codaEnv * (Math.sin(t * 9.4) * 0.6 + Math.sin(t * 16.2) * 0.4);
  const afterEnv = Math.exp(-(((t - 49) / 3.4) ** 2)) * 0.58;
  const after = afterEnv * Math.sin(t * 14.6);
  return micro + pWave + sWave + coda + after;
}

const pxPerSec = STYLUS_X / WINDOW_SECONDS;
const state = { progress: 0 };

function apply(p) {
  const nowSec = p * TOTAL_SECONDS;
  const startSec = nowSec - WINDOW_SECONDS;

  // Scroll vertical chart rulings with the paper feed.
  const firstTick = Math.floor(startSec / GRID_STEP_SEC) * GRID_STEP_SEC;
  vLines.forEach(({ line, label }, i) => {
    const sec = firstTick + i * GRID_STEP_SEC;
    const x = STYLUS_X - (nowSec - sec) * pxPerSec;
    const visible = x >= -10 && x <= 1082;
    line.setAttribute('opacity', visible ? '1' : '0');
    label.setAttribute('opacity', visible && sec >= 0 && sec % 4 === 0 ? '1' : '0');
    if (visible) {
      const major = sec % 8 === 0;
      line.setAttribute('x1', x.toFixed(1));
      line.setAttribute('x2', x.toFixed(1));
      line.setAttribute('stroke', major ? 'rgba(35, 92, 102, 0.24)' : 'rgba(35, 92, 102, 0.1)');
      line.setAttribute('stroke-width', major ? '1.1' : '0.8');
      label.setAttribute('x', (x + 4).toFixed(1));
      label.textContent = `${String(Math.max(0, sec)).padStart(2, '0')}s`;
    }
  });

  // Build waveform path up to the stylus nib.
  const pts = [];
  let peakRecent = 0;
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const frac = i / SAMPLE_COUNT;
    const t = startSec + frac * WINDOW_SECONDS;
    const x = frac * STYLUS_X;
    const v = seismicValue(t);
    const y = BASELINE_Y - v * 92;
    if (t >= nowSec - 6 && t <= nowSec) peakRecent = Math.max(peakRecent, Math.abs(v));
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const d = pts.join(' ');
  tracePath.setAttribute('d', d);
  traceGlow.setAttribute('d', d);

  // Move stylus arm & ink nib to the exact live sample value.
  const curVal = seismicValue(nowSec);
  const nibY = BASELINE_Y - curVal * 92;
  arm.setAttribute('y2', nibY.toFixed(1));
  armShadow.setAttribute('y2', (nibY + 4).toFixed(1));
  armBrass.setAttribute('y2', (BASELINE_Y + (nibY - BASELINE_Y) * 0.86).toFixed(1));
  nib.setAttribute('cy', nibY.toFixed(1));
  nibHalo.setAttribute('cy', nibY.toFixed(1));

  // Telemetry & seismic phase banner.
  const mag = 0.8 + peakRecent * 2.95;
  magEl.textContent = `M ${mag.toFixed(1)}`;
  magEl.classList.toggle('is-alert', mag >= 4.0);
  const vel = curVal * 2.1;
  velEl.textContent = `${vel >= 0 ? '+' : ''}${vel.toFixed(2)} mm/s`;
  timeEl.textContent = `${nowSec.toFixed(1).padStart(4, '0')} s`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;

  if (nowSec < 13) phaseEl.textContent = 'AMBIENT MICROSEISM · STANDBY';
  else if (nowSec < 24) phaseEl.textContent = 'P-WAVE ONSET · COMPRESSIONAL ARRIVAL';
  else if (nowSec < 39) phaseEl.textContent = 'S-WAVE MAIN RUPTURE · PEAK ENERGY';
  else phaseEl.textContent = 'SURFACE CODA · AFTERSHOCK DECAY';
}

apply(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => apply(state.progress),
});
