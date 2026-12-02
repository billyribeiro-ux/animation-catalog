/**
 * Segmented icon toggle with a sliding pill.
 *
 * A shared active capsule glides smoothly behind the segmented icon buttons while subtly
 * stretching during travel, synchronized with a GSAP Flip rearrangement of the viewport
 * layout tiles below.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.7; // seconds for the sliding pill and layout Flip to travel
const EASE = 'power2.inOut'; // smooth curve keeping mid-glide position unmistakable
const PILL_STRETCH = 1.1; // subtle horizontal stretch applied to the pill at peak glide
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-seg-track]');
const pill = document.querySelector('[data-pill]');
const buttons = [...document.querySelectorAll('[data-seg]')];
const preview = document.querySelector('[data-preview]');
const tiles = [...document.querySelectorAll('[data-tile]')];
const modeTag = document.querySelector('[data-mode-tag]');

let currentIndex = 0;

function measure(button) {
  const pad = parseFloat(getComputedStyle(track).paddingLeft);
  return { x: button.offsetLeft - pad, width: button.offsetWidth };
}

function placePill(index, animate) {
  const target = buttons[index];
  const { x, width } = measure(target);

  if (!animate) {
    gsap.set(pill, { x, width });
    return;
  }

  const tl = gsap.timeline();
  tl.to(pill, { x, width, duration: DURATION, ease: EASE }, 0)
    .to(pill, { scaleX: PILL_STRETCH, scaleY: 0.92, duration: DURATION * 0.45, ease: 'power1.inOut' }, 0)
    .to(pill, { scaleX: 1, scaleY: 1, duration: DURATION * 0.55, ease: 'power2.out' }, DURATION * 0.45);
}

function selectSegment(index) {
  if (index === currentIndex) return;
  currentIndex = index;

  buttons.forEach((btn, i) => {
    const active = i === index;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  const target = buttons[index];
  modeTag.textContent = target.dataset.title;
  placePill(index, true);

  const state = Flip.getState(tiles);
  preview.dataset.layout = target.dataset.mode;
  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    simple: true,
  });
}

buttons.forEach((btn, index) => {
  btn.addEventListener('click', () => selectSegment(index));
});

placePill(0, false);
window.addEventListener('resize', () => placePill(currentIndex, false));
