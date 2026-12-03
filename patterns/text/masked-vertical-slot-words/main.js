/**
 * Masked vertical slot words: a rotating hero phrase swaps its central verb vertically inside
 * a tight overflow-hidden baseline window, smoothly adapting width to each word before looping.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 0.42; // seconds each verb stays still before rolling
const ROLL_DURATION = 0.64; // seconds to roll vertically to the next verb
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const windowEl = document.querySelector('[data-window]');
const reel = document.querySelector('[data-reel]');
const words = [...reel.querySelectorAll('.slot-word')];
const pips = [...document.querySelectorAll('[data-pips] .pip')];
const uniqueCount = words.length - 1; // last word clones the first for seamless wrap
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let tl = null;

function setPip(index) {
  const active = index % uniqueCount;
  pips.forEach((pip, i) => pip.classList.toggle('active', i === active));
}

function measureWordWidths() {
  // Measure each word's natural inline width without disturbing the clip window.
  const prevWidth = windowEl.style.width;
  windowEl.style.width = 'auto';
  const widths = words.map((word) => {
    const range = document.createRange();
    range.selectNodeContents(word);
    return Math.ceil(range.getBoundingClientRect().width) + 10;
  });
  windowEl.style.width = prevWidth;
  return widths;
}

function build() {
  if (tl) tl.kill();

  const widths = measureWordWidths();
  const rowHeight = words[0].getBoundingClientRect().height;

  gsap.set(reel, { y: 0 });
  gsap.set(windowEl, { width: widths[0] });
  setPip(0);

  if (reduced) return;

  tl = gsap.timeline({ repeat: -1 });
  let cursor = HOLD;

  for (let i = 1; i <= uniqueCount; i++) {
    tl.to(
      reel,
      {
        y: -i * rowHeight,
        duration: ROLL_DURATION,
        ease: EASE,
        onStart: () => setPip(i),
      },
      cursor
    );
    tl.to(
      windowEl,
      {
        width: widths[i],
        duration: ROLL_DURATION * 0.85,
        ease: EASE,
      },
      cursor
    );
    cursor += ROLL_DURATION + HOLD;
  }

  // Snap imperceptibly from the duplicate last item back to index 0.
  tl.set(reel, { y: 0 }, cursor);
}

document.fonts.ready.then(() => {
  build();
  window.addEventListener('resize', build);
});
