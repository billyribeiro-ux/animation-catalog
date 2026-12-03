/**
 * Bottom-right circular Floating Action Button (FAB) that rotates 45 degrees and springs
 * four labeled mini-action buttons upward in staggered sequence over a dimmed workspace.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FAB_ROTATION = 45; // degrees the plus icon rotates into a close cross
const ITEM_DURATION = 0.68; // seconds for each mini-action spring arrival
const ITEM_STAGGER = 0.36; // seconds between successive upward mini-action springs
const SPRING_EASE = 'back.out(1.75)'; // overshoot spring curve on open
const RISE_OFFSET = 54; // px each action springs upward from
// ---------------------------------------------------------------------------------------------

const fab = document.querySelector('[data-fab]');
const fabIcon = document.querySelector('[data-fab-icon]');
const itemsWrap = document.querySelector('[data-dial-items]');
const actions = [...document.querySelectorAll('[data-action]')];
const scrim = document.querySelector('[data-scrim]');
const toast = document.querySelector('[data-toast]');

let isOpen = false;
let dialTl = null;

function setClosedState() {
  gsap.set(actions, { opacity: 0, y: RISE_OFFSET, scale: 0.45 });
  gsap.set(fabIcon, { rotation: 0 });
  gsap.set(scrim, { opacity: 0, pointerEvents: 'none' });
}

function openDial() {
  if (isOpen) return;
  isOpen = true;
  if (dialTl) dialTl.kill();

  fab.setAttribute('aria-expanded', 'true');
  itemsWrap.classList.add('is-open');
  gsap.set(scrim, { pointerEvents: 'auto' });

  dialTl = gsap.timeline();
  dialTl
    .to(scrim, { opacity: 1, duration: 0.45, ease: 'power2.out' }, 0)
    .to(
      fab,
      {
        background: 'linear-gradient(135deg, #272d3d, #171b26)',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.55), 0 0 0 6px rgba(255, 255, 255, 0.08)',
        duration: 0.42,
        ease: 'power2.out',
      },
      0
    )
    .to(fabIcon, { rotation: FAB_ROTATION, duration: 0.52, ease: SPRING_EASE }, 0)
    .to(
      actions,
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: ITEM_DURATION,
        stagger: ITEM_STAGGER,
        ease: SPRING_EASE,
      },
      0.08
    );
}

function closeDial() {
  if (!isOpen) return;
  isOpen = false;
  if (dialTl) dialTl.kill();

  fab.setAttribute('aria-expanded', 'false');
  itemsWrap.classList.remove('is-open');

  dialTl = gsap.timeline();
  dialTl
    .to(
      [...actions].reverse(),
      {
        opacity: 0,
        y: RISE_OFFSET,
        scale: 0.45,
        duration: 0.28,
        stagger: 0.05,
        ease: 'power2.in',
      },
      0
    )
    .to(fabIcon, { rotation: 0, duration: 0.4, ease: 'back.out(1.6)' }, 0.05)
    .to(
      fab,
      {
        background: 'linear-gradient(135deg, #fb923c, #ea580c)',
        boxShadow: '0 18px 44px rgba(234, 88, 12, 0.45), 0 0 0 6px rgba(249, 115, 22, 0.14)',
        duration: 0.35,
        ease: 'power2.out',
      },
      0.05
    )
    .to(
      scrim,
      {
        opacity: 0,
        duration: 0.3,
        ease: 'power2.in',
        onComplete: () => gsap.set(scrim, { pointerEvents: 'none' }),
      },
      0.1
    );
}

fab.addEventListener('click', () => (isOpen ? closeDial() : openDial()));
scrim.addEventListener('click', closeDial);

actions.forEach((action) => {
  action.addEventListener('click', () => {
    const label = action.dataset.label || 'Action';
    toast.textContent = `Triggered · ${label}`;
    closeDial();
  });
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isOpen) closeDial();
});

setClosedState();
