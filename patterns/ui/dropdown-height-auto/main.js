/**
 * Dropdown Height Auto.
 * Animates a dropdown container smoothly between height 0 and its intrinsic content height
 * ('auto') via GSAP, rotating the chevron, staggering option rows inside the clipped body,
 * and re-measuring cleanly when inline scope filters change the item count.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_DURATION = 1.65; // seconds to unroll the dropdown to its intrinsic height
const CLOSE_DURATION = 0.48; // seconds to collapse the dropdown back to zero
const RESIZE_DURATION = 0.42; // seconds to re-animate height when scope filter changes
const ROW_STAGGER = 0.065; // seconds between staggered option rows on open
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-dropdown-trigger]');
const body = document.querySelector('[data-dropdown-body]');
const chevron = document.querySelector('[data-chevron]');
const options = [...document.querySelectorAll('[data-option]')];
const scopeBtns = [...document.querySelectorAll('[data-scope]')];
const countLabel = document.querySelector('[data-count-label]');
const selectedName = document.querySelector('[data-selected-name]');
const selectedMeta = document.querySelector('[data-selected-meta]');
const selectedLatency = document.querySelector('[data-selected-latency]');

let isOpen = false;
let activeTl = null;

function visibleOptions() {
  return options.filter((opt) => !opt.classList.contains('is-hidden'));
}

function openDropdown() {
  if (activeTl) activeTl.kill();
  isOpen = true;
  trigger.setAttribute('aria-expanded', 'true');

  const rows = visibleOptions();
  activeTl = gsap.timeline();
  activeTl.set(body, { autoAlpha: 1, height: 0 }, 0);
  activeTl.to(
    body,
    {
      height: 'auto',
      duration: OPEN_DURATION,
      ease: EASE,
    },
    0,
  );
  activeTl.to(chevron, { rotation: 180, duration: OPEN_DURATION * 0.7, ease: EASE }, 0);
  activeTl.fromTo(
    rows,
    { y: -10, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: OPEN_DURATION * 0.52,
      stagger: ROW_STAGGER,
      ease: 'power2.out',
    },
    OPEN_DURATION * 0.14,
  );
}

function closeDropdown() {
  if (activeTl) activeTl.kill();
  isOpen = false;
  trigger.setAttribute('aria-expanded', 'false');

  activeTl = gsap.timeline({
    onComplete: () => gsap.set(body, { autoAlpha: 0 }),
  });
  activeTl.to(body, { height: 0, duration: CLOSE_DURATION, ease: 'power2.inOut' }, 0);
  activeTl.to(chevron, { rotation: 0, duration: CLOSE_DURATION, ease: 'power2.inOut' }, 0);
}

function applyScope(scope) {
  scopeBtns.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.scope === scope));

  const prevHeight = body.offsetHeight;
  options.forEach((opt) => {
    const match = scope === 'all' || opt.dataset.region === scope;
    opt.classList.toggle('is-hidden', !match);
  });

  const rows = visibleOptions();
  countLabel.textContent = `${rows.length} available zones`;

  if (!isOpen) return;
  if (activeTl) activeTl.kill();

  gsap.set(body, { height: prevHeight });
  activeTl = gsap.timeline();
  activeTl.to(body, { height: 'auto', duration: RESIZE_DURATION, ease: EASE }, 0);
  activeTl.fromTo(
    rows,
    { opacity: 0.4, y: -6 },
    { opacity: 1, y: 0, duration: RESIZE_DURATION * 0.8, stagger: 0.03, ease: 'power2.out' },
    0,
  );
}

trigger.addEventListener('click', () => {
  if (isOpen) closeDropdown();
  else openDropdown();
});

options.forEach((opt) => {
  opt.addEventListener('click', () => {
    options.forEach((el) => el.classList.toggle('is-selected', el === opt));
    selectedName.textContent = opt.dataset.name;
    selectedMeta.textContent = opt.dataset.meta;
    selectedLatency.textContent = opt.dataset.latency;
    closeDropdown();
  });
});

scopeBtns.forEach((btn) => {
  btn.addEventListener('click', (event) => {
    event.stopPropagation();
    applyScope(btn.dataset.scope);
  });
});
