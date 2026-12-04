/**
 * Ripple button origin. Each call-to-action owns a circular fill that spawns at the exact
 * pointer-entry coordinates and swells just far enough to cover the button (the radius is
 * the distance from the entry point to the farthest corner). On leave the circle recentres
 * — invisibly, while it still covers everything — at the exit coordinates and drains to
 * nothing there. Labels use difference blending, so they read dark over the cream fill and
 * cream over the dark page without a second copy of the text.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL = 0.8; // seconds for the circle to swell to full cover
const DRAIN = 0.9; // seconds for the circle to drain away at the exit point
// ---------------------------------------------------------------------------------------------

const cornerRadius = (x, y, w, h) =>
  Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));

document.querySelectorAll('[data-cta]').forEach((btn) => {
  const fill = btn.querySelector('[data-fill]');
  let base = 1; // radius of the circle at scale 1

  const measure = () => {
    const d = Math.hypot(btn.clientWidth, btn.clientHeight);
    fill.style.width = `${d * 2}px`;
    fill.style.height = `${d * 2}px`;
    base = d;
  };
  measure();
  window.addEventListener('resize', measure);

  gsap.set(fill, { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 0 });

  btn.addEventListener('pointerenter', (e) => {
    const rect = btn.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    gsap.killTweensOf(fill);
    gsap.set(fill, { x, y, scale: 0 });
    gsap.to(fill, { scale: cornerRadius(x, y, rect.width, rect.height) / base, duration: FILL, ease: 'power2.out' });
  });

  btn.addEventListener('pointerleave', (e) => {
    const rect = btn.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    gsap.killTweensOf(fill);
    // Recentre at the exit point while the circle still covers the button, then drain.
    gsap.set(fill, { x, y, scale: cornerRadius(x, y, rect.width, rect.height) / base });
    gsap.to(fill, { scale: 0, duration: DRAIN, ease: 'power2.in' });
  });
});
