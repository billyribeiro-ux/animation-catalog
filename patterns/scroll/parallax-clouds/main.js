/**
 * Cloud parallax. Three decks of clouds and a line of dunes climb at speeds proportional to
 * how near they are while the page scrolls, as if the visitor were rising with a balloon. Each
 * deck also rides a seamless belt that drifts sideways, so the sky keeps moving when the scroll
 * stops.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the layers lag behind the scroll
const TRAVEL = 1.1; // viewport heights the nearest clouds climb over the whole scroll
const WIND = { far: 4, mid: 9, near: 18 }; // ambient sideways drift in px per second
const RATIO = 0.42; // cloud height as a share of its width
const LAYERS = [
  // Clouds are listed as [x at 1280 wide, y in viewport heights from the top of the layer, width at 720 tall].
  { name: 'far', depth: 0.12, fill: 'cloud-far', bump: 0.4, scatter: 10 },
  { name: 'mid', depth: 0.4, fill: 'cloud-mid', bump: 0.46, clouds: [[-60, 0.17, 260], [40, 0.42, 300], [900, 0.97, 280], [200, 1.19, 320], [1000, 0.08, 180], [520, 0.08, 220]] },
  { name: 'ground', depth: 0.7, image: '/assets/abstract-05.jpg' },
  { name: 'near', depth: 1, fill: 'cloud-near', bump: 0.5, clouds: [[-40, 1.79, 520], [760, 1.92, 480], [820, 1.5, 500], [60, 0.74, 600], [620, 0.66, 420], [1100, 0.95, 380], [1040, 1.5, 400]] },
];
const TOP = 3100; // feet on the altimeter at the end of the scroll
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const sky = document.querySelector('[data-sky]');
const balloon = document.querySelector('[data-balloon]');
const altimeter = document.querySelector('[data-alt]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let seed = 5;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const n = (value) => +value.toFixed(1);
const make = (tag, attrs, parent) => {
  const element = document.createElementNS(NS, tag);
  for (const name in attrs) element.setAttribute(name, attrs[name]);
  parent.append(element);
  return element;
};

// A cloud is one path so it can take a single gradient: a flat-bottomed base with round ends,
// plus circles tangent to that base. Every subpath turns the same way, so the fill is a union.
const base = (w, h) => {
  const r = h * 0.25;
  return `M${n(r)} ${n(h * 0.5)}h${n(w - 2 * r)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(r)}v${n(h - 2 * r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(r)}h${n(-(w - 2 * r))}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(-r)}v${n(-(h - 2 * r))}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(-r)}z`;
};
const bumps = (w, h, bump) => {
  const count = Math.max(3, Math.min(6, Math.round(w / 150)));
  let d = '';
  for (let index = 0; index < count; index++) {
    const envelope = 0.6 + 0.4 * Math.sin((Math.PI * (index + 0.5)) / count);
    const r = h * bump * envelope * (0.78 + 0.22 * random());
    const cx = (w * (index + 0.5)) / count + (random() - 0.5) * (w / count) * 0.5;
    const cy = h - r;
    d += `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0`;
  }
  return d;
};

let W = 0;
let H = 0;
let belts = [];
let layers = [];
let timeline = null;
let gusts = [];

// Each layer is a column taller than the viewport. Its clouds live on a belt that holds two
// copies of the deck, so drifting one copy width loops without a seam.
function build() {
  W = window.innerWidth;
  H = window.innerHeight;
  const unit = Math.max(0.55, Math.min(1.6, Math.min(W / 1280, H / 720)));
  sky.querySelectorAll('.layer').forEach((element) => element.remove());
  belts = [];
  layers = LAYERS.map((layer, index) => {
    const travel = TRAVEL * H * layer.depth;
    const element = document.createElement('div');
    element.className = `layer layer--${layer.name}`;
    element.style.height = `${H + travel}px`;
    element.style.zIndex = String(index * 2 + 2); // the balloon (z-index 3) sits in front of the far deck and behind the mid deck
    if (layer.image) {
      const img = new Image();
      img.src = layer.image;
      img.alt = '';
      img.className = 'dunes';
      element.append(img);
    } else {
      const svg = make('svg', { class: 'belt', width: 2 * W, height: H + travel, viewBox: `0 0 ${2 * W} ${H + travel}` }, element);
      const deck = make('g', { id: `deck-${layer.name}` }, svg);
      const list = layer.clouds ?? Array.from({ length: layer.scatter }, () => [-40 + random() * 1320, 0.06 + random() * 0.98, 90 + random() * 100]);
      list.forEach(([x, y, width]) => {
        const w = width * unit;
        const h = w * RATIO;
        make('path', { d: base(w, h) + bumps(w, h, layer.bump), fill: `url(#${layer.fill})`, transform: `translate(${n((x * W) / 1280)} ${n(y * H)})` }, deck);
      });
      make('use', { href: `#deck-${layer.name}`, x: W }, svg);
      belts.push({ svg, speed: WIND[layer.name] });
    }
    sky.append(element);
    return { ...layer, element, travel };
  });
}

// Scroll progress lifts each layer by its own travel: near clouds climb a whole viewport and
// more, far ones barely move, which is what reads as altitude.
function compose() {
  if (timeline) timeline.scrollTrigger.kill();
  if (timeline) timeline.kill();
  timeline = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: '[data-main]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
      onUpdate(self) {
        altimeter.textContent = Math.round(self.progress * TOP).toLocaleString('en-US');
      },
    },
  });
  layers.forEach((layer) => timeline.fromTo(layer.element, { y: () => -layer.travel }, { y: 0 }, 0));
  timeline.fromTo(balloon, { y: 0 }, { y: () => TRAVEL * H * 0.12 }, 0);
}

// Ambient wind: each belt drifts left forever at a speed that suits its distance.
function blow() {
  gusts.forEach((tween) => tween.kill());
  gusts = reduced ? [] : belts.map((belt) => gsap.to(belt.svg, { x: -W, duration: W / belt.speed, ease: 'none', repeat: -1 }));
}

build();
compose();
blow();
if (!reduced) gsap.to('[data-balloon] svg', { y: 10, rotation: 1.2, duration: 3.4, yoyo: true, repeat: -1, ease: 'sine.inOut' });

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    build();
    compose();
    blow();
    ScrollTrigger.refresh();
  }, 250);
});
