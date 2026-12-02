/**
 * Icons that morph between two states. The play triangle opens into two pause bars by tweening
 * the points of two polygons; the plus loses its upright stroke by swinging it a quarter turn
 * onto the horizontal one (and keeps turning the same way on every toggle); the bookmark fills
 * from its foot as a flood copy of its outline scales up from the notch. Each button kicks as
 * it changes. Left alone, a short tour runs through the three; tapping any control takes over.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH = 0.42; // seconds for one icon to change state
const MORPH_EASE = 'power3.inOut';
const POP = 1.14; // scale a button kicks to when its icon changes
const START = 0.55; // seconds after load before the tour begins
const STAGGER = 0.75; // seconds between one control and the next in the tour
const HOLD = 1.7; // seconds all three stay changed before the tour resets
const IDLE = 0.6; // seconds before the tour starts again
// ---------------------------------------------------------------------------------------------

// Polygon points for the play button: a bar per polygon, collapsed into the triangle's left
// edge and tip when playing, opened into two bars when paused.
const PLAY = ['6,4.5 6,4.5 20,12 6,19.5', '6,4.5 6,4.5 6,19.5 6,19.5'];
const PAUSE = ['6,4.5 10.3,4.5 10.3,19.5 6,19.5', '13.7,4.5 18,4.5 18,19.5 13.7,19.5'];
const ORDER = ['play', 'plus', 'save'];

const buttons = Object.fromEntries(gsap.utils.toArray('[data-icon]').map((button) => [button.dataset.icon, button]));
const state = { play: false, plus: false, save: false };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

// The bookmark's flood waits, flattened to nothing, at the foot of the outline.
gsap.set(buttons.save.querySelector('[data-flood]'), { scaleY: 0, svgOrigin: '12 20' });

function morph(name, on) {
  const button = buttons[name];
  state[name] = on;
  button.setAttribute('aria-pressed', String(on));
  button.closest('[data-row]').classList.toggle('is-on', on);
  gsap.fromTo(button, { scale: 1 }, { scale: POP, duration: seconds(MORPH) / 2, yoyo: true, repeat: 1, ease: 'power2.out' });
  if (name === 'play') {
    gsap.to(button.querySelectorAll('polygon'), {
      attr: { points: (index) => (on ? PAUSE : PLAY)[index] },
      duration: seconds(MORPH),
      ease: MORPH_EASE,
    });
  } else if (name === 'plus') {
    gsap.to(button.querySelector('[data-upright]'), { rotation: '+=90', svgOrigin: '12 12', duration: seconds(MORPH), ease: MORPH_EASE });
  } else {
    gsap.to(button.querySelector('[data-flood]'), { scaleY: on ? 1 : 0, duration: seconds(MORPH), ease: MORPH_EASE });
  }
}

// The tour: play, then add, then save; all three return together and it begins again.
const tour = gsap.timeline({ repeat: -1, repeatDelay: IDLE });
ORDER.forEach((name, index) => tour.add(() => morph(name, true), START + index * STAGGER));
tour.add(() => ORDER.forEach((name) => morph(name, false)), START + (ORDER.length - 1) * STAGGER + MORPH + HOLD);

ORDER.forEach((name) =>
  buttons[name].addEventListener('click', () => {
    tour.kill();
    morph(name, !state[name]);
  }),
);
