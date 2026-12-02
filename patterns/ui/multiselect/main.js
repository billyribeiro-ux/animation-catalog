/**
 * Multi-select with pill tags. Chosen services sit in the field as removable pills; an Add pill
 * unfolds a list of options. Picking one pops a new pill into the row and nudges its neighbours
 * to their new spots with Flip, so nothing jumps; removing one shrinks it away and closes the
 * gap the same way. Clicking outside or pressing Escape folds the list back under the field.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_DURATION = 0.34; // seconds for the option list to unfold from under the field
const OPTION_DURATION = 0.32; // seconds for one option to drop into place
const OPTION_STAGGER = 0.04; // seconds between options as they drop in
const CHIP_DURATION = 0.4; // seconds for a pill to pop in or to shrink away
const CHIP_EASE = 'back.out(2.4)'; // overshoot of a pill's arrival
const SHIFT_DURATION = 0.34; // seconds for neighbouring pills to reach their new spots
const SHIFT_EASE = 'power3.out'; // curve the neighbouring pills follow
const CHECK_LENGTH = 20; // drawn length of the check mark path
const CLOSE_SPEED = 1.8; // timeScale of the reversed open timeline
// ---------------------------------------------------------------------------------------------

const SERVICES = [
  ['Brand identity', '#e8590c'],
  ['Web design', '#3b5bdb'],
  ['Motion design', '#d6336c'],
  ['Art direction', '#f08c00'],
  ['Packaging', '#2f9e44'],
  ['Illustration', '#7048e8'],
  ['Development', '#0c8599'],
  ['Strategy', '#1098ad'],
];
const PRESELECTED = ['Brand identity', 'Web design'];
const BASE_FEE = 9000; // estimate before any service is chosen
const FEE_PER_SERVICE = 4500; // estimate added for each chosen service

const box = document.querySelector('[data-box]');
const control = box.querySelector('[data-control]');
const trigger = box.querySelector('[data-trigger]');
const menu = box.querySelector('[data-menu]');
const count = box.querySelector('[data-count]');
// The estimate lives in the summary beside the field, not inside the box.
const estimate = document.querySelector('[data-estimate]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

const chosen = new Set(PRESELECTED);
const optionOf = new Map();
const rankOf = (name) => SERVICES.findIndex(([service]) => service === name);
const pills = () => [...control.querySelectorAll('.chip:not(.chip--ghost)')];

// The option list is built once; each option toggles its service on click.
SERVICES.forEach(([name, dot]) => {
  const option = document.createElement('div');
  option.className = 'opt';
  option.setAttribute('role', 'option');
  option.setAttribute('aria-selected', chosen.has(name));
  option.style.setProperty('--dot', dot);
  option.innerHTML = `<i></i><span>${name}</span><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 9.5l4 4 7-9"/></svg>`;
  option.addEventListener('click', () => setOption(name, !chosen.has(name)));
  menu.appendChild(option);
  optionOf.set(name, option);
});
const options = [...optionOf.values()];

function buildPill(name) {
  const pill = document.createElement('span');
  pill.className = 'chip';
  pill.dataset.name = name;
  pill.style.setProperty('--dot', SERVICES[rankOf(name)][1]);
  pill.innerHTML = `<i></i>${name}<button type="button" aria-label="Remove ${name}"><svg viewBox="0 0 10 10"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7"/></svg></button>`;
  pill.querySelector('button').addEventListener('click', (event) => {
    event.stopPropagation();
    setOption(name, false);
  });
  return pill;
}

function setOption(name, on) {
  on ? chosen.add(name) : chosen.delete(name);
  const option = optionOf.get(name);
  option.setAttribute('aria-selected', on);
  gsap.to(option.querySelector('path'), { strokeDashoffset: on ? 0 : CHECK_LENGTH, duration: seconds(0.3), ease: 'power2.out' });

  if (on) {
    const pill = buildPill(name);
    const later = pills().find((element) => rankOf(element.dataset.name) > rankOf(name));
    const state = Flip.getState([...pills(), trigger]);
    control.insertBefore(pill, later ?? trigger);
    gsap.fromTo(pill, { scale: 0.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: seconds(CHIP_DURATION), ease: CHIP_EASE });
    Flip.from(state, { duration: seconds(SHIFT_DURATION), ease: SHIFT_EASE });
    return refresh();
  }

  const pill = pills().find((element) => element.dataset.name === name);
  if (!pill) return;
  // The pill leaves the row at once so its neighbours can close the gap; a ghost of it shrinks away in place.
  const base = control.getBoundingClientRect();
  const spot = pill.getBoundingClientRect();
  const ghost = pill.cloneNode(true);
  ghost.classList.add('chip--ghost');
  ghost.style.left = `${spot.left - base.left - control.clientLeft}px`;
  ghost.style.top = `${spot.top - base.top - control.clientTop}px`;
  control.appendChild(ghost);
  const state = Flip.getState([...pills().filter((element) => element !== pill), trigger]);
  pill.remove();
  Flip.from(state, { duration: seconds(SHIFT_DURATION), ease: SHIFT_EASE });
  gsap.to(ghost, { scale: 0.4, autoAlpha: 0, duration: seconds(CHIP_DURATION * 0.7), ease: 'power2.in', onComplete: () => ghost.remove() });
  refresh();
}

let shown = '';
function refresh() {
  count.textContent = `${chosen.size} selected`;
  const text = chosen.size ? `From €${(BASE_FEE + FEE_PER_SERVICE * chosen.size).toLocaleString('en-US')}` : 'Pick a service';
  if (text === shown) return;
  shown = text;
  estimate.textContent = text;
  gsap.fromTo(estimate, { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: seconds(0.4), ease: 'power3.out' });
}

// One paused timeline unfolds the list; closing runs it backwards, faster.
const unfold = gsap.timeline({ paused: true, onReverseComplete: () => gsap.set(menu, { visibility: 'hidden' }) });
unfold
  .set(menu, { visibility: 'visible', immediateRender: false }, 0)
  .fromTo(
    menu,
    { clipPath: 'inset(0% 0% 100% 0% round 14px)', y: -8 },
    { clipPath: 'inset(0% 0% 0% 0% round 14px)', y: 0, duration: seconds(OPEN_DURATION), ease: 'power3.out' },
    0,
  )
  .fromTo(
    options,
    { autoAlpha: 0, y: -8 },
    { autoAlpha: 1, y: 0, duration: seconds(OPTION_DURATION), ease: 'power2.out', stagger: seconds(OPTION_STAGGER) },
    seconds(0.08),
  );

let isOpen = false;
function setOpen(on) {
  if (on === isOpen) return;
  isOpen = on;
  box.classList.toggle('is-open', on);
  trigger.setAttribute('aria-expanded', String(on));
  unfold.timeScale(on ? 1 : CLOSE_SPEED)[on ? 'play' : 'reverse']();
}

control.addEventListener('click', (event) => {
  if (!event.target.closest('.chip button')) setOpen(!isOpen);
});
document.addEventListener('pointerdown', (event) => {
  if (isOpen && !box.contains(event.target)) setOpen(false);
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setOpen(false);
});

PRESELECTED.forEach((name) => control.insertBefore(buildPill(name), trigger));
refresh();
