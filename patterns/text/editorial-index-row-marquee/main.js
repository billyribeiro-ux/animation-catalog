/**
 * Index row marquee. Hovering a compact table row expands it into a poster-sized strip whose
 * title runs as an infinite marquee; the compact row fades out as the marquee fades in, and
 * sibling rows dim. Leaving reverses everything. Each track holds two identical halves, so a
 * -50% xPercent loop is seamless.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROW_H = 84; // px, matches .row height in CSS
const OPEN_H = 172; // px height of the expanded marquee row
const SPEED = 14; // seconds for one full marquee loop
const OPEN_TIME = 0.55; // seconds for the row to expand
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-row]').forEach((row) => {
  const base = row.querySelector('.base');
  const marquee = row.querySelector('.marquee');
  const track = row.querySelector('.track');
  let loop = null;

  row.addEventListener('mouseenter', () => {
    gsap.to(row, { height: OPEN_H, duration: OPEN_TIME, ease: 'power3.inOut', overwrite: 'auto' });
    gsap.to(base, { autoAlpha: 0, y: -14, duration: 0.28, ease: 'power2.in', overwrite: 'auto' });
    gsap.fromTo(marquee, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.4, delay: 0.16, ease: 'power2.out', overwrite: 'auto' });
    gsap.set(track, { xPercent: 0 });
    loop = gsap.to(track, { xPercent: -50, ease: 'none', duration: SPEED, repeat: -1 });
  });

  row.addEventListener('mouseleave', () => {
    if (loop) {
      loop.kill();
      loop = null;
    }
    gsap.to(row, { height: ROW_H, duration: 0.45, ease: 'power3.inOut', overwrite: 'auto' });
    gsap.to(base, { autoAlpha: 1, y: 0, duration: 0.3, delay: 0.08, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(marquee, { autoAlpha: 0, duration: 0.2, ease: 'power1.in', overwrite: 'auto' });
  });
});
