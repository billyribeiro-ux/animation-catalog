/**
 * Wax-seal envelope transition. The seal cracks into two halves with flying shards, the
 * flap unfolds away from the viewer on a perspective rotateX, the letter slides out of the
 * pocket and unfolds downward past its crease lines, then expands to become the next page
 * while the envelope sinks away. Reseal replays the whole thing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLAP_ANGLE = -168; // degrees the flap unfolds away from the viewer
const LETTER_TRAVEL = -152; // px the letter rides above the pocket
const OPEN_HEIGHT = 430; // px height of the fully unfolded letter
const FOLD_HEIGHT = 258; // px height of the folded letter
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const flap = document.querySelector('[data-flap]');
const letter = document.querySelector('[data-letter]');
const creases = gsap.utils.toArray('.crease');
const halves = gsap.utils.toArray('.seal .half');
const shards = gsap.utils.toArray('.seal i');
const seal = document.querySelector('[data-seal]');
const deskCopy = document.querySelector('[data-copy]');
const resealBtn = document.querySelector('[data-reseal]');

let tl = null;

gsap.set(flap, { transformOrigin: '50% 0%' });
gsap.set(letter, { y: 150 });

function openOut() {
  const r = letter.getBoundingClientRect();
  const s = Math.min((window.innerWidth * 0.5) / 360, (window.innerHeight * 0.8) / OPEN_HEIGHT);
  const dx = window.innerWidth / 2 - (r.x + r.width / 2);
  const dy = window.innerHeight / 2 - (r.y + r.height / 2);
  gsap.to(letter, {
    x: gsap.getProperty(letter, 'x') + dx,
    y: gsap.getProperty(letter, 'y') + dy,
    scale: s,
    duration: 0.8,
    ease: 'power3.inOut',
  });
  gsap.to(['.env-front', '.env-back', '.flap'], { y: 260, autoAlpha: 0, scale: 0.94, duration: 0.7, ease: 'power2.in' }, 0.05);
  gsap.to(deskCopy, { autoAlpha: 0.35, duration: 0.5, ease: 'power1.inOut' }, 0.1);
}

function reset() {
  if (tl) tl.kill();
  gsap.set(flap, { rotationX: 0, y: 0, scale: 1, autoAlpha: 1, zIndex: 5 });
  gsap.set('.env-front, .env-back', { y: 0, scale: 1, autoAlpha: 1 });
  gsap.set(halves, { x: 0, y: 0, rotation: 0, autoAlpha: 1 });
  gsap.set(shards, { x: 0, y: 0, autoAlpha: 1 });
  gsap.set(letter, { x: 0, y: 150, scale: 1, height: FOLD_HEIGHT });
  gsap.set(creases, { autoAlpha: 1 });
  gsap.set(deskCopy, { autoAlpha: 1 });
  gsap.set(scene, { x: 0 });
}

function play() {
  reset();
  tl = gsap.timeline();
  tl.to(halves[0], { x: -10, y: -5, rotation: -8, duration: 0.4, ease: 'power2.out' }, 0)
    .to(halves[1], { x: 11, y: 6, rotation: 7, duration: 0.4, ease: 'power2.out' }, 0)
    .to(
      shards,
      {
        x: () => gsap.utils.random(-95, 95),
        y: () => gsap.utils.random(45, 115),
        autoAlpha: 0,
        duration: 0.62,
        ease: 'power1.in',
        stagger: 0.02,
      },
      0.05
    )
    .fromTo(scene, { x: 0 }, { x: 4, duration: 0.07, yoyo: true, repeat: 5, ease: 'none' }, 0)
    .to(flap, { rotationX: FLAP_ANGLE, duration: 0.95, ease: 'power2.inOut' }, 0.45)
    .add(() => gsap.set(flap, { zIndex: 1 }), 1.15)
    .to(halves, { y: 160, autoAlpha: 0, duration: 0.5, ease: 'power1.in' }, 0.55)
    .to(letter, { y: LETTER_TRAVEL, duration: 0.95, ease: 'power2.out' }, 1.05)
    .to(letter, { height: OPEN_HEIGHT, duration: 0.55, ease: 'power2.inOut' }, 1.8)
    .to(creases, { autoAlpha: 0, duration: 0.3, ease: 'none' }, 1.85)
    .add(openOut, 2.2);
}

seal.addEventListener('click', play);
resealBtn.addEventListener('click', play);
reset();
