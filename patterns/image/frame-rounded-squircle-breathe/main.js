/**
 * Rounded aperture breathe. The photograph's container morphs its border-radius on an
 * endless sine loop: crisp rectangle to full pill arch and back, with a faint scale
 * swell, so the frame feels alive without ever stealing attention from the picture.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RECT_RADIUS = '18px 18px 18px 18px';
const ARCH_RADIUS = '999px 999px 26px 26px'; // top corners at half the width or more read as a true arch
const MORPH_SECONDS = 3.2; // seconds each way
const REST_SECONDS = 0.35; // pause held at the rectangle
const SCALE_SWELL = 1.016; // peak scale of the whole frame
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-breathe]');

gsap.set(frame, { borderRadius: RECT_RADIUS });

gsap
  .timeline({ repeat: -1, repeatDelay: REST_SECONDS })
  .to(frame, { borderRadius: ARCH_RADIUS, duration: MORPH_SECONDS, ease: 'sine.inOut' })
  .to(frame, { borderRadius: RECT_RADIUS, duration: MORPH_SECONDS, ease: 'sine.inOut' });

gsap.to(frame, { scale: SCALE_SWELL, duration: MORPH_SECONDS, yoyo: true, repeat: -1, ease: 'sine.inOut' });
