/**
 * Corner badge pop: hovering an archive tile springs a floating index pill into the
 * top-left corner and an arrow badge into the bottom-right corner with a back-out spring,
 * while the print scales gently behind a shade. The rest state is plain.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPRING = 'back.out(2)'; // ease of both corner elements
const PILL_IN = 1.15; // seconds the pill takes to land
const BADGE_IN = 1.6; // seconds the badge takes to land
const BADGE_DELAY = 0.1; // seconds the badge waits behind the pill
const IMAGE_SCALE = 1.06; // how far the print scales behind the shade
const IMAGE_IN = 2.6; // seconds the print keeps zooming
const SHADE = 0.32; // shade opacity over the print while hovered
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('.tile').forEach((tile) => {
  const img = tile.querySelector('img');
  const shade = tile.querySelector('.shade');
  const pill = tile.querySelector('.pill');
  const badge = tile.querySelector('.badge');

  gsap.set([pill, badge], { scale: 0, autoAlpha: 0 });

  tile.addEventListener('pointerenter', () => {
    gsap.to(pill, { scale: 1, autoAlpha: 1, duration: PILL_IN, ease: SPRING, overwrite: true });
    gsap.to(badge, { scale: 1, autoAlpha: 1, duration: BADGE_IN, ease: SPRING, delay: BADGE_DELAY, overwrite: true });
    gsap.to(img, { scale: IMAGE_SCALE, duration: IMAGE_IN, ease: 'power2.out', overwrite: true });
    gsap.to(shade, { opacity: SHADE, duration: 1.4, ease: 'power2.out', overwrite: true });
  });

  tile.addEventListener('pointerleave', () => {
    gsap.to(pill, { scale: 0, autoAlpha: 0, duration: 0.45, ease: 'power3.in', overwrite: true });
    gsap.to(badge, { scale: 0, autoAlpha: 0, duration: 0.45, ease: 'power3.in', delay: 0.04, overwrite: true });
    gsap.to(img, { scale: 1, duration: 0.8, ease: 'power2.out', overwrite: true });
    gsap.to(shade, { opacity: 0, duration: 0.6, overwrite: true });
  });
});
