/**
 * Floating pill navigation with a sliding active item. The highlight is one shape whose left and
 * right edges are tweened separately: the leading edge sets off first and arrives early, the
 * trailing edge follows on a longer tween, so the pill stretches across both items and then
 * contracts onto the new one. The section copy and picture crossfade underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LEAD = 0.5; // seconds for the leading edge of the highlight to reach its item
const LEAD_EASE = 'power3.out'; // curve of the leading edge
const TRAIL = 0.85; // seconds for the trailing edge to catch up, which makes the pill stretch
const TRAIL_EASE = 'power3.inOut'; // curve of the trailing edge
const VIEW_OUT = 0.3; // seconds for the outgoing copy to leave
const VIEW_IN = 0.9; // seconds for the incoming copy and picture to arrive
const VIEW_DELAY = 0.21; // seconds before the incoming section starts arriving
// ---------------------------------------------------------------------------------------------

const nav = document.querySelector('[data-nav]');
const thumb = document.querySelector('[data-thumb]');
const items = gsap.utils.toArray('[data-item]');
const views = gsap.utils.toArray('[data-view]');
const images = gsap.utils.toArray('[data-image]');
const index = document.querySelector('[data-index]');

const edgesOf = (item) => ({ left: item.offsetLeft, right: nav.clientWidth - item.offsetLeft - item.offsetWidth });
const snapTo = (item) => gsap.set(thumb, edgesOf(item));
let current = items[0];
snapTo(current);

const select = (next) => {
  if (next === current) return;
  const from = items.indexOf(current);
  const to = items.indexOf(next);
  const forward = to > from;
  const edges = edgesOf(next);
  const lead = forward ? 'right' : 'left';
  const trail = forward ? 'left' : 'right';

  gsap.to(thumb, { [lead]: edges[lead], duration: LEAD, ease: LEAD_EASE, overwrite: 'auto' });
  gsap.to(thumb, { [trail]: edges[trail], duration: TRAIL, ease: TRAIL_EASE, overwrite: 'auto' });

  gsap.killTweensOf([views[from], views[to], images[from], images[to]]);
  gsap.to(views[from], { autoAlpha: 0, y: -18, duration: VIEW_OUT, ease: 'power2.in' });
  gsap.fromTo(views[to], { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: VIEW_IN, ease: 'power3.out', delay: VIEW_DELAY });
  gsap.to(images[from], { autoAlpha: 0, scale: 1.06, duration: VIEW_IN, ease: 'power2.inOut' });
  gsap.fromTo(images[to], { autoAlpha: 0, scale: 1.12 }, { autoAlpha: 1, scale: 1, duration: VIEW_IN, ease: 'power3.out' });

  current = next;
  items.forEach((item) => item.classList.toggle('is-active', item === next));
  index.textContent = String(to + 1).padStart(2, '0');
};

items.forEach((item) => item.addEventListener('click', (event) => event.preventDefault() || select(item)));
window.addEventListener('resize', () => snapTo(current));
