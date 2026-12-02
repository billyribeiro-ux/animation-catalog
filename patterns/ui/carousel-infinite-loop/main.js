/**
 * Seamless infinite looping carousel.
 *
 * Six cards share a virtual horizontal ring wrapped with gsap.utils.wrap(-STRIDE, TOTAL - STRIDE).
 * Cards leaving the left edge teleport cleanly offscreen to the right (and vice versa on reverse
 * drag or step), keeping motion seamless while emphasizing whichever card crosses viewport center.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 240; // pixels per second during continuous autoplay
const CARD_WIDTH = 340; // px width of each card
const GAP = 24; // px spacing between cards
const CENTER_LIFT = 10; // px upward lift for the card closest to viewport center
const CENTER_SCALE = 1.035; // scale boost at viewport center
const STEP_DURATION = 0.7; // seconds for Prev/Next step nudges
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const cards = [...document.querySelectorAll('[data-card]')];
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');
const toggleBtn = document.querySelector('[data-toggle]');
const wrapReadout = document.querySelector('[data-wrap-readout]');
const cycleFill = document.querySelector('[data-cycle-fill]');

const STRIDE = CARD_WIDTH + GAP;
const TOTAL = STRIDE * cards.length;
const wrapX = gsap.utils.wrap(-STRIDE, TOTAL - STRIDE);

let playing = true;
let isDragging = false;
let dragStartX = 0;
let dragStartOffset = 0;
let lastNow = performance.now();
const motion = { offset: 0, nudge: 0 };
let nudgeTween = null;

function render() {
  const stageWidth = stage.clientWidth || 1280;
  const centerX = stageWidth * 0.5;
  const combined = motion.offset + motion.nudge;

  cards.forEach((card, i) => {
    const x = wrapX(i * STRIDE + combined);
    const cardMid = x + CARD_WIDTH * 0.5;
    const dist = Math.min(1, Math.abs(cardMid - centerX) / (stageWidth * 0.45));
    const focus = 1 - dist * dist;
    const scale = 0.965 + focus * (CENTER_SCALE - 0.965);
    const y = -focus * CENTER_LIFT;
    card.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    card.style.zIndex = String(1 + Math.round(focus * 2));
  });

  const cycle = (((-combined) % TOTAL) + TOTAL) % TOTAL / TOTAL;
  wrapReadout.textContent = `${String(Math.round(cycle * 100)).padStart(3, '0')}%`;
  cycleFill.style.transform = `scaleX(${cycle.toFixed(4)})`;
}

function tick() {
  const now = performance.now();
  const dt = Math.min(2, (now - lastNow) / 1000);
  lastNow = now;
  if (playing && !isDragging) {
    motion.offset -= SPEED * dt;
  }
  render();
}

gsap.ticker.add(tick);

function stepBy(deltaCards) {
  if (nudgeTween) nudgeTween.kill();
  nudgeTween = gsap.to(motion, {
    nudge: motion.nudge + deltaCards * STRIDE,
    duration: STEP_DURATION,
    ease: 'power2.out',
  });
}

prevBtn.addEventListener('click', () => stepBy(1));
nextBtn.addEventListener('click', () => stepBy(-1));
toggleBtn.addEventListener('click', () => {
  playing = !playing;
  toggleBtn.textContent = playing ? 'Playing' : 'Paused';
  toggleBtn.classList.toggle('is-active', playing);
});

stage.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  isDragging = true;
  dragStartX = event.clientX;
  dragStartOffset = motion.offset;
  stage.classList.add('is-dragging');
});

window.addEventListener('pointermove', (event) => {
  if (!isDragging) return;
  motion.offset = dragStartOffset + (event.clientX - dragStartX);
  render();
});

function stopDrag() {
  if (!isDragging) return;
  isDragging = false;
  stage.classList.remove('is-dragging');
}

window.addEventListener('pointerup', stopDrag);
window.addEventListener('pointercancel', stopDrag);
window.addEventListener('resize', render);

render();
