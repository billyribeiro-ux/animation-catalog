/**
 * Word cycle lift. The preloader cycles four brand words rapidly through a clipped
 * window — each word rises in from below, holds a beat, and rolls out the top while the
 * next enters from below — then the whole panel lifts like a stage curtain (accent hem
 * leading) over a lagging second layer to reveal the page. A marquee keeps the page
 * alive after the reveal.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['Signal', 'Structure', 'Surface', 'System'];
const W_IN = 0.34; // seconds a word takes to rise in
const W_HOLD = 0.06; // seconds it rests before rolling out
const W_OUT = 0.26; // seconds it takes to roll out the top
const STEP = 0.5; // seconds between the start of consecutive words
const BEAT = 0.35; // seconds after the last word before the curtain lifts
const LIFT = 1.15; // seconds for the curtain to lift
const LIFT_EASE = 'power4.inOut';
const MARQUEE_SECONDS = 22;
// ---------------------------------------------------------------------------------------------

const loader = document.querySelector('[data-loader]');
const backdrop = document.querySelector('[data-backdrop]');
const idx = document.querySelector('[data-idx]');
const buckets = [document.querySelector('[data-word-a]'), document.querySelector('[data-word-b]')];
const replay = document.querySelector('[data-replay]');
const mtrack = document.querySelector('[data-mtrack]');
const inEls = [...document.querySelectorAll('[data-in]')];
const pad = (n) => String(n).padStart(2, '0');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.to(mtrack, { xPercent: -50, duration: MARQUEE_SECONDS, ease: 'none', repeat: -1 });

let revealed = false;

function play(firstTime) {
  replay.hidden = true;
  loader.style.visibility = 'visible';
  gsap.set(loader, { yPercent: 0 });
  gsap.set(backdrop, { yPercent: 0 });

  if (firstTime && !reduced) {
    gsap.set(inEls, { autoAlpha: 0, y: 34 });
  }

  if (reduced) {
    loader.style.visibility = 'hidden';
    replay.hidden = false;
    return;
  }

  const tl = gsap.timeline({
    onComplete() {
      loader.style.visibility = 'hidden';
      backdrop.style.visibility = 'hidden';
      replay.hidden = false;
    },
  });

  WORDS.forEach((word, i) => {
    const el = buckets[i % 2];
    const at = i * STEP;
    tl.call(() => {
      el.textContent = word;
      idx.textContent = `${pad(i + 1)} — ${pad(WORDS.length)}`;
    }, null, at);
    tl.fromTo(el, { yPercent: 108 }, { yPercent: 0, duration: W_IN, ease: 'power2.out' }, at);
    tl.to(el, { yPercent: -108, duration: W_OUT, ease: 'power3.in' }, at + W_IN + W_HOLD);
  });

  const liftAt = WORDS.length * STEP + BEAT;
  tl.to(loader, { yPercent: -101, duration: LIFT, ease: LIFT_EASE }, liftAt)
    .to(backdrop, { yPercent: -101, duration: LIFT, ease: LIFT_EASE }, liftAt + 0.12);
  if (firstTime) {
    tl.to(inEls, { autoAlpha: 1, y: 0, stagger: 0.1, duration: 0.9, ease: 'power3.out' }, liftAt + 0.25);
  }
}

play(true);
replay.addEventListener('click', () => play(false));
