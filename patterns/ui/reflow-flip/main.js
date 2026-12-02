/**
 * Responsive reflow with Flip. The page inside the artboard is laid out by container queries,
 * so a narrower artboard reflows exactly as a narrower window would. When its width crosses a
 * breakpoint, every block Flip remembers is carried from its old box to its new one: text
 * blocks re-wrap while their width tweens, the picture and the cards scale and travel.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.8; // seconds for the reflow and for the frame to change width
const EASE = 'power3.inOut';
const STAGGER = 0.025; // seconds between successive blocks
const WIDTHS = { mobile: 390, tablet: 768 }; // artboard width per tier; desktop fills the canvas
const BREAKS = [[900, 'desktop'], [640, 'tablet'], [0, 'mobile']]; // [minWidth, tier]; keep in step with the CSS
const CANVAS_PAD = 24; // pixels of canvas around the artboard; keep in step with the CSS
const MAX_DESKTOP = 1200; // widest the artboard gets on a large window
// ---------------------------------------------------------------------------------------------

// Under reduced motion the new layout simply appears.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

const canvas = document.querySelector('[data-canvas]');
const device = document.querySelector('[data-device]');
const screen = document.querySelector('[data-screen]');
const readout = document.querySelector('[data-readout]');
const tiers = gsap.utils.toArray('[data-tier]');
const fluid = gsap.utils.toArray('[data-flip="text"]'); // boxes whose text re-wraps as they travel
const solid = gsap.utils.toArray('[data-flip="box"]'); // boxes that scale instead
const items = [...fluid, ...solid];

const tierOf = (width) => BREAKS.find(([min]) => width >= min)[1];
let tier = tierOf(screen.clientWidth);
let settled; // the boxes of the layout at rest, taken before it last changed
let running = [];

const showTier = () =>
  tiers.forEach((button) => {
    const on = button.dataset.tier === tier;
    button.classList.toggle('is-on', on);
    button.setAttribute('aria-pressed', String(on));
  });

function reflow() {
  running.forEach((timeline) => timeline.progress(1));
  const vars = {
    duration: seconds(DURATION),
    ease: EASE,
    stagger: seconds(STAGGER),
    absolute: true,
    onComplete: () => {
      settled = Flip.getState(items);
      running = [];
    },
  };
  running = [Flip.from(settled, { ...vars, targets: fluid, scale: false }), Flip.from(settled, { ...vars, targets: solid })];
}

// Anything that changes the artboard's width lands here: the switcher, or the window itself.
new ResizeObserver(() => {
  const next = tierOf(screen.clientWidth);
  if (next === tier) {
    // Resized inside one layout: nothing swaps, only remember where things are now.
    if (!running.length) settled = Flip.getState(items);
    return;
  }
  tier = next;
  showTier();
  reflow();
}).observe(screen);

tiers.forEach((button) =>
  button.addEventListener('click', () => {
    const next = button.dataset.tier;
    if (next === tier) return;
    const width = next === 'desktop' ? Math.min(MAX_DESKTOP, canvas.clientWidth - CANVAS_PAD * 2) : WIDTHS[next];
    // The layout jumps to its new width at once so Flip can measure where everything belongs;
    // the frame then narrows or widens around it on the same curve.
    screen.style.width = `${width}px`;
    gsap.to(device, {
      width,
      duration: seconds(DURATION),
      ease: EASE,
      overwrite: true,
      onUpdate: () => (readout.textContent = `${Math.round(device.getBoundingClientRect().width)} px`),
      onComplete: () => {
        if (tier === 'desktop') {
          device.style.width = '';
          screen.style.width = '';
        }
      },
    });
  }),
);

document.fonts.ready.then(() => {
  settled = Flip.getState(items);
  showTier();
});
