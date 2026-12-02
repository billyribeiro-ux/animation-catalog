/**
 * Battery fill progress: animates a clipped SVG energy fill with dual sinusoidal wave crests,
 * continuous color interpolation from amber through lime to emerald, and synchronized power telemetry.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHARGE_DURATION = 2.6; // seconds for the battery to fill from start level to 100%
const HOLD_DURATION = 0.9; // seconds to hold at full charge before repeating
const START_LEVEL = 0.16; // initial charge fraction (0 to 1)
const WAVE_PERIOD = 1.4; // seconds per horizontal crest cycle
const COLORS = ['#f59e0b', '#a3e635', '#22c55e']; // low -> mid -> full color stops
// ---------------------------------------------------------------------------------------------

gsap.ticker.lagSmoothing(0);

const CELL_TOP = 54;
const CELL_HEIGHT = 276;

const liquid = document.querySelector('[data-liquid]');
const fillRect = document.querySelector('[data-fill-rect]');
const waveFront = document.querySelector('[data-wave-front]');
const waveBack = document.querySelector('[data-wave-back]');
const halo = document.querySelector('[data-halo]');
const dot = document.querySelector('[data-dot]');
const bolt = document.querySelector('[data-bolt]');
const pctEl = document.querySelector('[data-pct]');
const stateEl = document.querySelector('[data-state]');
const wattsEl = document.querySelector('[data-watts]');
const tempEl = document.querySelector('[data-temp]');
const etaEl = document.querySelector('[data-eta]');
const modeBtns = [...document.querySelectorAll('[data-mode]')];
const restartBtn = document.querySelector('[data-restart]');

const colorScale = gsap.utils.interpolate(COLORS);
const state = { level: START_LEVEL, mode: 'fast' };

function render() {
  const level = Math.max(0, Math.min(1, state.level));
  const surfaceY = CELL_TOP + CELL_HEIGHT * (1 - level);
  const color = colorScale(level);

  gsap.set(liquid, { y: surfaceY - CELL_TOP });
  fillRect.setAttribute('fill', color);
  waveFront.setAttribute('fill', color);
  waveBack.setAttribute('fill', color);
  halo.style.background = color;
  dot.style.background = color;
  dot.style.boxShadow = `0 0 12px ${color}`;
  stateEl.style.color = color;

  const pct = Math.round(level * 100);
  pctEl.textContent = `${pct}%`;

  const maxWatts = state.mode === 'fast' ? 140 : 65;
  const taper = level > 0.82 ? 1 - (level - 0.82) * 3.8 : 1;
  const watts = level >= 0.995 ? 0 : Math.max(12, Math.round(maxWatts * taper));
  const temp = (28.5 + Math.sin(level * Math.PI) * (state.mode === 'fast' ? 6.2 : 2.8)).toFixed(1);
  const mins = Math.max(0, Math.ceil((1 - level) * (state.mode === 'fast' ? 28 : 54)));

  wattsEl.textContent = `${watts} W`;
  tempEl.textContent = `${temp}°C`;
  etaEl.textContent = mins === 0 ? 'Charged' : `${mins} min`;

  if (pct >= 100) {
    stateEl.textContent = 'Fully Charged';
  } else if (pct >= 80) {
    stateEl.textContent = 'Trickle Balancing';
  } else if (pct >= 40) {
    stateEl.textContent = state.mode === 'fast' ? 'Fast Charging' : 'Eco Charging';
  } else {
    stateEl.textContent = 'Reserve Boost';
  }
}

// Continuous liquid wave crests
gsap.fromTo(waveFront, { x: 0 }, { x: -180, duration: WAVE_PERIOD, ease: 'none', repeat: -1 });
gsap.fromTo(waveBack, { x: -180 }, { x: 0, duration: WAVE_PERIOD * 1.45, ease: 'none', repeat: -1 });
gsap.to(bolt, { scale: 1.12, transformOrigin: 'center', duration: 0.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });

// Main battery charge cycle
const chargeTween = gsap.fromTo(
  state,
  { level: START_LEVEL },
  {
    level: 1,
    duration: CHARGE_DURATION,
    ease: 'power1.inOut',
    repeat: -1,
    repeatDelay: HOLD_DURATION,
    onUpdate: render,
  },
);

render();

modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mode = btn.dataset.mode;
    modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
    chargeTween.timeScale(state.mode === 'fast' ? 1 : 0.6);
    render();
  });
});

restartBtn.addEventListener('click', () => {
  chargeTween.restart();
});
