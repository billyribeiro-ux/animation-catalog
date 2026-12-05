/**
 * Shadow puppet hand grow. The screen is a lamp-lit amber wall. A blurred hand-silhouette
 * idles in the lower-left corner, swaying with the flicker of the lamp. On click it grows
 * across the lit screen toward the bulb until a dark veil completes the black-out; the
 * lamp pops, the veil lifts and the next view is revealed. The blur lives on the puppet
 * itself, so scaling up also softens the edge like a real shadow going out of focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GROW_TIME = 1.9;    // seconds for the puppet to reach the lamp
const GROW_SCALE = 2.9;   // final puppet scale at the blackout
const BLACKOUT = 0.45;    // seconds the veil takes to complete the coverage
const IDLE_SWAY = 4;      // degrees of idle sway while waiting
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

// The puppet box is anchored at the viewport origin, so these are absolute on-screen
// positions: idle in the lower-left corner of the lit wall, grown across the centre.
gsap.set(puppet, {
  x: vw() * 0.13,
  y: vh() * 0.98,
  scale: 0.5,
  rotation: -14,
  transformOrigin: '50% 86%',
});
gsap.set(viewb, { autoAlpha: 0 }); // revealed during the blackout

// Ambient: the lamp flickers and the waiting hand sways, so the page is alive pre-click.
const idleGlow = gsap.to(glow, { opacity: 0.7, duration: 1.1, yoyo: true, repeat: -1, ease: 'sine.inOut' });
const idlePuppet = gsap.to(puppet, { rotation: `-=${IDLE_SWAY}`, y: '-=8', duration: 1.3, yoyo: true, repeat: -1, ease: 'sine.inOut' });

let playing = false;
const tl = gsap.timeline({
  paused: true,
  onComplete: () => {
    playing = false;
    btn.textContent = 'Cast it again';
  },
});
tl
  .to(glow, { opacity: 1, duration: 0.3, ease: 'power1.out' }, 0)
  .to(puppet, {
    x: vw() * 0.4,
    y: vh() * 0.48,
    scale: GROW_SCALE,
    rotation: 3,
    duration: GROW_TIME,
    ease: 'power1.in',
  }, 0.15)
  .to(veil, { opacity: 1, duration: BLACKOUT, ease: 'power2.in' }, 0.15 + GROW_TIME - BLACKOUT)
  .set(puppet, { autoAlpha: 0 }, 0.15 + GROW_TIME + 0.05)
  .to(viewb, { autoAlpha: 1, duration: 0.05, ease: 'none' }, 0.15 + GROW_TIME + 0.07)
  .to(pop, { opacity: 0.9, duration: 0.08, ease: 'power1.in' }, 0.15 + GROW_TIME + 0.1)
  .to(pop, { opacity: 0, duration: 0.3, ease: 'power1.out' }, 0.15 + GROW_TIME + 0.2)
  .to(veil, { opacity: 0, duration: 0.16, ease: 'power2.out' }, 0.15 + GROW_TIME + 0.12)
  .from(vbEls, { y: 40, autoAlpha: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out' }, 0.15 + GROW_TIME + 0.3);

btn.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  idleGlow.kill();
  idlePuppet.kill();
  tl.play(0);
});
