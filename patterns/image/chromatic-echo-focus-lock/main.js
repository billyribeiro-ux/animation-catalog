/**
 * Chromatic echo focus lock.
 * Screen-blended cyan and magenta optical echo plates converge from opposite lateral offsets
 * and subtle rotations onto a crisp monochrome portrait centerpiece as the visitor scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_OFFSET_X = 58; // initial lateral px separation of cyan (-) and magenta (+) echoes
const MAX_OFFSET_Y = 14; // initial vertical px counter-offset
const MAX_ROTATE_DEG = 2.6; // initial slight rotational parallax of the echo plates
const ECHO_OPACITY = 0.72; // starting screen-blend opacity of the chromatic echoes
const SCRUB = 0.65; // seconds the optical convergence lags behind scroll
// ---------------------------------------------------------------------------------------------

const mono = document.querySelector('[data-mono]');
const cyan = document.querySelector('[data-cyan]');
const magenta = document.querySelector('[data-magenta]');
const cyOut = document.querySelector('[data-cy]');
const mgOut = document.querySelector('[data-mg]');
const statusOut = document.querySelector('[data-status]');

// Initial defocused chromatic separation set prior to building the scrubbed timeline.
gsap.set(mono, { scale: 1.04 });
gsap.set(cyan, { x: -MAX_OFFSET_X, y: -MAX_OFFSET_Y, rotation: -MAX_ROTATE_DEG, scale: 1.06, opacity: ECHO_OPACITY });
gsap.set(magenta, { x: MAX_OFFSET_X, y: MAX_OFFSET_Y, rotation: MAX_ROTATE_DEG, scale: 1.06, opacity: ECHO_OPACITY });

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.out' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const rem = Math.round((1 - self.progress) * MAX_OFFSET_X);
      cyOut.textContent = rem === 0 ? 'C 00px' : `C −${String(rem).padStart(2, '0')}px`;
      mgOut.textContent = rem === 0 ? 'M 00px' : `M +${String(rem).padStart(2, '0')}px`;
      statusOut.textContent = self.progress > 0.96 ? 'FOCUS LOCKED' : self.progress < 0.08 ? 'SEPARATED' : 'CONVERGING';
    },
  },
});

tl.to(mono, { scale: 1 }, 0);
tl.to(cyan, { x: 0, y: 0, rotation: 0, scale: 1 }, 0);
tl.to(magenta, { x: 0, y: 0, rotation: 0, scale: 1 }, 0);
tl.to([cyan, magenta], { opacity: 0, duration: 0.34, ease: 'power1.in' }, 0.66);
