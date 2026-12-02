/**
 * Step-snapping slider with calibrated detent notches, spring-snapped thumb movement,
 * and live hardware tier readouts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TIERS = [
  { name: 'Starter', cpu: '2 vCPU', ram: '4 GB ECC', io: '80 GB · 2 TB', price: 29 },
  { name: 'Growth', cpu: '4 vCPU', ram: '8 GB ECC', io: '160 GB · 4 TB', price: 79 },
  { name: 'Scale', cpu: '8 vCPU', ram: '16 GB ECC', io: '320 GB · 8 TB', price: 169 },
  { name: 'Studio', cpu: '16 vCPU', ram: '32 GB ECC', io: '640 GB · 16 TB', price: 329 },
  { name: 'Dedicated', cpu: '32 vCPU', ram: '64 GB ECC', io: '1.2 TB · 32 TB', price: 620 },
];
const SNAP_DURATION = 0.34; // seconds for the thumb and rail fill to spring onto a detent
const SNAP_EASE = 'back.out(1.75)'; // tactile overshoot into each discrete step
const DETENT_PULSE_SCALE = 1.65; // momentary scale pulse on the newly engaged notch
// ---------------------------------------------------------------------------------------------

const rail = document.querySelector('[data-rail]');
const fill = document.querySelector('[data-fill]');
const thumb = document.querySelector('[data-thumb]');
const detentsEl = document.querySelector('[data-detents]');
const labelsEl = document.querySelector('[data-labels]');
const priceEl = document.querySelector('[data-price]');
const tierNameEl = document.querySelector('[data-tier-name]');
const cpuEl = document.querySelector('[data-cpu]');
const ramEl = document.querySelector('[data-ram]');
const ioEl = document.querySelector('[data-io]');
const specCards = [...document.querySelectorAll('[data-spec-card]')];

const lastIndex = TIERS.length - 1;
const pctFor = (index) => (index / lastIndex) * 100;

const detents = TIERS.map((_, index) => {
  const dot = document.createElement('span');
  dot.className = 'detent';
  dot.style.left = `${pctFor(index)}%`;
  detentsEl.appendChild(dot);
  return dot;
});

const labelButtons = TIERS.map((tier, index) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'step-btn';
  btn.innerHTML = `<b>${tier.name}</b>${tier.cpu}`;
  btn.addEventListener('click', () => snapTo(index));
  labelsEl.appendChild(btn);
  return btn;
});

const visual = { pct: 0, price: TIERS[0].price };
let currentIndex = 0;
let dragging = false;

function paintTrack() {
  thumb.style.left = `${visual.pct}%`;
  fill.style.width = `${visual.pct}%`;
}

function updateClasses(index) {
  detents.forEach((dot, idx) => {
    dot.classList.toggle('is-passed', idx < index);
    dot.classList.toggle('is-current', idx === index);
  });
  labelButtons.forEach((btn, idx) => {
    btn.classList.toggle('is-active', idx === index);
  });
}

function snapTo(nextIndex, animate = true) {
  const clamped = Math.max(0, Math.min(lastIndex, nextIndex));
  const changed = clamped !== currentIndex;
  currentIndex = clamped;
  const tier = TIERS[clamped];
  const targetPct = pctFor(clamped);

  updateClasses(clamped);
  tierNameEl.textContent = `${tier.name.toUpperCase()} · PER MONTH`;
  cpuEl.textContent = tier.cpu;
  ramEl.textContent = tier.ram;
  ioEl.textContent = tier.io;

  if (!animate) {
    visual.pct = targetPct;
    visual.price = tier.price;
    priceEl.textContent = `$${tier.price}`;
    paintTrack();
    return;
  }

  gsap.to(visual, {
    pct: targetPct,
    price: tier.price,
    duration: SNAP_DURATION,
    ease: SNAP_EASE,
    overwrite: true,
    onUpdate() {
      paintTrack();
      priceEl.textContent = `$${Math.round(visual.price)}`;
    },
  });

  if (changed) {
    gsap.fromTo(
      detents[clamped],
      { scale: DETENT_PULSE_SCALE },
      { scale: 1, duration: 0.36, ease: 'power3.out' }
    );
    gsap.fromTo(
      specCards,
      { y: 6, opacity: 0.72 },
      { y: 0, opacity: 1, duration: 0.32, stagger: 0.04, ease: 'power2.out', overwrite: true }
    );
  }
}

function stepFromClientX(clientX) {
  const rect = rail.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
  return Math.round(ratio * lastIndex);
}

thumb.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  dragging = true;
  thumb.classList.add('is-dragging');
  gsap.to(thumb, { scale: 1.15, duration: 0.16, ease: 'power2.out' });
});

window.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const nearest = stepFromClientX(event.clientX);
  if (nearest !== currentIndex) {
    snapTo(nearest, true);
  }
});

function releaseDrag() {
  if (!dragging) return;
  dragging = false;
  thumb.classList.remove('is-dragging');
  gsap.to(thumb, { scale: 1, duration: 0.25, ease: 'back.out(2)' });
  snapTo(currentIndex, true);
}

window.addEventListener('pointerup', releaseDrag);
window.addEventListener('pointercancel', releaseDrag);

rail.addEventListener('pointerdown', (event) => {
  if (event.target.closest('[data-thumb]')) return;
  snapTo(stepFromClientX(event.clientX), true);
});

snapTo(0, false);
