/**
 * Era grade timeline. One pinned photograph whose grade is a pure function of scroll
 * progress: the page reads three film eras — sepia nitrate, three-strip technicolor, modern
 * digital — and every frame interpolates the CSS filter numbers, grain, vignette and tint
 * directly from ScrollTrigger's progress with smoothstep joins between held eras. Nothing is
 * left to a scrubbed tween, so the frame always matches the scrollbar exactly.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const JOIN_A = [0.12, 0.52]; // scroll span of the nitrate → technicolor re-grade
const JOIN_B = [0.56, 0.96]; // scroll span of the technicolor → digital re-grade
const ERAS = [
  // Flat numeric grade keys; tr/tg/tb/ta are the colour tint's rgba channels.
  {
    year: 1921, sepia: 0.9, sat: 0.5, con: 1.16, bri: 0.92, hue: 0,
    grain: 0.42, vig: 0.85, tr: 104, tg: 62, tb: 18, ta: 0.2,
    kicker: 'Era I — 1921', title: 'Nitrate & silver', stock: 'Kodak 1212 · nitrate · 18 fps',
  },
  {
    year: 1958, sepia: 0.06, sat: 1.95, con: 1.3, bri: 1.05, hue: -8,
    grain: 0.16, vig: 0.5, tr: 255, tg: 92, tb: 40, ta: 0.1,
    kicker: 'Era II — 1958', title: 'Three-strip glory', stock: 'Eastman 5247 · dye transfer',
  },
  {
    year: 2024, sepia: 0, sat: 1.06, con: 1.07, bri: 1, hue: 0,
    grain: 0.07, vig: 0.3, tr: 120, tg: 180, tb: 255, ta: 0.05,
    kicker: 'Era III — 2024', title: 'The graded frame', stock: 'Alexa 35 · LogC · HDR',
  },
];
const GRADE_KEYS = ['year', 'sepia', 'sat', 'con', 'bri', 'hue', 'grain', 'vig', 'tr', 'tg', 'tb', 'ta'];
// ---------------------------------------------------------------------------------------------

const still = document.querySelector('[data-still]');
const tintEl = document.querySelector('[data-tint]');
const grainEl = document.querySelector('[data-grain]');
const vignetteEl = document.querySelector('[data-vignette]');
const yearEl = document.querySelector('[data-year]');
const stockEl = document.querySelector('[data-stock]');
const kickerEl = document.querySelector('[data-kicker]');
const titleEl = document.querySelector('[data-title]');
const gradeEl = document.querySelector('[data-grade]');
const fill = document.querySelector('[data-fill]');
const head = document.querySelector('[data-head]');

const [eraA, eraB, eraC] = ERAS;
const mix = (a, b, t) => a + (b - a) * t;
const segment = (p, from, to) => gsap.utils.clamp(0, 1, (p - from) / (to - from));
const smooth = (t) => t * t * (3 - 2 * t); // ease each join in and out of its held eras

function gradeAt(p) {
  const t1 = smooth(segment(p, JOIN_A[0], JOIN_A[1]));
  const t2 = smooth(segment(p, JOIN_B[0], JOIN_B[1]));
  const out = {};
  GRADE_KEYS.forEach((key) => {
    out[key] = mix(mix(eraA[key], eraB[key], t1), eraC[key], t2);
  });
  return out;
}

let lastEra = -1;
let lastP = 0;

function render(p) {
  const g = gradeAt(p);
  still.style.filter = `sepia(${g.sepia.toFixed(3)}) saturate(${g.sat.toFixed(3)}) contrast(${g.con.toFixed(3)}) brightness(${g.bri.toFixed(3)}) hue-rotate(${g.hue.toFixed(1)}deg)`;
  grainEl.style.opacity = g.grain;
  vignetteEl.style.opacity = g.vig;
  tintEl.style.background = `rgba(${Math.round(g.tr)}, ${Math.round(g.tg)}, ${Math.round(g.tb)}, ${g.ta.toFixed(3)})`;
  yearEl.textContent = String(Math.round(g.year));
  gradeEl.textContent = `SEP ${g.sepia.toFixed(2)} · SAT ${g.sat.toFixed(2)} · GRN ${Math.round(g.grain * 100)}%`;
  fill.style.transform = `scaleX(${p})`;
  const era = p < 0.34 ? 0 : p < 0.76 ? 1 : 2;
  if (era !== lastEra) {
    lastEra = era;
    kickerEl.textContent = ERAS[era].kicker;
    titleEl.textContent = ERAS[era].title;
    stockEl.textContent = ERAS[era].stock;
    gsap.fromTo(head, { autoAlpha: 0.35, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' });
  }
}

render(0);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    lastP = self.progress;
    render(lastP);
  },
});

window.addEventListener('resize', () => render(lastP));
