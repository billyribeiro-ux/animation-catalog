/**
 * Overflow fold for a tab bar driven by available width.
 *
 * As the container narrows, tabs fold in from the outer end into an overflow chip; widening
 * unfolds them back. Each fold step is a Flip: state is taken before the change, the tab
 * collapses (scale toward the chip) as it leaves and grows back as it enters, while the
 * remaining tabs glide into the freed space. Dragging the handle resizes the window the way a
 * viewport would; a real window resize drives the same fold logic.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FOLD_TIME = 0.5; // seconds one fold/unfold step takes
const MIN_WIDTH = 540; // narrowest the shell may get while dragging
const GAP = 6; // gap between tab items, must match CSS
const BAR_PAD = 28; // horizontal padding of the tab bar, must match CSS
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const bar = document.querySelector('[data-tabsbar]');
const items = [...bar.querySelectorAll('.titem')];
const more = document.querySelector('[data-more]');
const countEl = document.querySelector('[data-more-count]');
const menu = document.querySelector('[data-menu]');
const grip = document.querySelector('[data-grip]');

let folded = 0;
let widthCache = [];
let chipW = 60;
let naturalWidth = 0;
let drag = null;
let menuOpen = false;

function measure() {
  widthCache = items.map((el) => el.offsetWidth);
  const wasShown = more.classList.contains('show');
  more.classList.add('show');
  chipW = more.offsetWidth;
  if (!wasShown) more.classList.remove('show');
}

function fits(count, avail) {
  let w = 0;
  for (let i = 0; i < count; i++) w += widthCache[i] + GAP;
  if (count < items.length) w += chipW + GAP;
  return w <= avail;
}

function computeFold(avail) {
  avail -= BAR_PAD; // clientWidth includes the bar's horizontal padding
  let visible = items.length;
  while (visible > 1 && !fits(visible, avail)) visible--;
  return items.length - visible;
}

function setFold(n) {
  if (n === folded) return;
  const state = Flip.getState([...items, more]);
  folded = n;
  items.forEach((el, i) => el.classList.toggle('folded', i >= items.length - n));
  countEl.textContent = String(n);
  more.classList.toggle('show', n > 0);
  if (n === 0) closeMenu();
  Flip.from(state, {
    duration: FOLD_TIME,
    ease: 'power3.inOut',
    absolute: true,
    onLeave: (els) =>
      gsap.fromTo(
        els,
        { opacity: 1, scale: 1, transformOrigin: 'right center' },
        { opacity: 0, scale: 0.3, duration: FOLD_TIME * 0.62, ease: 'power2.in' }
      ),
    onEnter: (els) =>
      gsap.fromTo(
        els,
        { opacity: 0, scale: 0.3, transformOrigin: 'right center' },
        { opacity: 1, scale: 1, duration: FOLD_TIME * 0.62, ease: 'power2.out' }
      ),
  });
  if (menuOpen) fillMenu();
}

function fillMenu() {
  const names = items.slice(items.length - folded).map((el) => el.textContent);
  menu.innerHTML = names.map((name) => `<button type="button">${name}</button>`).join('');
}

function closeMenu() {
  if (!menuOpen) return;
  menuOpen = false;
  gsap.to(menu, { autoAlpha: 0, y: -4, scale: 0.97, duration: 0.18, ease: 'power2.in' });
}

more.addEventListener('click', (event) => {
  event.stopPropagation();
  if (menuOpen) {
    closeMenu();
    return;
  }
  if (folded === 0) return;
  menuOpen = true;
  fillMenu();
  const chipRight = more.offsetLeft + more.offsetWidth;
  menu.style.right = `${Math.max(0, bar.offsetWidth - chipRight)}px`;
  menu.style.top = `${more.offsetTop + more.offsetHeight + 8}px`;
  gsap.fromTo(menu, { autoAlpha: 0, y: -4, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.22, ease: 'power3.out' });
});

menu.addEventListener('click', () => closeMenu());
window.addEventListener('pointerdown', (event) => {
  if (menuOpen && !event.target.closest('[data-menu]')) closeMenu();
});

function applyWidth(width) {
  const w = Math.max(MIN_WIDTH, Math.min(naturalWidth, Math.round(width)));
  shell.style.width = `${w}px`;
  setFold(computeFold(bar.clientWidth));
}

grip.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  grip.setPointerCapture(event.pointerId);
  drag = { startX: event.clientX, startW: shell.offsetWidth };
  document.body.classList.add('is-resizing');
});

grip.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const dx = drag.startX - event.clientX;
  applyWidth(drag.startW - dx);
});

function endResize() {
  drag = null;
  document.body.classList.remove('is-resizing');
}

grip.addEventListener('pointerup', endResize);
grip.addEventListener('pointercancel', endResize);

window.addEventListener('resize', () => {
  if (drag) return;
  shell.style.width = '';
  naturalWidth = shell.offsetWidth;
  setFold(computeFold(bar.clientWidth));
});

// Measure right away so a drag that starts before the fonts settle still folds correctly,
// then re-measure once the real text metrics are in.
measure();
naturalWidth = shell.offsetWidth;
document.fonts.ready.then(() => {
  measure();
  naturalWidth = shell.offsetWidth;
  setFold(computeFold(bar.clientWidth));
});
