/**
 * Spotlight text highlighter: a multi-line manifesto starts dimly muted and illuminates
 * phrase-by-phrase to crisp white as scroll advances through the pinned reading track.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the highlight illumination lags behind scroll
const MUTED_COLOR = 'rgba(246, 244, 238, 0.17)'; // unlit resting ink color
const LIT_COLOR = '#ffffff'; // crisp illuminated ink color
const LEAD_COLOR = '#f6dfb0'; // warm highlight tint on the currently arriving phrase
const INITIAL_LIT = 1; // number of opening phrases already illuminated at scroll 0
// ---------------------------------------------------------------------------------------------

const phrases = gsap.utils.toArray('[data-phrase]');
const counter = document.querySelector('[data-counter]');
const pipsWrap = document.querySelector('[data-pips]');
const signoff = document.querySelector('[data-signoff]');

const pips = phrases.map(() => {
  const el = document.createElement('span');
  el.className = 'pip';
  pipsWrap.appendChild(el);
  return el;
});

const colorInterp = gsap.utils.interpolate(MUTED_COLOR, LIT_COLOR);
const leadInterp = gsap.utils.interpolate(LEAD_COLOR, LIT_COLOR);

function renderAt(progress) {
  const total = phrases.length;
  const minHead = INITIAL_LIT;
  const head = minHead + progress * (total - minHead);
  const activeIdx = Math.min(total - 1, Math.floor(head - 0.0001));

  phrases.forEach((el, index) => {
    const local = gsap.utils.clamp(0, 1, head - index);
    if (local <= 0) {
      el.style.color = MUTED_COLOR;
      el.classList.remove('is-active');
    } else if (local < 1) {
      el.style.color = colorInterp(local);
      el.classList.add('is-active');
    } else {
      const settle = gsap.utils.clamp(0, 1, head - index - 1);
      el.style.color = index === activeIdx && progress < 0.99 ? leadInterp(settle * 0.5) : LIT_COLOR;
      el.classList.toggle('is-active', index === activeIdx && progress < 0.99);
    }
    pips[index].classList.toggle('lit', index <= activeIdx);
  });

  const shown = Math.min(total, activeIdx + 1);
  counter.textContent = `PHRASE ${String(shown).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  signoff.style.opacity = String(0.32 + Math.max(0, (progress - 0.72) / 0.28) * 0.68);
}

// Render initial illuminated phrase immediately before ScrollTrigger binds.
renderAt(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    renderAt(state.progress);
  },
});
