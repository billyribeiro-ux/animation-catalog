/**
 * Floating cards with depth cues. Each plate in the article carries a speed:
 * plates slower than the page trail behind and read as far away (drawn slightly
 * smaller), plates faster than the page run ahead and read as near (drawn
 * slightly larger). The drift is a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRAVEL = 520; // px of drift spanned by a full unit of speed difference
const ANCHOR = 0.38; // article passage fraction where a card sits in its laid-out slot
const SCALE_CUE = 0.35; // how strongly speed maps to the scale depth cue
// ---------------------------------------------------------------------------------------------

const article = document.querySelector('.archive');
const plates = [...document.querySelectorAll('.plate')].map((el) => {
  const speed = +el.dataset.speed;
  return { el, speed, scale: 1 + (speed - 1) * SCALE_CUE };
});

let top = 0;
let height = 1;

function measure() {
  const rect = article.getBoundingClientRect();
  top = rect.top + window.scrollY;
  height = article.offsetHeight;
}

function frame() {
  const vh = window.innerHeight;
  const p = Math.min(1, Math.max(0, (window.scrollY + vh - top) / (height + vh)));
  for (const { el, speed, scale } of plates) {
    const y = (speed - 1) * TRAVEL * (p - ANCHOR);
    el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
  }
}

window.addEventListener('resize', () => {
  measure();
  frame();
});
measure();
frame();
function loop() {
  frame();
  requestAnimationFrame(loop);
}
loop();
