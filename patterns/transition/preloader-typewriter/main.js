/**
 * Typewriter preloader.
 *
 * A coal-black panel covers the page while a short log types itself out line by line with a
 * block caret: a command, three loading lines that each end in an amber "ok", then "ready".
 * As the last line lands the big outlined name fills in, and the panel lifts as the curtain,
 * with an amber panel a beat behind it so a coloured hem trails the lift.
 *
 * The log is timed here so the demo always plays the same way. On a real site, print real
 * loading events as they happen and start the lift when the last one reports in.
 */
import gsap from 'gsap';

// The timeline keeps wall-clock time: a dropped frame must never stretch the preloader.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const PER_CHAR = 0.014; // seconds per typed character
const PAUSE = 0.08; // seconds between lines
const HOLD = 0.15; // seconds the finished log is read before the curtain lifts
const LIFT = 1; // seconds for the curtain to clear the screen
const EASE = 'power3.inOut'; // lift curve, shared by both panels
const TRAIL = 0.12; // seconds the amber panel lags behind the coal one
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const loader = document.querySelector('.loader');
const curtain = document.querySelector('.curtain');
const word = loader.querySelector('[data-word]');
const hero = document.querySelector('.hero');

// Content of the page entering under the rising curtain.
function enter() {
  const frame = hero.querySelector('[data-frame]');
  return gsap
    .timeline()
    .fromTo(frame, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.1, ease: 'power3.inOut' }, 0)
    .fromTo(frame.querySelector('img'), { scale: 1.24 }, { scale: 1, duration: 1.5, ease: 'power3.out' }, 0)
    .fromTo(hero.querySelectorAll('[data-line]'), { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1, ease: 'power4.out', stagger: 0.09 }, 0.02)
    .fromTo(hero.querySelectorAll('[data-in]'), { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', stagger: 0.05 }, 0.18);
}

function showAtOnce() {
  gsap.set(hero.querySelectorAll('[data-in], [data-line]'), { autoAlpha: 1, y: 0, yPercent: 0 });
  gsap.set(hero.querySelector('[data-frame]'), { clipPath: 'inset(0 0 0% 0)' });
  gsap.set([loader, curtain], { display: 'none' });
}

// Type one line into its own text node, the block caret riding at its end. A stepped ease
// makes the character count advance one whole character at a time.
function type(line) {
  const text = document.createTextNode('');
  const caret = document.createElement('i');
  caret.className = 'caret';
  line.prepend(caret);
  line.insertBefore(text, caret);
  if (line.dataset.ok) {
    const ok = document.createElement('b');
    ok.textContent = line.dataset.ok;
    line.appendChild(ok);
  }
  const total = line.dataset.text.length;
  const state = { chars: 0 };
  return gsap.to(state, {
    chars: total,
    duration: total * PER_CHAR,
    ease: `steps(${total})`,
    onUpdate() {
      text.data = line.dataset.text.slice(0, Math.round(state.chars));
    },
    onComplete() {
      line.classList.add('is-done');
      caret.remove();
    },
  });
}

function run() {
  const lines = [...loader.querySelectorAll('[data-text]')];
  const timeline = gsap.timeline();
  let at = 0.15;
  lines.forEach((line) => {
    timeline.add(type(line), at);
    at += line.dataset.text.length * PER_CHAR + PAUSE;
  });
  const liftAt = at + HOLD;

  timeline
    // The name fills in as the last line is typed.
    .call(() => word.classList.add('is-live'), null, at - PAUSE)
    // Lift.
    .to(loader, { yPercent: -100, duration: LIFT, ease: EASE }, liftAt)
    .to(curtain, { yPercent: -100, duration: LIFT * 0.85, ease: EASE }, liftAt + TRAIL)
    .add(enter(), liftAt + 0.15)
    .set([loader, curtain], { display: 'none' });
}

// The clock starts when the page has actually loaded, which is what a preloader waits for.
if (reduceMotion) showAtOnce();
else if (document.readyState === 'complete') document.fonts.ready.then(run);
else window.addEventListener('load', () => document.fonts.ready.then(run), { once: true });
