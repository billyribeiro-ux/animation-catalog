/**
 * Typewriter tooltip: hovering an annotated card opens a floating tooltip above it and types
 * the specification copy character by character on a wall-clock cadence with a blinking caret.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHARS_PER_SEC = 54; // typing speed in characters per second
const START_DELAY = 0.08; // seconds after hover before the first character types
const OPEN_DURATION = 0.28; // seconds for the tooltip frame to pop into position
const CARET_BLINK = 0.42; // seconds for each on/off caret blink phase
const OFFSET_Y = 18; // vertical gap in pixels between target card and tooltip
// ---------------------------------------------------------------------------------------------

const tooltip = document.querySelector('[data-tooltip]');
const tagEl = document.querySelector('[data-tooltip-tag]');
const countEl = document.querySelector('[data-tooltip-count]');
const textEl = document.querySelector('[data-tooltip-text]');
const caretEl = document.querySelector('[data-caret]');
const items = [...document.querySelectorAll('[data-tooltip-item]')];

let activeItem = null;
let fullCopy = '';
let typeStartSec = 0;
let visible = false;

function positionTooltip(target) {
  const rect = target.getBoundingClientRect();
  const tipW = tooltip.offsetWidth || 370;
  const tipH = tooltip.offsetHeight || 132;
  const left = Math.max(16, Math.min(window.innerWidth - tipW - 16, rect.left + rect.width / 2 - tipW / 2));
  const top = Math.max(16, rect.top - tipH - OFFSET_Y);
  tooltip.style.left = `${left.toFixed(1)}px`;
  tooltip.style.top = `${top.toFixed(1)}px`;
}

function openFor(item) {
  if (activeItem === item && visible) return;
  items.forEach((el) => el.classList.toggle('is-active', el === item));
  activeItem = item;
  fullCopy = item.dataset.copy || '';
  tagEl.textContent = item.dataset.tag || 'SPEC';
  textEl.textContent = '';
  countEl.textContent = `00 / ${String(fullCopy.length).padStart(2, '0')}`;
  typeStartSec = performance.now() / 1000 + START_DELAY;
  visible = true;

  positionTooltip(item);
  gsap.killTweensOf(tooltip);
  gsap.fromTo(
    tooltip,
    { autoAlpha: 0, y: 12, scale: 0.94 },
    { autoAlpha: 1, y: 0, scale: 1, duration: OPEN_DURATION, ease: 'back.out(1.6)' }
  );
}

function closeTooltip() {
  if (!visible) return;
  visible = false;
  if (activeItem) activeItem.classList.remove('is-active');
  activeItem = null;
  gsap.killTweensOf(tooltip);
  gsap.to(tooltip, { autoAlpha: 0, y: 8, scale: 0.96, duration: 0.2, ease: 'power2.in' });
}

items.forEach((item) => {
  item.addEventListener('pointerenter', () => openFor(item));
  item.addEventListener('pointerleave', () => {
    if (activeItem === item) closeTooltip();
  });
});

window.addEventListener('resize', () => {
  if (activeItem && visible) positionTooltip(activeItem);
});

function tick(ms) {
  const now = ms / 1000;
  if (visible && fullCopy.length > 0) {
    const elapsed = Math.max(0, now - typeStartSec);
    const count = Math.min(fullCopy.length, Math.floor(elapsed * CHARS_PER_SEC));
    if (textEl.textContent.length !== count) {
      textEl.textContent = fullCopy.slice(0, count);
      countEl.textContent = `${String(count).padStart(2, '0')} / ${String(fullCopy.length).padStart(2, '0')}`;
    }
    const typing = count < fullCopy.length;
    const blinkOn = typing || Math.floor(now / CARET_BLINK) % 2 === 0;
    caretEl.style.opacity = blinkOn ? '1' : '0.15';
  }
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
