/**
 * Loupe magnify: a circular glass follows the pointer and shows the photograph beneath it
 * at true 2x. The glass draws the same image as its background, sized to the cover-fit
 * crop times the zoom, and its background-position is solved from the loupe's position so
 * the magnified content stays registered with the sheet. The follow is eased per frame so
 * the glass feels carried, not snapped, to the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 2; // magnification
const R = 95; // loupe radius in px (glass is 190px)
const EASE = 0.16; // per-frame follow smoothing
// ---------------------------------------------------------------------------------------------

const bench = document.querySelector('[data-bench]');
const img = document.querySelector('[data-img]');
const loupe = document.querySelector('[data-loupe]');
const glass = document.querySelector('[data-glass]');
const mag = document.querySelector('[data-mag]');

let geom = null;
let active = false;
const target = { x: 0, y: 0 };
const pos = { x: 0, y: 0 };

function measure() {
  const box = img.getBoundingClientRect();
  if (!img.naturalWidth || !box.width) return;
  const scale = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight);
  geom = {
    box,
    dw: img.naturalWidth * scale, // cover-fit size of the displayed sheet
    dh: img.naturalHeight * scale,
  };
  glass.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
}

function place() {
  if (!geom) return;
  const ox = (geom.dw - geom.box.width) / 2; // cover crop margins
  const oy = (geom.dh - geom.box.height) / 2;
  loupe.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
  mag.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
  glass.style.backgroundSize = `${geom.dw * ZOOM}px ${geom.dh * ZOOM}px`;
  glass.style.backgroundPosition = `${R - (pos.x + ox) * ZOOM}px ${R - (pos.y + oy) * ZOOM}px`;
}

function toLocal(event) {
  const box = img.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

bench.addEventListener('pointerenter', (event) => {
  measure();
  if (!geom) return;
  const local = toLocal(event);
  pos.x = target.x = local.x;
  pos.y = target.y = local.y;
  place();
  active = true;
  gsap.to([loupe, mag], { opacity: 1, duration: 0.4, ease: 'power2.out' });
  gsap.fromTo(glass, { scale: 0.7 }, { scale: 1, duration: 0.5, ease: 'back.out(2)' });
});
bench.addEventListener('pointermove', (event) => {
  if (!geom) return;
  const local = toLocal(event);
  target.x = local.x;
  target.y = local.y;
});
bench.addEventListener('pointerleave', () => {
  active = false;
  gsap.to([loupe, mag], { opacity: 0, duration: 0.3, ease: 'power2.in' });
  gsap.to(glass, { scale: 0.7, duration: 0.3, ease: 'power2.in' });
});

img.addEventListener('load', measure);
window.addEventListener('resize', () => {
  measure();
  place();
});

function frame() {
  if (active && geom) {
    pos.x += (target.x - pos.x) * EASE;
    pos.y += (target.y - pos.y) * EASE;
    place();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
measure();
