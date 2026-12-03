/**
 * Directional underline wipe.
 *
 * Each link owns a 2px rule scaled to zero. On pointerenter the rule's transform origin is
 * pinned to the side the pointer came from and it draws in; on pointerleave the origin is
 * repinned to the side the pointer leaves by and the rule wipes out that way. Sibling links
 * dim so the active rule reads as the only live element in the list.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IN_DURATION = 0.5; // seconds for the underline to draw in
const OUT_DURATION = 0.45; // seconds for the underline to wipe out
const EASE_IN = 'power3.out';
const EASE_OUT = 'power3.in';
const SIBLING_DIM = 0.32; // opacity of the links that are not hovered
const SIBLING_TIME = 0.4; // seconds for the dim / undim of siblings
// ---------------------------------------------------------------------------------------------

const menu = document.querySelector('.menu');
const items = [...menu.querySelectorAll('.item')];

// Which side of the element is the pointer closest to, in travel terms?
const travelSide = (event, el) => {
  const r = el.getBoundingClientRect();
  const dx = event.clientX - (r.left + r.width / 2);
  const dy = event.clientY - (r.top + r.height / 2);
  if (Math.abs(dx) / r.width > Math.abs(dy) / r.height) return dx > 0 ? 'right' : 'left';
  // Vertical entries resolve to the nearest horizontal end, so the line still reads as
  // drawing from where the visitor actually is.
  return event.clientX < r.left + r.width / 2 ? 'left' : 'right';
};

items.forEach((item) => {
  const line = item.querySelector('.line');
  item.addEventListener('mouseenter', (event) => {
    const origin = travelSide(event, item);
    gsap.killTweensOf(line);
    gsap.set(line, { scaleX: 0, transformOrigin: `${origin} center` });
    gsap.to(line, { scaleX: 1, duration: IN_DURATION, ease: EASE_IN });
    items.forEach((other) => {
      gsap.to(other, { opacity: other === item ? 1 : SIBLING_DIM, duration: SIBLING_TIME, overwrite: 'auto' });
    });
  });
  item.addEventListener('mouseleave', (event) => {
    const origin = travelSide(event, item);
    gsap.killTweensOf(line);
    gsap.set(line, { transformOrigin: `${origin} center` });
    gsap.to(line, { scaleX: 0, duration: OUT_DURATION, ease: EASE_OUT });
    items.forEach((other) => {
      gsap.to(other, { opacity: 1, duration: SIBLING_TIME, overwrite: 'auto' });
    });
  });
});
