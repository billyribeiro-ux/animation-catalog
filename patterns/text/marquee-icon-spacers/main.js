/**
 * Icon-spacer marquee. Inline SVG marks — a four-point sparkle and an open ring that slowly
 * counter-rotate — are interleaved between the words at the same em scale as the type, so
 * the strip reads as type plus ornament rather than a plain ticker. Two seamless duplicated
 * tracks: the big band leftward, a lighter band below answering rightward.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRIMARY_SECONDS = 26;  // seconds per group width, big band (leftward)
const SECONDARY_SECONDS = 32; // seconds per group width, light band (rightward)
const MARK_TURN = 12;         // seconds for a sparkle to make one turn
// ---------------------------------------------------------------------------------------------

const run = (selector, seconds, direction) => {
  const track = document.querySelector(selector);
  const from = direction === 1 ? -50 : 0;
  gsap.fromTo(track, { xPercent: from }, { xPercent: from - direction * 50, duration: seconds, ease: 'none', repeat: -1 });
};

run('[data-track-a]', PRIMARY_SECONDS, -1);
run('[data-track-b]', SECONDARY_SECONDS, 1);
