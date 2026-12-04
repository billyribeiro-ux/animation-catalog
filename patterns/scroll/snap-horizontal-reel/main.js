/**
 * Horizontal scroll-snap filmstrip. The strip itself is a native snap container
 * (scroll-snap-type: x mandatory, frames snap to centre), and the page's vertical scroll is
 * copied into its scrollLeft, so the reel advances as the page scrolls — including
 * programmatic window.scrollTo. The frame nearest the strip's centre is lifted: full colour,
 * full opacity, level, with an amber hairline and a deep shadow, while its neighbours recede.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRAVEL_VH = 460; // page height in viewport heights = length of the scroll drive
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const frames = [...strip.querySelectorAll('.frame')];
const indexEl = document.querySelector('[data-index]');
const fill = document.querySelector('[data-fill]');
const dots = [...document.querySelectorAll('[data-dots] i')];

function nearestFrame() {
  const center = strip.scrollLeft + strip.clientWidth / 2;
  let best = 0;
  let bestDistance = Infinity;
  frames.forEach((frame, i) => {
    const frameCenter = frame.offsetLeft + frame.offsetWidth / 2;
    const distance = Math.abs(frameCenter - center);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  return best;
}

function paint() {
  const best = nearestFrame();
  frames.forEach((frame, i) => frame.classList.toggle('is-live', i === best));
  dots.forEach((dot, i) => dot.classList.toggle('on', i === best));
  indexEl.textContent = String(best + 1).padStart(2, '0');
}

const onScroll = () => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  strip.scrollLeft = progress * (strip.scrollWidth - strip.clientWidth);
  fill.style.transform = `scaleX(${progress})`;
  paint();
};

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
strip.addEventListener('scroll', paint, { passive: true }); // a reader wheeling the strip natively
onScroll();
