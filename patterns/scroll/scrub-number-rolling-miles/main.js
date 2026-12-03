/**
 * Scrubbed rolling miles odometer.
 *
 * A five-drum mechanical distance readout rolls continuously with scroll progress from 0,000.0
 * to 2,650.4 miles along a route elevation profile. Each digit column holds digits 0–9 plus a
 * wraparound 0, using mechanical carry curves so higher-order drums turn smoothly as lower drums
 * cross from 9 to 0.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the odometer lags behind scroll
const TOTAL_MILES = 2650.4; // total route length in miles
const CARRY_WINDOW = 0.25; // fraction of the final unit over which higher digits roll over
// ---------------------------------------------------------------------------------------------

const WAYPOINTS = [
  { at: 0, pill: 'STAGE 01 / 05', stage: 'Southern Terminus Departure', landmark: 'Campo Border Monument', elev: '2,915 FT', coord: '32.59° N · 116.47° W' },
  { at: 0.25, pill: 'STAGE 02 / 05', stage: 'Mojave High Desert Crossing', landmark: 'Tehachapi Pass Wind Ridge', elev: '5,640 FT', coord: '35.10° N · 118.29° W' },
  { at: 0.5, pill: 'STAGE 03 / 05', stage: 'High Sierra Alpine Crest', landmark: 'Forester Pass Summit', elev: '13,153 FT', coord: '36.69° N · 118.37° W' },
  { at: 0.75, pill: 'STAGE 04 / 05', stage: 'Cascade Volcanic Rim', landmark: 'Crater Lake Rim Trail', elev: '7,080 FT', coord: '42.94° N · 122.11° W' },
  { at: 0.96, pill: 'STAGE 05 / 05', stage: 'Northern Terminus Arrival', landmark: 'Manning Park Monument', elev: '4,180 FT', coord: '49.00° N · 120.80° W' },
];

const reels = {
  thousands: document.querySelector('[data-digit="thousands"]'),
  hundreds: document.querySelector('[data-digit="hundreds"]'),
  tens: document.querySelector('[data-digit="tens"]'),
  ones: document.querySelector('[data-digit="ones"]'),
  tenths: document.querySelector('[data-digit="tenths"]'),
};

// Populate each reel with 0..9 plus a wraparound 0 (11 cells total) for seamless carry motion.
Object.values(reels).forEach((reel) => {
  for (let d = 0; d <= 10; d++) {
    const cell = document.createElement('span');
    cell.textContent = String(d % 10);
    reel.appendChild(cell);
  }
});

const routePath = document.querySelector('[data-route-path]');
const marker = document.querySelector('[data-marker]');
const stopLabels = [...document.querySelectorAll('[data-stop]')];
const stagePill = document.querySelector('[data-stage-pill]');
const stageName = document.querySelector('[data-stage-name]');
const landmarkEl = document.querySelector('[data-landmark]');
const elevEl = document.querySelector('[data-elev]');
const coordEl = document.querySelector('[data-coord]');
const pctEl = document.querySelector('[data-pct]');

const pathLength = routePath.getTotalLength();
routePath.style.strokeDasharray = `${pathLength}`;
routePath.style.strokeDashoffset = `${pathLength}`;

// Mechanical odometer carry: holds steady until the lower place enters the final carry window.
function drumPosition(value, place) {
  const scaled = value / place;
  const whole = Math.floor(scaled);
  const frac = scaled - whole;
  const digit = whole % 10;
  if (place === 0.1) return digit + frac;
  const threshold = 1 - CARRY_WINDOW;
  const carry = frac > threshold ? (frac - threshold) / CARRY_WINDOW : 0;
  return digit + carry * carry * (3 - 2 * carry);
}

function positionReel(reel, pos) {
  // 11 cells in each reel, so shifting by 1 cell equals 100 / 11 percent of the reel height.
  const yPct = -(pos * (100 / 11));
  reel.style.transform = `translate3d(0, ${yPct.toFixed(4)}%, 0)`;
}

const state = { progress: 0 };

function render(progress) {
  const miles = progress * TOTAL_MILES;
  positionReel(reels.thousands, drumPosition(miles, 1000));
  positionReel(reels.hundreds, drumPosition(miles, 100));
  positionReel(reels.tens, drumPosition(miles, 10));
  positionReel(reels.ones, drumPosition(miles, 1));
  positionReel(reels.tenths, drumPosition(miles, 0.1));

  // Sync SVG route stroke and marker position.
  const drawn = progress * pathLength;
  routePath.style.strokeDashoffset = `${(pathLength - drawn).toFixed(2)}`;
  const pt = routePath.getPointAtLength(drawn);
  marker.setAttribute('cx', pt.x.toFixed(1));
  marker.setAttribute('cy', pt.y.toFixed(1));

  pctEl.textContent = `${(progress * 100).toFixed(1)}%`;

  let activeIdx = 0;
  for (let i = 0; i < WAYPOINTS.length; i++) {
    if (progress >= WAYPOINTS[i].at - 0.01) activeIdx = i;
  }
  const wp = WAYPOINTS[activeIdx];
  stagePill.textContent = wp.pill;
  stageName.textContent = wp.stage;
  landmarkEl.textContent = wp.landmark;
  elevEl.textContent = wp.elev;
  coordEl.textContent = wp.coord;

  stopLabels.forEach((el, i) => {
    el.classList.toggle('is-current', i === activeIdx);
    el.classList.toggle('is-passed', i < activeIdx);
  });
}

render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    render(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
