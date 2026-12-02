/**
 * Dismissible announcement banner that smoothly collapses its height and fades its content
 * upward so the header and page below glide seamlessly into the reclaimed space.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSE_DURATION = 1.65; // seconds for the banner height to close cleanly
const CONTENT_FADE = 0.72; // seconds for the inner announcement copy to lift and fade
const COLLAPSE_EASE = 'power2.inOut';
const EXPAND_DURATION = 0.75; // seconds when restoring the banner
const EXPAND_EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const banner = document.querySelector('[data-banner]');
const inner = document.querySelector('[data-banner-inner]');
const dismissBtn = document.querySelector('[data-dismiss]');
const restoreBtn = document.querySelector('[data-restore]');

let collapsed = false;
let activeTl = null;

function collapseBanner() {
  if (collapsed) return;
  collapsed = true;
  if (activeTl) activeTl.kill();

  // Lock current pixel height before animating smoothly to zero.
  const currentHeight = banner.getBoundingClientRect().height;
  gsap.set(banner, { height: currentHeight });

  const tl = gsap.timeline();
  activeTl = tl;

  tl.to(
    inner,
    {
      y: -14,
      opacity: 0,
      duration: CONTENT_FADE,
      ease: 'power2.in',
    },
    0
  );

  tl.to(
    banner,
    {
      height: 0,
      borderBottomWidth: 0,
      duration: COLLAPSE_DURATION,
      ease: COLLAPSE_EASE,
    },
    0.05
  );

  tl.to(
    restoreBtn,
    {
      autoAlpha: 1,
      duration: 0.4,
      ease: 'power2.out',
    },
    COLLAPSE_DURATION - 0.3
  );
}

function restoreBanner() {
  if (!collapsed) return;
  collapsed = false;
  if (activeTl) activeTl.kill();

  const targetHeight = inner.getBoundingClientRect().height;
  const tl = gsap.timeline();
  activeTl = tl;

  tl.to(restoreBtn, { autoAlpha: 0, duration: 0.25 }, 0);
  tl.to(
    banner,
    {
      height: targetHeight,
      borderBottomWidth: 1,
      duration: EXPAND_DURATION,
      ease: EXPAND_EASE,
      onComplete: () => gsap.set(banner, { height: 'auto' }),
    },
    0
  );
  tl.fromTo(
    inner,
    { y: -12, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.5, ease: 'power2.out' },
    0.2
  );
}

dismissBtn.addEventListener('click', collapseBanner);
restoreBtn.addEventListener('click', restoreBanner);
