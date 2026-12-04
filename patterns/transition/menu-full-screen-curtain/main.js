/**
 * Full-screen editorial curtain menu.
 *
 * The menu drops in as two stacked curtains: an accent band leads, the ink panel follows a
 * beat behind, so the wipe reads as a layered cloth fall rather than a flat slide. The
 * oversized links rise out of their own clip masks in a stagger while the panel is still
 * settling, and a meta row arrives last. One paused timeline plays forward on open and
 * reverses, slightly sped up, on close.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP = 1.05; // seconds a curtain layer takes to fall
const DROP_EASE = 'power4.inOut';
const PANEL_OFFSET = 0.09; // seconds the ink panel lags behind the accent band
const LINK_START = 0.6; // when the first link starts rising
const LINK_DURATION = 0.85; // seconds one link takes to rise
const LINK_STAGGER = 0.1; // seconds between links
const REVERSE_SPEED = 1.35; // how much faster the close plays
// ---------------------------------------------------------------------------------------------

const curtain = document.querySelector('[data-curtain]');
const band = document.querySelector('[data-curtain-band]');
const panel = curtain.querySelector('.curtain-panel');
const links = gsap.utils.toArray('.big-link');
const foot = document.querySelector('[data-curtain-foot]');
const toggle = document.querySelector('[data-menu-toggle]');
const label = document.querySelector('[data-menu-label]');

gsap.set(band, { yPercent: -100 });
gsap.set(panel, { yPercent: -100 });
gsap.set(links, { yPercent: 112 });
gsap.set(foot, { autoAlpha: 0, y: 16 });

const tl = gsap.timeline({
  paused: true,
  onStart() {
    curtain.classList.add('is-open');
    document.body.classList.add('menu-open');
  },
  onReverseComplete() {
    curtain.classList.remove('is-open');
    document.body.classList.remove('menu-open');
  },
});
tl.to(band, { yPercent: 0, duration: DROP, ease: DROP_EASE }, 0)
  .to(panel, { yPercent: 0, duration: DROP, ease: DROP_EASE }, PANEL_OFFSET)
  .to(links, { yPercent: 0, duration: LINK_DURATION, ease: 'power4.out', stagger: LINK_STAGGER }, LINK_START)
  .to(foot, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power2.out' }, LINK_START + links.length * LINK_STAGGER + 0.15);

let open = false;
toggle.addEventListener('click', () => {
  open = !open;
  label.textContent = open ? 'Close' : 'Menu';
  toggle.setAttribute('aria-expanded', String(open));
  if (open) tl.timeScale(1).play();
  else tl.timeScale(REVERSE_SPEED).reverse();
});
