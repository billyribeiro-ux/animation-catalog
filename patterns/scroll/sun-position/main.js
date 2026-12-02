/**
 * Sun position. One scrubbed timeline eases a single progress value across a day; every
 * frame the sky gradient, the sun's arc, the horizon glow, the moon, the star field and the
 * hill silhouettes are re-derived from that value. Captions crossfade on the same timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the scene lags behind the scroll
const DAY_END = 0.82; // progress at which the sun touches the horizon
const SET_FADE = 0.88; // progress at which the sun has fully faded
const HORIZON = 0.66; // sky/land line, fraction of viewport height
const ARC = 0.44; // how high the sun climbs above the horizon, fraction of viewport height
const DAY_SPAN = 0.92; // progress over which the clock runs, 05:40 to 23:45
const SKY_KEYS = [
  { at: 0.0, top: '#1c2140', bot: '#f2a35e' },
  { at: 0.22, top: '#5d9cc9', bot: '#ffd9a3' },
  { at: 0.5, top: '#4a9cc9', bot: '#dcedf2' },
  { at: 0.72, top: '#5d78b0', bot: '#ffb374' },
  { at: 0.85, top: '#232a55', bot: '#e2684a' },
  { at: 1.0, top: '#04060f', bot: '#12203b' },
];
const SUN_COLORS = ['#ffc98f', '#fff4da', '#ffe2a0', '#ff9e5e', '#ff7a4a'];
const NIGHT_HILLS = ['#161c30', '#0e1322', '#080b14'];
const HILL_MIX = [0.6, 0.76, 0.9];
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const keyRamp = (pick) => (p) => {
  for (let i = 1; i < SKY_KEYS.length; i++) {
    if (p <= SKY_KEYS[i].at || i === SKY_KEYS.length - 1) {
      const a = SKY_KEYS[i - 1];
      const b = SKY_KEYS[i];
      return gsap.utils.interpolate(pick(a), pick(b), clamp01((p - a.at) / (b.at - a.at)));
    }
  }
};
const skyTop = keyRamp((k) => k.top);
const skyBot = keyRamp((k) => k.bot);
const sunColor = (t) => gsap.utils.interpolate(SUN_COLORS, t);

const sky = document.querySelector('[data-sky]');
const stars = document.querySelector('[data-stars]');
const sun = document.querySelector('[data-sun]');
const glow = document.querySelector('[data-glow]');
const moon = document.querySelector('[data-moon]');
const horizonGlow = document.querySelector('[data-horizon]');
const hills = [...document.querySelectorAll('[data-hill]')];
const clockEl = document.querySelector('[data-clock]');
const phaseEl = document.querySelector('[data-phase]');
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

for (let i = 0; i < 110; i++) {
  const star = document.createElement('span');
  const size = (0.8 + Math.random() * 1.8).toFixed(1);
  star.style.cssText = `left:${(Math.random() * 100).toFixed(2)}%;top:${(Math.random() * 60).toFixed(2)}%;width:${size}px;height:${size}px;--delay:${(Math.random() * 4).toFixed(2)}s;--dur:${(2.4 + Math.random() * 3).toFixed(2)}s;`;
  stars.appendChild(star);
}

let vw = window.innerWidth;
let vh = window.innerHeight;
window.addEventListener('resize', () => {
  vw = window.innerWidth;
  vh = window.innerHeight;
});

const PHASES = [
  ['Dawn', 0.12],
  ['Morning', 0.32],
  ['Meridian', 0.55],
  ['Golden hour', 0.7],
  ['Dusk', 0.82],
  ['Night', 2],
];
const phaseAt = (p) => PHASES.find(([, limit]) => p < limit)[0];
const clockAt = (p) => {
  const minutes = Math.round(lerp(340, 1425, clamp01(p / DAY_SPAN)));
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

let appliedP = -1;
const apply = (p) => {
  if (Math.abs(p - appliedP) < 0.0004) return;
  appliedP = p;
  sky.style.background = `linear-gradient(to bottom, ${skyTop(p)}, ${skyBot(p)})`;
  const t = clamp01(p / DAY_END);
  const sunX = lerp(0.09, 0.91, t) * vw;
  const sunY = (HORIZON - Math.sin(t * Math.PI) * ARC) * vh;
  const fade = 1 - smooth(DAY_END, SET_FADE, p);
  sun.style.transform = `translate(-50%, -50%) translate(${sunX.toFixed(1)}px, ${sunY.toFixed(1)}px)`;
  sun.style.background = sunColor(t);
  sun.style.opacity = fade.toFixed(3);
  glow.style.transform = `translate(-50%, -50%) translate(${sunX.toFixed(1)}px, ${sunY.toFixed(1)}px)`;
  glow.style.opacity = ((0.3 + 0.5 * Math.sin(t * Math.PI)) * fade).toFixed(3);
  horizonGlow.style.transform = `translate(-50%, -50%) translate(${sunX.toFixed(1)}px, ${(HORIZON * vh).toFixed(1)}px)`;
  horizonGlow.style.opacity = p < DAY_END ? (Math.pow(1 - Math.sin(t * Math.PI), 1.7) * 0.9).toFixed(3) : '0';
  const mt = smooth(DAY_END, 1, p);
  moon.style.transform = `translate(-50%, -50%) translate(${(lerp(0.78, 0.62, mt) * vw).toFixed(1)}px, ${(lerp(0.6, 0.2, mt) * vh).toFixed(1)}px)`;
  moon.style.opacity = mt.toFixed(3);
  stars.style.opacity = smooth(0.66, 0.9, p).toFixed(3);
  const land = skyBot(p);
  hills.forEach((path, i) => path.setAttribute('fill', gsap.utils.interpolate(land, NIGHT_HILLS[i], HILL_MIX[i])));
};

const state = { p: 0 };
const captions = [...document.querySelectorAll('[data-caption]')];
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      clockEl.textContent = clockAt(self.progress);
      phaseEl.textContent = phaseAt(self.progress);
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fillBar, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

const stops = [0, 0.5, 1];
captions.forEach((caption, index) => {
  const first = index === 0;
  const last = index === captions.length - 1;
  if (!first) timeline.fromTo(caption, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, stops[index] - 0.14);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -8, duration: 0.06, ease: 'power2.in' }, stops[index] + 0.14);
});

const frame = () => {
  apply(state.p);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
