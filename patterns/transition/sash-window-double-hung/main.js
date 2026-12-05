/**
 * Double-hung sash window transition.
 *
 * The old page is cut across two glazed sashes inside a fixed moulded frame (head, horns,
 * jambs, sill). One click sends the bottom sash up and the top sash down; the putty-lined
 * panes cross mid-travel and exit the frame, delivering the new view that was waiting
 * behind the glass. Clicking again runs the counter-slide in reverse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_SECONDS = 1.45; // seconds for each sash to travel its full counter-slide
const EASE = 'power1.in'; // slow start, accelerating: both panes stay visibly crossing in the middle frame
// ---------------------------------------------------------------------------------------------

const sashTop = document.querySelector('[data-sash-top]');
const sashBottom = document.querySelector('[data-sash-bottom]');
const sheens = document.querySelectorAll('[data-sheen]');
const button = document.querySelector('[data-go]');

let open = false;
let pass = null;

button.addEventListener('click', () => {
  if (pass && pass.isActive()) return;
  open = !open;
  button.textContent = open ? 'Close the sashes' : 'Open the sashes';
  const to = open ? 1 : 0;
  pass = gsap.timeline();
  pass
    .to(sashTop, { yPercent: 200 * to, duration: SLIDE_SECONDS, ease: EASE }, 0)
    .to(sashBottom, { yPercent: -200 * to, duration: SLIDE_SECONDS, ease: EASE }, 0)
    .to(sheens, { opacity: open ? 0.5 : 1, duration: 0.4, ease: 'power1.inOut' }, 0);
});
