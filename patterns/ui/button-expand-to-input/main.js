/**
 * Button expand to input.
 *
 * Clicking the compact pill button morphs its container into a wide, focus-ringed search input
 * using GSAP Flip, cross-fading the trigger label into a live text field with an inline submit
 * action and quick-query chips below.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DURATION = 1.38; // seconds for the capsule to expand into the input bar
const EXPAND_EASE = 'power3.inOut'; // smooth curve visible mid-flight
const INPUT_DELAY = 0.62; // seconds into expansion when the text field fades in
const CHIPS_DELAY = 0.92; // seconds into expansion when quick-query chips enter
// ---------------------------------------------------------------------------------------------

const capsule = document.querySelector('[data-capsule]');
const trigger = document.querySelector('[data-trigger]');
const form = document.querySelector('[data-form]');
const input = document.querySelector('[data-input]');
const collapseBtn = document.querySelector('[data-collapse]');
const suggestions = document.querySelector('[data-suggestions]');
const queryButtons = [...document.querySelectorAll('[data-query]')];

let isExpanded = false;
let activeTl = null;

function setExpanded(expand) {
  if (expand === isExpanded) return;
  isExpanded = expand;
  if (activeTl) activeTl.kill();

  const state = Flip.getState(capsule, {
    props: 'borderRadius,backgroundColor,borderColor,boxShadow',
  });

  capsule.classList.toggle('is-expanded', expand);

  const tl = gsap.timeline();
  activeTl = tl;

  if (expand) {
    gsap.set(form, { autoAlpha: 0, x: -10 });
    gsap.set(suggestions, { autoAlpha: 0, y: 10 });

    tl.to(trigger, { autoAlpha: 0, x: -14, duration: 0.36, ease: 'power2.in' }, 0);
    tl.add(
      Flip.from(state, {
        duration: EXPAND_DURATION,
        ease: EXPAND_EASE,
        scale: false,
        prune: true,
      }),
      0,
    );
    tl.to(
      form,
      {
        autoAlpha: 1,
        x: 0,
        duration: 0.55,
        ease: 'power3.out',
        onComplete() {
          input.focus();
        },
      },
      INPUT_DELAY,
    );
    tl.to(
      suggestions,
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.5,
        ease: 'power3.out',
      },
      CHIPS_DELAY,
    );
  } else {
    tl.to(suggestions, { autoAlpha: 0, y: 6, duration: 0.24, ease: 'power2.in' }, 0);
    tl.to(form, { autoAlpha: 0, duration: 0.24, ease: 'power2.in' }, 0);
    tl.add(
      Flip.from(state, {
        duration: EXPAND_DURATION * 0.78,
        ease: EXPAND_EASE,
        scale: false,
        prune: true,
      }),
      0.08,
    );
    tl.to(trigger, { autoAlpha: 1, x: 0, duration: 0.36, ease: 'power2.out' }, EXPAND_DURATION * 0.55);
  }
}

trigger.addEventListener('click', () => setExpanded(true));
collapseBtn.addEventListener('click', () => {
  input.value = '';
  setExpanded(false);
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!input.value.trim()) input.focus();
});
queryButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    input.value = btn.dataset.query;
    input.focus();
  });
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isExpanded) setExpanded(false);
});
