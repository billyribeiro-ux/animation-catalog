/**
 * Cipher rotors: scroll spins three rotor dials at different speeds; each time the fast
 * rotor reaches a detent, the next word of the intercept resolves from ciphertext to plain
 * text letter by letter, flickering through the alphabet on the way. Detent lamps flash on
 * each alignment and a DECODED stamp lands when the whole message is plain.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the page lags behind the scroll
const TRACK_VH = 460; // scroll range in viewport heights
const PLAINTEXT = ['THE', 'FLEET', 'SAILS', 'BEFORE', 'DAWN'];
const SHIFT = 7; // Caesar shift used to build the ciphertext
const DETENTS = [0.14, 0.32, 0.5, 0.68, 0.9]; // progress where each word decodes
const FLIP = 0.022; // progress width of one letter's alphabet flicker
// ---------------------------------------------------------------------------------------------

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const run = document.querySelector('[data-run]');
const messageEl = document.querySelector('[data-message]');
const wordsOut = document.querySelector('[data-words]');
const settingOut = document.querySelector('[data-setting]');
const detentOut = document.querySelector('[data-detent]');
const stamp = document.querySelector('[data-stamp]');
const SPEEDS = [90, 180, 450]; // degrees per full scroll, rotors I II III

const rotors = [...document.querySelectorAll('[data-rotor]')].map((el, i) => {
  const ring = el.querySelector('[data-ring]');
  const cap = el.querySelector('[data-cap]');
  const letters = [];
  for (let j = 0; j < 26; j++) {
    const span = document.createElement('span');
    span.className = 'rl';
    span.textContent = ALPHABET[j];
    span.style.transform = `rotate(${(j * 360) / 26}deg) translateY(-40px)`;
    ring.appendChild(span);
    letters.push(span);
  }
  return { ring, cap, letters, on: -1 };
});

const lamps = [];
const lampRow = document.querySelector('[data-detents]');
for (let i = 0; i < DETENTS.length; i++) {
  const lamp = document.createElement('i');
  lampRow.appendChild(lamp);
  lamps.push(lamp);
}

// Build the ciphertext: every letter is a span carrying its true and ciphered glyph.
const letters = [];
PLAINTEXT.forEach((word, wi) => {
  if (wi > 0) {
    const gap = document.createElement('span');
    gap.className = 'gap';
    messageEl.appendChild(gap);
  }
  [...word].forEach((ch, li) => {
    const span = document.createElement('span');
    span.className = 'ch';
    const idx = ALPHABET.indexOf(ch);
    span.textContent = ALPHABET[(idx + SHIFT) % 26];
    messageEl.appendChild(span);
    letters.push({ span, trueIdx: idx, trueChar: ch, at: DETENTS[wi] + li * 0.012, shown: '' });
  });
});

function update(mp) {
  const setting = [];
  rotors.forEach((rotor, i) => {
    const angle = mp * SPEEDS[i];
    rotor.ring.style.transform = `rotate(${angle.toFixed(2)}deg)`;
    const idx = Math.floor((((360 - Math.round(angle) % 360) % 360) * 26) / 360) % 26;
    if (idx !== rotor.on) {
      if (rotor.on >= 0) rotor.letters[rotor.on].classList.remove('on');
      rotor.letters[idx].classList.add('on');
      rotor.on = idx;
    }
    rotor.cap.textContent = ALPHABET[idx];
    setting.push(ALPHABET[idx]);
  });
  settingOut.textContent = setting.join(' · ');

  let decoded = 0;
  letters.forEach((letter) => {
    if (mp >= letter.at + FLIP) {
      if (letter.shown !== letter.trueChar) {
        letter.span.textContent = letter.trueChar;
        letter.shown = letter.trueChar;
        letter.span.classList.add('plain');
      }
      decoded++;
      const flash = Math.max(0, 1 - (mp - letter.at - FLIP) * 9);
      letter.span.style.color = flash > 0 ? `rgb(${36 + (176 - 36) * flash}, ${31 + (50 - 31) * flash}, ${20 + (42 - 20) * flash})` : '';
      letter.span.style.transform = flash > 0 ? `translateY(${(-2.5 * flash).toFixed(2)}px)` : '';
    } else if (mp >= letter.at) {
      const spin = ALPHABET[(letter.trueIdx + Math.floor((mp - letter.at) * 260)) % 26];
      if (letter.shown !== spin) {
        letter.span.textContent = spin;
        letter.shown = spin;
        letter.span.classList.remove('plain');
      }
      letter.span.style.color = '';
      letter.span.style.transform = '';
    } else if (letter.shown !== 'cipher') {
      letter.span.textContent = ALPHABET[(letter.trueIdx + SHIFT) % 26];
      letter.shown = 'cipher';
      letter.span.classList.remove('plain');
      letter.span.style.color = '';
      letter.span.style.transform = '';
    }
  });

  lamps.forEach((lamp, i) => {
    lamp.style.opacity = String(0.35 + 0.65 * Math.max(0, 1 - Math.abs(mp - DETENTS[i]) * 14));
    lamp.style.background = mp >= DETENTS[i] - 0.02 ? '#b0322a' : '';
  });

  wordsOut.textContent = `${Math.min(PLAINTEXT.length, decoded)} / ${PLAINTEXT.length}`;
  const next = DETENTS.findIndex((d) => mp < d);
  detentOut.textContent = next <= 0 ? (mp >= DETENTS[0] ? '05' : '01') : String(next).padStart(2, '0');
  stamp.classList.toggle('lit', mp > 0.92);
}

let progress = 0;
ScrollTrigger.create({
  trigger: run,
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  onUpdate(self) {
    progress = self.progress;
    update(progress);
  },
});

update(0);
window.addEventListener('resize', () => update(progress));
