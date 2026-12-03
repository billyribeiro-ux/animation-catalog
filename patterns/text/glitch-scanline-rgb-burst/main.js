/**
 * Glitch scanline RGB burst: periodic horizontal RGB channel splits and sheared clip-path
 * scanline slices briefly disrupt a sharp monospace headline before snapping cleanly back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SEC = 2.6; // full seconds between successive horizontal RGB burst cycles
const BURST_START_SEC = 0.85; // second within each cycle when the RGB burst begins
const BURST_END_SEC = 1.98; // second within each cycle when the headline snaps clean again
const BURST_HZ = 14; // slice/channel jitter updates per second during a burst window
const RGB_SHIFT_PX = 20; // maximum horizontal red/cyan channel separation in pixels
const SLICE_SHIFT_PX = 34; // maximum horizontal shear for the three clipped scanline bands
const WARMUP_SEC = 0.2; // opening clock offset
// ---------------------------------------------------------------------------------------------

const baseEl = document.querySelector('[data-base]');
const cyanEl = document.querySelector('[data-cyan]');
const redEl = document.querySelector('[data-red]');
const slices = [...document.querySelectorAll('[data-slice]')];
const barCyan = document.querySelector('[data-bar-cyan]');
const barRed = document.querySelector('[data-bar-red]');
const statusEl = document.querySelector('[data-status]');
const statusText = document.querySelector('[data-status-text]');
const channelsEl = document.querySelector('[data-channels]');
const clockEl = document.querySelector('[data-clock]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const startAt = performance.now();

// Deterministic pseudo-random helper in [-1, 1] keyed to step and channel.
function hash(step, salt) {
  const x = Math.sin(step * 127.1 + salt * 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

const BANDS = [
  [4, 68],
  [32, 42],
  [62, 12],
];

function render(nowSec) {
  const clock = nowSec + WARMUP_SEC;
  const local = clock % CYCLE_SEC;
  const inBurst = !reduced && local >= BURST_START_SEC && local <= BURST_END_SEC;

  if (!inBurst) {
    baseEl.style.transform = 'translate3d(0, 0, 0)';
    cyanEl.style.opacity = '0';
    redEl.style.opacity = '0';
    barCyan.style.opacity = '0';
    barRed.style.opacity = '0';
    for (let i = 0; i < slices.length; i++) {
      slices[i].style.opacity = '0';
    }
    statusEl.classList.remove('is-burst');
    statusText.textContent = 'SYNC LOCKED';
    channelsEl.textContent = 'CH-R +00PX · CH-C -00PX';
  } else {
    const step = Math.floor(clock * BURST_HZ);
    const envelope = Math.sin(((local - BURST_START_SEC) / (BURST_END_SEC - BURST_START_SEC)) * Math.PI);
    const power = 0.55 + 0.45 * envelope;

    const rX = Math.round((0.55 + 0.45 * Math.abs(hash(step, 1))) * RGB_SHIFT_PX * power);
    const cX = -Math.round((0.55 + 0.45 * Math.abs(hash(step, 2))) * RGB_SHIFT_PX * power);
    const baseJolt = Math.round(hash(step, 3) * 5 * power);

    baseEl.style.transform = `translate3d(${baseJolt}px, 0, 0)`;

    cyanEl.style.opacity = '0.9';
    cyanEl.style.transform = `translate3d(${cX}px, ${Math.round(hash(step, 4) * 3)}px, 0)`;
    cyanEl.style.clipPath = `inset(${Math.round(6 + Math.abs(hash(step, 5)) * 18)}% 0 ${Math.round(8 + Math.abs(hash(step, 6)) * 20)}% 0)`;

    redEl.style.opacity = '0.9';
    redEl.style.transform = `translate3d(${rX}px, ${Math.round(hash(step, 7) * 3)}px, 0)`;
    redEl.style.clipPath = `inset(${Math.round(12 + Math.abs(hash(step, 8)) * 22)}% 0 ${Math.round(4 + Math.abs(hash(step, 9)) * 18)}% 0)`;

    for (let i = 0; i < slices.length; i++) {
      const [topBase, botBase] = BANDS[i];
      const jitter = Math.round(hash(step, 10 + i) * 7);
      const top = Math.max(0, Math.min(72, topBase + jitter));
      const bot = Math.max(0, Math.min(72, botBase - jitter));
      const shift = Math.round(hash(step, 20 + i) * SLICE_SHIFT_PX * power);
      const s = slices[i];
      s.style.opacity = '1';
      s.style.clipPath = `inset(${top}% 0 ${bot}% 0)`;
      s.style.transform = `translate3d(${shift}px, 0, 0)`;
      s.style.textShadow =
        i === 0
          ? `${Math.round(shift * 0.45)}px 0 #00f0ff`
          : i === 2
            ? `${Math.round(-shift * 0.45)}px 0 #ff1e56`
            : 'none';
    }

    const barTop1 = 22 + ((Math.abs(hash(step, 31)) * 56) | 0);
    const barTop2 = 18 + ((Math.abs(hash(step, 32)) * 62) | 0);
    barCyan.style.top = `${barTop1}%`;
    barCyan.style.opacity = '0.88';
    barRed.style.top = `${barTop2}%`;
    barRed.style.opacity = '0.82';

    statusEl.classList.add('is-burst');
    statusText.textContent = 'RGB BURST ACTIVE';
    channelsEl.textContent = `CH-R +${String(Math.abs(rX)).padStart(2, '0')}PX · CH-C -${String(Math.abs(cX)).padStart(2, '0')}PX`;
  }

  clockEl.innerHTML = `CYCLE <b>${local.toFixed(2).padStart(5, '0')}S</b> // PERIOD ${CYCLE_SEC.toFixed(2)}S`;
}

render(0);
if (!reduced) {
  gsap.ticker.add(() => {
    render((performance.now() - startAt) / 1000);
  });
}
