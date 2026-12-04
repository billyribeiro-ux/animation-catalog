/**
 * Avatar stack fan. The avatars sit absolutely positioned in a fixed-width, centred track and
 * overlap while idle. Hovering the card fans them apart into a hand of cards — each one slides
 * to its own slot, rises at the edges and twists a few degrees — then the stack folds back on
 * leave. The track keeps its width so the row never shifts the layout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SIZE = 60; // avatar diameter, px
const REST_STEP = 42; // px between avatar lefts while stacked (overlap = SIZE - step)
const SPREAD = 96; // px between avatar centres once fanned
const TWIST = 6; // degrees of rotation per step away from the centre
const ARC = 7; // px the outer avatars rise per step, for the hand-of-cards arc
const OPEN_TIME = 1.4; // seconds to fan out
const OPEN_EASE = 'back.out(1.6)';
const STAGGER = 0.05; // seconds between avatars
const CLOSE_TIME = 0.8; // seconds to fold back
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const stack = document.querySelector('[data-stack]');
const avatars = gsap.utils.toArray('.avatar');
const count = avatars.length;
const mid = (count - 1) / 2;

const trackWidth = SPREAD * (count - 1) + SIZE;
const restOffset = (trackWidth - SIZE) / 2;
stack.style.width = `${trackWidth}px`;

avatars.forEach((avatar, i) => {
  avatar.style.left = `${restOffset + i * REST_STEP}px`;
});

let fanTween = null;

function open() {
  fanTween?.kill();
  fanTween = gsap.to(avatars, {
    x: (i) => (i - mid) * (SPREAD - REST_STEP),
    y: (i) => -Math.abs(i - mid) * ARC,
    rotation: (i) => (i - mid) * TWIST,
    duration: OPEN_TIME,
    ease: OPEN_EASE,
    stagger: STAGGER,
  });
}

function close() {
  fanTween?.kill();
  fanTween = gsap.to(avatars, {
    x: 0,
    y: 0,
    rotation: 0,
    duration: CLOSE_TIME,
    ease: 'power3.inOut',
    stagger: STAGGER * 0.6,
  });
}

card.addEventListener('pointerenter', open);
card.addEventListener('pointerleave', close);
