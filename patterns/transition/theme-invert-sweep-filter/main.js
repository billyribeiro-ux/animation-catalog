/**
 * Invert-sweep contrast toggle. A hidden full-page clone sits under `filter: invert(1)`
 * behind a clip-path window; clicking the contrast switch sweeps the window across the
 * viewport so the page flips live into a high-contrast inverted state, and a second
 * click sweeps the band across again to return to the normal palette.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 1.9; // seconds for the invert band to cross the page
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const page = document.querySelector('[data-page]');
const mirror = document.querySelector('[data-mirror]');
const edge = document.querySelector('[data-edge]');
const switchEl = page.querySelector('.switch');

let on = false;
let sweep = null;

const syncUi = () => {
  document.body.classList.toggle('contrast-on', on);
  document.querySelectorAll('[data-contrast-word]').forEach((el) => {
    el.textContent = on ? 'high' : 'low';
  });
  document.querySelectorAll('.switch').forEach((el) => el.setAttribute('aria-pressed', String(on)));
};

const toggle = () => {
  on = !on;
  syncUi();
  if (sweep) sweep.kill();
  const from = on ? 'inset(0% 100% 0% 0%)' : 'inset(0% 0% 0% 0%)';
  const to = on ? 'inset(0% 0% 0% 0%)' : 'inset(0% 0% 0% 100%)';
  sweep = gsap.timeline();
  sweep
    .fromTo(mirror, { clipPath: from }, { clipPath: to, duration: SWEEP, ease: EASE }, 0)
    .fromTo(edge, { x: -4, autoAlpha: 1 }, { x: window.innerWidth + 4, duration: SWEEP, ease: EASE }, 0)
    .to(edge, { autoAlpha: 0, duration: 0.2 }, SWEEP - 0.15);
};

switchEl.addEventListener('click', toggle);
mirror.appendChild(page.cloneNode(true));
syncUi();
