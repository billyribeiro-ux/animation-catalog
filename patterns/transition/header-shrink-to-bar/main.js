/**
 * Header shrink to bar: a monumental opening masthead compresses into a compact top utility bar
 * via GSAP Flip while the cover view hands off to a multi-column archive grid.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const SHRINK_DURATION = 1.5; // seconds for the masthead to compress into the bar
const PANE_EXIT = 0.62; // seconds for the outgoing pane to clear
const PANE_ENTER = 0.6; // seconds for the incoming pane to glide up
const PANE_DELAY = 0.92; // seconds into the shrink before the incoming pane enters
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const masthead = document.querySelector('[data-masthead]');
const brand = document.querySelector('[data-brand]');
const nav = document.querySelector('[data-nav]');
const coverPane = document.querySelector('[data-pane-cover]');
const archivePane = document.querySelector('[data-pane-archive]');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

let compact = false;
let busy = false;

function toggleMode(nextCompact) {
  if (busy || compact === nextCompact) return;
  busy = true;
  compact = nextCompact;

  const barState = Flip.getState([masthead, nav]);
  const brandState = Flip.getState(brand);

  shell.classList.toggle('is-compact', compact);

  const outgoing = compact ? coverPane : archivePane;
  const incoming = compact ? archivePane : coverPane;

  incoming.setAttribute('aria-hidden', 'false');
  outgoing.setAttribute('aria-hidden', 'true');

  const tl = gsap.timeline({
    onComplete() {
      outgoing.style.pointerEvents = 'none';
      incoming.style.pointerEvents = 'auto';
      busy = false;
    },
  });

  tl.add(
    Flip.from(barState, {
      duration: SHRINK_DURATION,
      ease: EASE,
      nested: true,
    }),
    0
  );

  tl.add(
    Flip.from(brandState, {
      duration: SHRINK_DURATION,
      ease: EASE,
      scale: true,
    }),
    0
  );

  tl.to(
    outgoing,
    {
      autoAlpha: 0,
      y: compact ? -28 : 28,
      duration: PANE_EXIT,
      ease: 'power2.in',
    },
    0
  );

  tl.fromTo(
    incoming,
    { autoAlpha: 0, y: compact ? 42 : -32 },
    { autoAlpha: 1, y: 0, duration: PANE_ENTER, ease: 'power3.out' },
    PANE_DELAY
  );
}

triggerBtn.addEventListener('click', () => toggleMode(true));
backBtn.addEventListener('click', () => toggleMode(false));
