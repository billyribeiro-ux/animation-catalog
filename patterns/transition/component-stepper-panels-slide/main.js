/**
 * Stepper panels slide. A wizard whose panels push horizontally in the travel direction:
 * Continue sends the current panel out to the left while the next one slides in from the
 * right; Back runs the same choreography in reverse. The step rail's fill tracks progress.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 2.0; // seconds a panel takes to cross the viewport
const EASE = 'power2.inOut';
const ENTER_FROM = 104; // xPercent where the incoming panel waits off-stage
const FILL_DURATION = 0.9; // seconds the rail fill takes to catch up
const STEP_NAMES = ['Account', 'Workspace', 'Team'];
// ---------------------------------------------------------------------------------------------

const panels = [...document.querySelectorAll('.panel')];
const dots = [...document.querySelectorAll('.dot')];
const fill = document.querySelector('[data-fill]');
const caption = document.querySelector('[data-caption]');
let current = 0;

gsap.set(panels.slice(1), { xPercent: ENTER_FROM });

const go = (dir) => {
  const target = current + dir;
  if (target < 0 || target >= panels.length) return;
  const leaving = panels[current];
  const entering = panels[target];
  current = target;

  gsap.set(entering, { xPercent: ENTER_FROM * dir, zIndex: 3 });
  gsap.set(leaving, { zIndex: 1 });
  gsap.to(entering, { xPercent: 0, duration: SLIDE, ease: EASE, overwrite: 'auto' });
  gsap.to(leaving, { xPercent: -ENTER_FROM * dir, duration: SLIDE, ease: EASE, overwrite: 'auto' });

  gsap.to(fill, { scaleX: current / (panels.length - 1), duration: FILL_DURATION, ease: 'power2.inOut', overwrite: 'auto' });
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i <= current));
  caption.textContent = `Step ${current + 1} of ${panels.length} · ${STEP_NAMES[current]}`;
  gsap.fromTo(caption, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power2.out', overwrite: 'auto' });
};

document.querySelector('[data-next]').addEventListener('click', () => go(1));
document.querySelector('[data-back]').addEventListener('click', () => go(-1));
