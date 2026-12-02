/**
 * Word rotator, driven by scroll. A one-line window under a fixed headline holds a stack of
 * words. Scroll steps through them: the current word tips up and out of the window while the
 * next one rolls in from below. Each word is posed from a single continuous position, so the
 * rotator can be scrubbed, reversed and stopped anywhere between two words.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the words lag behind the scroll
const LEAD = 0.25; // share of each step the word rests before it rolls away
const SPAN = 0.5; // share of each step spent rolling to the next word
const LEAVE = 1.35; // exponent: how slowly the outgoing word accelerates away
const ARRIVE = 0.75; // exponent: how quickly the incoming word closes in
const TILT = 62; // degrees the outgoing word tips as it leaves
// ---------------------------------------------------------------------------------------------

const words = [...document.querySelectorAll('.word')];
const notes = [...document.querySelectorAll('.note')];
const ticks = [...document.querySelectorAll('.ticks i')];
const count = document.querySelector('[data-count]');
const index = document.querySelector('[data-index]');
const last = words.length - 1;
const clamp = gsap.utils.clamp(0, 1);
const state = { p: 0 };

function render() {
  // How many words have rolled past, as a continuous number: the integer part is at rest.
  const scaled = Math.min(last, state.p * last);
  const seg = Math.min(last - 1, Math.floor(scaled));
  const t = clamp((scaled - seg - LEAD) / SPAN);
  const pos = seg + t;

  words.forEach((word, i) => {
    const d = pos - i; // 0 at rest, below 0 = still to come, above 0 = on its way out
    const k = Math.min(1, Math.abs(d));
    if (d > 0) {
      gsap.set(word, {
        yPercent: -100 * Math.pow(k, LEAVE),
        rotationX: -TILT * k,
        transformPerspective: 700,
        autoAlpha: 1 - k * k,
      });
    } else {
      gsap.set(word, {
        yPercent: 100 * Math.pow(k, ARRIVE),
        rotationX: TILT * 0.6 * k,
        transformPerspective: 700,
        autoAlpha: 1 - 0.35 * k,
      });
    }
  });

  notes.forEach((note, i) => {
    const shown = i === seg ? 1 - clamp(t / 0.5) : i === seg + 1 ? clamp((t - 0.35) / 0.45) : 0;
    gsap.set(note, { autoAlpha: shown, y: (i - pos) * 16 });
  });

  ticks.forEach((tick, i) => tick.style.setProperty('--fill', clamp(pos - i + 1)));
  const current = String(Math.min(last, Math.floor(pos)) + 1).padStart(2, '0');
  count.textContent = current;
  index.textContent = current;
}

// One timeline spans the whole track, so scroll progress and rotator progress are the same number.
gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  })
  .to(state, { p: 1, ease: 'none', duration: 1, onUpdate: render }, 0);

render();
