/**
 * Hover image slide next.
 *
 * Hovering a lookbook plate slides the cover image horizontally out of its clipped frame
 * while the alternate plate glides in from the opposite edge with counter-parallax, a crisp
 * leading seam, and a rolling two-line caption window.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 1.45; // seconds for the next image to sweep fully across the viewport
const RETURN_DURATION = 0.95; // seconds to glide back to the cover image on pointer leave
const EASE = 'power2.inOut'; // keeps the slide visibly mid-wipe in the middle of the move
const COUNTER_PARALLAX = 26; // percent each inner image counters the outer wipe for window depth
const POINTER_PARALLAX = 18; // px inner image tracks cursor offset while hovered
const FOLLOW_SPEED = 7; // exponential smoothing rate for pointer parallax
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-slide-card]')].map((el) => {
  const viewport = el.querySelector('.viewport');
  const current = el.querySelector('[data-current]');
  const next = el.querySelector('[data-next]');
  const currentImg = current.querySelector('img');
  const nextImg = next.querySelector('img');
  const seam = el.querySelector('[data-seam]');
  const fill = el.querySelector('[data-fill]');
  const titleStack = el.querySelector('[data-title-stack]');
  const plateNum = el.querySelector('[data-plate-num]');

  const item = {
    el,
    viewport,
    current,
    next,
    currentImg,
    nextImg,
    seam,
    fill,
    titleStack,
    plateNum,
    progress: 0,
    tx: 0,
    ty: 0,
    px: 0,
    py: 0,
    tween: null,
  };

  function renderSlide() {
    const p = item.progress;
    const width = viewport.clientWidth || 1;
    // Current slides left; next enters from right with a crisp white seam at its leading edge.
    gsap.set(current, { xPercent: -100 * p });
    gsap.set(next, { xPercent: 100 * (1 - p) });
    gsap.set(seam, { x: width * (1 - p), opacity: p > 0.01 && p < 0.99 ? 1 : 0 });
    gsap.set(fill, { scaleX: p });
    gsap.set(titleStack, { yPercent: -50 * p });
    plateNum.textContent = p >= 0.5 ? '02 / 02' : '01 / 02';

    // Counter-parallax inside each slide plus subtle live pointer drift.
    gsap.set(currentImg, {
      xPercent: COUNTER_PARALLAX * p,
      x: item.px * POINTER_PARALLAX,
      y: item.py * (POINTER_PARALLAX * 0.6),
      scale: 1 + 0.06 * p,
    });
    gsap.set(nextImg, {
      xPercent: -COUNTER_PARALLAX * (1 - p),
      x: item.px * POINTER_PARALLAX,
      y: item.py * (POINTER_PARALLAX * 0.6),
      scale: 1.07 - 0.07 * p,
    });
  }

  function animateTo(target, duration) {
    if (item.tween) item.tween.kill();
    item.tween = gsap.to(item, {
      progress: target,
      duration,
      ease: EASE,
      onUpdate: renderSlide,
    });
  }

  function updatePointer(event) {
    const rect = viewport.getBoundingClientRect();
    item.tx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
    item.ty = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
  }

  el.addEventListener('pointerenter', (event) => {
    updatePointer(event);
    animateTo(1, SLIDE_DURATION);
  });

  el.addEventListener('pointermove', (event) => {
    updatePointer(event);
  });

  el.addEventListener('pointerleave', () => {
    item.tx = 0;
    item.ty = 0;
    animateTo(0, RETURN_DURATION);
  });

  item.render = renderSlide;
  renderSlide();
  return item;
});

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-FOLLOW_SPEED * dt);

  cards.forEach((item) => {
    const dx = item.tx - item.px;
    const dy = item.ty - item.py;
    if (Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005) {
      item.px += dx * alpha;
      item.py += dy * alpha;
      item.render();
    }
  });
});

window.addEventListener('resize', () => {
  cards.forEach((item) => item.render());
});
