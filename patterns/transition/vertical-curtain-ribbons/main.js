/**
 * Vertical curtain ribbons transition.
 *
 * Eight full-height color ribbons drop down from above in staggered beats to veil the
 * viewport, swap the active scene beneath full cover, and lift upward in staggered beats
 * to reveal the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RIBBON_COLORS = [
  '#261b26',
  '#4c2329',
  '#8c3227',
  '#c4522a',
  '#d98236',
  '#45594c',
  '#253844',
  '#171c26',
];
const DROP_DURATION = 0.3; // seconds for each ribbon to drop down
const LIFT_DURATION = 0.32; // seconds for each ribbon to lift back up
const STAGGER = 0.032; // seconds between consecutive ribbons
const HOLD = 0.05; // brief beat at full cover before lifting
// ---------------------------------------------------------------------------------------------

const acts = [...document.querySelectorAll('[data-act]')];
const ribbonHost = document.querySelector('[data-ribbons]');
const button = document.querySelector('[data-transition-btn]');

const ribbons = RIBBON_COLORS.map((color, index) => {
  const el = document.createElement('div');
  el.className = 'ribbon';
  el.style.background = color;
  el.textContent = String(index + 1).padStart(2, '0');
  ribbonHost.appendChild(el);
  return el;
});

gsap.set(ribbons, { yPercent: -102 });

let activeIndex = 0;
let busy = false;

function swapAct(nextIndex) {
  acts[activeIndex].classList.remove('is-active');
  acts[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
  button.textContent = activeIndex === 0 ? 'Drop Curtain · Act II' : 'Drop Curtain · Act I';
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % acts.length;
  const coverComplete = DROP_DURATION + STAGGER * (ribbons.length - 1);
  const liftStart = coverComplete + HOLD;

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  tl.to(
    ribbons,
    {
      yPercent: 0,
      duration: DROP_DURATION,
      stagger: STAGGER,
      ease: 'power3.inOut',
    },
    0
  )
    .call(() => swapAct(nextIndex), null, coverComplete + HOLD * 0.4)
    .to(
      ribbons,
      {
        yPercent: -102,
        duration: LIFT_DURATION,
        stagger: STAGGER,
        ease: 'power3.inOut',
      },
      liftStart
    );
}

button.addEventListener('click', runTransition);
