/**
 * Seamless marquee. The track holds two identical groups and travels exactly one group
 * width — xPercent -50 of itself — before repeating, so the wrap lands on the seam and the
 * band never shows an edge. Travelling right starts from -50 instead, so the left edge
 * stays covered through the whole cycle. Being percent-based, it stays seamless on resize.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SECONDS_PER_LOOP = 22; // seconds for one full group width to pass
const DIRECTION = -1;        // -1 travels left, 1 travels right
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');

const from = DIRECTION === 1 ? -50 : 0;
gsap.fromTo(track, { xPercent: from }, { xPercent: from - DIRECTION * 50, duration: SECONDS_PER_LOOP, ease: 'none', repeat: -1 });
