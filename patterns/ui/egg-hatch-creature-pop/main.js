/**
 * Reward egg hatch. A press wobbles the egg with growing urgency, a crack zigzags around
 * the shell while ember light leaks through, then the cap and shards fly apart and the
 * creature springs up with elastic overshoot, blinks, and bobs over its broken shell.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const WOBBLE_AT = 0.15; // seconds when the wobble begins
const CRACK_AT = 0.4; // seconds when the crack starts zigzagging
const CRACK_TIME = 1.0; // seconds for the crack to run the shell
const SPLIT_AT = 1.32; // seconds when the caps fly apart
const CREATURE_AT = 1.5; // seconds when the creature starts springing out
const CREATURE_TIME = 0.6; // seconds of the elastic spring
const NAME_AT = 1.95; // seconds when the companion plate reveals the name
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-egg-wrap]');
const egg = document.querySelector('[data-egg]');
const cap = document.querySelector('[data-cap]');
const cup = document.querySelector('[data-cup]');
const crack = document.querySelector('[data-crack]');
const chip = document.querySelector('[data-chip]');
const leak = document.querySelector('[data-leak]');
const innerGlow = document.querySelector('[data-inner-glow]');
const creature = document.querySelector('[data-creature]');
const bob = document.querySelector('[data-bob]');
const nameEl = document.querySelector('[data-name]');
const shards = [...document.querySelectorAll('[data-shards] polygon')];
const embers = [...document.querySelectorAll('[data-embers] circle')];
const lids = [...document.querySelectorAll('.lid')];

// Idle: the egg breathes on its nest.
gsap.set(creature, { scale: 0, svgOrigin: '190 330' });
gsap.set(lids, { scaleY: 0, transformOrigin: '50% 0%' });
gsap.to(egg, { scale: 1.015, svgOrigin: '190 445', duration: 1.9, yoyo: true, repeat: -1, ease: 'sine.inOut' });

// Blinking and bobbing loops, parked until the hatch brings them into play.
gsap.timeline({ repeat: -1, repeatDelay: 1.6, delay: 2.3 }).to(lids, {
  scaleY: 1,
  duration: 0.09,
  yoyo: true,
  repeat: 1,
  stagger: 0.03,
  ease: 'power1.inOut',
});
const bobTl = gsap.timeline({ paused: true, repeat: -1, yoyo: true });
bobTl.to(bob, { y: 6, duration: 1.4, ease: 'sine.inOut' });
const emberTl = gsap.timeline({ paused: true, repeat: -1 });
embers.forEach((el, i) => {
  emberTl.fromTo(el, { y: 0, opacity: 0.9 }, { y: -90, opacity: 0, duration: 1.1 + (i % 3) * 0.2, ease: 'sine.out' }, i * 0.18);
});

const tl = gsap.timeline({ paused: true });
tl.to(egg, { keyframes: { rotation: [2.5, -4, 5.5, -7, 4, -9, 0] }, duration: 1.2, ease: 'sine.inOut', svgOrigin: '190 445' }, WOBBLE_AT)
  .fromTo(crack, { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', duration: CRACK_TIME, ease: 'power1.in' }, CRACK_AT)
  .fromTo(leak, { opacity: 0 }, { opacity: 0.95, duration: 0.5, ease: 'power2.out' }, CRACK_AT + 0.45)
  // A chip of shell lifts on the crack while the wobble is still urgent.
  .to(chip, { rotation: -26, y: -5, x: 2, duration: 0.35, ease: 'back.out(1.4)', svgOrigin: '138 258' }, 0.9)
  .to(cap, { rotation: -4, y: -8, duration: 0.18, ease: 'power1.in', svgOrigin: '65 272' }, SPLIT_AT - 0.17)
  .to(crack, { autoAlpha: 0, duration: 0.15 }, SPLIT_AT)
  .to(chip, { x: 92, y: 128, rotation: -210, opacity: 0, duration: 0.45, ease: 'power2.in' }, SPLIT_AT + 0.05)
  .to(cap, { x: 60, y: -110, rotation: -32, duration: 0.3, ease: 'power2.out' }, SPLIT_AT)
  .to(cap, { x: 118, y: 152, rotation: -152, duration: 0.38, ease: 'power2.in' }, SPLIT_AT + 0.3)
  .to(cap, { y: 144, duration: 0.05, ease: 'power1.out' }, SPLIT_AT + 0.68)
  .to(cap, { y: 152, duration: 0.06, ease: 'power1.in' }, SPLIT_AT + 0.73)
  .to(cup, { y: 8, duration: 0.2, ease: 'power2.out' }, SPLIT_AT)
  .to(leak, { opacity: 0, duration: 0.18 }, SPLIT_AT + 0.2)
  .fromTo(innerGlow, { opacity: 0 }, { opacity: 0.85, duration: 0.3 }, SPLIT_AT + 0.02);

shards.forEach((shard, i) => {
  const dir = i % 2 ? 1 : -1;
  const dx = dir * (46 + Math.random() * 60);
  const up = -(36 + Math.random() * 50);
  tl.fromTo(
    shard,
    { x: 0, y: 0, rotation: 0, opacity: 1 },
    { x: dx * 0.5, y: up, rotation: dir * 60, duration: 0.3, ease: 'power2.out', svgOrigin: '190 445' },
    SPLIT_AT + i * 0.02
  ).to(shard, { x: dx, y: 130, rotation: dir * 200, opacity: 0, duration: 0.42, ease: 'power2.in' }, SPLIT_AT + 0.3 + i * 0.02);
});

tl.fromTo(
  creature,
  { scale: 0, y: 0 },
  { scale: 1, y: -150, duration: CREATURE_TIME, ease: 'elastic.out(1, 0.55)' },
  CREATURE_AT
)
  .add(() => {
    nameEl.textContent = 'Emberling';
  }, NAME_AT)
  .fromTo(nameEl, { scale: 0.6, autoAlpha: 0.4 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(2.6)' }, NAME_AT)
  .add(() => emberTl.play(), SPLIT_AT + 0.5)
  .add(() => bobTl.play(), SPLIT_AT + 0.8);

wrap.addEventListener('click', () => {
  if (tl.isActive()) return;
  if (tl.progress() > 0) {
    tl.pause(0);
    gsap.set(crack, { autoAlpha: 1 });
    gsap.set(cap, { x: 0, y: 0, rotation: 0 });
    gsap.set(cup, { y: 0 });
    gsap.set(chip, { x: 0, y: 0, rotation: 0, opacity: 1 });
    gsap.set(shards, { x: 0, y: 0, rotation: 0, opacity: 1 });
    gsap.set(creature, { scale: 0, y: 0 });
    gsap.set(bob, { y: 0 });
    gsap.set(leak, { opacity: 0 });
    gsap.set(innerGlow, { opacity: 0 });
    gsap.set(nameEl, { scale: 1, autoAlpha: 1 });
    nameEl.textContent = '???';
    emberTl.pause(0);
    bobTl.pause(0);
  }
  tl.play();
});
