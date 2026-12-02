/**
 * Off-canvas menu with a push. One paused timeline moves the whole page to the right while it
 * shrinks a little, rounds its corners and dims, uncovering the menu that sits beneath its
 * left edge. The links then rise in, a beat apart.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PUSH = 0.9; // seconds for the page to slide aside
const PAGE_SCALE = 0.94; // scale of the page once it is pushed aside
const RADIUS = 20; // px corner radius the page gains while pushed
const DIM = 0.56; // opacity of the shade over the pushed page
const LINKS_START = 0.42; // seconds after opening that the first link begins to rise
const LINK = 0.7; // seconds for one link to arrive
const STAGGER = 0.06; // seconds between links
const LINK_RISE = 32; // px each link starts below its place
const EASE = 'power4.inOut'; // curve of the push
const CLOSE_SPEED = 1.4; // timeScale of the reversed timeline
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const page = document.querySelector('[data-page]');
const dim = document.querySelector('[data-dim]');
const menu = document.querySelector('[data-menu]');
const toggle = document.querySelector('[data-toggle]');
const links = gsap.utils.toArray('[data-menu-link]');
const meta = document.querySelector('[data-menu-meta]');

// Under reduced motion every move takes no time, so the menu still opens and closes.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

let isOpen = false;
gsap.set(page, { transformOrigin: '0% 50%' });
menu.inert = true;

const timeline = gsap.timeline({
  paused: true,
  onReverseComplete: () => {
    timeline.timeScale(1);
    root.removeAttribute('data-open');
    root.style.overflow = '';
    menu.inert = true;
    toggle.focus({ preventScroll: true });
  },
});

timeline
  .set(menu, { visibility: 'visible' }, 0)
  .to(
    page,
    {
      x: () => menu.offsetWidth,
      scale: PAGE_SCALE,
      borderTopLeftRadius: RADIUS,
      borderBottomLeftRadius: RADIUS,
      boxShadow: '-32px 0 64px rgb(0 0 0 / 0.45)',
      duration: seconds(PUSH),
      ease: EASE,
    },
    0,
  )
  .to(dim, { opacity: DIM, duration: seconds(PUSH * 0.9), ease: 'power2.inOut' }, 0)
  .fromTo(
    links,
    { y: LINK_RISE, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: seconds(LINK), ease: 'power3.out', stagger: seconds(STAGGER) },
    seconds(LINKS_START),
  )
  .fromTo(
    meta,
    { autoAlpha: 0 },
    { autoAlpha: 1, duration: seconds(0.5), ease: 'power2.out' },
    seconds(LINKS_START + STAGGER * links.length),
  );

function open() {
  if (isOpen) return;
  isOpen = true;
  root.setAttribute('data-open', '');
  root.style.overflow = 'hidden';
  menu.inert = false;
  toggle.setAttribute('aria-expanded', 'true');
  timeline.timeScale(1).play();
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  toggle.setAttribute('aria-expanded', 'false');
  timeline.timeScale(CLOSE_SPEED).reverse();
}

toggle.addEventListener('click', () => (isOpen ? close() : open()));
dim.addEventListener('click', close);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});

// A destination is chosen: dismiss the menu rather than jump the page underneath it.
links.forEach((link) =>
  link.addEventListener('click', (event) => {
    event.preventDefault();
    close();
  }),
);
