/**
 * Liquid SVG wave curtain transition. A curved SVG path drops smoothly from the top edge
 * with a fluid Bézier crest, swells to cover the viewport while views swap underneath, and
 * lifts away to unveil the incoming issue.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_DURATION = 1.15; // seconds for the wave curtain to sweep down across the viewport
const LIFT_DURATION = 1.15; // seconds for the curtain to lift back off and reveal the next view
const WAVE_DEPTH = 30; // percentage of viewport height the curved crest bows during travel
const TRAIL_OFFSET = 7; // extra wave height for the translucent coral leading edge
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');
const waveMain = document.querySelector('[data-wave-main]');
const waveTrail = document.querySelector('[data-wave-trail]');
const curtainTag = document.querySelector('[data-curtain-tag]');

const NEXT_LABELS = ['Open Issue 10', 'Return to Issue 09'];
const TAG_TITLES = ['Issue 10 · Abyssal Drift', 'Issue 09 · Hydrodynamics'];

let current = 0;
let busy = false;

function wavePath(edgeY, bend, skew) {
  const c1x = 28 + skew;
  const c2x = 72 + skew;
  const c1y = edgeY + bend;
  const c2y = edgeY + bend * 0.85;
  return `M 0 0 L 100 0 L 100 ${edgeY.toFixed(2)} C ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${c1x.toFixed(2)} ${c1y.toFixed(2)} 0 ${edgeY.toFixed(2)} Z`;
}

function renderWave(progress) {
  // progress 0..1 drops from top to bottom; 1..2 lifts back up to the top edge
  const dropping = progress <= 1;
  const t = dropping ? progress : 2 - progress;
  const edge = t * 100;
  const envelope = Math.sin(t * Math.PI);
  const bend = envelope * WAVE_DEPTH * (dropping ? 1 : -0.95);
  const skew = Math.sin(progress * Math.PI * 2) * 8;

  const mainY = Math.max(0, Math.min(100, edge));
  const trailY = Math.max(0, Math.min(100, edge + envelope * TRAIL_OFFSET));

  waveMain.setAttribute('d', wavePath(mainY, bend, skew));
  waveTrail.setAttribute('d', wavePath(trailY, bend * 1.22, -skew * 0.8));

  const tagAlpha = Math.max(0, 1 - Math.abs(progress - 1) * 2.4);
  curtainTag.style.opacity = tagAlpha.toFixed(3);
  curtainTag.style.transform = `translate(-50%, calc(-50% + ${(1 - progress) * -28}px))`;
}

function transition() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % views.length;
  curtainTag.textContent = TAG_TITLES[current];

  const state = { p: 0 };
  let swapped = false;

  const tl = gsap.timeline({
    onUpdate() {
      renderWave(state.p);
      if (!swapped && state.p >= 1) {
        swapped = true;
        views[current].classList.remove('is-current');
        views[next].classList.add('is-current');
        labelEl.textContent = NEXT_LABELS[next];
      }
    },
    onComplete() {
      current = next;
      renderWave(0);
      busy = false;
    },
  });

  tl.to(state, { p: 1, duration: DROP_DURATION, ease: EASE });
  tl.to(state, { p: 2, duration: LIFT_DURATION, ease: EASE });
}

renderWave(0);
trigger.addEventListener('click', transition);
