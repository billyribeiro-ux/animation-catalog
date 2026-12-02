/**
 * Gallery Shuffle Hover: moving the pointer across the mat deals the next framed print every
 * distance threshold with a crisp GSAP fan-out, and gently cycles plates while hovering in place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP_DISTANCE = 54; // pixels of pointer travel required to deal the next print
const MAX_VISIBLE = 5; // maximum stacked prints kept on the mat at once
const DEAL_DURATION = 0.85; // seconds each dealt print takes to settle
const ROTATION_SPREAD = 14; // max degrees of organic tilt applied to dealt cards
const IDLE_SHUFFLE_MS = 480; // ms between gentle auto-deals while pointer rests inside the mat
// ---------------------------------------------------------------------------------------------

const PLATES = [
  { src: '/assets/abstract-01.jpg', title: 'Chromatic Drift', code: 'AV-01' },
  { src: '/assets/abstract-02.jpg', title: 'Solaris Arcs', code: 'AV-02' },
  { src: '/assets/abstract-03.jpg', title: 'Meridian Bands', code: 'AV-03' },
  { src: '/assets/abstract-04.jpg', title: 'Halftone Field', code: 'AV-04' },
  { src: '/assets/abstract-05.jpg', title: 'Ochre Dunes', code: 'AV-05' },
  { src: '/assets/abstract-06.jpg', title: 'Signal Fracture', code: 'AV-06' },
  { src: '/assets/abstract-07.jpg', title: 'Orbital Rings', code: 'AV-07' },
  { src: '/assets/abstract-08.jpg', title: 'Tessera Mosaic', code: 'AV-08' },
];

// Preload all plates immediately so dealt prints appear without latency
PLATES.forEach(({ src }) => {
  const img = new Image();
  img.src = src;
});

const stage = document.querySelector('[data-stage]');
const deck = document.querySelector('[data-deck]');
const indexEl = document.querySelector('[data-index]');
const titleEl = document.querySelector('[data-title]');
const dealtEl = document.querySelector('[data-dealt]');

let cursor = 0;
let zOrder = 10;
let dealCount = 0;
let activeCards = [];
let lastX = null;
let lastY = null;
let lastPointer = { x: 0, y: 0 };
let hovered = false;
let idleTimer = null;

function createPlateNode(plate) {
  const el = document.createElement('figure');
  el.className = 'plate';
  el.innerHTML = `<img src="${plate.src}" alt="${plate.title}" /><figcaption class="plate-label"><span>${plate.title}</span><span>${plate.code}</span></figcaption>`;
  return el;
}

function dealPlate(offsetX, offsetY, immediate = false) {
  const plate = PLATES[cursor % PLATES.length];
  const plateIndex = (cursor % PLATES.length) + 1;
  cursor++;
  dealCount++;
  zOrder++;

  const el = createPlateNode(plate);
  el.style.zIndex = String(zOrder);
  deck.appendChild(el);

  const rect = stage.getBoundingClientRect();
  const maxX = Math.max(80, rect.width * 0.3);
  const maxY = Math.max(40, rect.height * 0.24);
  const clampedX = Math.max(-maxX, Math.min(maxX, offsetX));
  const clampedY = Math.max(-maxY, Math.min(maxY, offsetY));

  const dir = dealCount % 2 === 0 ? 1 : -1;
  const targetRot = dir * (4 + ((dealCount * 5) % ROTATION_SPREAD));

  if (immediate) {
    gsap.set(el, { x: clampedX, y: clampedY, rotation: targetRot, scale: 1, opacity: 1 });
  } else {
    gsap.fromTo(
      el,
      {
        x: clampedX - dir * 36,
        y: clampedY + 34,
        rotation: targetRot - dir * 10,
        scale: 0.78,
        opacity: 0,
      },
      {
        x: clampedX,
        y: clampedY,
        rotation: targetRot,
        scale: 1,
        opacity: 1,
        duration: DEAL_DURATION,
        ease: 'power3.out',
      }
    );
  }

  // Gently push older plates down in depth and trim past MAX_VISIBLE
  activeCards.push(el);
  activeCards.forEach((card, i) => {
    const age = activeCards.length - 1 - i;
    if (age > 0) {
      gsap.to(card, {
        scale: Math.max(0.86, 1 - age * 0.04),
        opacity: Math.max(0.32, 1 - age * 0.17),
        duration: 0.55,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
  });

  if (activeCards.length > MAX_VISIBLE) {
    const oldest = activeCards.shift();
    gsap.to(oldest, {
      opacity: 0,
      scale: 0.78,
      duration: 0.35,
      ease: 'power2.in',
      onComplete: () => oldest.remove(),
    });
  }

  indexEl.textContent = String(plateIndex).padStart(2, '0');
  titleEl.textContent = plate.title;
  dealtEl.textContent = String(dealCount).padStart(2, '0');
}

// Seed an attractive resting stack of 3 plates so the initial frame reads as a composed archive
dealPlate(-125, 16, true);
dealPlate(115, -18, true);
dealPlate(0, 0, true);

function startIdleCycle() {
  clearInterval(idleTimer);
  idleTimer = setInterval(() => {
    if (!hovered) return;
    const angle = dealCount * 1.15;
    const spreadX = Math.cos(angle) * 145;
    const spreadY = Math.sin(angle) * 58;
    dealPlate(lastPointer.x * 0.4 + spreadX, lastPointer.y * 0.4 + spreadY);
  }, IDLE_SHUFFLE_MS);
}

stage.addEventListener('pointerenter', (event) => {
  hovered = true;
  const rect = stage.getBoundingClientRect();
  lastX = event.clientX;
  lastY = event.clientY;
  lastPointer.x = event.clientX - (rect.left + rect.width / 2);
  lastPointer.y = event.clientY - (rect.top + rect.height / 2);
  dealPlate(lastPointer.x * 0.55, lastPointer.y * 0.45);
  startIdleCycle();
});

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const relX = event.clientX - (rect.left + rect.width / 2);
  const relY = event.clientY - (rect.top + rect.height / 2);
  lastPointer.x = relX;
  lastPointer.y = relY;

  if (lastX === null) {
    lastX = event.clientX;
    lastY = event.clientY;
    return;
  }

  const dist = Math.hypot(event.clientX - lastX, event.clientY - lastY);
  if (dist >= STEP_DISTANCE) {
    lastX = event.clientX;
    lastY = event.clientY;
    dealPlate(relX * 0.62, relY * 0.52);
    startIdleCycle();
  }
});

stage.addEventListener('pointerleave', () => {
  hovered = false;
  clearInterval(idleTimer);
  lastX = null;
  lastY = null;
});
