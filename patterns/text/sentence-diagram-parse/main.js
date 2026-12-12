/**
 * Sentence diagram parse: the words of a sentence lift out of the prose line and glide onto
 * a Reed-Kellogg diagram — subject and predicate on the baseline, modifiers on hanging
 * diagonals, articles on their small ticks — while the connecting rules ink themselves in.
 * A single scrubbed ScrollTrigger timeline drives the whole parse; the geometry (word slots
 * and rule lines) lives in one table of viewport fractions so the words and the ink agree.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the parse lags behind the scroll
const FLIGHT = 0.15; // seconds each word's flight takes on the 0-1 timeline
const FLIGHT_FROM = 0.24; // when the first word departs
const FLIGHT_STAGGER = 0.05; // seconds between departures
const WORD_SCALE = 0.62; // diagram type is smaller than the prose line
const DIM_AT = 0.92; // when the emptied prose line fades back
// ---------------------------------------------------------------------------------------------

// Where each word lands, as shares of the stage.
const SLOT = {
  Every: { x: 0.135, y: 0.915 },
  quiet: { x: 0.155, y: 0.75 },
  harbour: { x: 0.25, y: 0.585 },
  keeps: { x: 0.52, y: 0.585 },
  its: { x: 0.895, y: 0.915 },
  old: { x: 0.875, y: 0.75 },
  light: { x: 0.755, y: 0.585 },
};
// The rules: [x1, y1, x2, y2, kind, drawStart, drawEnd] on the same 0-1 timeline.
const RULES = [
  [0.15, 0.615, 0.855, 0.615, 'rule', 0.52, 0.64], // baseline
  [0.4, 0.572, 0.4, 0.66, 'spine', 0.58, 0.65], // vertical through the verb
  [0.64, 0.542, 0.64, 0.615, 'spine', 0.61, 0.68], // object divider standing on the line
  [0.24, 0.622, 0.155, 0.712, 'rule', 0.66, 0.73], // diagonal for "quiet"
  [0.78, 0.622, 0.865, 0.712, 'rule', 0.69, 0.76], // diagonal for "old"
  [0.075, 0.845, 0.2, 0.845, 'rule', 0.73, 0.78], // article tick for "Every"
  [0.83, 0.845, 0.955, 0.845, 'rule', 0.77, 0.82], // article tick for "its"
];
const FLIGHT_ORDER = ['its', 'old', 'keeps', 'Every', 'harbour', 'quiet', 'light'];

const stage = document.querySelector('.stage');
const sentence = document.querySelector('[data-sentence]');
const rulesSvg = document.querySelector('[data-rules]');
const legendRows = gsap.utils.toArray('.legend .row');
const note = document.querySelector('[data-note]');

let timeline = null;
let clones = [];

function kill() {
  if (timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
    timeline = null;
  }
  clones.forEach((clone) => clone.remove());
  clones = [];
  rulesSvg.replaceChildren();
}

function build() {
  kill();
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  rulesSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  // The rule lines, faintly ghosted from the start, inked solid as the parse proceeds.
  const paths = RULES.map(([x1, y1, x2, y2, kind]) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', `M ${x1 * W} ${y1 * H} L ${x2 * W} ${y2 * H}`);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', kind === 'spine' ? '#b8451a' : '#26334a');
    p.setAttribute('stroke-width', kind === 'spine' ? 4 : 3.5);
    p.setAttribute('stroke-linecap', 'round');
    rulesSvg.appendChild(p);
    const len = p.getTotalLength();
    gsap.set(p, { attr: { 'stroke-dasharray': len, 'stroke-dashoffset': len, 'stroke-opacity': 0.12 } });
    return p;
  });

  // Clone each word into an absolutely positioned flyer at its prose position.
  const stRect = stage.getBoundingClientRect();
  clones = FLIGHT_ORDER.map((name) => {
    const span = sentence.querySelector(`[data-w="${name}"]`);
    const r = span.getBoundingClientRect();
    const el = document.createElement('span');
    el.className = 'word';
    el.textContent = name;
    const left = r.left - stRect.left;
    const top = r.top - stRect.top;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.width = `${r.width}px`;
    stage.appendChild(el);
    const slot = SLOT[name];
    el.dataset.dx = String(slot.x * W - left - (r.width * WORD_SCALE) / 2);
    el.dataset.dy = String(slot.y * H - top - (r.height * WORD_SCALE) / 2);
    return el;
  });

  gsap.set(clones, { transformOrigin: '0 0', x: 0, y: 0, scale: 1 });
  gsap.set(legendRows, { autoAlpha: 0, x: 14 });
  gsap.set(note, { autoAlpha: 0 });

  timeline = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });

  clones.forEach((el, i) => {
    timeline.to(
      el,
      { x: Number(el.dataset.dx), y: Number(el.dataset.dy), scale: WORD_SCALE, duration: FLIGHT, ease: 'power3.inOut' },
      FLIGHT_FROM + i * FLIGHT_STAGGER
    );
  });

  paths.forEach((p, i) => {
    const [, , , , , from, to] = RULES[i];
    timeline.to(p, { attr: { 'stroke-dashoffset': 0 }, duration: to - from, ease: 'none' }, from);
    timeline.to(p, { attr: { 'stroke-opacity': 1 }, duration: 0.05, ease: 'none' }, from);
  });

  timeline.to(legendRows[0], { autoAlpha: 1, x: 0, duration: 0.06, ease: 'power2.out' }, 0.56);
  timeline.to(legendRows[1], { autoAlpha: 1, x: 0, duration: 0.06, ease: 'power2.out' }, 0.63);
  timeline.to(legendRows[2], { autoAlpha: 1, x: 0, duration: 0.06, ease: 'power2.out' }, 0.73);
  timeline.to(sentence, { opacity: 0.08, duration: 0.05, ease: 'none' }, DIM_AT);
  timeline.to(note, { autoAlpha: 1, duration: 0.05, ease: 'power2.out' }, 0.93);
}

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 180);
});

document.fonts.ready.then(build);
