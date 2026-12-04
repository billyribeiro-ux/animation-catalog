/**
 * Dual-image crossfade. Two photographs are stacked in the card; hovering crossfades the
 * alternate studio angle over the front shot while the incoming image settles from a slight
 * zoom, and the corner badge swaps labels midway. Reverses, faster, on leave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FADE = 1.9; // seconds for the full crossfade
const FADE_BACK = 1.1; // implied by the reverse speed below
const ALT_ZOOM = 1.06; // the studio angle starts slightly zoomed and settles
const LEAVE_SPEED = 1.8; // how much faster the fade-back runs
const SWAP_AT = 0.38; // share of the fade when the badge label swaps
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('.card');
const alt = card.querySelector('.alt');
const labelFront = card.querySelector('[data-label-front]');
const labelAlt = card.querySelector('[data-label-alt]');

const swap = gsap.timeline({ paused: true });
swap
  .to(alt, { autoAlpha: 1, scale: 1, duration: FADE, ease: 'power2.inOut' }, 0)
  .to(labelFront, { autoAlpha: 0, duration: 0.45, ease: 'power1.inOut' }, FADE * SWAP_AT)
  .fromTo(
    labelAlt,
    { autoAlpha: 0, yPercent: 40 },
    { autoAlpha: 1, yPercent: 0, duration: 0.45, ease: 'power1.out', immediateRender: false },
    FADE * SWAP_AT + 0.15
  );

card.addEventListener('pointerenter', () => swap.timeScale(1).play());
card.addEventListener('pointerleave', () => swap.timeScale(LEAVE_SPEED).reverse());
