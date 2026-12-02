/**
 * Rating stars. Choosing a star fills every star up to it in sequence: each gold star scales
 * in from its centre with a back-out overshoot while the button itself rocks upright from a
 * tilt, so the fill reads as a wave of pops. Stars above the choice shrink away. Hovering
 * previews the choice as outlined stars.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP = 0.5; // seconds for one star to pop in
const OVERSHOOT = 3.2; // back-out overshoot of the filling star
const TILT = 14; // degrees each star starts tilted, straightening as it pops
const STAGGER = 0.09; // seconds between successive stars
const SHRINK = 0.22; // seconds for a star above a lower rating to shrink away
// ---------------------------------------------------------------------------------------------

const group = document.querySelector('[data-stars]');
const stars = gsap.utils.toArray('[data-star]');
const fills = stars.map((star) => star.querySelector('.star__fill'));
const score = document.querySelector('[data-score]');
const label = document.querySelector('[data-label]');
const submit = document.querySelector('[data-submit]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);
const WORDS = ['Not for us', 'Could be better', 'A pleasant stay', 'Really good', 'Perfect from start to finish'];

gsap.set(fills, { scale: 0, transformOrigin: '50% 50%' });

function rate(value) {
  const on = stars.slice(0, value);
  const off = stars.slice(value);
  gsap.fromTo(
    on.map((star) => star.querySelector('.star__fill')),
    { scale: 0 },
    { scale: 1, duration: seconds(POP), ease: `back.out(${OVERSHOOT})`, stagger: seconds(STAGGER) },
  );
  gsap.to(
    off.map((star) => star.querySelector('.star__fill')),
    { scale: 0, duration: seconds(SHRINK), ease: 'power2.in', stagger: seconds(0.03) },
  );
  gsap.fromTo(on, { rotation: -TILT }, { rotation: 0, duration: seconds(POP), ease: 'back.out(2)', stagger: seconds(STAGGER) });
  gsap.fromTo(
    [score, label],
    { y: 10, opacity: 0 },
    { y: 0, opacity: 1, duration: seconds(0.4), ease: 'power3.out', stagger: 0.06, delay: seconds(STAGGER * on.length) },
  );
  score.textContent = `${value} / 5`;
  label.textContent = WORDS[value - 1];
  submit.disabled = false;
  stars.forEach((star, i) => star.setAttribute('aria-checked', String(i < value)));
}

stars.forEach((star, i) => {
  star.addEventListener('click', () => {
    group.removeAttribute('data-preview');
    rate(i + 1);
  });
  star.addEventListener('mouseenter', () => group.setAttribute('data-preview', String(i + 1)));
});
group.addEventListener('mouseleave', () => group.removeAttribute('data-preview'));
submit.addEventListener('click', () => {
  submit.textContent = 'Thanks — review sent';
  submit.disabled = true;
});
