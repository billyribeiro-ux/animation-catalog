/**
 * Glassmorphism shimmer. The specular band is a diagonal linear gradient whose centre follows
 * the pointer across the card with a light ease; its opacity rises while the pointer is over
 * the card, and the card's border brightens with it. Both the gradient string and the border
 * colour are written directly to the sheen layer and the card each tick — no CSS variables
 * inside gradient stops — so the band reliably paints and reliably moves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.16; // per-tick follow factor for the band position
const SHINE_IN = 0.09; // per-tick factor for the specular layer fading in and out
const REST_SP = 14; // band position in % when the pointer is elsewhere
const SP_MIN = 8; // how far left the band centre can travel, in % of the card
const SP_MAX = 92; // how far right the band centre can travel, in % of the card
const BAND_HALF = 14; // half-width of the band in % of the card
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-glass-card]');
const sheen = card.querySelector('.sheen');

// Pin the sheen layer inline: the stylesheet's `.glass-card > *` rule would otherwise win
// the cascade over `.sheen` (same specificity, later in source) and collapse it to a 0x0
// relative box whose gradient never paints.
sheen.style.cssText = 'position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:0;opacity:0;';

let targetSp = REST_SP;
let sp = REST_SP;
let targetShine = 0;
let shine = 0;

card.addEventListener('pointermove', (event) => {
  const rect = card.getBoundingClientRect();
  const ratio = (event.clientX - rect.left) / rect.width;
  targetSp = gsap.utils.clamp(SP_MIN, SP_MAX, ratio * 100);
  targetShine = 1;
});
card.addEventListener('pointerleave', () => {
  targetShine = 0;
  targetSp = REST_SP;
});

gsap.ticker.add(() => {
  sp += (targetSp - sp) * FOLLOW;
  shine += (targetShine - shine) * SHINE_IN;
  const centre = Math.round(sp * 100) / 100;
  const low = Math.max(1, centre - BAND_HALF);
  const high = Math.min(99, centre + BAND_HALF);
  sheen.style.opacity = shine.toFixed(3);
  sheen.style.backgroundImage =
    `linear-gradient(105deg, transparent 12%, rgba(255,255,255,0.16) ${low.toFixed(2)}%, ` +
    `rgba(255,255,255,0.75) ${centre.toFixed(2)}%, rgba(255,255,255,0.16) ${high.toFixed(2)}%, transparent 88%)`;
  card.style.borderColor = `rgba(255,255,255,${(0.42 + 0.33 * shine).toFixed(3)})`;
});
