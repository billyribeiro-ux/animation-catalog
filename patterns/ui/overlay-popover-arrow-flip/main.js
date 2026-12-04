/**
 * Popover with a flipping arrow. Each Share button opens a rich popover anchored to itself:
 * the placement pass measures the trigger against the viewport and flips the popover above
 * the trigger (caret on the bottom edge pointing down) when it would not fit below, and the
 * transform origin follows the caret so the card grows out of its anchor. The caret slides
 * to sit exactly under the trigger, content items cascade in, and a pulsing presence dot
 * plus a slow sheen keep the open popover alive. Click outside or press Escape to close.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_TIME = 0.62; // seconds for the card to scale and settle
const OPEN_EASE = 'back.out(1.7)'; // the settle's overshoot
const ITEM_TIME = 0.42; // seconds for each content item to arrive
const ITEM_STAGGER = 0.07; // seconds between content items
const GAP = 12; // px between the caret tip and the trigger
const EDGE = 14; // px the card keeps from the viewport edge
// ---------------------------------------------------------------------------------------------

const pop = document.querySelector('[data-pop]');
const caret = document.querySelector('[data-caret]');
const items = [...pop.querySelectorAll('[data-item]')];
const avatar = pop.querySelector('[data-pop-avatar]');
const nameEl = pop.querySelector('[data-pop-name]');
const emailEl = pop.querySelector('[data-pop-email]');
const roleEl = pop.querySelector('[data-pop-role]');

let openTl = null;
let activeTrigger = null;

function place(trigger) {
  const rect = trigger.getBoundingClientRect();
  const width = pop.offsetWidth;
  const height = pop.offsetHeight;
  const fitsBelow = rect.bottom + GAP + height <= window.innerHeight - EDGE;
  const left = Math.round(Math.min(Math.max(rect.left + rect.width / 2 - width / 2, EDGE), window.innerWidth - width - EDGE));
  const top = fitsBelow ? rect.bottom + GAP : rect.top - height - GAP;
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
  pop.classList.toggle('below', fitsBelow);
  const caretX = Math.round(Math.min(Math.max(rect.left + rect.width / 2 - left, 20), width - 20)) - 6.5;
  caret.style.left = `${caretX}px`;
  return fitsBelow;
}

function open(trigger) {
  const person = trigger.closest('.person');
  activeTrigger = trigger;
  avatar.textContent = person.dataset.initials;
  avatar.style.background = `hsl(${person.dataset.hue} 62% 46%)`;
  nameEl.textContent = person.dataset.name;
  emailEl.textContent = person.dataset.email;
  roleEl.textContent = person.dataset.role;

  const below = place(trigger);
  if (openTl) openTl.kill();
  gsap.set(pop, { visibility: 'visible' });
  openTl = gsap
    .timeline()
    .fromTo(
      pop,
      { autoAlpha: 0, scale: 0.86, y: below ? -10 : 10, transformOrigin: below ? '50% 0%' : '50% 100%' },
      { autoAlpha: 1, scale: 1, y: 0, duration: OPEN_TIME, ease: OPEN_EASE },
      0
    )
    .fromTo(caret, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.4, ease: 'back.out(2)' }, 0.1)
    .fromTo(
      items,
      { y: 10, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: ITEM_TIME, ease: 'power2.out', stagger: ITEM_STAGGER },
      0.16
    );
}

function close() {
  if (!activeTrigger) return;
  activeTrigger = null;
  if (openTl) openTl.kill();
  gsap.to(pop, {
    autoAlpha: 0,
    scale: 0.94,
    duration: 0.2,
    ease: 'power2.in',
    onComplete: () => gsap.set(pop, { visibility: 'hidden' }),
  });
}

document.querySelectorAll('.share-btn').forEach((button) => {
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    if (activeTrigger === button) close();
    else open(button);
  });
});

document.addEventListener('pointerdown', (event) => {
  if (!pop.contains(event.target) && !event.target.closest('.share-btn')) close();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
