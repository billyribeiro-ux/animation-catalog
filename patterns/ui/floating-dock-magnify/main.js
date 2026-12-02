/**
 * Floating dock magnify: pointer proximity across a macOS-style dock evaluates a Gaussian
 * falloff curve to smoothly magnify hovered icons and their neighbors while expanding slot
 * widths and floating tooltips cleanly above the peak icon.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SIZE = 58; // resting px width and height of each dock icon
const MAX_SCALE = 1.92; // peak scale multiplier directly under the pointer
const SIGMA = 115; // px Gaussian spread radius controlling neighbor magnification
const MAX_LIFT = 22; // px upward lift at peak magnification
const SMOOTH = 0.22; // per-frame interpolation factor toward target scale
// ---------------------------------------------------------------------------------------------

const dock = document.querySelector('[data-dock]');
const items = [...document.querySelectorAll('[data-item]')];
const focusedEl = document.querySelector('[data-focused]');

const slots = items.map((el) => ({
  el,
  btn: el.querySelector('[data-btn]'),
  tip: el.querySelector('[data-tip]'),
  name: el.querySelector('[data-btn]').dataset.name,
  currentScale: 1,
  targetScale: 1,
  restCenter: 0,
}));

let pointerX = null;

function measureRestCenters() {
  // Compute evenly spaced resting centers relative to the dock center so expansion stays symmetrical.
  const rect = dock.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const stride = BASE_SIZE + 12;
  const halfSpan = ((slots.length - 1) * stride) / 2;
  slots.forEach((slot, i) => {
    slot.restCenter = centerX - halfSpan + i * stride;
  });
}

function updateTargets() {
  if (pointerX === null) {
    slots.forEach((slot) => {
      slot.targetScale = 1;
    });
    return;
  }

  let peakSlot = null;
  let peakScale = 1;

  slots.forEach((slot) => {
    const dist = pointerX - slot.restCenter;
    const influence = Math.exp(-((dist / SIGMA) ** 2));
    const scale = 1 + (MAX_SCALE - 1) * influence;
    slot.targetScale = scale;
    if (scale > peakScale) {
      peakScale = scale;
      peakSlot = slot;
    }
  });

  if (peakSlot && peakScale > 1.25) {
    focusedEl.textContent = `${peakSlot.name} (${peakScale.toFixed(2)}×)`;
  }
}

dock.addEventListener('pointerenter', (event) => {
  measureRestCenters();
  pointerX = event.clientX;
  updateTargets();
});

dock.addEventListener('pointermove', (event) => {
  if (!slots[0].restCenter) measureRestCenters();
  pointerX = event.clientX;
  updateTargets();
});

dock.addEventListener('pointerleave', () => {
  pointerX = null;
  focusedEl.textContent = 'Hover dock below';
  updateTargets();
});

slots.forEach((slot) => {
  slot.btn.addEventListener('focus', () => {
    measureRestCenters();
    pointerX = slot.restCenter;
    updateTargets();
  });
  slot.btn.addEventListener('blur', () => {
    pointerX = null;
    updateTargets();
  });
  slot.btn.addEventListener('click', () => {
    gsap.fromTo(slot.btn, { y: -38 }, { y: -MAX_LIFT, duration: 0.55, ease: 'bounce.out' });
  });
});

gsap.ticker.add(() => {
  let highest = 1;
  let activeSlot = null;

  slots.forEach((slot) => {
    slot.currentScale += (slot.targetScale - slot.currentScale) * SMOOTH;
    if (Math.abs(slot.targetScale - slot.currentScale) < 0.001) {
      slot.currentScale = slot.targetScale;
    }
    if (slot.currentScale > highest) {
      highest = slot.currentScale;
      activeSlot = slot;
    }

    const t = (slot.currentScale - 1) / (MAX_SCALE - 1);
    const slotWidth = BASE_SIZE + (slot.currentScale - 1) * BASE_SIZE * 0.72;
    slot.el.style.width = `${slotWidth.toFixed(2)}px`;
    slot.btn.style.transform = `translateY(${(-t * MAX_LIFT).toFixed(2)}px) scale(${slot.currentScale.toFixed(4)})`;
  });

  slots.forEach((slot) => {
    const showTip = pointerX !== null && slot === activeSlot && highest > 1.3;
    const lift = ((slot.currentScale - 1) / (MAX_SCALE - 1)) * MAX_LIFT + (slot.currentScale - 1) * BASE_SIZE;
    slot.tip.style.opacity = showTip ? '1' : '0';
    slot.tip.style.transform = `translateX(-50%) translateY(${showTip ? (-lift - 6).toFixed(1) : '6'}px)`;
  });
});

measureRestCenters();
window.addEventListener('resize', measureRestCenters);
