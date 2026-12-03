/**
 * Outline/fill alternating marquee. The band's words alternate between a transparent
 * outline (webkit-text-stroke in em, so it scales with the type) and a solid fill, with the
 * final word carrying the accent stroke. Underneath it is the same seamless duplicated
 * track as the base marquee: two identical groups, xPercent -50 per loop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SECONDS_PER_LOOP = 26; // seconds for one full group width to pass
const DIRECTION = -1;        // -1 travels left, 1 travels right
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');

const from = DIRECTION === 1 ? -50 : 0;
gsap.fromTo(track, { xPercent: from }, { xPercent: from - DIRECTION * 50, duration: SECONDS_PER_LOOP, ease: 'none', repeat: -1 });
