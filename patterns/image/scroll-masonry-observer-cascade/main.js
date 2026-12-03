/**
 * Masonry cascade driven by IntersectionObserver.
 *
 * A CSS-columns masonry wall starts fully hidden. Each item that enters the viewport rises
 * into place; items discovered in the same observer callback are sorted top-to-bottom and
 * staggered a beat apart, so every screenful assembles as a cascade rather than popping in.
 * Each item reveals once, like a real gallery hang.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STAGGER = 0.07; // seconds between items discovered together
const DURATION = 0.9; // seconds for one item to rise into place
const RISE = 46; // px each item travels up while fading in
const LEAD = '-10%'; // rootMargin bottom: trigger just before the item truly enters
// -----------------------------------------------------------------------------------------------

const items = [...document.querySelectorAll('.item')];
items.forEach((item) => gsap.set(item, { autoAlpha: 0, y: RISE }));

const observer = new IntersectionObserver(
  (entries) => {
    const entering = entries
      .filter((entry) => entry.isIntersecting && !entry.target.dataset.shown)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    entering.forEach((entry, index) => {
      entry.target.dataset.shown = '1';
      gsap.to(entry.target, {
        autoAlpha: 1,
        y: 0,
        duration: DURATION,
        ease: 'power3.out',
        delay: index * STAGGER,
      });
    });
  },
  { rootMargin: `0px 0px ${LEAD} 0px` }
);
items.forEach((item) => observer.observe(item));
