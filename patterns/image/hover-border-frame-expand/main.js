/**
 * Hairline frame: a 2px SVG rectangle whose stroke is drawn around the photograph while the
 * pointer is over it. pathLength="1" normalises the perimeter, so stroke-dashoffset runs
 * from 1 (hidden) to 0 (complete) and the line appears to travel corner to corner. The
 * rectangle is measured in pixels from the figure on load and resize, and the print eases
 * very slightly toward the viewer while the frame draws.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INSET = 16; // px between the photo edge and the hairline
const DRAW = 1.5; // seconds to draw the frame
const UNDRAW = 0.55; // how much faster the frame retracts on leave (timescale)
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const img = photo.querySelector('img');
const rect = document.querySelector('[data-rect]');

function size() {
  const w = photo.clientWidth;
  const h = photo.clientHeight;
  rect.setAttribute('x', INSET);
  rect.setAttribute('y', INSET);
  rect.setAttribute('width', Math.max(4, w - INSET * 2));
  rect.setAttribute('height', Math.max(4, h - INSET * 2));
}
size();
new ResizeObserver(size).observe(photo);

const frameTween = gsap.to(rect, { strokeDashoffset: 0, duration: DRAW, ease: 'power2.inOut', paused: true });
const zoomTween = gsap.to(img, { scale: 1.04, duration: DRAW, ease: 'power2.inOut', paused: true });

photo.addEventListener('pointerenter', () => {
  frameTween.timeScale(1).play();
  zoomTween.timeScale(1).play();
});
photo.addEventListener('pointerleave', () => {
  frameTween.timeScale(UNDRAW).reverse();
  zoomTween.timeScale(UNDRAW).reverse();
});
