/**
 * Gradient shift background: three soft radial colour fields drift, resize and re-colour
 * across a fixed layer as the page scrolls. Each section of the page owns its own
 * atmosphere while the type stays put above a vignette, so the background alone narrates
 * the depth of scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the gradient lags behind the scroll
const KEYS = [
  // x, y in % of the viewport; r is the gradient radius in %; colour as rgb triple
  {
    a: { x: 16, y: 20, r: 62, color: [255, 122, 61] },
    b: { x: 86, y: 82, r: 48, color: [255, 61, 129] },
    c: { x: 58, y: 4, r: 40, color: [91, 43, 255] },
    glow: 0.62,
  },
  {
    a: { x: 50, y: 42, r: 66, color: [180, 77, 255] },
    b: { x: 34, y: 88, r: 40, color: [77, 124, 255] },
    c: { x: 88, y: 24, r: 44, color: [255, 77, 166] },
    glow: 0.58,
  },
  {
    a: { x: 84, y: 80, r: 58, color: [31, 211, 193] },
    b: { x: 16, y: 26, r: 42, color: [43, 107, 255] },
    c: { x: 44, y: 92, r: 46, color: [138, 255, 208] },
    glow: 0.46,
  },
];
const PHASES = ['Dawn', 'Noon', 'Dusk'];
// ---------------------------------------------------------------------------------------------

const layer = document.querySelector('[data-aurora]');
const phaseName = document.querySelector('[data-phase]');
const fill = document.querySelector('[data-fill]');

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (u, v, t) => u.map((channel, index) => Math.round(lerp(channel, v[index], t)));
const smooth = (t) => t * t * (3 - 2 * t);

function apply(progress) {
  const scaled = progress * (KEYS.length - 1);
  const index = Math.min(KEYS.length - 2, Math.floor(scaled));
  const t = smooth(scaled - index);
  const from = KEYS[index];
  const to = KEYS[index + 1];
  const field = (name) => ({
    x: lerp(from[name].x, to[name].x, t),
    y: lerp(from[name].y, to[name].y, t),
    r: lerp(from[name].r, to[name].r, t),
    color: mix(from[name].color, to[name].color, t),
  });
  const a = field('a');
  const b = field('b');
  const c = field('c');
  const glow = lerp(from.glow, to.glow, t);
  const rgba = (f, alpha) => `rgba(${f.color[0]}, ${f.color[1]}, ${f.color[2]}, ${alpha})`;
  layer.style.background = `
    radial-gradient(${a.r}% ${a.r}% at ${a.x}% ${a.y}%, ${rgba(a, glow)}, transparent 72%),
    radial-gradient(${b.r}% ${b.r}% at ${b.x}% ${b.y}%, ${rgba(b, glow * 0.85)}, transparent 74%),
    radial-gradient(${c.r}% ${c.r}% at ${c.x}% ${c.y}%, ${rgba(c, glow * 0.7)}, transparent 70%),
    #0b0812`;
  phaseName.textContent = PHASES[Math.round(scaled)];
}

const state = { progress: 0 };
gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '.content',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
}).to(state, { progress: 1, onUpdate: () => apply(state.progress) }, 0);
apply(0);
