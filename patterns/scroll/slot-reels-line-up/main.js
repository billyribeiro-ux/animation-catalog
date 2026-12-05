/**
 * Slot reels: three symbol strips spin while scroll advances, each decelerating to lock a
 * seven at its checkpoint. Motion blur rides the spinning strips, payline chips light as
 * reels lock, and the 777 banner pays out when the line is complete. Every position is a
 * pure function of scroll progress, so the machine scrubs backwards cleanly too.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the reels lag behind the scroll
const TARGET = 4; // strip index of the '7' every reel locks onto
const SPIN_BLUR = 3; // px of motion blur while a strip is spinning
const WINDOWS = [
  // [start, end] of each reel's spin in progress, reels left to right
  [0.05, 0.37],
  [0.3, 0.62],
  [0.58, 0.94],
];
const TURNS = [3, 4, 3]; // full symbol cycles each reel travels
// ---------------------------------------------------------------------------------------------

const SYMBOLS = ['◆', 'BAR', '★', '●', '7', '▲'];
const run = document.querySelector('[data-run]');
const lever = document.querySelector('[data-lever]');
const banner = document.querySelector('[data-banner]');
const chips = [...document.querySelectorAll('[data-chip]')];
const bulbs = [];
for (let i = 0; i < 9; i++) {
  const bulb = document.createElement('span');
  bulb.className = 'bulb';
  document.querySelector('[data-bulbs]').appendChild(bulb);
  bulbs.push(bulb);
}

const reels = [...document.querySelectorAll('[data-reel]')].map((el, i) => {
  const strip = el.querySelector('[data-strip]');
  for (let copy = 0; copy < 2; copy++) {
    for (const symbol of SYMBOLS) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      if (symbol === '7') cell.classList.add('seven');
      if (symbol === 'BAR') cell.classList.add('bar');
      cell.innerHTML = symbol === 'BAR' ? '<span>BAR</span>' : symbol;
      strip.appendChild(cell);
    }
  }
  const start = [2, 1, 0][i];
  const delta = (TARGET - start + SYMBOLS.length) % SYMBOLS.length;
  return { strip, start, travel: TURNS[i] * SYMBOLS.length + delta, win: WINDOWS[i] };
});

const inOutCubic = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - ((-2 * x + 2) ** 3) / 2);

function update(mp) {
  const cellH = reels[0].strip.firstChild.offsetHeight || 132;
  reels.forEach((reel, i) => {
    const [a, b] = reel.win;
    const local = Math.min(1, Math.max(0, (mp - a) / (b - a)));
    const eased = inOutCubic(local);
    const offset = (reel.start + reel.travel * eased) % SYMBOLS.length;
    reel.strip.style.transform = `translateY(${(-offset * cellH).toFixed(1)}px)`;
    const spinning = local > 0.04 && local < 0.96;
    reel.strip.style.filter = spinning ? `blur(${SPIN_BLUR}px)` : 'none';
    chips[i].classList.toggle('lit', mp > b + 0.02);
  });

  const jackpot = mp > 0.965;
  banner.classList.toggle('lit', jackpot);
  bulbs.forEach((bulb) => bulb.classList.toggle('lit', jackpot));

  let angle;
  if (mp < 0.06) angle = -38 + (mp / 0.06) * 85;
  else if (mp < 0.17) angle = 47 - ((mp - 0.06) / 0.11) * 85;
  else angle = -38;
  lever.style.transform = `rotate(${angle.toFixed(2)}deg)`;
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
