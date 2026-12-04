/**
 * Snap carousel with centre scaling. The strip is a native CSS scroll-snap container; the
 * page's vertical scroll is copied into its scrollLeft so the row advances with the page,
 * including programmatic window.scrollTo. Every frame's distance from the strip's centre is
 * measured each update and turned into a continuous scale and opacity falloff, so the
 * centred card reads full size while its flanks recede — no class flips mid-travel.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRAVEL_VH = 460; // page height in viewport heights = length of the scroll drive
const FALLOFF = 0.62; // share of the strip width over which the centre influence fades
const SCALE_STEP = 0.16; // how much a fully off-centre card shrinks
const DIM_STEP = 0.5; // how much a fully off-centre card dims
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const cards = [...strip.querySelectorAll('.card')];
const indexEl = document.querySelector('[data-index]');
const dots = [...document.querySelectorAll('[data-dots] i')];

function paint() {
  const center = strip.scrollLeft + strip.clientWidth / 2;
  const span = strip.clientWidth * FALLOFF;
  let best = 0;
  let bestDistance = Infinity;
  cards.forEach((card, i) => {
    const cardCenter = card.offsetLeft + card.offsetWidth / 2;
    const distance = Math.abs(cardCenter - center);
    const falloff = Math.min(1, distance / span);
    card.style.transform = `scale(${(1 - falloff * SCALE_STEP).toFixed(4)})`;
    card.style.opacity = (1 - falloff * DIM_STEP).toFixed(3);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  cards.forEach((card, i) => card.classList.toggle('is-live', i === best));
  dots.forEach((dot, i) => dot.classList.toggle('on', i === best));
  indexEl.textContent = String(best + 1).padStart(2, '0');
}

const onScroll = () => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  strip.scrollLeft = progress * (strip.scrollWidth - strip.clientWidth);
  paint();
};

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
strip.addEventListener('scroll', paint, { passive: true }); // a reader wheeling the strip natively
onScroll();
