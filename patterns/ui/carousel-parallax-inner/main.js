/**
 * Carousel with inner image parallax.
 *
 * Each slide frame clips a wider inner image (156% width, centered at -28%). As the track
 * glides by dragging or stepping, every image shifts in opposition to its slide's offset from
 * the viewport center so the artwork floats deeper behind the window cutout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PARALLAX_PERCENT = 15.5; // max inner xPercent shift relative to the image width
const DRAG_GAIN = 1.35; // multiplier translating pointer delta into horizontal track motion
const SNAP_DURATION = 1.1; // seconds to ease into the nearest slide after release or click
const SNAP_EASE = 'power3.out';
const GAP = 28; // px gap between slide cards
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const track = document.querySelector('[data-track]');
const slides = [...document.querySelectorAll('[data-slide]')];
const images = [...document.querySelectorAll('[data-parallax]')];
const shiftBadges = [...document.querySelectorAll('[data-shift]')];
const trackPxEl = document.querySelector('[data-track-px]');
const parallaxPctEl = document.querySelector('[data-parallax-pct]');
const fillEl = document.querySelector('[data-fill]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');

const state = { x: 0 };
let slideStep = 580;
let minX = -2000;
let currentIndex = 0;
let isDragging = false;
let startClientX = 0;
let startTrackX = 0;
let snapTween = null;

function measure() {
  const cardWidth = slides[0].getBoundingClientRect().width;
  slideStep = cardWidth + GAP;
  minX = -Math.max(0, track.scrollWidth - viewport.clientWidth);
  state.x = gsap.utils.clamp(minX, 0, state.x);
  applyPosition(state.x);
}

function applyPosition(x) {
  state.x = x;
  gsap.set(track, { x });

  const vpRect = viewport.getBoundingClientRect();
  const vpCenter = vpRect.left + vpRect.width * 0.5;
  let leadShift = 0;

  slides.forEach((slide, i) => {
    const rect = slide.getBoundingClientRect();
    const slideCenter = rect.left + rect.width * 0.5;
    const norm = gsap.utils.clamp(-1, 1, (slideCenter - vpCenter) / (vpRect.width * 0.72));
    const shift = -norm * PARALLAX_PERCENT;
    gsap.set(images[i], { xPercent: shift });
    shiftBadges[i].textContent = `${shift >= 0 ? '+' : ''}${shift.toFixed(1)}%`;
    if (i === 0) leadShift = shift;
  });

  const progress = minX < 0 ? gsap.utils.clamp(0, 1, x / minX) : 0;
  gsap.set(fillEl, { scaleX: Math.max(0.08, progress) });
  trackPxEl.textContent = `${Math.round(x)}px`;
  parallaxPctEl.textContent = `${leadShift >= 0 ? '+' : ''}${leadShift.toFixed(1)}%`;
}

function goToIndex(index) {
  currentIndex = gsap.utils.clamp(0, slides.length - 1, index);
  const targetX = gsap.utils.clamp(minX, 0, -currentIndex * slideStep);
  if (snapTween) snapTween.kill();
  snapTween = gsap.to(state, {
    x: targetX,
    duration: SNAP_DURATION,
    ease: SNAP_EASE,
    onUpdate() {
      applyPosition(state.x);
    },
  });
}

viewport.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  if (snapTween) snapTween.kill();
  isDragging = true;
  startClientX = event.clientX;
  startTrackX = state.x;
  viewport.classList.add('is-dragging');
});

window.addEventListener('pointermove', (event) => {
  if (!isDragging) return;
  const rawX = startTrackX + (event.clientX - startClientX) * DRAG_GAIN;
  let clamped = rawX;
  if (rawX > 0) clamped = rawX * 0.28;
  if (rawX < minX) clamped = minX + (rawX - minX) * 0.28;
  applyPosition(clamped);
});

function endDrag() {
  if (!isDragging) return;
  isDragging = false;
  viewport.classList.remove('is-dragging');
  const nearest = Math.round(-state.x / slideStep);
  goToIndex(nearest);
}

window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

prevBtn.addEventListener('click', () => goToIndex(currentIndex - 1));
nextBtn.addEventListener('click', () => goToIndex(currentIndex + 1));

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') goToIndex(currentIndex + 1);
  if (event.key === 'ArrowLeft') goToIndex(currentIndex - 1);
});

new ResizeObserver(measure).observe(viewport);
measure();
