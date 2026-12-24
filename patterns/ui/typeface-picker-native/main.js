/**
 * Native customizable typeface picker (appearance: base-select).
 *
 * The native <select> opens its ::picker(select) above the control as a 2x2 specimen grid
 * rendered in each typeface. Choosing a face animates the headline's weight, width and
 * tracking while the four metric chips roll in clipped odometer tracks.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE_DURATION = 0.56; // seconds for headline weight/width ease
const CHIP_DURATION = 0.44; // seconds for a metric chip to roll to its new value
const CHIP_STAGGER = 0.055; // seconds between metric chips rolling
const TRAVEL_DELAY_MS = 560; // ms after opening before checkmark glides to target face
const COMMIT_DELAY_MS = 1220; // ms after opening before target face seats and picker closes
// ---------------------------------------------------------------------------------------------

const FACES = {
  inter: {
    badge: '01 · INTER',
    classification: 'Neo-Grotesque Variable · Optical 14–32',
    family: "var(--sans)",
    weight: 450,
    stretch: 100,
    tracking: '-0.04em',
    lineHeight: 0.96,
    metrics: { weight: '450', width: '100%', xheight: '0.72', contrast: '1.08' },
  },
  'mona-wide': {
    badge: '02 · MONA WIDE',
    classification: 'Extended Grotesque · Width 122%',
    family: "var(--wide)",
    weight: 700,
    stretch: 122,
    tracking: '-0.03em',
    lineHeight: 0.94,
    metrics: { weight: '700', width: '122%', xheight: '0.74', contrast: '1.24' },
  },
  lora: {
    badge: '03 · LORA',
    classification: 'Contemporary Book Serif · Calibrated Contrast',
    family: "var(--serif)",
    weight: 600,
    stretch: 100,
    tracking: '-0.02em',
    lineHeight: 1.0,
    metrics: { weight: '600', width: '100%', xheight: '0.68', contrast: '2.85' },
  },
  'mona-narrow': {
    badge: '04 · MONA NARROW',
    classification: 'Condensed Grotesque · Width 78%',
    family: "var(--wide)",
    weight: 500,
    stretch: 78,
    tracking: '-0.015em',
    lineHeight: 0.96,
    metrics: { weight: '500', width: '78%', xheight: '0.74', contrast: '1.16' },
  },
};

const ORDER = ['inter', 'lora', 'mona-wide', 'mona-narrow'];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const selectEl = document.querySelector('[data-select]');
const headlineEl = document.querySelector('[data-headline]');
const badgeEl = document.querySelector('[data-face-badge]');
const classEl = document.querySelector('[data-face-class]');
const axisReadout = document.querySelector('[data-axis-readout]');
const metricTracks = Object.fromEntries(
  [...document.querySelectorAll('[data-metric]')].map((el) => [el.dataset.metric, el])
);

const axisState = { weight: FACES.inter.weight, stretch: FACES.inter.stretch };
let currentKey = 'inter';
let travelTimer = null;
let commitTimer = null;

function clearDemoTimers() {
  if (travelTimer) {
    clearTimeout(travelTimer);
    travelTimer = null;
  }
  if (commitTimer) {
    clearTimeout(commitTimer);
    commitTimer = null;
  }
  selectEl.classList.remove('is-traveling');
  selectEl.querySelectorAll('option').forEach((opt) => {
    opt.removeAttribute('data-from');
    opt.removeAttribute('data-to');
  });
}

function rollMetric(key, nextValue, delay) {
  const track = metricTracks[key];
  if (!track) return;
  const [first, second] = track.children;
  if (first.textContent === nextValue) return;
  if (reduced) {
    first.textContent = nextValue;
    second.textContent = nextValue;
    gsap.set(track, { yPercent: 0 });
    return;
  }
  gsap.killTweensOf(track);
  second.textContent = nextValue;
  gsap.set(track, { yPercent: 0 });
  gsap.to(track, {
    yPercent: -50,
    duration: CHIP_DURATION,
    delay,
    ease: 'power3.inOut',
    onComplete() {
      first.textContent = nextValue;
      gsap.set(track, { yPercent: 0 });
    },
  });
}

function applyFace(key) {
  const face = FACES[key];
  if (!face || key === currentKey) return;
  currentKey = key;

  badgeEl.textContent = face.badge;
  classEl.textContent = face.classification;

  // Roll each metric chip with a crisp stagger
  Object.entries(face.metrics).forEach(([metricKey, val], idx) => {
    rollMetric(metricKey, val, idx * CHIP_STAGGER);
  });

  if (reduced) {
    headlineEl.style.fontFamily = face.family;
    headlineEl.style.fontWeight = String(face.weight);
    headlineEl.style.fontStretch = `${face.stretch}%`;
    headlineEl.style.letterSpacing = face.tracking;
    headlineEl.style.lineHeight = String(face.lineHeight);
    axisState.weight = face.weight;
    axisState.stretch = face.stretch;
    axisReadout.textContent = `WGHT ${face.weight} · WDTH ${face.stretch}%`;
    return;
  }

  gsap.killTweensOf(headlineEl);
  gsap.killTweensOf(axisState);

  const tl = gsap.timeline();
  tl.to(headlineEl, {
    opacity: 0.35,
    y: 8,
    duration: HEADLINE_DURATION * 0.28,
    ease: 'power2.in',
    onComplete() {
      headlineEl.style.fontFamily = face.family;
      headlineEl.style.letterSpacing = face.tracking;
      headlineEl.style.lineHeight = String(face.lineHeight);
    },
  }).to(headlineEl, {
    opacity: 1,
    y: 0,
    duration: HEADLINE_DURATION * 0.72,
    ease: 'power3.out',
  });

  gsap.to(axisState, {
    weight: face.weight,
    stretch: face.stretch,
    duration: HEADLINE_DURATION,
    ease: 'power3.inOut',
    onUpdate() {
      const w = Math.round(axisState.weight);
      const wd = Math.round(axisState.stretch);
      headlineEl.style.fontWeight = String(w);
      headlineEl.style.fontStretch = `${wd}%`;
      axisReadout.textContent = `WGHT ${w} · WDTH ${wd}%`;
    },
  });
}

function closeNativePicker() {
  // Removing and immediately reinserting the <select> cleanly dismisses its top-layer
  // ::picker(select) popover while preserving its listeners and selected value.
  const parent = selectEl.parentNode;
  const next = selectEl.nextSibling;
  if (!parent) return;
  selectEl.remove();
  parent.insertBefore(selectEl, next);
}

// When the user opens the select, if they don't pick manually, glide the checkmark
// to the next specimen (Inter -> Lora on first click) and seat it smoothly.
selectEl.addEventListener('click', () => {
  clearDemoTimers();
  const nextIndex = (ORDER.indexOf(currentKey) + 1) % ORDER.length;
  const targetKey = ORDER[nextIndex];
  const fromOpt = selectEl.querySelector(`option[value="${currentKey}"]`);
  const toOpt = selectEl.querySelector(`option[value="${targetKey}"]`);

  travelTimer = setTimeout(() => {
    if (!selectEl.matches(':open')) return;
    if (fromOpt) fromOpt.setAttribute('data-from', '');
    if (toOpt) toOpt.setAttribute('data-to', '');
    selectEl.classList.add('is-traveling');
  }, reduced ? 80 : TRAVEL_DELAY_MS);

  commitTimer = setTimeout(() => {
    clearDemoTimers();
    selectEl.value = targetKey;
    applyFace(targetKey);
    closeNativePicker();
  }, reduced ? 200 : COMMIT_DELAY_MS);
});

// Any manual selection cancels the preview cycle immediately
selectEl.addEventListener('change', () => {
  clearDemoTimers();
  applyFace(selectEl.value);
});

selectEl.addEventListener('pointermove', (event) => {
  if (event.target.tagName === 'OPTION') {
    clearDemoTimers();
  }
});
