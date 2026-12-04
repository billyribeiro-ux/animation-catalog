/**
 * Foreground bokeh orbs: soft translucent discs live on a fixed layer above the
 * article and travel much farther than the page scrolls, so they overtake the copy
 * and read as out-of-focus foreground. One scrubbed timeline moves every orb.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the orbs lag behind the scroll
const TRAVEL_VH = 190; // base distance an orb crosses over the full scroll, in vh
const BLUR = 26; // px of blur; higher reads as closer to the glass
const ORBS = [
  // left, top, size(px), speed, horizontal drift, tint
  { left: '6vw', top: '-12vh', size: 470, speed: 1.45, drift: '5vw', tint: 'warm' },
  { left: '58vw', top: '-28vh', size: 560, speed: 1.7, drift: '-7vw', tint: 'rose' },
  { left: '74vw', top: '4vh', size: 340, speed: 1.15, drift: '-4vw', tint: 'gold' },
  { left: '-8vw', top: '10vh', size: 420, speed: 1.55, drift: '8vw', tint: 'gold' },
  { left: '30vw', top: '-45vh', size: 380, speed: 1.3, drift: '3vw', tint: 'teal' },
  { left: '46vw', top: '16vh', size: 300, speed: 1.0, drift: '-5vw', tint: 'warm' },
  { left: '12vw', top: '-60vh', size: 520, speed: 1.8, drift: '6vw', tint: 'rose' },
];
// ---------------------------------------------------------------------------------------------

const layer = document.querySelector('[data-orbs]');

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '.essay',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

ORBS.forEach((orb) => {
  const el = document.createElement('div');
  el.className = `orb ${orb.tint}`;
  el.style.left = orb.left;
  el.style.top = orb.top;
  el.style.width = `${orb.size}px`;
  el.style.height = `${orb.size}px`;
  el.style.filter = `blur(${BLUR}px)`;
  layer.appendChild(el);

  timeline.fromTo(
    el,
    { y: '0vh', x: '0vw' },
    { y: `${TRAVEL_VH * orb.speed}vh`, x: orb.drift, ease: 'none', duration: 1 },
    0,
  );
});

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
});
