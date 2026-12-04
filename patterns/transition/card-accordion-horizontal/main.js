/**
 * Horizontal card accordion. Five full-height panels share one flex row; clicking a panel
 * grows its flex-grow while the siblings shrink, so the row re-balances around the choice.
 * The resting face carries a vertical name; the expanded face's copy fades in once the
 * panel is most of the way open. Clicking the open panel collapses everything again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GROW = 5.4; // flex-grow of the open panel
const SHRINK = 0.55; // flex-grow of the resting panels
const DURATION = 1.6; // seconds for the row to re-balance
const EASE = 'power3.inOut';
const COPY_DELAY = 0.45; // seconds before the open panel's copy starts arriving
// ---------------------------------------------------------------------------------------------

const panels = [...document.querySelectorAll('.panel')];
let open = -1;

panels.forEach((panel) => {
  gsap.set(panel.querySelector('.open-view'), { autoAlpha: 0, y: 24 });
});

function setOpen(index) {
  open = index;
  panels.forEach((panel, i) => {
    const isOpen = i === index;
    gsap.to(panel, {
      flexGrow: index === -1 ? 1 : isOpen ? GROW : SHRINK,
      duration: DURATION,
      ease: EASE,
      overwrite: true,
    });
    gsap.to(panel.querySelector('.rest'), {
      autoAlpha: isOpen ? 0 : 1,
      duration: isOpen ? 0.3 : 0.5,
      delay: isOpen ? 0 : DURATION * 0.5,
      overwrite: true,
    });
    gsap.to(panel.querySelector('.open-view'), {
      autoAlpha: isOpen ? 1 : 0,
      y: isOpen ? 0 : 24,
      duration: isOpen ? 0.7 : 0.3,
      delay: isOpen ? COPY_DELAY : 0,
      ease: 'power2.out',
      overwrite: true,
    });
  });
}

panels.forEach((panel, i) => {
  panel.addEventListener('click', () => setOpen(open === i ? -1 : i));
});
