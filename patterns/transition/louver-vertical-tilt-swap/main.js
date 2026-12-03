/**
 * Vertical louver 3D tilt swap. Six full-height perspective slats clone the outgoing and
 * incoming views onto their front and back faces, then rotate 180 degrees with a cascade
 * stagger to alternate cleanly between studio views.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOUVER_COUNT = 6; // number of wide vertical slats spanning the viewport
const SLAT_DURATION = 1.55; // seconds for a single louver to complete its 180° flip
const STAGGER = 0.14; // seconds between neighbouring louvers starting their rotation
const DEPTH_PULL = -90; // px Z retreat at mid-flip to accentuate 3D separation
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const VIEWS = [
  { id: 'tpl-day', nextLabel: 'Switch to Nocturne Wing' },
  { id: 'tpl-night', nextLabel: 'Switch to Daylight Pavilion' },
];

const stage = document.querySelector('[data-stage]');
const louversEl = document.querySelector('[data-louvers]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

let current = 0;
let busy = false;

function cloneView(index) {
  return document.getElementById(VIEWS[index].id).content.firstElementChild.cloneNode(true);
}

function mountBase(index) {
  stage.replaceChildren(cloneView(index));
  triggerLabel.textContent = VIEWS[index].nextLabel;
}

function buildLouvers(fromIndex, toIndex) {
  louversEl.style.gridTemplateColumns = `repeat(${LOUVER_COUNT}, 1fr)`;
  louversEl.replaceChildren();
  const slots = [];
  const shades = [];

  for (let i = 0; i < LOUVER_COUNT; i++) {
    const slot = document.createElement('div');
    slot.className = 'louver-slot';

    const front = document.createElement('div');
    front.className = 'louver-face';
    const frontSlice = document.createElement('div');
    frontSlice.className = 'louver-slice';
    frontSlice.style.transform = `translateX(${-(i * 100) / LOUVER_COUNT}vw)`;
    frontSlice.appendChild(cloneView(fromIndex));
    const frontShade = document.createElement('div');
    frontShade.className = 'louver-shade';
    front.append(frontSlice, frontShade);

    const back = document.createElement('div');
    back.className = 'louver-face louver-face--back';
    const backSlice = document.createElement('div');
    backSlice.className = 'louver-slice';
    backSlice.style.transform = `translateX(${-(i * 100) / LOUVER_COUNT}vw)`;
    backSlice.appendChild(cloneView(toIndex));
    const backShade = document.createElement('div');
    backShade.className = 'louver-shade';
    back.append(backSlice, backShade);

    slot.append(front, back);
    louversEl.appendChild(slot);
    slots.push(slot);
    shades.push(frontShade, backShade);
  }
  return { slots, shades };
}

function swapView() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % VIEWS.length;
  const { slots, shades } = buildLouvers(current, next);
  louversEl.classList.add('is-active');

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      mountBase(current);
      louversEl.classList.remove('is-active');
      louversEl.replaceChildren();
      busy = false;
    },
  });

  slots.forEach((slot, i) => {
    const start = i * STAGGER;
    const faceShades = [shades[i * 2], shades[i * 2 + 1]];
    tl.to(slot, { rotateY: 180, duration: SLAT_DURATION, ease: EASE }, start);
    tl.to(slot, { z: DEPTH_PULL, duration: SLAT_DURATION * 0.5, ease: 'sine.out' }, start);
    tl.to(slot, { z: 0, duration: SLAT_DURATION * 0.5, ease: 'sine.in' }, start + SLAT_DURATION * 0.5);
    tl.to(faceShades, { opacity: 0.75, duration: SLAT_DURATION * 0.5, ease: 'sine.out' }, start);
    tl.to(faceShades, { opacity: 0, duration: SLAT_DURATION * 0.5, ease: 'sine.in' }, start + SLAT_DURATION * 0.5);
  });
}

mountBase(current);
trigger.addEventListener('click', swapView);
