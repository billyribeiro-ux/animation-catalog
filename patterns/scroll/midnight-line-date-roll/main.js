/**
 * Midnight terminator roll. The scroll scrubs one value — the x of the midnight
 * line on an equirectangular map. Everything else is derived from it each frame:
 * the night band east of the line, the amber lamps that light as night reaches a
 * city, the local solar time on each clock chip, and the date flip the moment the
 * line crosses a city's meridian.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the terminator lags behind the scroll
const LINE_START_X = 1200; // viewBox x where the line begins, at the date line
const LINE_END_X = 14; // viewBox x where it ends, back at the date line
const NIGHT_EDGE = 110; // width of the dusk gradient at the line's leading edge
const FLIP_AT = 0; // a chip flips when the line reaches the city's x
// ---------------------------------------------------------------------------------------------

const SVGNS = 'http://www.w3.org/2000/svg';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const el = (name, attrs) => {
  const node = document.createElementNS(SVGNS, name);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
};

const CITIES = [
  { id: 'tokyo', x: 1066.7, y: 181 },
  { id: 'delhi', x: 857.3, y: 205 },
  { id: 'cairo', x: 704.0, y: 200 },
  { id: 'paris', x: 607.8, y: 137 },
  { id: 'newyork', x: 353.3, y: 164 },
];
const MINOR = [
  [1005, 196], [1103, 413], [947, 290], [725, 114], [611, 278],
  [640, 357], [445, 378], [270, 235], [207, 187], [493, 60],
];

// Static sky: seeded stars and a faint graticule.
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const starGroup = document.querySelector('[data-stars]');
for (let i = 0; i < 46; i++) {
  starGroup.appendChild(el('circle', {
    cx: (random() * 1200).toFixed(1),
    cy: (random() * 600).toFixed(1),
    r: (0.7 + random() * 0.8).toFixed(2),
    fill: '#cfd8e6',
    opacity: (0.14 + random() * 0.22).toFixed(2),
  }));
}
const graticule = document.querySelector('[data-graticule]');
for (let y = 100; y <= 500; y += 100) graticule.appendChild(el('line', { x1: 0, y1: y, x2: 1200, y2: y }));
for (let x = 150; x <= 1050; x += 150) graticule.appendChild(el('line', { x1: x, y1: 0, x2: x, y2: 600 }));

// Lamps. Major cities get a dot plus a soft glow; minor cities a small dot.
const majorGroup = document.querySelector('[data-major]');
const minorGroup = document.querySelector('[data-minor]');
CITIES.forEach((city) => {
  city.glow = el('circle', { cx: city.x, cy: city.y, r: 16, fill: 'url(#lampGlow)', opacity: 0 });
  city.lamp = el('circle', { cx: city.x, cy: city.y, r: 4.5, fill: '#ffcf87', opacity: 0.26 });
  majorGroup.appendChild(city.glow);
  majorGroup.appendChild(city.lamp);
  city.chip = document.querySelector(`[data-city="${city.id}"]`);
  city.dateEl = chipQuery(city.chip, '[data-date]');
  city.timeEl = chipQuery(city.chip, '[data-time]');
  city.passed = false;
});
function chipQuery(chip, hook) {
  return chip.querySelector(hook);
}
MINOR.forEach(([x, y]) => minorGroup.appendChild(el('circle', { cx: x, cy: y, r: 3, opacity: 0.26 })));

const termLine = document.querySelector('[data-term-line]');
const termGlow = document.querySelector('[data-term-glow]');
const nightEdge = document.querySelector('[data-night-edge]');
const nightSolid = document.querySelector('[data-night-solid]');
const lonEl = document.querySelector('[data-lon]');
const seanote = document.querySelector('[data-seanote]');
let noteShown = false;
const two = (v) => String(v).padStart(2, '0');

function draw(p) {
  const lineX = LINE_START_X + (LINE_END_X - LINE_START_X) * p;

  termLine.setAttribute('x1', lineX);
  termLine.setAttribute('x2', lineX);
  termGlow.setAttribute('x1', lineX);
  termGlow.setAttribute('x2', lineX);
  nightEdge.setAttribute('x', lineX);
  const solidX = lineX + NIGHT_EDGE;
  nightSolid.setAttribute('x', solidX);
  nightSolid.setAttribute('width', Math.max(0, 1210 - solidX));

  for (const city of CITIES) {
    const rel = city.x - lineX; // east of the line = already past midnight
    const lit = Math.max(0, Math.min(1, (rel - 18) / 72));
    city.lamp.setAttribute('opacity', (0.26 + 0.74 * lit).toFixed(3));
    city.glow.setAttribute('opacity', (lit * 0.9).toFixed(3));

    const hours = (((rel / 50) % 24) + 24) % 24;
    const hh = Math.floor(hours);
    const mm = Math.floor((hours - hh) * 60);
    city.timeEl.textContent = `${two(hh)}:${two(mm)}`;

    const passed = rel >= FLIP_AT;
    if (passed !== city.passed) {
      city.passed = passed;
      city.dateEl.textContent = passed ? 'DEC 13' : 'DEC 12';
      gsap.fromTo(city.dateEl, { rotationX: -85 }, { rotationX: 0, duration: 0.55, ease: 'power3.out', overwrite: true });
    }
  }

  const lon = Math.round(lineX * 0.3 - 180);
  lonEl.textContent = lon >= 0 ? `${lon}°E` : `${-lon}°W`;

  const wantNote = p > 0.87;
  if (wantNote !== noteShown) {
    noteShown = wantNote;
    gsap.to(seanote, { opacity: wantNote ? 1 : 0, duration: 0.7, overwrite: true });
  }
}

draw(0);

const clock = { p: 0 };
gsap.to(clock, {
  p: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => draw(clock.p),
});
