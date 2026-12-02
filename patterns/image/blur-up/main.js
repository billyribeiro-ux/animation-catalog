/**
 * Blur-up. Each frame is painted at once from a 24-pixel thumbnail stretched and blurred.
 * When its full picture is requested and arrives, the picture fades in from a blur while the
 * placeholder is covered. Requests are staggered to stand in for a slow network.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FIRST = 0.3; // seconds before the first picture is requested
const STAGGER = 0.18; // seconds between requests
const RESOLVE = 0.9; // seconds the fade from blur to sharp takes
const BLUR = 14; // pixels of blur the full picture starts with
const ZOOM = 1.06; // scale the full picture starts from
const EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

const shots = gsap.utils.toArray('.shot');
const count = document.querySelector('[data-count]');
let resolved = 0;

shots.forEach((shot, index) => {
  const thumb = shot.querySelector('.thumb');
  const picture = shot.querySelector('.full');

  const settle = () => {
    resolved += 1;
    count.textContent = resolved;
    gsap.fromTo(
      picture,
      { opacity: 0, filter: `blur(${BLUR}px)`, scale: ZOOM },
      { opacity: 1, filter: 'blur(0px)', scale: 1, duration: RESOLVE, ease: EASE },
    );
    gsap.to(thumb, { opacity: 0, duration: RESOLVE * 0.6, ease: 'none', delay: RESOLVE * 0.4 });
  };

  // The request is deferred to imitate a picture that arrives late; the placeholder covers the wait.
  gsap.delayedCall(FIRST + index * STAGGER, () => {
    picture.src = picture.dataset.src;
    if (picture.complete && picture.naturalWidth) settle();
    else picture.addEventListener('load', settle, { once: true });
  });
});
