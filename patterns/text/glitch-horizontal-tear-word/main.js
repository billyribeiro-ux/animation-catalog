/**
 * Glitch horizontal tear word. Slices a bold technical wordmark into three horizontal bands
 * along two tear planes (35% and 68%) and drives periodic horizontal shear offsets with
 * opposing cyan/magenta chromatic edge fringing from a deterministic clock cycle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 2.6; // full period between locked and sheared glitch bursts
const MAX_SHEAR_PX = 28; // maximum horizontal band tear displacement in px
const CHROMA_SPLIT_PX = 10; // cyan/magenta horizontal edge separation in px
const STEP_HZ = 14; // discrete glitch jitter frequency during tear windows
// ---------------------------------------------------------------------------------------------

const bands = [...document.querySelectorAll('[data-band]')].map((band) => ({
  main: band.querySelector('[data-main]'),
  cyan: band.querySelector('[data-cyan]'),
  magenta: band.querySelector('[data-magenta]'),
}));
const lines = [...document.querySelectorAll('[data-line]')];
const syncEl = document.querySelector('[data-sync]');
const shearEl = document.querySelector('[data-shear]');
const chromaEl = document.querySelector('[data-chroma]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function evaluateCycle(phase) {
  // Two distinct active shear windows per cycle so captures show both locked and torn states.
  if (phase >= 0.22 && phase <= 0.56) {
    const local = (phase - 0.22) / 0.34;
    const env = Math.sin(local * Math.PI);
    return { active: true, dir: 1, strength: 0.45 + 0.55 * env };
  }
  if (phase >= 0.66 && phase <= 0.90) {
    const local = (phase - 0.66) / 0.24;
    const env = Math.sin(local * Math.PI);
    return { active: true, dir: -1, strength: 0.5 + 0.5 * env };
  }
  return { active: false, dir: 1, strength: 0 };
}

function render(elapsed) {
  const phase = (elapsed % CYCLE_SECONDS) / CYCLE_SECONDS;
  const { active, dir, strength } = reduced
    ? { active: false, dir: 1, strength: 0 }
    : evaluateCycle(phase);

  const step = Math.floor(elapsed * STEP_HZ);
  const jitter = active ? 0.72 + 0.28 * Math.sin(step * 2.3) : 0;
  const midShift = active ? dir * MAX_SHEAR_PX * strength * jitter : 0;
  const topShift = active ? -dir * MAX_SHEAR_PX * 0.48 * strength * (0.8 + 0.2 * Math.cos(step * 3.1)) : 0;
  const botShift = active ? dir * MAX_SHEAR_PX * 0.34 * strength : 0;
  const shifts = [topShift, midShift, botShift];
  const chroma = active ? CHROMA_SPLIT_PX * strength : 0;

  for (let i = 0; i < bands.length; i++) {
    const sx = shifts[i];
    const b = bands[i];
    b.main.style.transform = `translate3d(${sx.toFixed(1)}px, 0, 0)`;
    b.cyan.style.transform = `translate3d(${(sx - chroma * dir).toFixed(1)}px, 0, 0)`;
    b.magenta.style.transform = `translate3d(${(sx + chroma * dir).toFixed(1)}px, 0, 0)`;
    b.cyan.style.opacity = active ? (0.82 * strength).toFixed(2) : '0';
    b.magenta.style.opacity = active ? (0.82 * strength).toFixed(2) : '0';
  }

  lines.forEach((line, idx) => {
    line.style.opacity = active ? (0.55 + 0.35 * strength).toFixed(2) : '0';
    line.style.transform = `translateX(${(idx === 0 ? topShift : botShift).toFixed(1)}px)`;
  });

  const roundedShift = Math.round(midShift);
  syncEl.textContent = active ? 'SHEAR FAULT' : 'NOMINAL';
  syncEl.style.color = active ? '#ff1e7a' : '#f3f5f9';
  shearEl.textContent = `${roundedShift >= 0 ? '+' : ''}${String(roundedShift).padStart(2, '0')}PX`;
  chromaEl.textContent = `${String(Math.round(chroma)).padStart(2, '0')}PX`;
}

const t0 = performance.now();
render(0);

function frame(now) {
  render((now - t0) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
