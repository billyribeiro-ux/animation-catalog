/**
 * Sidebar collapse to an icon rail. One gsap tween animates the sidebar's width while the
 * labels fade and slide out on a faster, earlier curve; the group titles leave thin divider
 * lines behind (their ::after rule), so the rail still reads as grouped sections. Clicking
 * the same control expands everything back. The content area is a flex sibling, so it
 * reflows for free as the rail narrows.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIDTH_OPEN = 252; // expanded sidebar width, px
const WIDTH_CLOSED = 76; // icon-rail width, px
const DURATION = 1.8; // seconds for the whole collapse or expand
const EASE = 'power3.inOut'; // shared curve for width and icon rotation
// ---------------------------------------------------------------------------------------------

const sidebar = document.querySelector('[data-sidebar]');
const button = document.querySelector('[data-collapse]');
const labels = [...sidebar.querySelectorAll('[data-shrink]')];

let open = true;

button.addEventListener('click', () => {
  open = !open;

  gsap.to(sidebar, { width: open ? WIDTH_OPEN : WIDTH_CLOSED, duration: DURATION, ease: EASE });
  gsap.to(button, { rotate: open ? 0 : 180, duration: DURATION, ease: EASE });

  if (open) {
    gsap.to(labels, {
      autoAlpha: 1,
      x: 0,
      duration: DURATION * 0.45,
      ease: 'power2.out',
      delay: DURATION * 0.3,
    });
  } else {
    gsap.to(labels, {
      autoAlpha: 0,
      x: -10,
      duration: DURATION * 0.4,
      ease: 'power2.in',
    });
  }
});
