/**
 * Triangular prism turn.
 *
 * A three-sided vertical prism carries one photograph per face. The scroll scrubs the
 * prism's rotation through 240 degrees — two 120-degree steps — so each face arrives
 * square-on at 0%, 50% and 100% of the scroll range while captions and the plate index
 * crossfade on the same timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the rotation lags behind the scroll
const SPIN = 240; // total degrees over the full scroll; 240 = two 120-degree steps
const FACE_W = 460; // must match .prism width in the CSS; panel depth derives from it
const FACES = 3;
// ---------------------------------------------------------------------------------------------

const prism = document.querySelector('[data-prism]');
const faces = [...document.querySelectorAll('.face')];
const caps = [...document.querySelectorAll('[data-cap]')];
const items = [...document.querySelectorAll('[data-item]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// Panel depth: the apothem of an equilateral triangle with side FACE_W.
const R = FACE_W / (2 * Math.tan(Math.PI / FACES));
faces.forEach((face, i) => {
  face.style.transform = `rotateY(${-i * (360 / FACES)}deg) translateZ(${R.toFixed(2)}px)`;
});

const pad = (n) => String(n).padStart(2, '0');

// Starting states live outside the scrubbed timeline so the first frame is correct.
gsap.set(prism, { xPercent: -50, yPercent: -50, rotationY: 0 });
gsap.set(caps, { autoAlpha: 0 });
gsap.set(caps[0], { autoAlpha: 1 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const face = Math.round(self.progress * (FACES - 1));
      readout.textContent = `${pad(face + 1)} / 0${FACES}`;
      gsap.set(fill, { scaleX: self.progress });
      items.forEach((item, i) => item.classList.toggle('on', i === face));
    },
  },
});

// One timeline spans the whole scroll: the spin and every caption fade share its 0–1.
timeline.to(prism, { rotationY: SPIN, ease: 'none', duration: 1 }, 0);
timeline.to(caps[0], { autoAlpha: 0, duration: 0.12, ease: 'power2.inOut' }, 0.2);
timeline.to(caps[1], { autoAlpha: 1, duration: 0.12, ease: 'power2.inOut' }, 0.34);
timeline.to(caps[1], { autoAlpha: 0, duration: 0.12, ease: 'power2.inOut' }, 0.7);
timeline.to(caps[2], { autoAlpha: 1, duration: 0.12, ease: 'power2.inOut' }, 0.84);
