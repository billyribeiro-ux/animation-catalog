/**
 * Active navigation pill morph with GSAP Flip.
 *
 * The pill element lives inside the active button so responsive layout stays exact at rest.
 * On selection, Flip captures its bounding box, reparents it into the destination tab, and
 * smoothly morphs both position and width while preserving semicircular pill corners.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 1.9; // seconds for the pill to travel and resize between tabs
const MORPH_EASE = 'power2.inOut'; // smooth mid-flight curve showing the pill stretching
const CONTENT_DURATION = 0.7; // seconds for the paired product view crossfade
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('[data-tab]')];
const pill = document.querySelector('[data-pill]');
const photos = [...document.querySelectorAll('[data-photo]')];
const copyBlock = document.querySelector('[data-card-copy]');
const badge = document.querySelector('[data-badge]');
const heading = document.querySelector('[data-heading]');
const desc = document.querySelector('[data-desc]');
const metricA = document.querySelector('[data-metric-a]');
const metricB = document.querySelector('[data-metric-b]');

const ITEMS = [
  {
    badge: 'Core Engine · 01',
    heading: 'Zero-latency spectral routing.',
    desc: 'Dedicated 64-bit floating-point converters engineered for mastering rooms and live spatial rigs with ultra-low thermal drift.',
    metricA: '134 dB',
    metricB: '384 kHz',
  },
  {
    badge: 'Reference Pair · 02',
    heading: 'Phase-aligned coaxial studio monitors.',
    desc: 'Milled aluminum enclosures with custom ribbon tweeters that keep stereo imaging pinned across wide console positions.',
    metricA: '32 Hz — 42 kHz',
    metricB: '±0.8 dB',
  },
  {
    badge: 'Portable Capture · 03',
    heading: 'Weather-sealed field recorders built for cinema.',
    desc: 'Eight discrete transformer preamps housed in bead-blasted titanium, capturing whispered ambience and percussive transients without clipping.',
    metricA: '32-bit Float',
    metricB: '18 hr Battery',
  },
  {
    badge: 'Patch System · 04',
    heading: 'Analog modulation in machined steel frames.',
    desc: 'Low-noise linear power distribution paired with precision calibrated oscillators and tactile brass patch bays.',
    metricA: '104 HP × 2',
    metricB: '−108 dBu Floor',
  },
];

let current = 0;
let activeTl = null;

function selectTab(nextIndex) {
  if (nextIndex === current) return;
  const prevIndex = current;
  current = nextIndex;

  if (activeTl) activeTl.kill();
  const state = Flip.getState(pill);

  const prevLabel = tabs[prevIndex].querySelector('.label');
  const nextLabel = tabs[nextIndex].querySelector('.label');
  tabs[current].prepend(pill);

  const flipTween = Flip.from(state, {
    duration: MORPH_DURATION,
    ease: MORPH_EASE,
    absolute: true,
    simple: true,
  });

  const data = ITEMS[current];
  const prevPhoto = photos[prevIndex];
  const nextPhoto = photos[current];
  gsap.set(nextPhoto, { opacity: 0, scale: 1.06, zIndex: 1 });
  gsap.set(prevPhoto, { zIndex: 0 });

  activeTl = gsap.timeline();
  activeTl
    .add(flipTween, 0)
    .to(prevLabel, { color: '#464c5a', duration: 0.45, ease: 'power1.out' }, 0.08)
    .to(nextLabel, { color: '#f7f8fb', duration: 0.55, ease: 'power1.inOut' }, MORPH_DURATION * 0.62)
    .to(copyBlock, { autoAlpha: 0, y: 12, duration: CONTENT_DURATION * 0.8, ease: 'power2.in' }, 0.15)
    .add(() => {
      badge.textContent = data.badge;
      heading.textContent = data.heading;
      desc.textContent = data.desc;
      metricA.textContent = data.metricA;
      metricB.textContent = data.metricB;
    }, 0.85)
    .to(copyBlock, { autoAlpha: 1, y: 0, duration: CONTENT_DURATION, ease: 'power2.out' }, 0.9)
    .to(nextPhoto, { opacity: 1, scale: 1, duration: 1.3, ease: 'power2.inOut' }, 0.45)
    .to(prevPhoto, { opacity: 0, duration: 0.9, ease: 'power2.inOut' }, 0.75);
}

tabs.forEach((tab, idx) => {
  gsap.set(tab.querySelector('.label'), { color: idx === current ? '#f7f8fb' : '#464c5a' });
  tab.addEventListener('click', () => selectTab(idx));
});
