/**
 * Direction-aware fill. Each tile owns an opaque caption plate that slides in over the
 * image from whichever edge (top, right, bottom, left) the pointer entered, and slides
 * back out through whichever edge it leaves — so the plate always follows the grain of
 * the pointer's path across the grid. Entry and exit edges come from the closest of the
 * four edges to the pointer's position at the moment of the event.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER = 0.55; // seconds for the plate to slide in
const LEAVE = 0.85; // seconds for the plate to slide out toward the exit edge
const EASE_IN = 'power3.out';
const EASE_OUT = 'power3.in';
const ZOOM = 1.07; // image scale while a tile is hovered
// ---------------------------------------------------------------------------------------------

const OFFSETS = {
  left: { xPercent: -101, yPercent: 0 },
  right: { xPercent: 101, yPercent: 0 },
  top: { xPercent: 0, yPercent: -101 },
  bottom: { xPercent: 0, yPercent: 101 },
};

const edgeFor = (clientX, clientY, rect) => {
  const dists = [
    ['left', clientX - rect.left],
    ['right', rect.right - clientX],
    ['top', clientY - rect.top],
    ['bottom', rect.bottom - clientY],
  ];
  dists.sort((a, b) => a[1] - b[1]);
  return dists[0][0];
};

document.querySelectorAll('[data-tile]').forEach((tile) => {
  const shade = tile.querySelector('.shade');
  const img = tile.querySelector('img');
  gsap.set(shade, OFFSETS.left);

  tile.addEventListener('pointerenter', (e) => {
    const rect = tile.getBoundingClientRect();
    const from = OFFSETS[edgeFor(e.clientX, e.clientY, rect)];
    gsap.fromTo(
      shade,
      { xPercent: from.xPercent, yPercent: from.yPercent },
      { xPercent: 0, yPercent: 0, duration: ENTER, ease: EASE_IN, overwrite: true }
    );
    gsap.to(img, { scale: ZOOM, duration: 0.9, ease: 'power2.out', overwrite: 'auto' });
  });

  tile.addEventListener('pointerleave', (e) => {
    const rect = tile.getBoundingClientRect();
    const to = OFFSETS[edgeFor(e.clientX, e.clientY, rect)];
    gsap.to(shade, { xPercent: to.xPercent, yPercent: to.yPercent, duration: LEAVE, ease: EASE_OUT, overwrite: true });
    gsap.to(img, { scale: 1, duration: 0.9, ease: 'power2.out', overwrite: 'auto' });
  });
});
