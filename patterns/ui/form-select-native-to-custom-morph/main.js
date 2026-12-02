/**
 * Native select to custom list morph: GSAP Flip captures the compact select shell before
 * expanding it into a full custom listbox, staggering option rows in while keeping a hidden
 * native <select> synced with the active choice.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 1.35; // seconds for the shell to morph between compact select and custom list
const ITEM_STAGGER = 0.12; // seconds between option rows revealing
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const trigger = document.querySelector('[data-select-trigger]');
const chevron = document.querySelector('[data-chevron]');
const nativeSelect = document.querySelector('[data-native]');
const options = [...document.querySelectorAll('[data-option]')];
const stateLabel = document.querySelector('[data-state-label]');
const activeSwatch = document.querySelector('[data-active-swatch]');
const activeName = document.querySelector('[data-active-name]');
const activeSub = document.querySelector('[data-active-sub]');
const priceEl = document.querySelector('[data-price]');

let isOpen = false;
let rowTween = null;

function setOpen(next) {
  if (isOpen === next) return;
  isOpen = next;

  const state = Flip.getState(shell, { props: 'borderRadius,borderColor,backgroundColor' });
  shell.classList.toggle('is-open', isOpen);
  trigger.setAttribute('aria-expanded', String(isOpen));
  stateLabel.textContent = isOpen ? 'Custom List' : 'Native Compact';

  Flip.from(state, {
    duration: MORPH_DURATION,
    ease: EASE,
    absolute: false,
    simple: true,
  });

  gsap.to(chevron, {
    rotation: isOpen ? 180 : 0,
    duration: MORPH_DURATION * 0.75,
    ease: EASE,
  });

  if (rowTween) rowTween.kill();
  if (isOpen) {
    gsap.set(options, { autoAlpha: 0, y: 14 });
    rowTween = gsap.to(options, {
      autoAlpha: 1,
      y: 0,
      duration: MORPH_DURATION * 0.55,
      stagger: ITEM_STAGGER,
      delay: 0.25,
      ease: 'power3.out',
    });
  }
}

trigger.addEventListener('click', () => setOpen(!isOpen));

options.forEach((option) => {
  option.addEventListener('click', () => {
    options.forEach((item) => item.setAttribute('aria-selected', String(item === option)));
    nativeSelect.value = option.dataset.value;
    activeSwatch.style.background = option.dataset.swatch;
    activeName.textContent = option.dataset.name;
    activeSub.textContent = option.dataset.sub;
    priceEl.textContent = option.dataset.price;
    setOpen(false);
  });
});
