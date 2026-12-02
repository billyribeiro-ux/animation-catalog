/**
 * Sidebar collapse: one paused timeline holds the whole collapse, so the handle simply plays it
 * or runs it backwards. The rail's width changes, every row's left padding shifts so its icon
 * ends up centred, and the labels leave early, which means they return late on the way out.
 *
 * The main area is a fluid grid, so it widens on its own as the sidebar lets go of the space.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.6; // seconds for the sidebar to change width
const EASE = 'power3.inOut'; // curve of the width change
const COLLAPSED = 76; // sidebar width in pixels once collapsed, enough for one icon
const FADE = 0.2; // seconds for labels to leave when collapsing (they return late when expanding)
const SLIDE = -8; // pixels labels slide toward their icons as they leave
const STAGGER = 0.012; // seconds between one label leaving and the next
// Left padding once collapsed, so each icon sits centred in the narrow rail.
const INSET = { link: 28, brand: 24, user: 22 };
// ---------------------------------------------------------------------------------------------

const rail = document.querySelector('[data-rail]');
const handle = document.querySelector('[data-handle]');

const timeline = gsap.timeline({ paused: true, defaults: { duration: DURATION, ease: EASE } });
timeline
  .to(rail, { width: COLLAPSED }, 0)
  .to('.link', { paddingLeft: INSET.link }, 0)
  .to('[data-brand]', { paddingLeft: INSET.brand }, 0)
  .to('[data-user]', { paddingLeft: INSET.user }, 0)
  .to('[data-label]', { autoAlpha: 0, x: SLIDE, duration: FADE, ease: 'power2.in', stagger: STAGGER }, 0)
  .to(handle, { rotation: 180, duration: DURATION * 0.7, ease: 'power2.inOut' }, 0);

let collapsed = false;
const toggle = () => {
  collapsed = !collapsed;
  handle.setAttribute('aria-expanded', String(!collapsed));
  handle.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
  if (collapsed) timeline.play();
  else timeline.reverse();
};
handle.addEventListener('click', toggle);
