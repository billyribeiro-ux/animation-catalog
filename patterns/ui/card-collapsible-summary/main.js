/**
 * Collapsible editorial summary. The card body sits in a wrapper with a fixed height that
 * clips the copy to a few preview lines under a fade; clicking the pill expands the wrapper
 * to the body's full height, drops the fade away and swaps the label. Collapsing locks the
 * current pixel height first so the reverse tween has a concrete start.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MOVE_TIME = 1.9; // seconds to expand or collapse
const EASE = 'power3.inOut';
const LINES_SHOWN = 3; // preview lines visible while collapsed
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const body = document.querySelector('[data-body]');
const fade = document.querySelector('[data-fade]');
const button = document.querySelector('[data-toggle]');
const label = document.querySelector('[data-label]');
const chev = document.querySelector('[data-chev]');

const lede = body.querySelector('p');
const lineHeight = parseFloat(getComputedStyle(lede).lineHeight) || 28;
const COLLAPSED = Math.round(lineHeight * LINES_SHOWN);

let open = false;
let tween = null;

wrap.style.height = `${COLLAPSED}px`;

function swapLabel(text) {
  gsap.to(label, {
    y: -8,
    autoAlpha: 0,
    duration: 0.22,
    ease: 'power2.in',
    onComplete() {
      label.textContent = text;
      gsap.fromTo(label, { y: 8, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.26, ease: 'power2.out' });
    },
  });
}

function fullHeight() {
  wrap.style.height = 'auto';
  const full = wrap.clientHeight;
  wrap.style.height = `${COLLAPSED}px`;
  return full;
}

button.addEventListener('click', () => {
  open = !open;
  tween?.kill();
  swapLabel(open ? 'Close the brief' : 'Continue reading');
  gsap.to(chev, { rotation: open ? 180 : 0, duration: 0.5, ease: 'power3.inOut' });
  if (open) {
    tween = gsap.to(wrap, { height: fullHeight(), duration: MOVE_TIME, ease: EASE });
    gsap.to(fade, { autoAlpha: 0, duration: 0.5 });
  } else {
    wrap.style.height = `${wrap.clientHeight}px`;
    tween = gsap.to(wrap, { height: COLLAPSED, duration: MOVE_TIME, ease: EASE });
    gsap.to(fade, { autoAlpha: 1, duration: MOVE_TIME * 0.6, delay: MOVE_TIME * 0.25 });
  }
});
