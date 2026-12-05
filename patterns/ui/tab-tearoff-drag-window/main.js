/**
 * Tab tear-off. Pulling a tab downward past a threshold tears it out of the strip: the slot
 * becomes a dashed ghost, and the tab's panel pops loose as a floating card that follows the
 * pointer with a velocity tilt. Releasing near the strip docks the card back into its slot;
 * releasing elsewhere leaves it as a settled floating window.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TEAR_AT = 42; // px of downward pull before the tab tears off
const DOCK_RANGE = 110; // px above the strip that re-docks the card
const CARD_W = 400; // width of the floating card
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const paletteTab = document.querySelector('.tab-palette');
const card = document.querySelector('[data-tear]');
const cardBody = document.querySelector('[data-tear-body]');
const panelsBox = document.querySelector('.panels');
const palettePanel = document.querySelector('[data-panel="palette"]');
const tabs = [...strip.querySelectorAll('.tab')];
const panels = [...panelsBox.querySelectorAll('.panel')];

const clamp = gsap.utils.clamp;
const tiltTo = gsap.quickTo(card, 'rotation', { duration: 0.3, ease: 'power2.out' });

let dragging = false;
let torn = false;
let lastX = 0;

function activate(tab) {
  tabs.forEach((t) => t.classList.toggle('is-active', t === tab));
  panels
    .filter((p) => p.parentElement === panelsBox)
    .forEach((p) => p.classList.toggle('is-active', p.dataset.panel === tab.dataset.tab));
  const shown = panelsBox.querySelector('.panel.is-active');
  if (shown) gsap.fromTo(shown, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' });
}

function tearOff(event) {
  torn = true;
  paletteTab.classList.add('is-ghost');
  cardBody.appendChild(palettePanel);
  gsap.set(card, { x: event.clientX - CARD_W / 2, y: event.clientY - 22 });
  gsap.fromTo(card, { autoAlpha: 0, scale: 0.72 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)' });
}

function cardMaxY() {
  // Lowest y that keeps the whole card inside the viewport with a gap below it.
  return Math.max(60, window.innerHeight - card.offsetHeight - 20);
}

function moveCard(event) {
  gsap.set(card, { x: event.clientX - CARD_W / 2, y: Math.min(event.clientY - 22, cardMaxY()) });
  tiltTo(clamp(-6, 6, (event.clientX - lastX) * 0.8));
  lastX = event.clientX;
  const stripBottom = strip.getBoundingClientRect().bottom;
  const near = event.clientY < stripBottom + DOCK_RANGE;
  strip.classList.toggle('will-dock', near);
  card.classList.toggle('is-settled', !near);
}

function dock() {
  strip.classList.remove('will-dock');
  tiltTo(0);
  const slot = paletteTab.getBoundingClientRect();
  gsap.to(card, {
    x: slot.left + slot.width / 2 - CARD_W / 2,
    y: slot.top - 6,
    scale: 0.35,
    autoAlpha: 0,
    rotation: 0,
    duration: 0.5,
    ease: 'power2.in',
    onComplete() {
      gsap.set(card, { autoAlpha: 0, visibility: 'hidden' });
      paletteTab.classList.remove('is-ghost');
      panelsBox.appendChild(palettePanel);
      card.classList.remove('is-settled');
      activate(paletteTab);
    },
  });
}

function settle() {
  tiltTo(0);
  card.classList.add('is-settled');
  gsap.to(card, {
    y: Math.min(parseFloat(gsap.getProperty(card, 'y')) + 10, cardMaxY()),
    duration: 0.14,
    yoyo: true,
    repeat: 1,
    ease: 'power1.out',
  });
}

paletteTab.addEventListener('pointerdown', (event) => {
  dragging = true;
  torn = false;
  lastX = event.clientX;
  paletteTab.setPointerCapture(event.pointerId);
  event.preventDefault();
});

paletteTab.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  if (!torn && event.clientY - paletteTab.getBoundingClientRect().top > TEAR_AT + 20) tearOff(event);
  if (torn) moveCard(event);
});

paletteTab.addEventListener('pointerup', (event) => {
  if (!dragging) return;
  dragging = false;
  const stripBottom = strip.getBoundingClientRect().bottom;
  if (torn) {
    if (event.clientY < stripBottom + DOCK_RANGE) dock();
    else settle();
  } else {
    activate(paletteTab);
  }
});
paletteTab.addEventListener('pointercancel', () => {
  dragging = false;
  if (torn) settle();
});

strip.addEventListener('click', (event) => {
  const tab = event.target.closest('.tab');
  if (tab && !tab.classList.contains('is-ghost')) activate(tab);
});
