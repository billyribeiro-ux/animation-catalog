/**
 * Echo stack cascade. Seven copies of the headline sit in a column — outline strokes with
 * one solid face among them. A cascade rolls down the stack: each copy dips, overshoots and
 * settles on an elastic ease, starting a beat after the copy above it, so the motion falls
 * through the column like an echo. A slow scaleX shimmer keeps the stack breathing between
 * cascades.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP = 14; // percent of its own height a copy dips
const STAGGER = 0.17; // seconds between copies starting their dip
const DIP = 0.42; // seconds to reach the bottom of the dip
const SETTLE = 1.15; // seconds of elastic settle after the dip
const BREATHE = 0.012; // slow scaleX shimmer on the whole stack, peak
// ---------------------------------------------------------------------------------------------

const copies = gsap.utils.toArray('.copy');
const stack = document.querySelector('[data-stack]');

const tl = gsap.timeline({ repeat: -1 });
copies.forEach((copy, i) => {
  tl.to(copy, { yPercent: DROP, duration: DIP, ease: 'power2.in' }, i * STAGGER)
    .to(copy, { yPercent: 0, duration: SETTLE, ease: 'elastic.out(1.15, 0.42)' }, i * STAGGER + DIP);
});

gsap.to(stack, { scaleX: 1 + BREATHE, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
