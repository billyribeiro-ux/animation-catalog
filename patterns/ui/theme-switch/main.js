/**
 * Theme switch with a circular reveal. The page exists twice: the real one and a hidden mirror
 * that carries the other theme. Flipping the switch uncovers the mirror with a circle that grows
 * from the switch until it covers the viewport; the real page then takes the theme over and the
 * mirror hides again. Plain DOM and GSAP, so it needs no View Transitions API.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REVEAL = 1.2; // seconds for the circle to cover the viewport
const REVEAL_EASE = 'power2.inOut';
const KNOB = 0.55; // seconds for the knob to slide and the track to recolour
const KNOB_EASE = 'power3.inOut';
const KNOB_TRAVEL = 32; // px the knob travels: track width minus knob and padding
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
const switches = gsap.utils.toArray('[data-switch]'); // the real ones, before the mirror exists

// The mirror is a copy of the page kept in the document, so its fonts and images are ready.
const mirror = document.createElement('div');
mirror.className = 'mirror';
mirror.setAttribute('aria-hidden', 'true');
mirror.append(document.querySelector('.app').cloneNode(true));
document.body.append(mirror);

const token = (scope, name) => getComputedStyle(scope).getPropertyValue(name).trim();

// Puts every switch in `list` into the state `dark`, using the colours of `scope`'s theme.
function paint(list, dark, scope, animate) {
  const accent = token(scope, '--accent');
  const rest = token(scope, '--track');
  const time = animate && !reduced ? KNOB : 0;
  list.forEach((sw) => {
    const knob = sw.querySelector('[data-knob]');
    const track = sw.querySelector('[data-track]');
    const sun = sw.querySelector('[data-sun]');
    const moon = sw.querySelector('[data-moon]');
    sw.setAttribute('aria-checked', String(dark));
    gsap.to(knob, { x: dark ? KNOB_TRAVEL : 0, duration: time, ease: KNOB_EASE });
    gsap.to(track, { backgroundColor: dark ? accent : rest, duration: time });
    gsap.to(sun, { opacity: dark ? 0 : 1, rotation: dark ? 90 : 0, duration: time * 0.6 });
    gsap.to(moon, { opacity: dark ? 1 : 0, rotation: dark ? 0 : -90, duration: time * 0.6 });
  });
}

let dark = false;
let reveal = null;

function setDark(next) {
  dark = next;
  // The mirror shows where we are going; the page stays where it is until the circle arrives.
  mirror.dataset.theme = dark ? 'dark' : 'light';
  mirror.firstElementChild.style.transform = `translateY(${-window.scrollY}px)`;
  paint(mirror.querySelectorAll('[data-switch]'), dark, mirror, false);
  paint(switches, dark, root, true);

  if (reduced) {
    root.dataset.theme = mirror.dataset.theme;
    paint(switches, dark, root, false); // the same state, in the new theme's colours
    return;
  }

  // The circle starts at the switch and must reach the farthest corner of the viewport.
  const box = switches[0].getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const at = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  const clip = (r) => `circle(${r.toFixed(1)}px at ${at})`;

  reveal?.kill();
  reveal = gsap.fromTo(
    mirror,
    { clipPath: clip(0) },
    {
      clipPath: clip(radius),
      duration: REVEAL,
      ease: REVEAL_EASE,
      onComplete() {
        root.dataset.theme = mirror.dataset.theme;
        paint(switches, dark, root, false); // the same state, in the new theme's colours
        gsap.set(mirror, { clipPath: clip(0) });
      },
    },
  );
}

switches.forEach((sw) => sw.addEventListener('click', () => setDark(!dark)));
