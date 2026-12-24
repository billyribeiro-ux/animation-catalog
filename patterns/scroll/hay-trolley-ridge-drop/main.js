import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const dustLayer = document.getElementById('dust-layer');
const dropFlakes = document.getElementById('drop-flakes');

const railStartX = 226;
const dropStationX = 650;
const railParkX = 1072;
const scrub = 0.6;

function makeEl(tag, attrs, parent) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  parent.appendChild(el);
  return el;
}

// Deterministic floating chaff & sunlit motes inside the barn loft
const dustNodes = [];
for (let i = 0; i < 42; i++) {
  const seed = (i * 73 + 17) % 100;
  const x = 165 + ((i * 97) % 940);
  const y = 148 + ((i * 53) % 256);
  const r = 1.2 + (seed % 3) * 0.9;
  const mote = makeEl(
    'circle',
    {
      cx: x,
      cy: y,
      r: r.toFixed(1),
      fill: i % 3 === 0 ? '#fae29c' : '#d6a442',
      opacity: (0.18 + (seed % 4) * 0.12).toFixed(2),
    },
    dustLayer
  );
  dustNodes.push(mote);
}

// Deterministic falling golden hay flakes unleashed when grapple trips
const flakeNodes = [];
for (let i = 0; i < 28; i++) {
  const spread = (i - 13.5) * 9.5;
  const startY = 236 + ((i * 29) % 44);
  const angle = (i * 41) % 180;
  const len = 14 + (i % 4) * 6;
  const flake = makeEl(
    'line',
    {
      x1: dropStationX + spread,
      y1: startY,
      x2: dropStationX + spread + len,
      y2: startY + ((i % 2 === 0 ? 1 : -1) * 5),
      stroke: i % 3 === 0 ? '#fce39b' : '#d9a43d',
      'stroke-width': (2 + (i % 2) * 1.1).toFixed(1),
      'stroke-linecap': 'round',
      transform: `rotate(${angle} ${dropStationX + spread} ${startY})`,
    },
    dropFlakes
  );
  flakeNodes.push(flake);
}

const ui = {
  phase: document.getElementById('phase-text'),
  station: document.getElementById('station-text'),
  mow: document.getElementById('mow-text'),
  fill: document.getElementById('progress-fill'),
};

function updateHUD(p) {
  const feet = Math.round(6 + p * 42);
  const mowPct = Math.round(14 + Math.pow(p, 0.85) * 86);
  ui.station.textContent = `${String(feet).padStart(2, '0')} FT`;
  ui.mow.textContent = `${mowPct}%`;
  ui.fill.style.transform = `scaleX(${Math.max(0.06, p).toFixed(3)})`;

  if (p < 0.32) {
    ui.phase.textContent = '01 · Gable Hoist';
    ui.phase.style.color = '#e6b952';
  } else if (p < 0.68) {
    ui.phase.textContent = '02 · Trip & Clang';
    ui.phase.style.color = '#ff7d4d';
  } else {
    ui.phase.textContent = '03 · Mow Packed';
    ui.phase.style.color = '#f3dc92';
  }
}

function setJawAngle(deg) {
  document.getElementById('jaw-left').setAttribute('transform', `translate(-8, 2) rotate(${deg.toFixed(1)} 0 4)`);
  document.getElementById('jaw-right').setAttribute('transform', `translate(8, 2) rotate(${(-deg).toFixed(1)} 0 4)`);
}

function setReducedFinalState() {
  gsap.set('#trolley-carriage', { x: railParkX, y: 128 });
  gsap.set('#ruler-marker', { x: railParkX - railStartX });
  gsap.set('#wheel-left, #wheel-right, #wheel-center', { rotation: 720, transformOrigin: 'center center' });
  gsap.set('#drop-rope', { attr: { y2: 68 } });
  gsap.set('#trip-rope', { opacity: 0.45 });
  gsap.set('#grapple-unit', { y: 68 });
  setJawAngle(18);
  gsap.set('#hay-load', { opacity: 0, y: 200 });
  gsap.set('#mow-back', { y: 0 });
  gsap.set('#mow-mid', { y: 0 });
  gsap.set('#mow-rafters', { opacity: 1, y: 0 });
  gsap.set('#door-sky-day', { opacity: 0 });
  gsap.set('#door-sky-dusk', { opacity: 1 });
  gsap.set('#door-sun', { opacity: 0.08, y: 76 });
  gsap.set('#sun-beam', { opacity: 0.14 });
  updateHUD(1);
}

const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: reduce)', () => {
  setReducedFinalState();
});

mm.add('(prefers-reduced-motion: no-preference)', () => {
  // Ensure initial state is framed immediately at stop 0
  gsap.set('#trolley-carriage', { x: railStartX, y: 128 });
  gsap.set('#ruler-marker', { x: 0 });
  gsap.set('#grapple-unit', { y: 176 });
  gsap.set('#drop-rope', { attr: { y2: 176 } });
  setJawAngle(0);
  const jawState = { deg: 0 };
  gsap.set('#hay-load', { opacity: 1, y: 0, x: 0, rotation: 0, transformOrigin: '50% 50%' });
  gsap.set('#mow-back', { y: 126 });
  gsap.set('#mow-mid', { y: 92 });
  gsap.set('#mow-rafters', { opacity: 0, y: 120 });
  gsap.set('#clang-burst', { opacity: 0, scale: 0.6, transformOrigin: '0px 0px' });
  gsap.set('#drop-flakes', { opacity: 0 });
  updateHUD(0);

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub,
      onUpdate: (self) => updateHUD(self.progress),
    },
  });

  // 0.00 -> 0.48: Carriage rolls out along ridge beam from hay door to trip station
  tl.to('#trolley-carriage', { x: dropStationX, duration: 0.46, ease: 'power1.inOut' }, 0)
    .to('#ruler-marker', { x: dropStationX - railStartX, duration: 0.46, ease: 'power1.inOut' }, 0)
    .to('#wheel-left, #wheel-right', { rotation: 360, transformOrigin: 'center center', duration: 0.46, ease: 'power1.inOut' }, 0)
    .to('#wheel-center', { rotation: -260, transformOrigin: 'center center', duration: 0.46, ease: 'power1.inOut' }, 0)
    // Hoist the hay load slightly higher as it enters the bay
    .to('#grapple-unit', { y: 84, duration: 0.42, ease: 'power2.out' }, 0)
    .to('#drop-rope', { attr: { y2: 84 }, duration: 0.42, ease: 'power2.out' }, 0)
    .to('#trip-rope', { attr: { d: 'M 18 22 Q 26 52 14 78' }, duration: 0.42, ease: 'power2.out' }, 0);

  // 0.42 -> 0.62: Grapple fork trips open with a sharp CLANG burst and falling hay drop!
  tl.to(jawState, {
      deg: 46,
      duration: 0.14,
      ease: 'back.out(1.8)',
      onUpdate: () => setJawAngle(jawState.deg),
    }, 0.42)
    .to('#latch-bolt', { fill: '#ffe57a', duration: 0.05 }, 0.42)
    .to('#clang-burst', { opacity: 1, scale: 1.04, duration: 0.1, ease: 'power2.out' }, 0.43)
    .to('#clang-burst', { opacity: 0.96, scale: 1.0, duration: 0.06 }, 0.53)
    .to('#clang-burst', { opacity: 0, scale: 1.26, duration: 0.14, ease: 'power1.in' }, 0.60)
    // Hay load plunges downwards into the mow while splitting into loose flakes
    .to('#hay-load', { y: 126, rotation: 8, scale: 1.06, duration: 0.22, ease: 'power2.in' }, 0.43)
    .to('#hay-load', { opacity: 0, y: 215, scale: 1.18, duration: 0.12, ease: 'power1.in' }, 0.61)
    .to('#drop-flakes', { opacity: 1, duration: 0.08 }, 0.44)
    .to(flakeNodes, {
      y: (i) => 56 + (i % 5) * 26,
      x: (i) => ((i % 2 === 0 ? 1 : -1) * (18 + (i % 4) * 14)),
      duration: 0.24,
      ease: 'power1.in',
      stagger: 0.004,
    }, 0.45)
    .to('#drop-flakes', { opacity: 0, duration: 0.1 }, 0.72);

  // Back & mid mow layers rise up steadily to meet the falling load
  tl.to('#mow-back', { y: 0, duration: 0.62, ease: 'power2.out' }, 0.12)
    .to('#mow-mid', { y: 0, duration: 0.48, ease: 'power2.out' }, 0.24);

  // Dust motes swirl up vigorously during drop
  tl.to(dustNodes, {
    y: (i) => ((i % 2 === 0 ? -1 : 1) * (20 + (i % 4) * 14)),
    x: (i) => (i % 3 === 0 ? 34 : -24),
    opacity: (i) => (i % 2 === 0 ? 0.68 : 0.42),
    duration: 0.5,
    ease: 'sine.inOut',
  }, 0.25);

  // 0.62 -> 1.00: Trolley rolls on and parks at far gable bumper, mow fills right to the rafters, dusk settles
  tl.to('#trolley-carriage', { x: railParkX, duration: 0.36, ease: 'power2.inOut' }, 0.64)
    .to('#ruler-marker', { x: railParkX - railStartX, duration: 0.36, ease: 'power2.inOut' }, 0.64)
    .to('#wheel-left, #wheel-right', { rotation: 760, transformOrigin: 'center center', duration: 0.36, ease: 'power2.inOut' }, 0.64)
    .to('#wheel-center', { rotation: -520, transformOrigin: 'center center', duration: 0.36, ease: 'power2.inOut' }, 0.64)
    .to('#grapple-unit', { y: 58, duration: 0.26, ease: 'power2.out' }, 0.66)
    .to('#drop-rope', { attr: { y2: 58 }, duration: 0.26, ease: 'power2.out' }, 0.66)
    .to('#trip-rope', { attr: { d: 'M 18 22 Q 24 38 14 52' }, duration: 0.26, ease: 'power2.out' }, 0.66)
    .to(jawState, {
      deg: 16,
      duration: 0.24,
      onUpdate: () => setJawAngle(jawState.deg),
    }, 0.7)
    // Mow fills all the way up to the rafters!
    .to('#mow-rafters', { opacity: 1, y: 0, duration: 0.38, ease: 'power2.out' }, 0.60)
    // Warm golden day at the gable shifts to late evening dusk
    .to('#door-sky-day', { opacity: 0, duration: 0.45 }, 0.55)
    .to('#door-sky-dusk', { opacity: 1, duration: 0.45 }, 0.55)
    .to('#door-sun', { y: 92, opacity: 0.12, duration: 0.45 }, 0.55)
    .to('#sun-beam', { opacity: 0.14, duration: 0.45 }, 0.55)
    .to(dustNodes, { opacity: 0.26, duration: 0.28 }, 0.72);
});
