/**
 * Sticker peel reveal. The label is cut into thin vertical slices that all carry the same
 * full-size artwork, offset so together they read as one printed sticker. Clicking folds the
 * slices one after another around their left edge under a shared perspective, so the label
 * curls up and over like a real peel while a shading pass tracks the curl; the stamped word
 * set underneath is exposed as the fold passes. Clicking again sticks it back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLICES = 14;      // vertical slices the label is cut into
const STAGGER = 0.06;   // seconds between the folds of neighbouring slices
const FOLD_TIME = 0.8;  // seconds one slice takes to fold over
const FOLD_ANGLE = 172; // degrees each slice turns (180 lies perfectly flat)
const LIFT = -14;       // px the peeled label rises as it comes off
// ---------------------------------------------------------------------------------------------

const ART =
  '<span class="tag">fresh drop</span>' +
  '<span class="word">SOON</span>' +
  '<span class="gem" aria-hidden="true"></span>';

const wrap = document.querySelector('[data-sticker]');
const face = wrap.querySelector('.sticker');
const host = wrap.querySelector('[data-slices]');
const shadow = wrap.querySelector('[data-shadow]');

const slices = [];
for (let i = 0; i < SLICES; i++) {
  const slice = document.createElement('div');
  slice.className = 'slice';
  slice.style.width = (100 / SLICES) + '%';

  const front = document.createElement('div');
  front.className = 'face';
  const art = document.createElement('div');
  art.className = 'art';
  art.style.width = (SLICES * 100) + '%'; // one sticker-width, measured against the slice
  art.style.left = (i * -100) + '%';      // shifted so this slice shows its own strip
  art.innerHTML = ART;
  front.appendChild(art);
  const shade = document.createElement('div');
  shade.className = 'shade';
  front.appendChild(shade);

  const back = document.createElement('div');
  back.className = 'backface';

  slice.append(front, back);
  host.appendChild(slice);
  slices.push({ slice, shade });
}

// The whole peel is choreographed up front on one paused timeline, then played or reversed.
const tl = gsap.timeline({ paused: true });
tl.to(face, { y: LIFT, rotation: 4, duration: 1.4, ease: 'power1.out' }, 0);
tl.to(shadow, { opacity: 0.55, duration: 0.35, ease: 'power1.out' }, 0)
  .to(shadow, { opacity: 0, duration: 1.15, ease: 'power1.in' }, 0.55);

slices.forEach((item, index) => {
  // index 0 is the leftmost slice; the fold starts at the right edge and travels left, and
  // each folded slice is raised in stacking order so the last one folded sits on top. Each
  // slice also slides index strip-widths toward the sticker's left edge while it folds, so
  // the folded strips pile into one narrow curl there instead of tiling the old footprint
  // and keeping the stamped word covered.
  const at = (SLICES - 1 - index) * STAGGER;
  tl.set(item.slice, { zIndex: SLICES - index }, at);
  tl.to(item.slice, { rotationY: FOLD_ANGLE, xPercent: -index * 100, duration: FOLD_TIME, ease: 'power2.in' }, at);
  tl.to(item.shade, { opacity: 0.55, duration: FOLD_TIME * 0.45, ease: 'power1.in' }, at);
  tl.to(item.shade, { opacity: 0.16, duration: FOLD_TIME * 0.55, ease: 'power1.out' }, at + FOLD_TIME * 0.45);
});

let peeled = false;
wrap.addEventListener('click', () => {
  if (peeled) tl.reverse();
  else tl.play();
  peeled = !peeled;
});
