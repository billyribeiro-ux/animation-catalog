/**
 * Year ticker. A giant background numeral anchored in the lower right corner is four odometer
 * reels; scroll position picks the era, and the year rolls smoothly between decade stops while
 * the chapter cards scroll past over it. Wheels snap like a mechanical odometer - each sits on
 * its digit and only rolls while the wheel beside it travels 9 -> 0 - so every resting year
 * reads exactly, and the corner placement keeps the numeral clear of the alternating cards.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const YEARS = [1954, 1968, 1979, 1991, 2004, 2024]; // one stop per chapter, rolled between
// ---------------------------------------------------------------------------------------------

const holder = document.querySelector('[data-num]');
const reels = [];
holder.textContent = '';
for (let i = 0; i < 4; i++) {
  const digit = document.createElement('span');
  digit.className = 'digit';
  const reel = document.createElement('span');
  reel.className = 'reel';
  for (let s = 0; s <= 10; s++) {
    const step = document.createElement('i');
    step.textContent = String(s % 10);
    reel.appendChild(step);
  }
  digit.appendChild(reel);
  holder.appendChild(digit);
  reels.push(reel);
}

const smooth = (t) => t * t * (3 - 2 * t);

// A mechanical odometer chain: the units wheel rides the value, and each higher wheel sits
// on its digit, rolling only while the wheel beside it travels 9 -> 0. Positions chain
// through each other, so every resting value reads exactly.
const positions = (value, count) => {
  const pos = [value % 10];
  for (let p = 1; p < count; p++) {
    const digit = Math.floor(value / 10 ** p) % 10;
    pos.push(digit + Math.min(1, Math.max(0, pos[p - 1] - 9)));
  }
  return pos;
};

const update = (p) => {
  const scaled = p * (YEARS.length - 1);
  const i = Math.min(YEARS.length - 2, Math.floor(scaled));
  const year = YEARS[i] + (YEARS[i + 1] - YEARS[i]) * smooth(scaled - i);
  const pos = positions(year, reels.length);
  reels.forEach((reel, j) => {
    const k = pos[reels.length - 1 - j];
    reel.style.transform = `translateY(${(-k).toFixed(4)}em)`;
  });
};

ScrollTrigger.create({
  trigger: '.chapters',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    update(self.progress);
  },
});
update(0);
