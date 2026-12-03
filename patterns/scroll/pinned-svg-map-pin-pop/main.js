/**
 * Pinned SVG map that gently zooms in while station pins pop in one by one along a traced route.
 *
 * Each pin lives inside a translated anchor group so scaling around (0, 0) springs straight up
 * from its map coordinate while the outer map group handles the slow camera zoom.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the map zoom and pin pops lag behind the scroll
const MAP_ZOOM = 1.2; // final scale factor of the pinned SVG map
const MAP_PAN = { x: -42, y: -14 }; // subtle camera drift during the zoom (in SVG units)
const PIN_STOPS = [0, 0.16, 0.34, 0.54, 0.72, 0.88]; // normalized scroll moments each pin pops in
const POP_DURATION = 0.11; // normalized duration of each pin's spring pop
// ---------------------------------------------------------------------------------------------

const mapCamera = document.querySelector('[data-map-camera]');
const route = document.querySelector('[data-route]');
const pins = [...document.querySelectorAll('[data-pin]')];
const pulses = [...document.querySelectorAll('[data-pulse]')];
const stations = [...document.querySelectorAll('[data-station]')];
const zoomReadout = document.querySelector('[data-zoom]');
const countReadout = document.querySelector('[data-count]');
const percentReadout = document.querySelector('[data-percent]');

const routeLength = route.getTotalLength();
route.setAttribute('stroke-dasharray', String(routeLength));
route.setAttribute('stroke-dashoffset', String(routeLength));

// Set starting states before building the scrubbed timeline so scroll 0 renders cleanly.
gsap.set(mapCamera, { scale: 1, x: 0, y: 0, svgOrigin: '690 390' });

pins.forEach((pin, index) => {
  const visible = index === 0;
  gsap.set(pin, {
    scale: visible ? 1 : 0,
    opacity: visible ? 1 : 0,
    transformOrigin: '0px 0px',
  });
  gsap.set(pulses[index], {
    scale: visible ? 1.5 : 0.4,
    opacity: visible ? 0.35 : 0,
    transformOrigin: '0px 0px',
  });
});

function updateLedger(progress) {
  const currentZoom = 1 + (MAP_ZOOM - 1) * progress;
  zoomReadout.textContent = `${currentZoom.toFixed(2)}×`;
  percentReadout.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;

  let activeCount = 1;
  PIN_STOPS.forEach((stop, index) => {
    if (index > 0 && progress >= stop + 0.02) activeCount = index + 1;
  });
  countReadout.textContent = `${activeCount} / ${pins.length}`;

  stations.forEach((item, index) => {
    item.classList.toggle('is-active', index < activeCount);
    item.classList.toggle('is-latest', index === activeCount - 1);
  });
}

updateLedger(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      updateLedger(self.progress);
    },
  },
});

// Gentle continuous zoom across the full 0-1 scroll range.
timeline.to(
  mapCamera,
  {
    scale: MAP_ZOOM,
    x: MAP_PAN.x,
    y: MAP_PAN.y,
    duration: 1,
    ease: 'none',
  },
  0
);

// Trace the active route path alongside the zooming map.
timeline.to(
  route,
  {
    attr: { 'stroke-dashoffset': 0 },
    duration: 0.94,
    ease: 'none',
  },
  0.02
);

// Pop pins 2..6 in sequentially with a lively overshoot and radiating ring pulse.
pins.forEach((pin, index) => {
  if (index === 0) return;
  const start = PIN_STOPS[index];
  timeline.to(
    pin,
    {
      scale: 1,
      opacity: 1,
      duration: POP_DURATION,
      ease: 'back.out(2.3)',
    },
    start
  );
  timeline.fromTo(
    pulses[index],
    { scale: 0.4, opacity: 0.9 },
    { scale: 2.1, opacity: 0.25, duration: POP_DURATION * 1.15, ease: 'power2.out' },
    start
  );
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
