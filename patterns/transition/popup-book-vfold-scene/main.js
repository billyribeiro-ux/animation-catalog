/**
 * Pop-up book V-fold transition. Paper towers, an arch and trees rise from the gutter of the
 * flat spread — each piece is a V-fold: two panels rotating about the crease toward the
 * camera, crease shadows and a cast shade growing with the fold. The diorama holds while the
 * chapter copy swaps, then the whole scene flattens back into the next page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLD = 72;        // degrees each panel swings toward the camera
const RISE = 0.4;       // seconds for one piece to rise
const HOLD = 0.47;      // seconds the finished diorama holds before it flattens
const FLATTEN = 0.3;    // seconds the fold-down into the next page takes
// ---------------------------------------------------------------------------------------------

const pieces = gsap.utils.toArray('.piece');
const shades = gsap.utils.toArray('.shade');
const sets = gsap.utils.toArray('[data-set]');
let showing = 0;
let tl = null;

// The last piece starts 0.28s in; the flatten begins once the diorama has held.
const FLATTEN_AT = 0.28 + RISE + HOLD;

function play() {
  const from = sets[showing];
  const to = sets[1 - showing];
  showing = 1 - showing;
  if (tl) tl.kill();

  tl = gsap.timeline();

  // Rise: staggered V-folds out of the gutter, shades spreading under each piece.
  pieces.forEach((piece) => {
    const at = Number(piece.dataset.delay);
    tl.to(piece.querySelector('.pl'), { rotationY: FOLD, duration: RISE, ease: 'power3.out' }, at)
      .to(piece.querySelector('.pr'), { rotationY: -FOLD, duration: RISE, ease: 'power3.out' }, at);
  });
  shades.forEach((shade) => {
    tl.to(shade, { opacity: 0.55, duration: 0.45, ease: 'power2.out' }, Number(shade.dataset.delay));
  });

  // Copy swap while the diorama stands.
  tl.to(from, { autoAlpha: 0, y: -16, duration: 0.24, ease: 'power2.in' }, 0.1)
    .fromTo(to, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 0.62);

  // Flatten: the whole paper scene folds back down into the next page.
  pieces.forEach((piece) => {
    tl.to(piece.querySelector('.pl'), { rotationY: 0, duration: FLATTEN, ease: 'power2.inOut' }, FLATTEN_AT)
      .to(piece.querySelector('.pr'), { rotationY: 0, duration: FLATTEN, ease: 'power2.inOut' }, FLATTEN_AT);
  });
  tl.to(shades, { opacity: 0, duration: 0.24, ease: 'power2.in' }, FLATTEN_AT + 0.02);
}

document.querySelectorAll('.play').forEach((button) => button.addEventListener('click', play));
