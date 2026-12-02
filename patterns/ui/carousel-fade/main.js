/**
 * Crossfading carousel: slides are stacked in the stage and the next one dissolves in over the
 * current one while its picture settles from a slight zoom. The copy in the left column leaves
 * upward and the next slide's copy rises in a line at a time. Dots, arrows and the counter
 * stay in step. Nothing autoplays.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FADE = 0.9; // seconds for one slide to dissolve into the next
const ZOOM = 1.08; // scale the incoming picture settles from
const TEXT_OUT = 0.35; // seconds for the outgoing copy to leave
const TEXT_IN = 0.25; // seconds before the incoming copy starts rising
const RISE = 26; // pixels the incoming copy rises
const STAGGER = 0.07; // seconds between lines of copy
const EASE_IN = 'power3.out';
// ---------------------------------------------------------------------------------------------

const slides = gsap.utils.toArray('[data-slide]');
const texts = gsap.utils.toArray('[data-text]');
const dots = gsap.utils.toArray('[data-goto]');
const counter = document.querySelector('[data-current]');
let index = 0;
let timeline = null;

function goTo(requested) {
  const next = (requested + slides.length) % slides.length;
  if (next === index) return;
  const from = index;
  index = next;
  timeline?.kill();

  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === next));
  counter.textContent = String(next + 1).padStart(2, '0');

  const rest = (list) => list.filter((_, i) => i !== next && i !== from);
  timeline = gsap
    .timeline()
    // The incoming slide sits on top; anything left over from an interrupted fade is cleared.
    .set([slides[next], texts[next]], { zIndex: 2 })
    .set([slides[from], texts[from]], { zIndex: 1 })
    .set([...rest(slides), ...rest(texts)], { autoAlpha: 0, zIndex: 0 })
    .set(texts[next], { autoAlpha: 1 }, 0)
    // Crossfade: the new picture dissolves in over the old one while it settles from a zoom.
    .fromTo(slides[next], { autoAlpha: 0 }, { autoAlpha: 1, duration: FADE, ease: 'power2.inOut' }, 0)
    .fromTo(slides[next].querySelector('img'), { scale: ZOOM }, { scale: 1, duration: FADE + 0.3, ease: EASE_IN }, 0)
    .to(slides[from], { autoAlpha: 0, duration: FADE, ease: 'power2.inOut' }, 0)
    // Copy: the old lines leave upward, the new ones rise in a line at a time.
    .to(texts[from].children, { autoAlpha: 0, y: -14, duration: TEXT_OUT, ease: 'power2.in', stagger: 0.03 }, 0)
    .set(texts[from], { autoAlpha: 0 }, TEXT_OUT + 0.08)
    .fromTo(
      texts[next].children,
      { autoAlpha: 0, y: RISE },
      { autoAlpha: 1, y: 0, duration: 0.9, ease: EASE_IN, stagger: STAGGER },
      TEXT_IN,
    );
}

dots.forEach((dot) => dot.addEventListener('click', () => goTo(Number(dot.dataset.goto))));
document.querySelector('[data-prev]').addEventListener('click', () => goTo(index - 1));
document.querySelector('[data-next]').addEventListener('click', () => goTo(index + 1));
