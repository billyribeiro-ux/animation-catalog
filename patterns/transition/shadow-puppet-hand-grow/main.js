/**
 * Shadow puppet hand grow. A blurred hand-silhouette enters small from the bottom-left
 * corner and grows across the lit screen, accelerating as it nears the lamp, until a
 * dark veil completes the black-out. The lamp then pops: a warm flash, the veil lifts and
 * the next view blooms through. The blur lives on the puppet itself, so scaling up also
 * softens the edge like a real shadow going out of focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GROW_TIME = 1.45;   // seconds for the puppet to reach full size
const GROW_SCALE = 2.6;   // final puppet scale
const BLACKOUT = 0.4;     // seconds the veil takes to complete the coverage
// ---------------------------------------------------------------------------------------------

const glow = document.querySelector('[data-glow]');
const viewb = document.querySelector('[data-viewb]');
const puppet = document.querySelector('[data-puppet]');
const veil = document.querySelector('[data-veil]');
const pop = document.querySelector('[data-pop]');
const vbEls = [...document.querySelectorAll('[data-vb]')];
const btn = document.querySelector('[data-cast]');

const vw = () => window.innerWidth;
const vh = () => window.innerHeight;

gsap.set(puppet, {
  x: -vw() * 0.3,
  y: vh() * 0.24,
  scale: 0.22,
  rotation: -14,
  transformOrigin: '50% 86%',
});
gsap.set(viewb, { autoAlpha: 0 }); // revealed during the blackout

let playing = false;
const tl = gsap.timeline({
  paused: true,
  onComplete: () => {
    playing = false;
    btn.textContent = 'Cast it again';
  },
});
tl
  .to(glow, { opacity: 0.55, duration: 0.12, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0)
  .to(puppet, {
    x: -vw() * 0.05,
    y: -vh() * 0.04,
    scale: GROW_SCALE,
    rotation: 3,
    duration: GROW_TIME,
    ease: 'power2.in',
  }, 0.1)
  .to(veil, { opacity: 1, duration: BLACKOUT, ease: 'power2.in' }, GROW_TIME + 0.1 - BLACKOUT)
  .set(puppet, { autoAlpha: 0 }, 1.54)
  .to(pop, { opacity: 0.9, duration: 0.08, ease: 'power1.in' }, 1.56)
  .to(pop, { opacity: 0, duration: 0.3, ease: 'power1.out' }, 1.66)
  .to(viewb, { autoAlpha: 1, duration: 0.05, ease: 'none' }, 1.56)
  .to(veil, { opacity: 0, duration: 0.14, ease: 'power2.out' }, 1.6)
  .fromTo(viewb,
    { filter: 'brightness(2.3)' },
    { filter: 'brightness(1)', duration: 0.6, ease: 'power1.out', immediateRender: false },
    1.62)
  .from(vbEls, { y: 40, autoAlpha: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out' }, 1.75);

btn.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  tl.play(0);
});
