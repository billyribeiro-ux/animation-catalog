/**
 * Clock-wipe slideshow. The incoming photograph is stacked above the current one and
 * uncovered by a conic-gradient mask whose hard edge sweeps a full 360 degrees from the
 * twelve o'clock position; a thin hand rides the leading edge and the caption crossfades
 * at half past the hour.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE_DURATION = 1.35; // seconds for the sweep to travel the full circle
const WIPE_EASE = 'power2.inOut';
const CAP_FADE = 0.32; // seconds for the caption to leave
const TICKS = 12; // tick marks engraved around the photo dial
// ---------------------------------------------------------------------------------------------

const slides = [
  { src: '/assets/abstract-05.jpg', title: 'Dune Field', text: 'Plate 01 — long-wave dunes at last light, shot on the eastern basin line.' },
  { src: '/assets/abstract-02.jpg', title: 'Arc Study', text: 'Plate 02 — concentric arcs engraved in a single pass of the plate press.' },
  { src: '/assets/abstract-07.jpg', title: 'Circle Room', text: 'Plate 03 — circles drift out of register as the exposure doubles.' },
  { src: '/assets/abstract-08.jpg', title: 'Mosaic Fall', text: 'Plate 04 — a mosaic floor catching the one warm window of the hall.' },
];

const ticks = document.querySelector('[data-ticks]');
const under = document.querySelector('[data-under]');
const over = document.querySelector('[data-over]');
const hand = document.querySelector('[data-hand]');
const hub = document.querySelector('[data-hub]');
const counter = document.querySelector('[data-counter]');
const capTitle = document.querySelector('[data-cap-title]');
const capText = document.querySelector('[data-cap-text]');
const button = document.querySelector('[data-next]');

slides.forEach((slide) => {
  const img = new Image();
  img.src = slide.src;
});

for (let i = 0; i < TICKS; i++) {
  const spin = document.createElement('div');
  spin.className = 'spin';
  spin.style.transform = `rotate(${(i * 360) / TICKS}deg)`;
  const tick = document.createElement('div');
  tick.className = 'tick';
  spin.appendChild(tick);
  ticks.appendChild(spin);
}

let index = 0;
let animating = false;
const pad = (n) => String(n + 1).padStart(2, '0');

function setWipe(deg) {
  over.style.setProperty('--wipe', `${deg}deg`);
  hand.style.transform = `rotate(${deg}deg)`;
}

function swapCaption(target) {
  capTitle.textContent = slides[target].title;
  capText.textContent = slides[target].text;
  counter.textContent = pad(target);
}

function next() {
  if (animating) return;
  animating = true;
  const target = (index + 1) % slides.length;
  over.src = slides[target].src;
  setWipe(0);
  hand.style.opacity = '1';
  hub.style.opacity = '1';
  gsap.to([capTitle, capText], { autoAlpha: 0, y: -8, duration: CAP_FADE, ease: 'power2.in' });

  const wipe = { deg: 0 };
  gsap.to(wipe, {
    deg: 360,
    duration: WIPE_DURATION,
    ease: WIPE_EASE,
    onUpdate: () => setWipe(wipe.deg),
    onComplete: () => {
      under.src = slides[target].src;
      setWipe(0);
      index = target;
      gsap.to([hand, hub], { opacity: 0, duration: 0.45, ease: 'power2.out' });
      animating = false;
    },
  });

  // The caption swaps and returns while the sweep passes half past.
  gsap.delayedCall(WIPE_DURATION * 0.5, () => {
    swapCaption(target);
    gsap.fromTo([capTitle, capText], { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' });
  });
}

button.addEventListener('click', next);
