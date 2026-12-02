/**
 * Hover fan cards: a stacked deck fans out into a balanced arc when the pointer enters,
 * tilting subtly with cursor position and breathing gently while hovered.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FAN_SPREAD_X = 112; // horizontal step in px between cards when fanned
const FAN_ANGLE = 11; // rotation step in degrees per card from center
const ARC_DROP = 18; // vertical arc drop in px per step squared
const POINTER_TILT = 24; // subtle pointer parallax shift in px
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const cards = [...document.querySelectorAll('[data-card]')];
const mid = (cards.length - 1) / 2;

let hovered = false;
let pointer = { x: 0, y: 0 };
let fanProgress = { value: 0 };
let hoverTime = 0;
let lastTime = performance.now();

// Resting stacked pose
cards.forEach((card, index) => {
  const offset = index - mid;
  card.style.zIndex = String(10 + index);
  gsap.set(card, {
    x: offset * 7,
    y: Math.abs(offset) * 3,
    rotation: offset * 2.4,
  });
});

deck.addEventListener('pointerenter', () => {
  hovered = true;
  gsap.to(fanProgress, {
    value: 1,
    duration: 0.75,
    ease: 'power3.out',
    overwrite: 'auto',
  });
});

deck.addEventListener('pointerleave', () => {
  hovered = false;
  pointer.x = 0;
  pointer.y = 0;
  gsap.to(fanProgress, {
    value: 0,
    duration: 0.65,
    ease: 'power3.inOut',
    overwrite: 'auto',
  });
});

deck.addEventListener('pointermove', (event) => {
  const rect = deck.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
});

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (hovered) hoverTime += dt;

  const p = fanProgress.value;
  const breath = hovered ? Math.sin(hoverTime * 2.2) * 0.08 : 0;
  const sway = hovered ? Math.cos(hoverTime * 1.7) * 2.5 : 0;

  cards.forEach((card, index) => {
    const offset = index - mid;
    const restX = offset * 7;
    const restY = Math.abs(offset) * 3;
    const restRot = offset * 2.4;

    const fanX = offset * FAN_SPREAD_X * (1 + breath) + pointer.x * POINTER_TILT * (0.4 + index * 0.15);
    const fanY = offset * offset * ARC_DROP - 18 + pointer.y * POINTER_TILT * 0.45 + Math.sin(hoverTime * 2 + index * 0.6) * 5 * p;
    const fanRot = offset * FAN_ANGLE * (1 + breath) + sway + pointer.x * 4;

    gsap.set(card, {
      x: restX + (fanX - restX) * p,
      y: restY + (fanY - restY) * p,
      rotation: restRot + (fanRot - restRot) * p,
    });
  });

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
