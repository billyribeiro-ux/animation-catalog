/**
 * Split vertical zipper fast: ten alternating top-and-bottom vertical strips interlock across the
 * viewport to assemble the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIPS = 10; // number of alternating vertical strips
const DURATION = 1.35; // seconds for each strip to travel into alignment
const STAGGER = 0.065; // seconds between adjacent strips
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const zipper = document.querySelector('[data-zipper]');
const tplB = document.querySelector('[data-tpl-b]');
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

const strips = [];

for (let i = 0; i < STRIPS; i++) {
  const strip = document.createElement('div');
  strip.className = 'strip';

  const inner = document.createElement('div');
  inner.className = 'strip-inner';
  inner.style.left = `${-i * (100 / STRIPS)}vw`;
  inner.appendChild(tplB.content.cloneNode(true));

  strip.appendChild(inner);
  zipper.appendChild(strip);
  gsap.set(strip, { yPercent: i % 2 === 0 ? -102 : 102 });
  strips.push(strip);
}

let zipped = false;
let busy = false;

function toggle() {
  if (busy) return;
  busy = true;
  zipped = !zipped;
  trigger.textContent = zipped ? 'Unzip to Track 01' : 'Zip to Track 02';
  status.textContent = zipped ? 'TRACK 02' : 'TRACK 01';

  gsap.to(strips, {
    yPercent: (i) => (zipped ? 0 : i % 2 === 0 ? -102 : 102),
    duration: DURATION,
    stagger: STAGGER,
    ease: EASE,
    onComplete: () => {
      busy = false;
    },
  });
}

trigger.addEventListener('click', toggle);
