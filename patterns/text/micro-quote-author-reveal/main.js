/**
 * Testimonial attribution reveal: the quote rises in, then the attribution earns its place —
 * an em-dash expands from nothing, the author's name slides out from behind it through a
 * clipped window and the role fades in. After a hold the attribution retreats behind the
 * dash and the next letter takes the stage. The oversized quote mark drifts slowly so the
 * hold never sits perfectly still.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const QUOTES = [
  { text: 'They gave our product a voice, and it turned out the voice was the product.', name: 'Mara Ellison', role: 'VP Brand, Northwind' },
  { text: 'The site finally moves the way the brand talks: unhurried, precise, a little warm.', name: 'Jonas Feld', role: 'Founder, Atelier Nord' },
  { text: 'Every release since has felt like unwrapping something.', name: 'Priya Raman', role: 'Design Director, Hexad' },
];
const DASH_DURATION = 0.5; // seconds the em-dash takes to expand
const SLIDE_DURATION = 0.6; // seconds the name takes to slide from behind the dash
const HOLD = 1.9; // seconds the finished attribution rests before it retreats
const DRIFT = 14; // px the oversized quote mark drifts each cycle
const DRIFT_DURATION = 3.4; // seconds per drift half-cycle
// ---------------------------------------------------------------------------------------------

const quoteEl = document.querySelector('[data-quote]');
const dash = document.querySelector('[data-dash]');
const whoIn = document.querySelector('[data-who]');
const nameEl = document.querySelector('[data-name]');
const roleEl = document.querySelector('[data-role]');
const dots = [...document.querySelectorAll('[data-dot]')];
const mark = document.querySelector('[data-mark]');

// Starting states, plain sets before any timeline is built.
gsap.set(dash, { scaleX: 0 });
gsap.set(whoIn, { xPercent: -110 });
gsap.set([quoteEl, roleEl], { autoAlpha: 0 });

gsap.to(mark, { y: DRIFT, rotation: 1.2, duration: DRIFT_DURATION, yoyo: true, repeat: -1, ease: 'sine.inOut' });

const DOT_OFF = 'rgba(29, 25, 18, 0.14)';
const DOT_ON = '#9c4a1c';
const EXIT = 3.9;

let index = 0;
function play() {
  const i = index % QUOTES.length;
  const q = QUOTES[i];
  quoteEl.textContent = q.text;
  nameEl.textContent = q.name;
  roleEl.textContent = q.role;

  const tl = gsap.timeline({
    onComplete: () => {
      index += 1;
      play();
    },
  });
  tl.fromTo(quoteEl, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.75, ease: 'power3.out' }, 0)
    .fromTo(dash, { scaleX: 0 }, { scaleX: 1, duration: DASH_DURATION, ease: 'power3.inOut' }, 0.95)
    .fromTo(whoIn, { xPercent: -110 }, { xPercent: 0, duration: SLIDE_DURATION, ease: 'power3.out' }, 1.15)
    .fromTo(roleEl, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 1.55)
    .to(dots[i], { scaleX: 1.6, backgroundColor: DOT_ON, duration: 0.4, ease: 'power2.out' }, 1.15)
    .to(dots[(i + QUOTES.length - 1) % QUOTES.length], { scaleX: 1, backgroundColor: DOT_OFF, duration: 0.4 }, 1.15)
    .to(quoteEl, { autoAlpha: 0, y: -20, duration: 0.5, ease: 'power2.in' }, EXIT)
    .to(roleEl, { autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, EXIT)
    .to(whoIn, { xPercent: -110, duration: 0.42, ease: 'power3.in' }, EXIT + 0.08)
    .to(dash, { scaleX: 0, duration: 0.4, ease: 'power3.inOut' }, EXIT + 0.34);
}

play();
