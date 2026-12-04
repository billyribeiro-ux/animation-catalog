/**
 * Floating word poetry: the verse is a fixed sequence of words; every time the pointer has
 * travelled a set distance the next word drops into place along the trajectory, settles
 * with a small tilt and then floats where it landed, before dissolving so the page never
 * fills up. Every fifth word is set larger and in the accent ink, like a stressed syllable.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = [
  'where', 'the', 'quiet', 'sea', 'learns', 'to', 'hold', 'the', 'light,', 'we',
  'gather', 'what', 'the', 'tide', 'left', 'behind,', 'and', 'a', 'slow', 'gold',
  'afternoon', 'hums', 'in', 'the', 'hollow', 'of', 'your', 'hand.',
];
const WORD_DISTANCE = 68; // px of pointer travel between words
const WORD_LIFE = 8; // seconds a word stays before dissolving
const BASE_SIZE = 30; // px type size of an unstressed word
const ACCENT_SIZE = 47; // px type size of every stressed word
const ACCENT_EVERY = 5; // every nth word is stressed
const TILT_RANGE = 7; // degrees a word may rest at, either side of vertical
const DRIFT = 24; // px a word may land away from the pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const layer = document.querySelector('[data-words]');

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

let last = null;
let travelled = 0;
let index = 0;
const words = [];

function retire(record, fade = 0.9) {
  if (!record || record.retired) return;
  record.retired = true;
  record.float.kill();
  gsap.to(record.inner, {
    autoAlpha: 0,
    y: '+=14',
    duration: fade,
    ease: 'power2.in',
    onComplete: () => record.outer.remove(),
  });
}

function spawn(px, py) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const text = WORDS[index % WORDS.length];
  const stressed = index % ACCENT_EVERY === ACCENT_EVERY - 1;
  index += 1;

  const outer = document.createElement('span');
  outer.className = 'word';
  const inner = document.createElement('span');
  inner.textContent = text;
  if (stressed) inner.classList.add('accent');
  inner.style.fontSize = `${stressed ? ACCENT_SIZE : BASE_SIZE + Math.round(Math.random() * 6 - 3)}px`;
  outer.appendChild(inner);
  const x = clamp(px + (Math.random() * 2 - 1) * DRIFT, 90, Math.max(91, width - 90));
  const y = clamp(py + (Math.random() * 2 - 1) * DRIFT, 70, Math.max(71, height - 60));
  outer.style.left = `${Math.round(x)}px`;
  outer.style.top = `${Math.round(y)}px`;
  layer.appendChild(outer);

  const tilt = (Math.random() * 2 - 1) * TILT_RANGE;
  gsap.fromTo(
    inner,
    { autoAlpha: 0, y: -46, rotation: tilt * 1.8 },
    { autoAlpha: 1, y: 0, rotation: tilt, duration: 0.95, ease: 'power3.out' }
  );
  const float = gsap.to(inner, {
    y: 7,
    duration: 1.3 + Math.random() * 0.7,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inOut',
    delay: 0.95,
  });

  const record = { outer, inner, float, retired: false };
  words.push(record);
  gsap.delayedCall(WORD_LIFE, () => {
    const at = words.indexOf(record);
    if (at !== -1) words.splice(at, 1);
    retire(record);
  });
  if (words.length > 22) retire(words.shift(), 0.4);
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (last) travelled += Math.hypot(x - last.x, y - last.y);
  last = { x, y };
  if (travelled >= WORD_DISTANCE) {
    travelled = 0;
    spawn(x, y);
  }
});
