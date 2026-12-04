/**
 * Top curtain drop. A full-width utility drawer descends from the top edge while the whole
 * page frame is translated down by exactly the drawer's height in lockstep, so the page is
 * genuinely pushed rather than covered. The same pair of moves reverses to retract it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP = 1.7; // seconds the curtain takes to drop or retract
const EASE = 'power3.inOut'; // shared curve so drawer and page move as one mechanical unit
const CONTENT_STAGGER = 0.09; // seconds between the drawer columns settling
const CONTENT_DRIFT = 18; // px each column rises as it settles
// ---------------------------------------------------------------------------------------------

const drawer = document.querySelector('[data-drawer]');
const frame = document.querySelector('[data-frame]');
const trigger = document.querySelector('[data-trigger]');
const closeBtn = document.querySelector('[data-close]');
const items = drawer.querySelectorAll('[data-item]');

let open = false;
let tl = null;

// Position lives only in GSAP: a CSS transform here would be parsed as pixels and then
// doubled by the yPercent below, leaving the curtain stranded off-screen.
gsap.set(drawer, { yPercent: -100, autoAlpha: 1 });
gsap.set(items, { y: CONTENT_DRIFT, autoAlpha: 0 });

function setOpen(next) {
  if (next === open) return;
  if (tl) tl.kill();
  open = next;
  trigger.setAttribute('aria-expanded', String(next));
  drawer.setAttribute('aria-hidden', String(!next));
  tl = gsap.timeline();
  if (next) {
    const height = drawer.offsetHeight;
    tl.fromTo(drawer, { boxShadow: '0 0 0 rgba(25, 23, 18, 0)' }, { boxShadow: '0 42px 80px rgba(25, 23, 18, 0.38)', duration: DROP, ease: EASE }, 0)
      .to(drawer, { yPercent: 0, duration: DROP, ease: EASE }, 0)
      .to(frame, { y: height, duration: DROP, ease: EASE }, 0)
      .to(items, { y: 0, autoAlpha: 1, duration: 1.0, ease: 'power3.out', stagger: CONTENT_STAGGER }, 0.55);
  } else {
    tl.to(items, { y: CONTENT_DRIFT, autoAlpha: 0, duration: 0.35, ease: 'power2.in', stagger: 0.02 }, 0)
      .to(drawer, { yPercent: -100, boxShadow: '0 0 0 rgba(25, 23, 18, 0)', duration: DROP, ease: EASE }, 0.12)
      .to(frame, { y: 0, duration: DROP, ease: EASE }, 0.12);
  }
}

trigger.addEventListener('click', () => setOpen(!open));
closeBtn.addEventListener('click', () => setOpen(false));
