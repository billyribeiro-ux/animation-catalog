/**
 * Linear countdown timer: shrinks a horizontal bar smoothly from full to empty while
 * interpolating color from emerald through amber to crimson as time expires, paired with
 * hundredths-of-a-second tabular readouts and status thresholds.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 3.0; // seconds per countdown cycle
const HOLD_EXPIRED = 0.7; // seconds to pause at zero before resetting the hold
const WARN_AT = 0.6; // remaining fraction below which amber warning state begins
const CRITICAL_AT = 0.3; // remaining fraction below which crimson critical state begins
const COLORS = ['#ef4444', '#f59e0b', '#10b981']; // empty (0) -> warning (0.5) -> full (1)
// ---------------------------------------------------------------------------------------------

gsap.ticker.lagSmoothing(0);

const fill = document.querySelector('[data-fill]');
const clockEl = document.querySelector('[data-clock]');
const pctEl = document.querySelector('[data-pct]');
const statusEl = document.querySelector('[data-status]');
const dotEl = document.querySelector('[data-dot]');
const toggleBtn = document.querySelector('[data-toggle]');
const resetBtn = document.querySelector('[data-reset]');

const colorScale = gsap.utils.interpolate(COLORS);
const timer = { remaining: 1 };

function formatClock(seconds) {
  const safe = Math.max(0, seconds);
  const whole = Math.floor(safe);
  const hundredths = Math.floor((safe - whole) * 100);
  return `00:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function render() {
  const frac = Math.max(0, Math.min(1, timer.remaining));
  const color = colorScale(frac);
  const secondsLeft = frac * DURATION;

  gsap.set(fill, { scaleX: frac, backgroundColor: color });
  dotEl.style.background = color;
  dotEl.style.boxShadow = `0 0 12px ${color}`;
  statusEl.style.color = color;
  clockEl.textContent = formatClock(secondsLeft);
  pctEl.textContent = `${Math.round(frac * 100)}%`;

  if (frac <= 0.001) {
    statusEl.textContent = 'Hold Expired';
  } else if (frac <= CRITICAL_AT) {
    statusEl.textContent = 'Final Seconds';
  } else if (frac <= WARN_AT) {
    statusEl.textContent = 'Closing Soon';
  } else {
    statusEl.textContent = 'Reservation Active';
  }
}

const countdown = gsap.fromTo(
  timer,
  { remaining: 1 },
  {
    remaining: 0,
    duration: DURATION,
    ease: 'none',
    repeat: -1,
    repeatDelay: HOLD_EXPIRED,
    onUpdate: render,
  },
);

gsap.to(dotEl, {
  opacity: 0.35,
  duration: 0.45,
  yoyo: true,
  repeat: -1,
  ease: 'sine.inOut',
});

render();

toggleBtn.addEventListener('click', () => {
  const paused = !countdown.paused();
  countdown.paused(paused);
  toggleBtn.textContent = paused ? 'Resume' : 'Pause';
});

resetBtn.addEventListener('click', () => {
  countdown.paused(false);
  toggleBtn.textContent = 'Pause';
  countdown.restart();
});
