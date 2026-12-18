/**
 * Projection-screen spring drop. The click yanks the screen up into its spring-roller case,
 * then the screen slaps back down with an overshoot and a damped tremble while the projector
 * blooms the incoming page onto the matte. One paused timeline plays forward on the roll
 * button and runs backward on the rewind button, so the pass never returns on its own.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_AT = 0.3; // seconds after the click when the screen rolls up into the case
const ROLL_TIME = 0.32; // seconds for the roll-up
const SLAP_AT = 0.66; // seconds after the click when the slap back down begins
const SLAP_TIME = 0.5; // seconds of the accelerating slap
const WOBBLE = 0.9; // degrees of the first tremble after the slap lands
const FLASH_PEAK = 0.9; // peak opacity of the projector bloom
// ---------------------------------------------------------------------------------------------

const screenEl = document.querySelector('[data-screen]');
const wrap = document.querySelector('[data-wrap]');
const cut = document.querySelector('[data-cut]');
const flash = document.querySelector('[data-flash]');
const glow = document.querySelector('[data-glow]');
const viewB = document.querySelector('[data-viewb]');
const goBtn = document.querySelector('[data-go]');
const beam = document.querySelector('[data-beam]');
const dustLayer = document.querySelector('[data-dust]');
const bend = document.querySelector('[data-bend]');
const slat = document.querySelector('[data-slat]');
const trail = document.querySelector('[data-trail]');

// Dust hanging in the projector beam, drifting while the lamp is on.
for (let i = 0; i < 18; i++) {
  const mote = document.createElement('i');
  const yPct = 18 + Math.random() * 72;
  const spread = 0.05 + ((103 - yPct) / 91) * 0.33;
  mote.style.left = 50 + (Math.random() * 2 - 1) * spread * 100 + '%';
  mote.style.top = yPct + '%';
  const size = 1.6 + Math.random() * 1.8;
  mote.style.width = size + 'px';
  mote.style.height = size + 'px';
  mote.style.opacity = (0.35 + Math.random() * 0.55).toFixed(2);
  dustLayer.appendChild(mote);
  gsap.to(mote, {
    x: (Math.random() * 2 - 1) * 26,
    y: -12 - Math.random() * 30,
    duration: 2.2 + Math.random() * 2.4,
    delay: Math.random() * 2,
    repeat: -1,
    yoyo: true,
    ease: 'sine.inOut'
  });
}

const screenH = () => Math.round(window.innerHeight * 0.64);
const rolledH = 8;
let baseH = screenH();
gsap.set(screenEl, { height: baseH });
gsap.set(viewB, { autoAlpha: 0 });
gsap.set(flash, { opacity: 0 });
gsap.set(glow, { opacity: 0 });

const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });

// The matinee cuts to black, the screen rolls up into its case.
tl.to(goBtn, { autoAlpha: 0, duration: 0.18 }, 0);
tl.to(cut, { opacity: 1, duration: 0.22, ease: 'power1.out' }, 0.04);
tl.to(screenEl, { height: rolledH, duration: ROLL_TIME, ease: 'power3.in' }, ROLL_AT);

// The slap back down: fast, past flat, and trembling to rest.
tl.to(screenEl, { height: () => baseH * 1.05, duration: SLAP_TIME, ease: 'power2.in' }, SLAP_AT);
tl.to(screenEl, { height: () => baseH * 0.985, duration: 0.1, ease: 'sine.out' }, SLAP_AT + SLAP_TIME);
tl.to(screenEl, { height: () => baseH * 1.012, duration: 0.09 }, SLAP_AT + SLAP_TIME + 0.1);
tl.to(screenEl, { height: () => baseH, duration: 0.13, ease: 'sine.inOut' }, SLAP_AT + SLAP_TIME + 0.19);

// Spring tremble of the whole screen on its mount.
tl.to(wrap, { rotate: WOBBLE, duration: 0.14, ease: 'sine.in' }, SLAP_AT + SLAP_TIME * 0.84)
  .to(wrap, { rotate: -0.55, duration: 0.17, ease: 'sine.inOut' }, SLAP_AT + SLAP_TIME + 0.04)
  .to(wrap, { rotate: 0.3, duration: 0.14 }, SLAP_AT + SLAP_TIME + 0.21)
  .to(wrap, { rotate: -0.1, duration: 0.12 }, SLAP_AT + SLAP_TIME + 0.35)
  .to(wrap, { rotate: 0, duration: 0.12 }, SLAP_AT + SLAP_TIME + 0.47);

// The projector beam reaches the falling matte: a light wedge from the back of the room,
// dust hanging in it, the unrolling surface bowing under the spring wobble.
tl.fromTo(beam, { opacity: 0 }, { opacity: 0.55, duration: 0.36, ease: 'power1.out' }, SLAP_AT - 0.08)
  .to(beam, { opacity: 0.08, duration: 0.6, ease: 'power1.inOut' }, SLAP_AT + 0.72);
tl.fromTo(bend, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power1.out' }, SLAP_AT)
  .to(bend, { opacity: 0, duration: 0.5, ease: 'power1.inOut' }, SLAP_AT + 0.72);

// The slat falls fast enough to smear: vertical blur and a trail above the bar.
tl.fromTo(slat, { filter: 'blur(0px)' }, { filter: 'blur(8px)', duration: SLAP_TIME, ease: 'power2.in' }, SLAP_AT)
  .to(slat, { filter: 'blur(0px)', duration: 0.34, ease: 'power2.out' }, SLAP_AT + SLAP_TIME);
tl.fromTo(trail, { opacity: 0 }, { opacity: 1, duration: SLAP_TIME, ease: 'power2.in' }, SLAP_AT)
  .to(trail, { opacity: 0, duration: 0.42, ease: 'power1.out' }, SLAP_AT + SLAP_TIME);

// The projector blooms: lamp flash, warm spill, and the night reel paints the matte.
tl.fromTo(flash, { opacity: 0 }, { opacity: FLASH_PEAK, duration: 0.3, ease: 'power1.in' }, SLAP_AT + 0.36)
  .to(flash, { opacity: 0, duration: 0.5, ease: 'power1.out' }, SLAP_AT + 0.66);
tl.fromTo(glow, { opacity: 0 }, { opacity: 0.9, duration: 0.3 }, SLAP_AT + 0.36)
  .to(glow, { opacity: 0.28, duration: 0.55 }, SLAP_AT + 0.7);
tl.to(viewB, { autoAlpha: 1, duration: 0.45, ease: 'power1.inOut' }, SLAP_AT + 0.8);

document.querySelector('[data-go]').addEventListener('click', () => {
  baseH = screenH();
  tl.timeScale(1);
  tl.play(0);
});
document.querySelector('[data-back]').addEventListener('click', () => {
  tl.timeScale(1.8);
  tl.reverse();
});

window.addEventListener('resize', () => {
  baseH = screenH();
  if (!tl.isActive()) gsap.set(screenEl, { height: baseH });
});
