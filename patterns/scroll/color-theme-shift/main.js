/**
 * Theme shift. The palette is a pure function of scroll: every section owns a theme, and while
 * the next section's top crosses a band in the middle of the viewport the palette is a blend of
 * the two neighbours. The blended colours are written to CSS custom properties on :root, so
 * everything on the page (surfaces, text, borders, chips) re-colours together.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LINE = 0.5; // viewport height fraction where the next section takes over the theme
const BAND = 0.24; // half-width of the hand-off zone around the line, as a share of viewport height
const KEYS = ['bg', 'ink', 'muted', 'accent', 'card']; // CSS custom properties repainted on :root
const THEMES = [
  { bg: '#f5e7dc', ink: '#2a1b16', muted: '#7a6259', accent: '#e0522a', card: '#fff7f0' }, // dawn
  { bg: '#e6eef0', ink: '#13222a', muted: '#566b75', accent: '#0d7c8c', card: '#f7fbfb' }, // morning
  { bg: '#f2d49c', ink: '#2c1d08', muted: '#78602f', accent: '#b8431a', card: '#fbeccb' }, // golden hour
  { bg: '#3d2b5c', ink: '#f7efe4', muted: '#b9a9cf', accent: '#ffae73', card: '#4d3a70' }, // dusk
  { bg: '#0d1122', ink: '#e8ecf7', muted: '#8c95b3', accent: '#8ea6ff', card: '#181d33' }, // night
];
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const sections = gsap.utils.toArray('[data-hour]');
const smooth = (t) => t * t * (3 - 2 * t);

function paint() {
  const line = window.innerHeight * LINE;
  const band = window.innerHeight * BAND;
  let index = 0;
  let t = 0;
  for (let i = 1; i < sections.length; i++) {
    const top = sections[i].getBoundingClientRect().top;
    if (top <= line - band) {
      index = i; // that section owns the theme outright
    } else {
      if (top < line + band) t = (line + band - top) / (band * 2); // inside the hand-off zone
      break;
    }
  }
  const from = THEMES[index];
  const to = THEMES[Math.min(index + 1, THEMES.length - 1)];
  const soft = smooth(t);
  KEYS.forEach((key) => {
    // Text flips on a steeper curve than surfaces: it stays dark until the page is already half
    // dark, then turns quickly, instead of passing through a washed-out mid-grey.
    const text = key === 'ink' || key === 'muted';
    root.style.setProperty(`--${key}`, gsap.utils.interpolate(from[key], to[key], text ? smooth(soft) : soft));
  });
}

ScrollTrigger.create({ trigger: document.body, start: 0, end: 'max', onUpdate: paint, onRefresh: paint });
paint();
