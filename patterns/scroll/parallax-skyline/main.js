/**
 * Skyline parallax. Four vector skylines sit at different depths and pan sideways as the page
 * scrolls, each travelling a distance proportional to how near it is. One scrubbed timeline
 * drives the layers, the sky (dusk to night), the windows and the captions, so scroll progress
 * always maps to the same moment everywhere.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the layers lag behind the scroll
const ROOM = 0.14; // fraction of the viewport width each layer overhangs the stage on one side; the nearest layer travels 2 × room
const LAYERS = [
  // depth: share of the nearest layer's travel. profile: tallest a building may be at a given x (viewBox units), keeping towers clear of the copy
  { depth: 0.12, fill: '#6c5c90', width: [22, 46], height: [70, 210], gap: [0, 8], spire: 0.22 },
  { depth: 0.3, fill: '#473b74', width: [40, 86], height: [120, 350], gap: [2, 14], step: 0.25, spire: 0.2, profile: [[0, 0.7], [380, 0.8], [560, 1], [880, 1], [1000, 0.75], [1600, 0.7]] },
  { depth: 0.6, fill: '#241f49', width: [70, 150], height: [180, 520], gap: [8, 30], step: 0.3, spire: 0.14, tank: 0.3, windows: true, profile: [[0, 0.5], [400, 0.55], [520, 1], [860, 1], [960, 0.52], [1600, 0.52]] },
  { depth: 1, fill: '#0b0a19', width: [120, 300], height: [130, 290], gap: [16, 70], step: 0.35, tank: 0.4, spire: 0.3 },
];
const WINDOWS = { bank: 200, lit: 0.68, first: 0.34, stagger: 0.05, duration: 0.1, color: '#ffcf82' }; // windows switch on bank by bank, left to right
const SKY = { duskOut: [0.18, 0.72], sunDown: 0.5, nightIn: [0.42, 0.8] }; // scroll progress at which the sky turns
const CLOCK = [18 * 60 + 30, 150]; // the readout starts at this many minutes past midnight and runs for this many
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const W = 1600; // viewBox width shared by every layer
const GROUND = 720; // y of the street line in the viewBox
const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const ticks = [...document.querySelectorAll('[data-ticks] i')];
const banks = [];

// Deterministic randomness, so the city is the same on every load.
let seed = 23;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const between = ([min, max]) => min + (max - min) * random();
const box = (x, y, w, h) => `M${x} ${y + h}v${-h}h${w}v${h}z`;

// Stars sit under the dusk gradient, so they appear as it fades.
const stars = document.querySelector('[data-stars]');
for (let index = 0; index < 110; index++) {
  const star = document.createElementNS(NS, 'circle');
  star.setAttribute('cx', Math.round(random() * W));
  star.setAttribute('cy', Math.round(random() * GROUND * 0.6));
  star.setAttribute('r', (0.5 + random() * 1.1).toFixed(2));
  star.setAttribute('fill', '#fff6e0');
  star.setAttribute('opacity', (0.3 + random() * 0.7).toFixed(2));
  stars.append(star);
}

const limit = (profile, x) => {
  const next = profile.findIndex(([stop]) => stop >= x);
  if (next < 1) return profile[next < 0 ? profile.length - 1 : 0][1];
  const [x0, y0] = profile[next - 1];
  const [x1, y1] = profile[next];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
};

const windowsFor = (x, w, top) => {
  const cols = Math.floor((w - 16) / 20);
  const rows = Math.floor((GROUND - top - 22) / 26);
  const left = x + (w - (cols * 20 - 12)) / 2;
  const rects = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (random() > WINDOWS.lit) continue;
      const rect = document.createElementNS(NS, 'rect');
      rect.setAttribute('x', Math.round(left + col * 20));
      rect.setAttribute('y', top + 14 + row * 26);
      rect.setAttribute('width', 8);
      rect.setAttribute('height', 12);
      rect.setAttribute('fill', WINDOWS.color);
      rects.push(rect);
    }
  }
  return rects;
};

// One silhouette per depth: packed buildings with setbacks, spires and water tanks.
const buildLayer = (layer) => {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${GROUND}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
  svg.classList.add('layer');
  const rects = [];
  let d = '';
  let x = -30;
  while (x < W + 30) {
    const w = Math.round(between(layer.width));
    const h = Math.round(between(layer.height) * (layer.profile ? limit(layer.profile, x + w / 2) : 1));
    let topX = x;
    let topW = w;
    const top = GROUND - h;
    d += box(x, top, w, h);
    if (layer.step && random() < layer.step) {
      // Setback tower: a wide base with a narrower shaft on one side.
      const base = Math.round(h * between([0.5, 0.72]));
      const shaft = Math.round(w * between([0.5, 0.7]));
      topX = random() < 0.5 ? x : x + w - shaft;
      topW = shaft;
      d += box(x, GROUND - base, w, base);
    }
    if (layer.windows) rects.push(...windowsFor(topX, topW, top));
    const mid = Math.round(topX + topW / 2);
    if (layer.spire && random() < layer.spire) d += box(mid - 1.5, top - Math.round(h * 0.3), 3, Math.round(h * 0.3) + 2);
    if (layer.tank && random() < layer.tank) {
      const tank = Math.round(topX + between([0.15, 0.55]) * topW);
      d += box(tank, top - 24, 22, 16) + box(tank + 3, top - 9, 2, 9) + box(tank + 17, top - 9, 2, 9);
    }
    x += w + Math.round(between(layer.gap));
  }
  const shape = document.createElementNS(NS, 'path');
  shape.setAttribute('d', d);
  shape.setAttribute('fill', layer.fill);
  svg.append(shape);
  if (rects.length) {
    for (let index = 0; index <= Math.ceil(W / WINDOWS.bank); index++) banks.push(document.createElementNS(NS, 'g'));
    rects.forEach((rect) => banks[Math.max(0, Math.min(banks.length - 1, Math.floor(rect.getAttribute('x') / WINDOWS.bank)))].append(rect));
    banks.forEach((bank) => svg.append(bank));
  }
  stage.append(svg);
  layer.element = svg;
};
LAYERS.forEach(buildLayer);

// Each layer is wider than the stage so it still covers it at either end of its travel.
const room = () => gsap.utils.clamp(110, 260, window.innerWidth * ROOM);
const setRoom = () => stage.style.setProperty('--room', `${room()}px`);
ScrollTrigger.addEventListener('refreshInit', setRoom);
setRoom();

const [first, second, third] = document.querySelectorAll('[data-caption]');
const night = document.querySelectorAll('[data-night]');

// One timeline, 0 to 1, so every layer is at the same moment of the scroll.
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      const minutes = CLOCK[0] + Math.round(self.progress * CLOCK[1]);
      readout.textContent = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      const beat = Math.round(self.progress * 2);
      ticks.forEach((tick, index) => (tick.style.opacity = index <= beat ? 1 : 0.3));
    },
  },
});

LAYERS.forEach((layer) => timeline.fromTo(layer.element, { x: () => room() * layer.depth }, { x: () => -room() * layer.depth }, 0));

// Dusk to night: the sun sets behind the towers, the warm gradient fades off the night sky.
timeline.to('.sky--dusk', { opacity: 0, duration: SKY.duskOut[1] - SKY.duskOut[0] }, SKY.duskOut[0]);
timeline.fromTo('[data-sun]', { y: 0 }, { y: 230, duration: SKY.sunDown }, 0).to('[data-sun]', { autoAlpha: 0, duration: 0.12 }, SKY.sunDown - 0.12);
timeline.fromTo(night, { opacity: 0 }, { opacity: 1, duration: SKY.nightIn[1] - SKY.nightIn[0] }, SKY.nightIn[0]);

// Windows light up bank by bank, left to right.
gsap.set(banks, { opacity: 0 });
banks.forEach((bank, index) => timeline.to(bank, { opacity: 1, duration: WINDOWS.duration }, WINDOWS.first + index * WINDOWS.stagger));

// Captions hold on their stop and crossfade while the city travels.
timeline.to(first, { autoAlpha: 0, y: -24, duration: 0.08, ease: 'power1.in' }, 0.12);
timeline
  .fromTo(second, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' }, 0.36)
  .to(second, { autoAlpha: 0, y: -24, duration: 0.08, ease: 'power1.in' }, 0.62);
timeline.fromTo(third, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' }, 0.86);
