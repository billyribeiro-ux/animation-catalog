/**
 * Announcement banner push.
 *
 * The banner is a zero-height block sitting directly above the sticky header. Animating its
 * height is what makes the push read: the header, hero and everything below glide down as one
 * on a strong in-out curve, while the banner copy arrives on a softer, slightly delayed curve
 * of its own. The header toggle and the banner's own dismiss button both drive it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PUSH_DURATION = 1.8; // seconds for the banner to push the page down
const PUSH_EASE = 'power3.inOut';
const COPY_DURATION = 0.9; // seconds for the banner copy to settle
const COPY_DELAY = 0.22; // fraction of the push before the copy starts arriving
const CLOSE_DURATION = 0.85; // seconds for the collapse back up
// ---------------------------------------------------------------------------------------------

const banner = document.querySelector('[data-banner]');
const inner = document.querySelector('[data-banner-inner]');
const toggle = document.querySelector('[data-banner-toggle]');
const dot = document.querySelector('[data-toggle-dot]');
const dismiss = document.querySelector('[data-banner-close]');
let open = false;
let current = null;

function sync() {
  toggle.setAttribute('aria-expanded', String(open));
  dot.dataset.state = open ? 'on' : 'off';
}

function pushDown() {
  if (current) current.kill();
  current = gsap.timeline();
  current
    .fromTo(banner, { height: 0 }, { height: inner.offsetHeight, duration: PUSH_DURATION, ease: PUSH_EASE }, 0)
    .fromTo(
      inner,
      { y: -20, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: COPY_DURATION, ease: 'power2.out' },
      PUSH_DURATION * COPY_DELAY
    );
}

function pushUp() {
  if (current) current.kill();
  current = gsap.timeline();
  current
    .to(inner, { y: -20, autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, 0)
    .to(banner, { height: 0, duration: CLOSE_DURATION, ease: PUSH_EASE }, 0.1);
}

toggle.addEventListener('click', () => {
  open = !open;
  sync();
  if (open) pushDown();
  else pushUp();
});

dismiss.addEventListener('click', () => {
  open = false;
  sync();
  pushUp();
});

sync();
