/**
 * Vertical carousel with depth scaling, inner image parallax and synced editorial captions.
 *
 * Slides are positioned relative to the active index with shortest-path circular wrapping,
 * so clicking Next/Prev, using the indicator rail, scrolling the wheel or pressing Arrow keys
 * glides the stack vertically with smooth depth perspective.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.65; // seconds for a full vertical slide transition
const EASE = 'power2.inOut'; // curve keeping mid-flight vertical motion clear
const STEP_Y = 390; // vertical spacing in px between adjacent cards
const SIDE_SCALE = 0.86; // scale of the peeking previous and next cards
const SIDE_OPACITY = 0.44; // opacity of the peeking neighbor cards
const IMAGE_PARALLAX = 26; // px vertical counter-travel of the image inside each slide
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('[data-slide]')];
const metas = [...document.querySelectorAll('[data-meta]')];
const dots = [...document.querySelectorAll('[data-dot]')];
const currentEl = document.querySelector('[data-current]');
const totalEl = document.querySelector('[data-total]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');

const count = slides.length;
let active = 0;
let animating = false;
let wheelLock = 0;

totalEl.textContent = String(count).padStart(2, '0');

function relativeOffset(index, target) {
  let diff = index - target;
  if (diff > count / 2) diff -= count;
  if (diff < -count / 2) diff += count;
  return diff;
}

function slideProps(offset) {
  const abs = Math.abs(offset);
  const visible = abs <= 1;
  return {
    y: offset * STEP_Y,
    scale: offset === 0 ? 1 : visible ? SIDE_SCALE : 0.74,
    opacity: offset === 0 ? 1 : visible ? SIDE_OPACITY : 0,
    zIndex: offset === 0 ? 3 : visible ? 2 : 1,
    imgY: offset * -IMAGE_PARALLAX,
  };
}

function layoutImmediate(index) {
  slides.forEach((slide, i) => {
    const offset = relativeOffset(i, index);
    const props = slideProps(offset);
    gsap.set(slide, { y: props.y, scale: props.scale, opacity: props.opacity, zIndex: props.zIndex });
    gsap.set(slide.querySelector('img'), { y: props.imgY });
  });
  metas.forEach((meta, i) => {
    meta.classList.toggle('is-active', i === index);
    gsap.set(meta, { autoAlpha: i === index ? 1 : 0, y: 0 });
  });
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
  currentEl.textContent = String(index + 1).padStart(2, '0');
}

function goTo(nextIndex, direction = 1) {
  const target = ((nextIndex % count) + count) % count;
  if (target === active || animating) return;
  animating = true;

  const prev = active;
  active = target;
  currentEl.textContent = String(active + 1).padStart(2, '0');
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === active));

  const tl = gsap.timeline({
    onComplete: () => {
      animating = false;
    },
  });

  slides.forEach((slide, i) => {
    const prevOffset = relativeOffset(i, prev);
    const nextOffset = relativeOffset(i, active);

    // If a slide wraps from far top to far bottom (or vice versa), jump it outside the mask first.
    if (Math.abs(nextOffset - prevOffset) > 2) {
      const entryOffset = nextOffset + (direction > 0 ? 1 : -1);
      const start = slideProps(entryOffset);
      gsap.set(slide, { y: start.y, scale: start.scale, opacity: 0, zIndex: 1 });
      gsap.set(slide.querySelector('img'), { y: start.imgY });
    }

    const end = slideProps(nextOffset);
    tl.to(
      slide,
      {
        y: end.y,
        scale: end.scale,
        opacity: end.opacity,
        zIndex: end.zIndex,
        duration: DURATION,
        ease: EASE,
      },
      0,
    );
    tl.to(
      slide.querySelector('img'),
      {
        y: end.imgY,
        duration: DURATION,
        ease: EASE,
      },
      0,
    );
  });

  const outMeta = metas[prev];
  const inMeta = metas[active];
  outMeta.classList.remove('is-active');
  inMeta.classList.add('is-active');

  tl.to(
    outMeta,
    { autoAlpha: 0, y: direction > 0 ? -28 : 28, duration: DURATION * 0.42, ease: 'power2.in' },
    0,
  );
  tl.fromTo(
    inMeta,
    { autoAlpha: 0, y: direction > 0 ? 32 : -32 },
    { autoAlpha: 1, y: 0, duration: DURATION * 0.58, ease: 'power2.out' },
    DURATION * 0.36,
  );
}

layoutImmediate(0);

nextBtn.addEventListener('click', () => goTo(active + 1, 1));
prevBtn.addEventListener('click', () => goTo(active - 1, -1));
dots.forEach((dot, i) => {
  dot.addEventListener('click', () => goTo(i, i > active ? 1 : -1));
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') goTo(active + 1, 1);
  if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') goTo(active - 1, -1);
});

window.addEventListener(
  'wheel',
  (event) => {
    const now = performance.now();
    if (now - wheelLock < 600 || Math.abs(event.deltaY) < 18) return;
    wheelLock = now;
    goTo(active + (event.deltaY > 0 ? 1 : -1), event.deltaY > 0 ? 1 : -1);
  },
  { passive: true },
);
