/**
 * Piano glissando swap. Clicking the keyboard sweeps a glissando across the keys — each
 * key sinks as its hammer dot strikes it — lands a four-note chord, and swaps the recital
 * programme to the next piece. The next click sweeps back the other way.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const KEY_STEP = 0.09; // seconds between neighbouring keys in the sweep
const PRESS_DEPTH = 16; // px a key sinks when struck
const KEY_TILT = 20; // degrees a key tips forward when struck
const CHORD_KEYS = 4; // keys in the landing chord
const CHORD_HOLD = 0.4; // seconds the chord is held before the keys release
const SWAP_LEAD = 0.12; // the view swap starts this long after the chord lands
// ---------------------------------------------------------------------------------------------

const keyboard = document.querySelector('.keyboard');
const hammerRail = document.querySelector('.hammerrail');
const views = [...document.querySelectorAll('.view')];
const chipNum = document.querySelector('[data-programme]');

const NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SHARP_AFTER = new Set([0, 1, 3, 4, 5]); // white indices inside an octave that carry a sharp

const whiteEls = [];
const hammerEls = [];
const whiteNames = [];
for (let octave = 3; octave <= 5; octave++) NAMES.forEach((name) => whiteNames.push(name + octave));
whiteNames.push('C6');

const KEY_W = 100 / whiteNames.length;
whiteNames.forEach((name, i) => {
  const key = document.createElement('div');
  key.className = 'key white';
  key.style.left = i * KEY_W + '%';
  key.style.width = KEY_W + '%';
  if (name[0] === 'C') {
    const label = document.createElement('span');
    label.className = 'notename';
    label.textContent = name;
    key.appendChild(label);
  }
  keyboard.appendChild(key);
  whiteEls.push(key);

  const hammer = document.createElement('div');
  hammer.className = 'hammer';
  hammer.style.left = 'calc(' + (i * KEY_W + KEY_W / 2) + '% - 6px)';
  hammerRail.appendChild(hammer);
  hammerEls.push(hammer);

  if (i < whiteNames.length - 1 && SHARP_AFTER.has(i % 7)) {
    const black = document.createElement('div');
    black.className = 'key black';
    black.style.left = 'calc(' + (i + 1) * KEY_W + '% - ' + KEY_W * 0.31 + '%)';
    black.style.width = KEY_W * 0.62 + '%';
    keyboard.appendChild(black);
  }
});

const KEY_SHADOW =
  'inset 0 -10px 14px rgba(84, 66, 35, 0.22), 0 4px 6px rgba(0, 0, 0, 0.35)';
const KEY_SHADOW_LIT =
  'inset 0 -10px 14px rgba(84, 66, 35, 0.22), 0 0 30px rgba(233, 197, 122, 0.85)';

gsap.set(views[1], { autoAlpha: 0 });

let showing = 0;
let busy = false;

function play() {
  if (busy) return;
  busy = true;
  const next = (showing + 1) % views.length;
  const forward = next === 1; // left-to-right for the first piece, back the other way
  const n = whiteEls.length;
  const chordT = (n - 1) * KEY_STEP + 0.6; // after every sweep release has finished

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  // The glissando: each key dips and tips forward, holds a beat and rises as the wave
  // passes, its hammer dropping onto the felt — neighbouring keys stay down together.
  whiteEls.forEach((key, i) => {
    const idx = forward ? i : n - 1 - i;
    const hammer = hammerEls[idx];
    const t = i * KEY_STEP;
    tl.to(key, { y: PRESS_DEPTH, rotateX: KEY_TILT, duration: 0.1, ease: 'power2.out' }, t);
    tl.to(key, { y: 0, rotateX: 0, duration: 0.3, ease: 'power2.in' }, t + 0.26);
    tl.fromTo(
      hammer,
      { opacity: 0, y: -18 },
      { opacity: 1, y: 2, duration: 0.09, ease: 'power2.in' },
      t + 0.01
    );
    tl.to(hammer, { opacity: 0, y: -12, duration: 0.24, ease: 'power1.out' }, t + 0.13);
  });

  // The landing chord: the last four keys go down together and glow until they release.
  const chordIdx = [];
  for (let k = 0; k < CHORD_KEYS; k++) chordIdx.push(forward ? n - 1 - k : k);
  chordIdx.forEach((idx, k) => {
    const key = whiteEls[idx];
    const t = chordT + 0.06 + k * 0.02;
    tl.to(key, { y: PRESS_DEPTH + 3, rotateX: KEY_TILT + 2, duration: 0.12, ease: 'power3.out' }, t);
    tl.to(key, { boxShadow: KEY_SHADOW_LIT, duration: 0.2 }, t);
    tl.to(
      key,
      { y: 0, rotateX: 0, boxShadow: KEY_SHADOW, duration: 0.4, ease: 'power2.inOut' },
      t + CHORD_HOLD
    );
  });

  // The programme swaps while the chord rings.
  const swapT = chordT + SWAP_LEAD;
  tl.to(views[showing], { autoAlpha: 0, y: -30, duration: 0.5, ease: 'power2.in' }, swapT);
  tl.fromTo(
    views[next],
    { autoAlpha: 0, y: 34 },
    { autoAlpha: 1, y: 0, duration: 0.62, ease: 'power2.out' },
    swapT + 0.26
  );
  tl.call(
    () => {
      showing = next;
      chipNum.textContent = next + 1 + ' / 2';
    },
    null,
    swapT + 0.28
  );
}

keyboard.addEventListener('click', play);
