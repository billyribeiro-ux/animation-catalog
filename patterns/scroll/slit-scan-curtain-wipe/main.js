/**
 * Slit-scan curtain wipe: twelve vertical slices of one high-contrast plate start offset at
 * alternating vertical positions and converge into seamless alignment at staggered scroll rates.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds strip convergence lags behind scroll
const STRIP_COUNT = 12; // number of vertical image slices
const MAX_OFFSET_PCT = 84; // peak initial vertical displacement in percent of plate height
const IMAGE_SRC = '/assets/abstract-02.jpg'; // crisp concentric arc plate
// ---------------------------------------------------------------------------------------------

const slitGrid = document.querySelector('[data-slit-grid]');
const ruler = document.querySelector('[data-ruler]');
const caption = document.querySelector('[data-caption]');
const readout = document.querySelector('[data-readout]');

// Build 12 staggered vertical strips with alternating polarities and distinct convergence windows.
const strips = Array.from({ length: STRIP_COUNT }, (_, i) => {
  const col = document.createElement('div');
  col.className = 'slit-col';

  const mover = document.createElement('div');
  mover.className = 'slit-mover';
  mover.style.setProperty('--i', String(i));

  const img = document.createElement('img');
  img.src = IMAGE_SRC;
  img.alt = '';
  mover.appendChild(img);
  col.appendChild(mover);
  slitGrid.appendChild(col);

  const tick = document.createElement('div');
  tick.className = 'strip-tick';
  tick.innerHTML = `<div class="strip-dot"><i></i></div><span>${String(i + 1).padStart(2, '0')}</span>`;
  ruler.appendChild(tick);

  // Alternate directions with a rhythmic wave envelope so frame 0 looks architectural and bold.
  const dir = i % 2 === 0 ? -1 : 1;
  const wave = 0.52 + 0.48 * Math.sin(((i + 0.5) / STRIP_COUNT) * Math.PI);
  const startY = dir * MAX_OFFSET_PCT * wave;
  // Staggered completion rates across the 12 strips so outer and inner channels lock in a cascade.
  const finishAt = 0.62 + (i / (STRIP_COUNT - 1)) * 0.36;
  const startAt = (i / (STRIP_COUNT - 1)) * 0.14;

  return {
    col,
    mover,
    dotBar: tick.querySelector('i'),
    startY,
    startAt,
    finishAt,
  };
});

function easeOutQuart(t) {
  return 1 - Math.pow(1 - t, 4);
}

const state = { progress: 0 };

function renderSlits(p) {
  let maxErr = 0;

  strips.forEach((s) => {
    const raw = Math.max(0, Math.min(1, (p - s.startAt) / (s.finishAt - s.startAt)));
    const eased = easeOutQuart(raw);
    const yPct = s.startY * (1 - eased);
    maxErr = Math.max(maxErr, Math.abs(yPct));

    gsap.set(s.mover, { yPercent: yPct });
    gsap.set(s.dotBar, { scaleX: eased });
    // Softly dissolve subtle inset channel guides as full plate alignment completes.
    s.col.style.boxShadow = eased < 0.99
      ? `inset -1px 0 0 rgba(243, 239, 231, ${(0.09 * (1 - eased)).toFixed(3)})`
      : 'none';
  });

  const capT = Math.max(0, Math.min(1, (p - 0.78) / 0.2));
  gsap.set(caption, { opacity: capT, y: 12 * (1 - capT) });

  const pct = String(Math.round(p * 100)).padStart(3, '0');
  const errStr = Math.round(maxErr) === 0 ? 'LOCKED' : `Δ ${String(Math.round(maxErr)).padStart(2, '0')}%`;
  readout.textContent = `ALIGN ${pct}% · ${errStr}`;
}

renderSlits(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      renderSlits(state.progress);
    },
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => renderSlits(state.progress),
}, 0);
