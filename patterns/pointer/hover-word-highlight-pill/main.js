/**
 * Hover word highlight pill.
 *
 * A shared glowing pill backdrop and softer ambient aura glide seamlessly across a grid of
 * topic tags using GSAP, resizing and repositioning to frame whichever tag sits beneath the
 * pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.44; // seconds for the crisp pill backdrop to glide to the next tag
const GLOW_DURATION = 0.68; // seconds for the softer ambient aura trailing underneath
const EASE = 'power3.out'; // glide easing curve
const GLOW_PAD = 20; // extra horizontal/vertical halo expansion around the pill in px
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const pill = document.querySelector('[data-pill]');
const glow = document.querySelector('[data-glow]');
const tags = [...document.querySelectorAll('[data-tag]')];
const activeName = document.querySelector('[data-active-name]');
const activeNote = document.querySelector('[data-active-note]');
const activeIndex = document.querySelector('[data-active-index]');

let currentTag = tags[0];

function measure(tag) {
  return {
    x: tag.offsetLeft,
    y: tag.offsetTop,
    width: tag.offsetWidth,
    height: tag.offsetHeight,
  };
}

function movePill(tag, immediate = false) {
  if (!tag) return;
  if (currentTag !== tag) {
    currentTag.classList.remove('is-active');
    tag.classList.add('is-active');
    currentTag = tag;
  }

  const box = measure(tag);
  const idx = tags.indexOf(tag) + 1;
  activeName.textContent = tag.childNodes[0].textContent.trim();
  activeNote.textContent = tag.dataset.note;
  activeIndex.textContent = `TAG ${String(idx).padStart(2, '0')} / ${tags.length}`;

  if (immediate) {
    gsap.set(pill, { x: box.x, y: box.y, width: box.width, height: box.height });
    gsap.set(glow, {
      x: box.x - GLOW_PAD,
      y: box.y - GLOW_PAD * 0.6,
      width: box.width + GLOW_PAD * 2,
      height: box.height + GLOW_PAD * 1.2,
    });
    return;
  }

  gsap.to(pill, {
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    duration: DURATION,
    ease: EASE,
    overwrite: 'auto',
  });

  gsap.to(glow, {
    x: box.x - GLOW_PAD,
    y: box.y - GLOW_PAD * 0.6,
    width: box.width + GLOW_PAD * 2,
    height: box.height + GLOW_PAD * 1.2,
    duration: GLOW_DURATION,
    ease: 'power2.out',
    overwrite: 'auto',
  });
}

function nearestTag(clientX, clientY) {
  let best = currentTag;
  let bestDist = Infinity;
  for (const tag of tags) {
    const r = tag.getBoundingClientRect();
    const cx = Math.max(r.left, Math.min(clientX, r.right));
    const cy = Math.max(r.top, Math.min(clientY, r.bottom));
    const d = Math.hypot(clientX - cx, clientY - cy);
    if (d < bestDist) {
      bestDist = d;
      best = tag;
    }
  }
  return best;
}

tags.forEach((tag) => {
  tag.addEventListener('pointerenter', () => movePill(tag));
  tag.addEventListener('focus', () => movePill(tag));
});

// Fallback tracking ensures gliding smoothly through grid gaps still targets the nearest word.
grid.addEventListener('pointermove', (e) => {
  const hit = e.target.closest('[data-tag]') || nearestTag(e.clientX, e.clientY);
  if (hit && hit !== currentTag) movePill(hit);
});

new ResizeObserver(() => movePill(currentTag, true)).observe(grid);
document.fonts.ready.then(() => movePill(currentTag, true));
movePill(currentTag, true);
