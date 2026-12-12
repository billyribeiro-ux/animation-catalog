/**
 * Cyc bounce wash. A floor glow gathers on the muslin, then a flood of bounce light climbs
 * the page from the floor up while the outgoing page dims but keeps its copy readable; at
 * full flood the scenes swap, and the flood drains back toward the floor as the incoming
 * page sharpens from a blown-out, desaturated state into full colour.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WASH_PEAK = 1; // opacity the bounce bands (floor glow) reach at full flood
const WASH_REST = 0.22; // glow left in the cyc once the new page has settled
const DIM = 0.6; // brightness the outgoing page dims to while the flood climbs
const RISE_MID = 55; // flood height (vh) mid-climb — where the first captured frame lands
const FLOOD_TOP = 135; // flood height (vh) that fully covers the wall before the swap
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-a]');
const viewB = document.querySelector('[data-b]');
const flood = document.querySelector('.flood');
const bands = gsap.utils.toArray('.band');
const B_FROM = 'saturate(0.12) brightness(1.35) blur(6px)';
const B_TO = 'saturate(1) brightness(1) blur(0px)';
const DRIFT_A = -window.innerHeight * 0.03;
const DRIFT_B = window.innerHeight * 0.05;

function stage() {
  gsap.set(viewA, { autoAlpha: 1, y: 0, filter: 'brightness(1)' });
  gsap.set(viewB, { autoAlpha: 0, y: DRIFT_B, filter: B_FROM });
  gsap.set(flood, { opacity: 0, '--r': -45 });
  bands.forEach((band) => gsap.set(band, { opacity: 0 }));
}
stage();

let breath = null;
const tl = gsap.timeline({ paused: true });

// the bounce comes up at the floor first: the wash begins on the muslin (~0.4 s)
tl.to(bands, { opacity: WASH_PEAK * 0.9, duration: 0.55, stagger: 0.08, ease: 'power2.out' }, 0.02);
// the outgoing page dims and drifts as the light rises — labels stay readable
tl.fromTo(
  viewA,
  { y: 0, filter: 'brightness(1)' },
  { y: DRIFT_A, filter: `brightness(${DIM})`, duration: 0.9, ease: 'power1.inOut' },
  0.2
);
// the flood climbs from the floor: steady rise to mid-wall, then a surge that breaks over the top
tl.to(flood, { opacity: 1, duration: 0.12, ease: 'none' }, 0.4);
tl.fromTo(flood, { '--r': 4 }, { '--r': RISE_MID, duration: 0.8, ease: 'power1.in' }, 0.45);
tl.to(flood, { '--r': FLOOD_TOP, duration: 0.32, ease: 'power1.in' }, 1.38);
// under full flood, the outgoing page gives way to the incoming one
tl.set(viewA, { autoAlpha: 0 }, 1.62);
tl.set(viewB, { autoAlpha: 1 }, 1.62);
// the flood drains back toward the floor while the new page sharpens into colour
tl.fromTo(
  viewB,
  { y: DRIFT_B, filter: B_FROM },
  { y: 0, filter: B_TO, duration: 0.35, ease: 'power2.out' },
  1.68
);
tl.to(flood, { '--r': -45, duration: 0.37, ease: 'power2.inOut' }, 1.68);
tl.to(bands, { opacity: WASH_REST, duration: 0.4, ease: 'power1.inOut' }, 1.9);
tl.set(flood, { opacity: 0 }, 2.06);

tl.eventCallback('onComplete', () => {
  breath = gsap.to(bands, { opacity: '+=0.05', duration: 1.8, yoyo: true, repeat: -1, ease: 'sine.inOut' });
});

document.querySelector('[data-go]').addEventListener('click', () => {
  if (tl.isActive()) return;
  if (breath) breath.kill();
  tl.play(0);
});
document.querySelector('[data-back]').addEventListener('click', () => {
  if (breath) breath.kill();
  tl.pause(0);
  stage();
});
