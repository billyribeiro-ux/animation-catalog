/**
 * Pinned atlas voyage. An old chart carries a planned route (faint dots) and the sailed
 * route (accent line). Scroll scrubs DrawSVG along the sailed route; a ship marker rides the
 * path by getPointAtLength, waypoints pulse as the line reaches them, the ship's log ticks
 * ports off, and a league counter runs. The pulse is a looping animation, so the page never
 * fully settles — the pattern.json captures as soon as the scroll lands.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const FRACS = [0.05, 0.3, 0.56, 0.8, 1]; // share of the route at which each port is reached
const LEAGUES = 318; // total length of the circuit, in pretend leagues
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const route = document.querySelector('[data-route]');
const ship = document.querySelector('[data-ship]');
const portsG = document.querySelector('[data-ports]');
const logItems = [...document.querySelectorAll('[data-log]')];
const count = document.querySelector('[data-count]');
const league = document.querySelector('[data-league]');
const fill = document.querySelector('[data-fill]');

const PORTS = ['Cádiz', 'São Vicente', 'Batavia', 'Nagasaki', 'Cádiz — home'];
const NUMS = ['I', 'II', 'III', 'IV', 'V'];
const L = route.getTotalLength();

function make(tag, attrs, parent) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent.appendChild(el);
  return el;
}

// Waypoints sit exactly on the route, placed by length fraction.
const portEls = PORTS.map((name, i) => {
  const q = route.getPointAtLength(FRACS[i] * L);
  const g = make('g', { class: 'port', transform: `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})` }, portsG);
  make('circle', { class: 'pulse', r: 11 }, g);
  make('circle', { class: 'core', r: 5.5 }, g);
  const num = make('text', { class: 'pnum', x: 0, y: -30, 'text-anchor': 'middle' }, g);
  num.textContent = NUMS[i];
  const label = make('text', { class: 'pname', x: 0, y: -14, 'text-anchor': 'middle' }, g);
  label.textContent = name;
  return g;
});

function render(p) {
  const at = p * L;
  const q0 = route.getPointAtLength(Math.min(at, L));
  const q1 = route.getPointAtLength(Math.min(at + 4, L));
  const deg = (Math.atan2(q1.y - q0.y, q1.x - q0.x) * 180) / Math.PI;
  ship.setAttribute('transform', `translate(${q0.x.toFixed(1)} ${q0.y.toFixed(1)}) rotate(${deg.toFixed(1)})`);
  let done = 0;
  portEls.forEach((el, i) => {
    const on = p >= FRACS[i] - 1e-4;
    el.classList.toggle('on', on);
    logItems[i].classList.toggle('done', on);
    if (on) done += 1;
  });
  count.textContent = String(done);
  league.textContent = String(Math.round(p * LEAGUES)).padStart(4, '0');
  fill.style.transform = `scaleX(${p.toFixed(4)})`;
}

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});

// The sailed route draws itself along the dotted plan as the scroll advances.
tl.fromTo(
  route,
  { drawSVG: '0%' },
  {
    drawSVG: '100%',
    ease: 'none',
    duration: 1,
    onUpdate() {
      render(this.progress());
    },
  },
  0,
);

render(0);
