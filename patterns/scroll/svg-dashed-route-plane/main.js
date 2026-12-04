/**
 * Dashed route plane. A paper-plane icon flies along a curved dashed SVG route as you scroll:
 * a pinned, scrubbed trigger maps scroll progress to distance along the path, the plane is
 * translated to that point and banked to the path tangent, a solid trail paints the route
 * already flown, and each waypoint lights up as the plane passes it. All motion happens in
 * the SVG's own coordinate system, so it scales with the chart.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7;    // seconds the plane lags behind the scroll
const PIN_VH = 2.6;   // pinned scroll distance, in viewport heights
const NM = 46.2;      // total route length, for the readout
const STOPS = [       // waypoints as a fraction of path length, with label placement
  { f: 0.02, name: 'Sørvágur', anchor: 'start', dx: 16, dy: -16 },
  { f: 0.34, name: 'Vestmanna', anchor: 'start', dx: 18, dy: 6 },
  { f: 0.62, name: 'Kirkjubøur', anchor: 'start', dx: 18, dy: -14 },
  { f: 0.97, name: 'Tórshavn', anchor: 'end', dx: -18, dy: -16 },
];
// -----------------------------------------------------------------------------------------------

const route = document.querySelector('[data-route]');
const trail = document.querySelector('[data-trail]');
const plane = document.querySelector('[data-plane]');
const wps = [...document.querySelectorAll('.wp')];
const legEl = document.querySelector('[data-leg]');
const pctEl = document.querySelector('[data-pct]');

const length = route.getTotalLength();

// The trail starts fully hidden; it is revealed behind the plane by shortening its dash.
gsap.set(trail, { strokeDasharray: length, strokeDashoffset: length });

wps.forEach((group, i) => {
  const stop = STOPS[i];
  const pt = route.getPointAtLength(stop.f * length);
  const dot = group.querySelector('.dot');
  const ring = group.querySelector('.ring');
  const text = group.querySelector('text');
  dot.setAttribute('cx', pt.x);
  dot.setAttribute('cy', pt.y);
  ring.setAttribute('cx', pt.x);
  ring.setAttribute('cy', pt.y);
  text.setAttribute('x', pt.x + stop.dx);
  text.setAttribute('y', pt.y + stop.dy);
  text.setAttribute('text-anchor', stop.anchor);
  text.textContent = stop.name;
});

function apply(self) {
  const p = self.progress;

  gsap.set(trail, { strokeDashoffset: length * (1 - p) });

  const at = p * length;
  const pt = route.getPointAtLength(at);
  const ahead = route.getPointAtLength(Math.min(length, at + 3));
  const angle = (Math.atan2(ahead.y - pt.y, ahead.x - pt.x) * 180) / Math.PI;
  gsap.set(plane, { x: pt.x, y: pt.y, rotation: angle });

  let passed = 0;
  wps.forEach((group, i) => {
    const on = p >= STOPS[i].f - 0.005;
    group.classList.toggle('on', on);
    if (on) passed = i + 1;
  });
  legEl.textContent = `LEG ${String(Math.min(passed + 1, STOPS.length)).padStart(2, '0')} / ${String(STOPS.length).padStart(2, '0')}`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}% · ${(NM * p).toFixed(1)} NM`;
}

const state = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-stage]',
    start: 'top top',
    end: `+=${Math.round(PIN_VH * 100)}%`,
    pin: true,
    scrub: SCRUB,
    onUpdate: apply,
  },
});
timeline.to(state, { p: 1, duration: 1, ease: 'none' }, 0);

apply({ progress: 0 });
