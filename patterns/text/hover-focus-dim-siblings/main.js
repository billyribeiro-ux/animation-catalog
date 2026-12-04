/**
 * Focus dim siblings. A menu list where the hovered line keeps full presence while every
 * other line recedes: opacity drops, a soft blur diffuses the type, and the focused line
 * eases a step to the right and warms to the accent colour while its meta note fades in.
 * Focus follows pointerover, and leaving the list restores the whole index.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DIM_OPACITY = 0.16; // opacity of the lines that lose focus
const DIM_BLUR = 4;       // px of blur on the lines that lose focus
const FOCUS_SHIFT = 12;   // px the focused line eases to the right
const DURATION = 0.55;    // seconds for each focus change
const ACCENT = '#d9a04b';
const INK = '#f0eae0';
// -----------------------------------------------------------------------------------------------

const menu = document.querySelector('[data-menu]');
const items = [...menu.querySelectorAll('.item')];

items.forEach((item) => {
  gsap.set(item.querySelector('.meta'), { opacity: 0, x: -10 });
});

let active = -1;

function focus(index) {
  if (index === active) return;
  active = index;
  items.forEach((item, i) => {
    const on = i === index;
    gsap.to(item, {
      opacity: on ? 1 : DIM_OPACITY,
      filter: on ? 'blur(0px)' : `blur(${DIM_BLUR}px)`,
      x: on ? FOCUS_SHIFT : 0,
      duration: DURATION,
      ease: 'power2.out',
      overwrite: 'auto',
    });
    gsap.to(item.querySelector('.label'), { color: on ? ACCENT : INK, duration: DURATION, overwrite: 'auto' });
    gsap.to(item.querySelector('.no'), { color: on ? ACCENT : '#77716a', duration: DURATION, overwrite: 'auto' });
    gsap.to(item.querySelector('.meta'), {
      opacity: on ? 1 : 0,
      x: on ? 0 : -10,
      duration: DURATION,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  });
}

menu.addEventListener('pointerover', (event) => {
  const item = event.target.closest('.item');
  if (item) focus(items.indexOf(item));
});
menu.addEventListener('pointerleave', () => focus(-1));
