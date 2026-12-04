/**
 * Bottom bar notch morph. The tab bar is a light SVG shape whose top edge carries a curved
 * cut-out. The cut-out's centre x lives on a proxy object that GSAP tweens between tab
 * positions; every update re-samples the edge and rewrites the path, and a progress value
 * widens the notch mid-travel so it reads as elastic rather than sliding. The newly active
 * icon lifts up into the notch and takes the accent colour.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SCREEN_W = 310; // width of the phone screen, matches the svg viewBox
const BAR_TOP = 20; // y of the bar's straight top edge inside the svg
const BUMP_H = 20; // how far the notch rises above the bar edge
const BUMP_W = 84; // notch width at rest
const SQUASH = 34; // extra notch width at mid-travel
const DURATION = 1.5; // seconds for the notch to travel between tabs
const EASE = 'power3.inOut';
const LIFT = 15; // px the active icon rises into the notch
// ---------------------------------------------------------------------------------------------

const path = document.querySelector('[data-notch]');
const items = [...document.querySelectorAll('.nav-item')];
const SLOT_W = SCREEN_W / items.length;

// Proxy the notch drives: centre x plus travel progress p (0..1) used for the width squash.
const notch = { x: slotCentre(0), p: 1 };

function slotCentre(index) {
  return (index + 0.5) * SLOT_W;
}

function drawNotch() {
  const half = (BUMP_W + Math.sin(Math.min(1, Math.max(0, notch.p)) * Math.PI) * SQUASH) / 2;
  let d = `M 0 ${BAR_TOP}`;
  const step = 3;
  for (let x = step; x < SCREEN_W; x += step) {
    const u = (x - notch.x) / half;
    const t = Math.min(1, Math.abs(u));
    const lift = t >= 1 ? 0 : BUMP_H * (0.5 + 0.5 * Math.cos(Math.PI * u));
    d += ` L ${x} ${BAR_TOP - lift}`;
  }
  d += ` L ${SCREEN_W} ${BAR_TOP} L ${SCREEN_W} 84 L 0 84 Z`;
  path.setAttribute('d', d);
}

let active = items[0];

function select(item) {
  if (item === active) return;
  const previous = active;
  active = item;
  const index = items.indexOf(item);

  gsap.to(notch, {
    x: slotCentre(index),
    p: 1,
    duration: DURATION,
    ease: EASE,
    overwrite: 'auto',
    onUpdate: drawNotch,
  });

  gsap.to(previous.querySelector('.nicon'), { y: 0, scale: 1, duration: 0.8, ease: 'power3.inOut', overwrite: 'auto' });
  gsap.to(item.querySelector('.nicon'), { y: -LIFT, scale: 1.14, duration: 1.1, ease: 'back.out(1.8)', overwrite: 'auto' });
  previous.classList.remove('active');
  item.classList.add('active');
}

drawNotch();
items.forEach((item) => {
  if (item === active) gsap.set(item.querySelector('.nicon'), { y: -LIFT, scale: 1.14 });
  item.addEventListener('click', () => select(item));
});
