/**
 * Year ticker. A giant background numeral is four odometer reels; scroll position picks the
 * era, and the year rolls smoothly between decade stops while the chapter cards scroll past
 * over it. Between chapters the tens and ones digits spin, at the crossings the century
 * digits roll too.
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

const update = (p) => {
  const scaled = p * (YEARS.length - 1);
  const i = Math.min(YEARS.length - 2, Math.floor(scaled));
  const year = YEARS[i] + (YEARS[i + 1] - YEARS[i]) * smooth(scaled - i);
  reels.forEach((reel, j) => {
    const power = reels.length - 1 - j;
    const k = (year / 10 ** power) % 10;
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
