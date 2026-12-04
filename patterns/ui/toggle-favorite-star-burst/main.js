/**
 * Favourite star. One paused timeline plays forward when the visitor saves the piece:
 * the star fills gold and turns exactly 72 degrees — one point of its five-point
 * geometry — pops with a scale keyframe, a ring ripples out, eight golden rays draw
 * themselves and fade, and the wishlist counter rolls from 12 to 13. Clicking again
 * reverses the same timeline.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const TURN = 72; // degrees: one point of the five-point star
const GOLD = '#e2a63d';
const RING_FROM = 11.5; // starting radius of the ripple ring
const RING_TO = 21; // ending radius of the ripple ring
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-fav]');
const star = document.querySelector('[data-star]');
const ring = document.querySelector('[data-ring]');
const rays = document.querySelectorAll('[data-rays] line');
const halo = document.querySelector('[data-halo]');
const roll = document.querySelector('[data-count]');

gsap.set(star, { transformOrigin: '50% 50%' });
gsap.set(rays, { drawSVG: '0%', opacity: 0 });

const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
tl.to(star, { fill: GOLD, fillOpacity: 1, stroke: GOLD, duration: 0.3, ease: 'power2.out' }, 0)
  .to(star, { rotation: TURN, duration: 0.8, ease: 'back.out(1.4)' }, 0.05)
  .to(
    star,
    {
      keyframes: [
        { scale: 1.24, duration: 0.16, ease: 'power2.out' },
        { scale: 1, duration: 0.42, ease: 'power2.inOut' },
      ],
    },
    0.12
  )
  .fromTo(
    ring,
    { attr: { r: RING_FROM }, opacity: 0.55 },
    { attr: { r: RING_TO }, opacity: 0, duration: 0.85, ease: 'power2.out', immediateRender: false },
    0.18
  )
  .to(halo, { opacity: 0.7, duration: 0.45, ease: 'power2.out' }, 0.3)
  .to(rays, { opacity: 1, duration: 0.12, stagger: 0.02 }, 0.26)
  .to(rays, { drawSVG: '100%', duration: 0.55, ease: 'power3.out', stagger: 0.02 }, 0.26)
  .to(rays, { opacity: 0, duration: 0.9, ease: 'power1.in', stagger: 0.03 }, 1.45)
  .to(roll, { yPercent: -50, duration: 0.8, ease: 'power4.inOut' }, 1.3);

let saved = false;
btn.addEventListener('click', () => {
  saved = !saved;
  btn.setAttribute('aria-pressed', String(saved));
  if (saved) tl.play();
  else tl.reverse();
});
