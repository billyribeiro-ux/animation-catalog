/**
 * Pinned route map.
 *
 * A sticky stage holds an SVG chart of the Mediterranean. One scrubbed timeline draws the
 * route with DrawSVG while a plain object carries the same progress: on each tick the object
 * places a marker at getPointAtLength() along the path, rotates it into the heading, updates
 * the leg and distance readouts and the progress rail. City pins pop (dot grows, ring
 * expands) at the moment the drawn route reaches them, and a booking stamp lands at the end.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the map lags behind the scroll
const ROUTE_WINDOW = [0.06, 0.88]; // timeline span the route takes to draw
const STAMP_AT = 0.9; // timeline position where the stamp lands
const TOTAL_KM = 4940;
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.route-track');
const route = document.querySelector('[data-route]');
const marker = document.querySelector('[data-marker]');
const cities = gsap.utils.toArray('[data-city]');
const dots = cities.map((city) => city.querySelector('.dot'));
const rings = cities.map((city) => city.querySelector('.ring'));
const legEl = document.querySelector('[data-leg]');
const distEl = document.querySelector('[data-dist]');
const pctEl = document.querySelector('[data-pct]');
const fill = document.querySelector('[data-fill]');
const stamp = document.querySelector('[data-stamp]');

const CITY_NAMES = ['Lisbon', 'Barcelona', 'Rome', 'Athens', 'Beirut'];
const SEGMENTS = CITY_NAMES.length - 1;
const PATH_LENGTH = route.getTotalLength();

// Graticule: drawn here so the markup stays short.
const graticule = document.querySelector('[data-graticule]');
const svgNS = 'http://www.w3.org/2000/svg';
for (let x = 80; x < 1280; x += 80) {
  const line = document.createElementNS(svgNS, 'line');
  line.setAttribute('x1', x); line.setAttribute('x2', x);
  line.setAttribute('y1', 0); line.setAttribute('y2', 720);
  graticule.appendChild(line);
}
for (let y = 80; y < 720; y += 80) {
  const line = document.createElementNS(svgNS, 'line');
  line.setAttribute('x1', 0); line.setAttribute('x2', 1280);
  line.setAttribute('y1', y); line.setAttribute('y2', y);
  graticule.appendChild(line);
}

const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// Everything that reads the route's progress hangs off one scrubbed object.
const travel = { t: 0 };
function place(state) {
  const t = state.t;
  const here = route.getPointAtLength(PATH_LENGTH * t);
  const ahead = route.getPointAtLength(Math.min(PATH_LENGTH, PATH_LENGTH * t + 2));
  const angle = (Math.atan2(ahead.y - here.y, ahead.x - here.x) * 180) / Math.PI;
  marker.setAttribute('transform', `translate(${here.x} ${here.y}) rotate(${angle})`);
  const leg = Math.min(SEGMENTS - 1, Math.floor(t * SEGMENTS));
  legEl.textContent = `Leg ${leg + 1} / ${SEGMENTS} — ${CITY_NAMES[leg]} → ${CITY_NAMES[leg + 1]}`;
  distEl.textContent = `${fmt(TOTAL_KM * t)} km of ${fmt(TOTAL_KM)} km`;
  pctEl.textContent = `${Math.round(t * 100)}%`;
  gsap.set(fill, { scaleX: t });
}
place(travel);

gsap.set(cities, { opacity: 0.55 });
gsap.set(stamp, { autoAlpha: 0, rotate: -20, scale: 1.5 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

const [routeFrom, routeTo] = ROUTE_WINDOW;
const drawSpan = routeTo - routeFrom;

timeline
  .fromTo(route, { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', ease: 'none', duration: drawSpan }, routeFrom)
  .to(travel, { t: 1, ease: 'none', duration: drawSpan, onUpdate: () => place(travel) }, routeFrom);

// Each pin pops as the drawn line reaches it.
cities.forEach((city, i) => {
  const at = routeFrom + drawSpan * (i / SEGMENTS);
  timeline
    .to(city, { opacity: 1, duration: 0.06 }, at)
    .to(dots[i], { attr: { r: 5 }, duration: 0.08, ease: 'back.out(2.2)' }, at)
    .fromTo(rings[i], { attr: { r: 2 }, opacity: 0 }, { attr: { r: 11 }, opacity: 1, duration: 0.14, ease: 'power2.out' }, at);
});

timeline.to(stamp, { autoAlpha: 1, rotate: -8, scale: 1, duration: 0.1, ease: 'back.out(1.7)' }, STAMP_AT);
