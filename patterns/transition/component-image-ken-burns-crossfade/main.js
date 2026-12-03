/**
 * Image component crossfading with opposing Ken Burns pan-and-zoom trajectories.
 *
 * Each plate runs a slow continuous camera glide (scale + subtle translate). On navigation,
 * the incoming plate fades in over CROSSFADE_DURATION while moving along a contrasting zoom
 * direction so the two frames never move in lockstep during the dissolve.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CROSSFADE_DURATION = 2.0; // seconds for outgoing and incoming layers to dissolve
const DRIFT_DURATION = 11.0; // seconds for one full Ken Burns camera glide
const ZOOM_RANGE = 0.16; // scale delta across a glide (1.02 to 1.18)
const PAN_PERCENT = 4.2; // maximum pan offset in percent
// ---------------------------------------------------------------------------------------------

const PLATES = [
  {
    plate: 'PLATE 01 / 04',
    title: 'Chromatic Drift in Amber',
    desc: 'Soft atmospheric pigments layered across warm gradients, photographed under diffused skylight and framed with continuous camera drift.',
    motion: 'Zoom in · Drift right',
    medium: 'Archival Pigment',
    from: { scale: 1.03, xPercent: -PAN_PERCENT * 0.6, yPercent: -1.5 },
    to: { scale: 1.03 + ZOOM_RANGE, xPercent: PAN_PERCENT, yPercent: 2.2 },
  },
  {
    plate: 'PLATE 02 / 04',
    title: 'Dune Geometry Study',
    desc: 'Rhythmic sculpted contours swept by low-angle illumination, pulling gently backward to reveal the full horizontal horizon.',
    motion: 'Zoom out · Pan left',
    medium: 'Silver Gelatin',
    from: { scale: 1.04 + ZOOM_RANGE, xPercent: PAN_PERCENT * 0.8, yPercent: 2.0 },
    to: { scale: 1.02, xPercent: -PAN_PERCENT * 0.9, yPercent: -1.8 },
  },
  {
    plate: 'PLATE 03 / 04',
    title: 'Concentric Arcs No. 7',
    desc: 'Interlocking tonal ribbons rendered with crisp tonal edges, gliding diagonally upward to accentuate radial tension.',
    motion: 'Zoom in · Rise left',
    medium: 'Silkscreen Plate',
    from: { scale: 1.02, xPercent: PAN_PERCENT * 0.7, yPercent: 2.6 },
    to: { scale: 1.02 + ZOOM_RANGE, xPercent: -PAN_PERCENT * 0.7, yPercent: -2.4 },
  },
  {
    plate: 'PLATE 04 / 04',
    title: 'Cobalt Mosaic Field',
    desc: 'Tessellated chromatic blocks that drift slowly downward while receding, balancing dense surface structure with calm pacing.',
    motion: 'Zoom out · Drift down',
    medium: 'UV Chromogenic',
    from: { scale: 1.03 + ZOOM_RANGE, xPercent: -PAN_PERCENT * 0.8, yPercent: -2.2 },
    to: { scale: 1.02, xPercent: PAN_PERCENT * 0.8, yPercent: 2.2 },
  },
];

const layers = [...document.querySelectorAll('[data-layer]')];
const imgs = layers.map((layer) => layer.querySelector('img'));
const dotsHost = document.querySelector('[data-dots]');
const metaEl = document.querySelector('[data-meta]');
const plateEl = document.querySelector('[data-plate]');
const titleEl = document.querySelector('[data-title]');
const descEl = document.querySelector('[data-desc]');
const motionEl = document.querySelector('[data-motion]');
const mediumEl = document.querySelector('[data-medium]');
const hudLabel = document.querySelector('[data-hud-label]');
const hudIndex = document.querySelector('[data-hud-index]');
const barFill = document.querySelector('[data-bar]');

let active = 0;
let zTop = 2;
const driftTweens = new Array(PLATES.length).fill(null);
let activeTransition = null;

const dots = PLATES.map((_, idx) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'dot';
  button.setAttribute('aria-label', `Show plate ${idx + 1}`);
  button.setAttribute('aria-current', idx === 0 ? 'true' : 'false');
  button.addEventListener('click', () => goTo(idx));
  dotsHost.appendChild(button);
  return button;
});

function startDrift(index) {
  if (driftTweens[index]) driftTweens[index].kill();
  const { from, to } = PLATES[index];
  gsap.set(imgs[index], from);
  driftTweens[index] = gsap.to(imgs[index], {
    ...to,
    duration: DRIFT_DURATION,
    ease: 'none',
    repeat: -1,
    yoyo: true,
  });
}

// Initial state: plate 0 visible and gently drifting immediately.
layers.forEach((layer, idx) => {
  gsap.set(layer, { opacity: idx === 0 ? 1 : 0, zIndex: idx === 0 ? 2 : 1 });
});
startDrift(0);

function updateDots(index) {
  dots.forEach((dot, idx) => {
    dot.setAttribute('aria-current', idx === index ? 'true' : 'false');
  });
}

function goTo(nextIndex) {
  const target = (nextIndex + PLATES.length) % PLATES.length;
  if (target === active) return;

  const prev = active;
  active = target;
  zTop += 1;

  if (activeTransition) activeTransition.kill();

  const incomingLayer = layers[target];
  const outgoingLayer = layers[prev];
  const data = PLATES[target];

  gsap.set(incomingLayer, { zIndex: zTop, opacity: 0 });
  startDrift(target);
  updateDots(target);

  const progress = { value: 0 };
  const tl = gsap.timeline({
    onUpdate() {
      const pct = Math.round(progress.value * 100);
      hudLabel.textContent = `BLEND ${String(pct).padStart(2, '0')}%`;
      gsap.set(barFill, { scaleX: progress.value });
    },
    onComplete() {
      gsap.set(outgoingLayer, { opacity: 0 });
      if (driftTweens[prev]) driftTweens[prev].pause();
      hudLabel.textContent = 'SETTLED';
      hudIndex.textContent = `${String(target + 1).padStart(2, '0')} / 0${PLATES.length}`;
    },
  });

  tl.to(progress, { value: 1, duration: CROSSFADE_DURATION, ease: 'sine.inOut' }, 0)
    .to(incomingLayer, { opacity: 1, duration: CROSSFADE_DURATION, ease: 'sine.inOut' }, 0)
    .to(outgoingLayer, { opacity: 0, duration: CROSSFADE_DURATION, ease: 'sine.inOut' }, 0)
    .to(metaEl, { opacity: 0.18, y: -8, duration: CROSSFADE_DURATION * 0.35, ease: 'power2.in' }, 0)
    .add(() => {
      plateEl.textContent = data.plate;
      titleEl.textContent = data.title;
      descEl.textContent = data.desc;
      motionEl.textContent = data.motion;
      mediumEl.textContent = data.medium;
      hudIndex.textContent = `${String(target + 1).padStart(2, '0')} / 0${PLATES.length}`;
    }, CROSSFADE_DURATION * 0.36)
    .to(metaEl, { opacity: 1, y: 0, duration: CROSSFADE_DURATION * 0.55, ease: 'power3.out' }, CROSSFADE_DURATION * 0.38);

  activeTransition = tl;
}

document.querySelector('[data-next]').addEventListener('click', () => goTo(active + 1));
document.querySelector('[data-prev]').addEventListener('click', () => goTo(active - 1));
