/**
 * Side drawer that pushes the page: the drawer sits flush off the right edge of the
 * full-viewport canvas inside a flex track, so translating the track left by DRAWER_WIDTH
 * slides the drawer in while pushing the page content aside in lockstep.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAWER_WIDTH = 340; // px width of the drawer and push distance
const DURATION = 1.85; // seconds for the drawer and page push to travel
const EASE = 'power2.inOut'; // shared symmetric curve keeping motion visible mid-flight
const SCRIM_OPACITY = 1; // final opacity of the scrim over the pushed page
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-push-canvas]');
const drawer = document.querySelector('[data-drawer]');
const drawerLinks = [...drawer.querySelectorAll('.nav-link, .drawer-card')];
const scrim = document.querySelector('[data-scrim]');
const openBtn = document.querySelector('[data-open-drawer]');
const closeBtn = document.querySelector('[data-close-drawer]');

let open = false;

gsap.set(drawerLinks, { opacity: 0, x: 20 });

const tl = gsap.timeline({
  paused: true,
  onStart() {
    scrim.classList.add('is-active');
    drawer.setAttribute('aria-hidden', 'false');
  },
  onReverseComplete() {
    scrim.classList.remove('is-active');
    drawer.setAttribute('aria-hidden', 'true');
  },
});

tl.to(canvas, { x: -DRAWER_WIDTH, duration: DURATION, ease: EASE }, 0)
  .to(scrim, { opacity: SCRIM_OPACITY, duration: DURATION * 0.75, ease: 'power2.out' }, 0)
  .to(
    drawerLinks,
    {
      opacity: 1,
      x: 0,
      duration: 0.65,
      stagger: 0.08,
      ease: 'power2.out',
    },
    DURATION * 0.35
  );

function openDrawer() {
  if (open) return;
  open = true;
  tl.play();
}

function closeDrawer() {
  if (!open) return;
  open = false;
  tl.reverse();
}

openBtn.addEventListener('click', openDrawer);
closeBtn.addEventListener('click', closeDrawer);
scrim.addEventListener('click', closeDrawer);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeDrawer();
});
