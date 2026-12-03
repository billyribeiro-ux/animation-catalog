/**
 * Auto-opening FAQ. Each item opens while its question sits near the viewport centre and
 * closes once it drifts out of the centre band. A gsap.ticker callback reads live geometry
 * (getBoundingClientRect every frame), so the layout shifts caused by an item above opening
 * or closing are re-evaluated immediately. The close band is wider than the open band, which
 * gives the state hysteresis and keeps it from oscillating while heights animate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_BAND = 0.15; // fraction of viewport height: open inside this distance from centre
const CLOSE_BAND = 0.24; // close again outside this larger distance (hysteresis)
const DURATION = 0.7; // seconds an item takes to open or close
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const items = [...document.querySelectorAll('[data-item]')];
const questions = items.map((item) => item.querySelector('[data-q]'));
const answers = items.map((item) => item.querySelector('[data-a]'));
const state = items.map(() => ({ open: false, tween: null }));

function setOpen(index, open) {
  const entry = state[index];
  if (entry.open === open) return;
  entry.open = open;
  items[index].classList.toggle('is-open', open);
  if (entry.tween) entry.tween.kill();
  entry.tween = gsap.to(answers[index], {
    height: open ? 'auto' : 0,
    duration: DURATION,
    ease: EASE,
    onComplete: () => {
      entry.tween = null;
    },
  });
}

function evaluate() {
  const centre = window.innerHeight / 2;
  const vh = window.innerHeight;
  for (let index = 0; index < items.length; index++) {
    const box = questions[index].getBoundingClientRect();
    const distance = Math.abs(box.top + box.height / 2 - centre) / vh;
    if (!state[index].open && distance < OPEN_BAND) setOpen(index, true);
    else if (state[index].open && distance > CLOSE_BAND) setOpen(index, false);
  }
}

gsap.ticker.add(evaluate);
evaluate();
