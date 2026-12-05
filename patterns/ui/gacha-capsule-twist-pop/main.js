/**
 * Gacha capsule machine. One click drives a ratcheting chrome knob, a candy-shell capsule
 * that drops onto the spotlight stage with squash-and-stretch bounces, splits at its seam
 * and springs the prize out under rotating rays.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const KNOB_TURN = 90; // degrees the chrome knob ratchets per play
const DROP_START = 0.34; // seconds after the click when the capsule leaves the mouth
const BOUNCE_HEIGHT = 86; // pixels of the first rebound
const SPLIT_AT = 1.38; // seconds when the seam gives way
const PRIZE_POP = 1.44; // seconds when the prize springs out
const PRIZE_ELASTIC = 0.62; // overshoot of the prize's elastic pop
const RAY_FADE = 0.45; // seconds for the victory rays to bloom
const MINI_SCALE = 1.3; // size multiplier for the capsules stocked in the dome
const MOUTH_Y = -88; // capsule rest position while leaving the machine
const FLOOR_Y = 128; // capsule rest position on the stage floor
// ---------------------------------------------------------------------------------------------

const knob = document.querySelector('.knob');
const dome = document.querySelector('[data-dome]');
const capsule = document.querySelector('[data-capsule]');
const capTop = document.querySelector('[data-cap-top]');
const capBot = document.querySelector('[data-cap-bot]');
const prize = document.querySelector('[data-prize]');
const rays = document.querySelector('[data-rays]');
const label = document.querySelector('[data-label]');

// Stock the globe with candy capsules, bottom-heavy like a real machine.
const MINIS = [
  [6, 46, 30, 'a'], [22, 18, 26, 'b'], [40, 10, 24, 'c'], [58, 16, 28, 'd'],
  [76, 34, 26, 'a'], [86, 60, 30, 'c'], [12, 74, 26, 'd'], [34, 62, 30, 'b'],
  [56, 52, 24, 'a'], [70, 78, 28, 'c'], [46, 84, 26, 'd'], [24, 38, 22, 'c'],
  [64, 42, 22, 'b'], [44, 30, 20, 'd'],
];
MINIS.forEach(([x, y, size, pal]) => {
  const s = Math.round(size * MINI_SCALE);
  const mini = document.createElement('span');
  mini.className = `mini ${pal}`;
  mini.style.cssText = `left:${x}%;top:${y}%;width:${s}px;height:${s}px;`;
  dome.appendChild(mini);
});
gsap.to('.mini', {
  y: () => gsap.utils.random(-6, 6),
  duration: () => gsap.utils.random(1.5, 2.8),
  delay: () => Math.random(),
  repeat: -1,
  yoyo: true,
  ease: 'sine.inOut',
});

// Starting states, kept out of the timeline so frame zero is clean.
gsap.set(capsule, { autoAlpha: 0, y: MOUTH_Y, xPercent: -50, transformOrigin: '50% 100%' });
gsap.set([capTop, capBot], { x: 0, y: 0, rotation: 0 });
gsap.set(prize, { scale: 0, y: 10, zIndex: 4 });
gsap.set(rays, { autoAlpha: 0, scale: 0.35, transformOrigin: '50% 50%' });
gsap.set(label, { autoAlpha: 0, yPercent: 40 });

let spinning = false;
const startSpin = () => {
  if (spinning) return;
  spinning = true;
  gsap.to(rays, { rotation: 360, duration: 26, repeat: -1, ease: 'none' });
};

const tl = gsap.timeline({ paused: true });
tl.to(knob, { rotation: KNOB_TURN, duration: 0.3, ease: 'steps(3)' }, 0)
  .to(knob, { rotation: 0, duration: 0.34, ease: 'back.out(2.2)' }, 0.52)
  .set(capsule, { autoAlpha: 1, scale: 0.5 }, 0.16)
  .to(capsule, { scale: 1, duration: 0.16, ease: 'power2.out' }, 0.16)
  .to(capsule, { y: FLOOR_Y, duration: 0.38, ease: 'power1.in' }, DROP_START)
  .to(capsule, { scaleY: 0.58, scaleX: 1.3, duration: 0.07, ease: 'power2.out' }, DROP_START + 0.38)
  .to(capsule, { scaleY: 1.12, scaleX: 0.92, y: FLOOR_Y - BOUNCE_HEIGHT, duration: 0.18, ease: 'power2.out' }, DROP_START + 0.45)
  .to(capsule, { scaleY: 1, scaleX: 1, y: FLOOR_Y, duration: 0.15, ease: 'power2.in' }, DROP_START + 0.63)
  .to(capsule, { scaleY: 0.8, scaleX: 1.12, duration: 0.06, ease: 'power2.out' }, DROP_START + 0.78)
  .to(capsule, { scaleY: 1, scaleX: 1, y: FLOOR_Y - 16, duration: 0.1, ease: 'power2.out' }, DROP_START + 0.84)
  .to(capsule, { scaleY: 1, scaleX: 1, y: FLOOR_Y, duration: 0.09, ease: 'power1.in' }, DROP_START + 0.94)
  .to(capsule, { x: 3, duration: 0.05, ease: 'sine.inOut' }, 1.2)
  .to(capsule, { x: -3, duration: 0.05, ease: 'sine.inOut' }, 1.25)
  .to(capsule, { x: 0, duration: 0.05, ease: 'sine.inOut' }, 1.3)
  .to(capTop, { y: -72, x: -10, rotation: -24, duration: 0.3, ease: 'back.out(1.7)' }, SPLIT_AT)
  .to(capBot, { y: 28, x: 8, rotation: 10, duration: 0.3, ease: 'back.out(1.7)' }, SPLIT_AT)
  .to(prize, { scale: 1, y: -80, duration: 0.55, ease: `elastic.out(1, ${PRIZE_ELASTIC})` }, PRIZE_POP)
  .to(rays, { autoAlpha: 0.95, scale: 1, duration: RAY_FADE, ease: 'power2.out' }, PRIZE_POP + 0.06)
  .to(label, { autoAlpha: 1, yPercent: 0, duration: 0.3, ease: 'power2.out' }, PRIZE_POP + 0.16)
  .add(startSpin, PRIZE_POP);

knob.addEventListener('click', () => {
  if (tl.isActive()) return;
  if (tl.progress() > 0) {
    // Reset for an encore.
    tl.pause(0);
    gsap.set(capsule, { autoAlpha: 0, y: MOUTH_Y, x: 0, scale: 0.5, scaleX: 1, scaleY: 1 });
    gsap.set([capTop, capBot], { x: 0, y: 0, rotation: 0 });
    gsap.set(prize, { scale: 0, y: 10 });
    gsap.set(rays, { autoAlpha: 0, scale: 0.35 });
    gsap.set(label, { autoAlpha: 0, yPercent: 40 });
  }
  tl.play();
});
