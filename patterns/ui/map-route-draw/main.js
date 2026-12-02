/**
 * Map route draw: clicking "Plot Route" draws a bright course line over its dashed guide with
 * DrawSVGPlugin while a vessel marker travels the same path via MotionPathPlugin, waypoints
 * pop as they are passed, and a distance readout counts up to the destination.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';

gsap.registerPlugin(DrawSVGPlugin, MotionPathPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_DURATION = 1.8; // seconds the route line takes to draw port to destination
const PULSE_DURATION = 0.9; // seconds for a port ping ring to expand and fade
const VESSEL_BOB = 1.4; // seconds per gentle bob once the vessel is anchored at Sel Maris
const WAYPOINT_AT = [0.42, 0.72]; // fractions of the draw when each waypoint pops
// ---------------------------------------------------------------------------------------------

const route = document.querySelector('[data-route]');
const waypoints = gsap.utils.toArray('[data-waypoint]');
const pulses = gsap.utils.toArray('[data-pulse]');
const vessel = document.querySelector('[data-vessel]');
const distanceLabel = document.querySelector('[data-distance]');
const statusLabel = document.querySelector('[data-status]');
const button = document.querySelector('[data-plot]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const TOTAL_DISTANCE = 128.4; // nautical miles shown by the readout
const counter = { value: 0 };

gsap.set(route, { drawSVG: '0% 0%' });
gsap.set(waypoints, { scale: 0, opacity: 0, transformOrigin: '50% 50%' });
gsap.set(pulses, { transformOrigin: '50% 50%' });
gsap.set(vessel, { opacity: 0 });

let plotted = false;
let bobTween = null;

function playPulses() {
  pulses.forEach((pulse) => {
    gsap.fromTo(
      pulse,
      { scale: 0.4, opacity: 0.85, transformOrigin: '50% 50%' },
      { scale: 2.6, opacity: 0, duration: PULSE_DURATION, ease: 'power2.out' },
    );
  });
}

function plot() {
  if (bobTween) {
    bobTween.kill();
    bobTween = null;
  }
  gsap.set(vessel, { opacity: 0 });
  counter.value = 0;
  distanceLabel.textContent = '0.0';
  statusLabel.textContent = 'PLOTTING…';

  const tl = gsap.timeline({
    onComplete() {
      statusLabel.textContent = 'DOCKED · SEL MARIS';
      bobTween = gsap.to(vessel, {
        y: -4,
        duration: VESSEL_BOB / 2,
        yoyo: true,
        repeat: -1,
        ease: 'sine.inOut',
      });
    },
  });

  tl.call(playPulses, null, 0);
  tl.to(route, { drawSVG: '0% 100%', duration: DRAW_DURATION, ease: 'power1.inOut' }, 0);

  // Vessel rides the freshly drawn course.
  tl.fromTo(
    vessel,
    { opacity: 0 },
    { opacity: 1, duration: 0.25, ease: 'power1.out' },
    0,
  );
  tl.to(
    vessel,
    {
      motionPath: {
        path: route,
        align: route,
        alignOrigin: [0.5, 0.5],
        autoRotate: 90,
      },
      duration: DRAW_DURATION,
      ease: 'power1.inOut',
    },
    0,
  );

  tl.to(
    counter,
    {
      value: TOTAL_DISTANCE,
      duration: DRAW_DURATION,
      ease: 'power1.inOut',
      onUpdate: () => {
        distanceLabel.textContent = counter.value.toFixed(1);
      },
    },
    0,
  );

  WAYPOINT_AT.forEach((fraction, index) => {
    tl.to(
      waypoints[index],
      { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2.4)' },
      fraction * DRAW_DURATION,
    );
  });

  tl.call(playPulses, null, DRAW_DURATION - 0.05);
  return tl;
}

if (reduced) {
  gsap.set(route, { drawSVG: '0% 100%' });
  gsap.set(waypoints, { scale: 1, opacity: 1 });
  gsap.set(vessel, { opacity: 1, motionPath: { path: route, align: route, alignOrigin: [0.5, 0.5] } });
  distanceLabel.textContent = TOTAL_DISTANCE.toFixed(1);
  statusLabel.textContent = 'DOCKED · SEL MARIS';
} else {
  button.addEventListener('click', () => {
    plot();
    plotted = true;
    button.textContent = 'Replot Course';
  });
}
