/**
 * Gel scroller clunk relight.
 *
 * A motorized colour scroller hangs over the page and a hazy beam falls through whichever
 * gel is seated. Pressing the button jolts the housing, the gel strip clunks one frame over
 * with a hard mechanical ease, and the moment it seats the whole page relights in a single
 * hard shift — wash, beam and LED re-tinting together — while the new scene snaps in beneath
 * with a solenoid stagger. Each press rolls to the other frame and back again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLUNK = 0.3;   // seconds the gel strip takes to seat the next frame
const T_SLIDE = 0.3; // when the strip starts moving
const T_LIGHT = 0.66; // when the colour lands and the page relights
const T_COPY = 0.74; // when the new scene's copy snaps in
// ---------------------------------------------------------------------------------------------

const FRAMES = [
  {
    name: 'FRAME 01 · L201 FULL AMBER',
    wash: 'rgba(255, 166, 60, 0.13)',
    led: '#ffd27a',
    ledGlow: 'rgba(255, 210, 122, 0.8)',
    beam: 'linear-gradient(rgba(255, 177, 78, 0.5), rgba(255, 177, 78, 0.13) 55%, rgba(255, 177, 78, 0) 84%)',
  },
  {
    name: 'FRAME 02 · L126 MOONLIGHT',
    wash: 'rgba(108, 140, 255, 0.17)',
    led: '#9fb4ff',
    ledGlow: 'rgba(159, 180, 255, 0.8)',
    beam: 'linear-gradient(rgba(122, 150, 255, 0.48), rgba(122, 150, 255, 0.12) 55%, rgba(122, 150, 255, 0) 84%)',
  },
];

const rig = document.querySelector('[data-rig]');
const strip = document.querySelector('[data-strip]');
const beam = document.querySelector('[data-beam]');
const wash = document.querySelector('[data-wash]');
const flicker = document.querySelector('[data-flicker]');
const led = document.querySelector('[data-led]');
const nameEl = document.querySelector('[data-name]');
const views = [document.querySelector('[data-a]'), document.querySelector('[data-b]')];
const copies = [document.querySelectorAll('[data-acopy]'), document.querySelectorAll('[data-bcopy]')];

gsap.set(views[1], { autoAlpha: 0 });
gsap.set('[data-bcopy]', { autoAlpha: 0, y: 22 });

let at = 0; // which frame is seated

document.querySelector('.go').addEventListener('click', () => {
  const next = (at + 1) % 2;
  const light = FRAMES[next];
  const tl = gsap.timeline();
  tl.to(rig, { y: 4, duration: 0.07, ease: 'power2.out' }, 0)
    .to(rig, { y: 0, duration: 0.12, ease: 'bounce.out' }, 0.07)
    .to(strip, { xPercent: -50 * next, duration: CLUNK, ease: 'power4.inOut' }, T_SLIDE)
    .to(rig, { x: 3, duration: 0.045, yoyo: true, repeat: 1 }, T_SLIDE + CLUNK - 0.045)
    .to(copies[at], { y: -14, autoAlpha: 0, duration: 0.14, ease: 'power3.in' }, T_LIGHT - 0.12)
    .add('light', T_LIGHT)
    .set(views[at], { autoAlpha: 0 }, 'light')
    .set(views[next], { autoAlpha: 1 }, 'light')
    .set(beam, { background: light.beam }, 'light')
    .set(wash, { background: light.wash }, 'light')
    .set(led, { background: light.led, boxShadow: `0 0 10px ${light.ledGlow}` }, 'light')
    .add(() => {
      nameEl.textContent = light.name;
    }, 'light')
    .fromTo(flicker, { opacity: 0.2 }, { opacity: 0, duration: 0.16, ease: 'power1.out', immediateRender: false }, 'light')
    .fromTo(copies[next], { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.26, ease: 'back.out(1.9)', stagger: 0.06 }, T_COPY)
    .add(() => {
      at = next;
    });
});
