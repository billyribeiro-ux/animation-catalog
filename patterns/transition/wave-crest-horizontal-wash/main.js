/**
 * Wave crest horizontal wash: a vertical SVG sine-wave edge sweeps smoothly from left to right
 * across the viewport while a synchronized polygon clip-path reveals the incoming scene behind it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.15; // seconds for the sine-wave wash to cross the viewport
const EASE = 'power2.inOut'; // pacing curve of the horizontal sweep
const WAVES = 2.5; // number of vertical sine cycles along the viewport height
const AMPLITUDE = 58; // horizontal wave crest excursion in pixels
const CREST_WIDTH = 34; // width in pixels of the translucent SVG foam band trailing the crest
const PHASE_DRIFT = 4.6; // radians the vertical sine wave rolls while sweeping across
const SAMPLES = 44; // polygon sample points along the vertical edge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const waveSvg = document.querySelector('[data-wave-svg]');
const waveBand = document.querySelector('[data-wave-band]');
const waveCrest = document.querySelector('[data-wave-crest]');
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function updateWave(incoming, progress) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  waveSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const margin = AMPLITUDE + CREST_WIDTH + 16;
  const frontX = -margin + progress * (width + margin * 2);
  const phase = progress * PHASE_DRIFT;
  const amp = AMPLITUDE * Math.sin(Math.min(1, progress) * Math.PI);
  const effectiveAmp = Math.max(AMPLITUDE * 0.45, amp);

  const crestPoints = [];
  const trailPoints = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const y = t * height;
    const x = frontX + Math.sin(t * Math.PI * 2 * WAVES + phase) * effectiveAmp;
    crestPoints.push([x, y]);
    trailPoints.push([x - CREST_WIDTH, y]);
  }

  const clipPoly = [
    `${(-margin).toFixed(1)}px 0px`,
    ...crestPoints.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`),
    `${(-margin).toFixed(1)}px ${height.toFixed(1)}px`,
  ];
  incoming.style.clipPath = `polygon(${clipPoly.join(', ')})`;

  const crestPath = crestPoints
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
  const backPath = trailPoints
    .reverse()
    .map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');

  waveCrest.setAttribute('d', crestPath);
  waveBand.setAttribute('d', `${crestPath} ${backPath} Z`);
}

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % views.length;
  const outgoing = views[currentIndex];
  const incoming = views[nextIndex];

  if (reduced) {
    outgoing.classList.remove('is-current');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-current');
    incoming.setAttribute('aria-hidden', 'false');
    currentIndex = nextIndex;
    return;
  }

  busy = true;
  incoming.classList.add('is-incoming');
  incoming.setAttribute('aria-hidden', 'false');
  waveSvg.style.visibility = 'visible';

  const state = { progress: 0 };
  updateWave(incoming, 0);

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      updateWave(incoming, state.progress);
    },
    onComplete() {
      outgoing.classList.remove('is-current');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.remove('is-incoming');
      incoming.classList.add('is-current');
      incoming.style.clipPath = '';
      waveSvg.style.visibility = 'hidden';
      currentIndex = nextIndex;
      busy = false;
    },
  });
}

trigger.addEventListener('click', swap);
