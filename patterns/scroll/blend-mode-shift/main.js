/**
 * Blend mode shift. A fixed display word keeps its place while four backdrops scroll under it.
 * A throttled scroll handler finds the section that owns the viewport centre and assigns that
 * section's mix-blend-mode to the word, so the fill is constant and only the rule for merging
 * it with the page ever changes. The word sits in the root stacking context — no z-index,
 * transform or filter on its ancestors — or the blending would be isolated to a transparent
 * parent and silently do nothing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SECTION_BLENDS = ['screen', 'difference', 'multiply', 'exclusion'];
const WORD_COLOR = '#3145ff'; // chosen to stay legible under all four blend modes
const THROTTLE = 80; // minimum milliseconds between blend checks while scrolling
// ---------------------------------------------------------------------------------------------

const sections = [...document.querySelectorAll('[data-blend]')];
const word = document.querySelector('[data-word]');
const modeLabel = document.querySelector('[data-mode]');

word.style.color = WORD_COLOR;

let activeIndex = -1;
let lastRun = 0;
let scheduled = 0;

function update() {
  scheduled = 0;
  const centre = window.innerHeight / 2;
  let index = sections.length - 1;
  for (let i = 0; i < sections.length; i++) {
    const rect = sections[i].getBoundingClientRect();
    if (rect.top <= centre && rect.bottom > centre) {
      index = i;
      break;
    }
  }
  if (index === activeIndex) return;
  activeIndex = index;
  const blend = SECTION_BLENDS[index] || 'normal';
  word.style.mixBlendMode = blend;
  modeLabel.textContent = blend;
}

function requestUpdate() {
  const now = performance.now();
  if (now - lastRun < THROTTLE) {
    if (!scheduled) scheduled = requestAnimationFrame(update);
    return;
  }
  lastRun = now;
  update();
}

window.addEventListener('scroll', requestUpdate, { passive: true });
window.addEventListener('resize', requestUpdate);
update();
