/**
 * Tabs changing on horizontal swipe.
 *
 * Dragging horizontally across the panel viewport moves the track in real time, rubber-bands at
 * the outer edges, and continuously interpolates the active tab underline and slide depth scale.
 * Releasing past SNAP_THRESHOLD or with flick velocity snaps cleanly to the next or previous tab.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWIPE_GAIN = 1.18; // track travel multiplier per pixel dragged for crisp responsiveness
const SNAP_THRESHOLD = 0.24; // fraction of panel width needed to advance on slow release
const VELOCITY_THRESHOLD = 420; // px/s flick speed that advances even on short swipes
const EDGE_RESISTANCE = 0.3; // rubber-band damping past the first or last tab
const SNAP_DURATION = 0.55; // seconds for the settle animation after release or tab click
// ---------------------------------------------------------------------------------------------

const LABELS = ['Itinerary', 'Stays', 'Boarding', 'Expenses'];

const viewport = document.querySelector('[data-swipe-viewport]');
const track = document.querySelector('[data-track]');
const tabs = [...document.querySelectorAll('[data-tab]')];
const slides = [...document.querySelectorAll('[data-slide]')];
const indicator = document.querySelector('[data-indicator]');
const statusEl = document.querySelector('[data-status]');
const pageLabelEl = document.querySelector('[data-page-label]');
const dots = [...document.querySelectorAll('[data-dot]')];

const count = tabs.length;
let activeIndex = 0;
let currentProgress = 0; // fractional active tab index in [0, count - 1]
let dragging = false;
let startX = 0;
let startProgress = 0;
let lastX = 0;
let lastTime = 0;
let velocityX = 0;
let snapTween = null;

function panelWidth() {
  return Math.max(1, viewport.clientWidth);
}

function applyProgress(progress, isDragging = false) {
  currentProgress = progress;
  const width = panelWidth();
  const clamped = Math.max(0, Math.min(count - 1, progress));

  // Move the slide track directly from fractional tab progress
  gsap.set(track, { x: -progress * width });

  // Continuously interpolate the active tab underline between adjacent tabs
  const tabW = tabs[0].offsetWidth;
  gsap.set(indicator, { x: clamped * tabW, width: tabW });

  // Subtle depth scale on each slide as it moves away from center
  slides.forEach((slide, idx) => {
    const dist = Math.min(1, Math.abs(idx - progress));
    gsap.set(slide, { scale: 1 - dist * 0.045, opacity: 1 - dist * 0.22 });
  });

  // Highlight whichever tab currently holds majority share of the viewport
  const nearest = Math.round(clamped);
  tabs.forEach((tab, idx) => {
    const isNow = idx === nearest;
    tab.classList.toggle('is-active', isNow);
    tab.setAttribute('aria-selected', String(isNow));
  });
  dots.forEach((dot, idx) => dot.classList.toggle('is-active', idx === nearest));
  pageLabelEl.textContent = `${String(nearest + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')} · ${LABELS[nearest]}`;

  if (isDragging) {
    const delta = progress - activeIndex;
    const pct = Math.min(100, Math.round(Math.abs(delta) * 100));
    const targetIdx = delta > 0 ? Math.min(count - 1, activeIndex + 1) : Math.max(0, activeIndex - 1);
    statusEl.classList.add('is-active');
    if (Math.abs(delta) >= SNAP_THRESHOLD && targetIdx !== activeIndex) {
      statusEl.textContent = `Switch → ${LABELS[targetIdx]} · ${pct}%`;
    } else {
      statusEl.textContent = `Swiping ${delta >= 0 ? '→' : '←'} ${pct}%`;
    }
  } else {
    statusEl.classList.remove('is-active');
    statusEl.textContent = 'Drag card ← →';
  }
}

function goToTab(index, immediate = false) {
  const target = Math.max(0, Math.min(count - 1, index));
  activeIndex = target;
  if (snapTween) snapTween.kill();

  if (immediate) {
    applyProgress(target, false);
    return;
  }

  const state = { p: currentProgress };
  snapTween = gsap.to(state, {
    p: target,
    duration: SNAP_DURATION,
    ease: 'power3.out',
    onUpdate: () => applyProgress(state.p, false),
  });
}

viewport.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  if (snapTween) snapTween.kill();
  dragging = true;
  startX = e.clientX;
  lastX = e.clientX;
  lastTime = performance.now();
  velocityX = 0;
  startProgress = currentProgress;
  viewport.classList.add('is-dragging');
  e.preventDefault();
});

window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const now = performance.now();
  const dt = Math.max(1, now - lastTime) / 1000;
  velocityX = (e.clientX - lastX) / dt;
  lastX = e.clientX;
  lastTime = now;

  const dx = (e.clientX - startX) * SWIPE_GAIN;
  let nextProgress = startProgress - dx / panelWidth();

  // Rubber-band past the outer tabs
  if (nextProgress < 0) nextProgress *= EDGE_RESISTANCE;
  if (nextProgress > count - 1) nextProgress = count - 1 + (nextProgress - (count - 1)) * EDGE_RESISTANCE;

  applyProgress(nextProgress, true);
});

function endDrag() {
  if (!dragging) return;
  dragging = false;
  viewport.classList.remove('is-dragging');

  const delta = currentProgress - activeIndex;
  let next = activeIndex;
  if (delta > SNAP_THRESHOLD || velocityX < -VELOCITY_THRESHOLD) next = activeIndex + 1;
  else if (delta < -SNAP_THRESHOLD || velocityX > VELOCITY_THRESHOLD) next = activeIndex - 1;

  goToTab(next, false);
}

window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => goToTab(index, false));
});

window.addEventListener('resize', () => applyProgress(activeIndex, false));

goToTab(0, true);
