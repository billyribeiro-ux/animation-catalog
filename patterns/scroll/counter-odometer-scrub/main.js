/**
 * Odometer scrub. Every digit of an oversized KPI numeral is its own clipped reel of 0-9
 * (plus one trailing 0 so the wrap from 9 to 0 rolls instead of jumping). The reels are
 * translated in em units, so the whole counter is a pure function of scroll progress and
 * rolls forward or backward as the reader scrubs the page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STAT_WINDOWS = [
  [0.0, 0.78], // scroll range over which each counter rolls to its target
  [0.15, 0.9],
  [0.3, 1.0],
];
const ROLL_EASE = (t) => 1 - (1 - t) * (1 - t); // ease-out inside each window
// ---------------------------------------------------------------------------------------------

const readout = document.querySelector('[data-readout]');

const stats = [...document.querySelectorAll('[data-stat]')].map((el, index) => {
  const target = Number(el.dataset.stat);
  const holder = el.querySelector('[data-num]');
  const reels = [];
  holder.textContent = '';
  for (const ch of target.toLocaleString('en-US')) {
    if (ch >= '0' && ch <= '9') {
      const digit = document.createElement('span');
      digit.className = 'digit';
      const reel = document.createElement('span');
      reel.className = 'reel';
      for (let i = 0; i <= 10; i++) {
        const step = document.createElement('i');
        step.textContent = String(i % 10);
        reel.appendChild(step);
      }
      digit.appendChild(reel);
      holder.appendChild(digit);
      reels.push(reel);
    } else {
      const sep = document.createElement('span');
      sep.className = 'sep';
      sep.textContent = ch;
      holder.appendChild(sep);
    }
  }
  return { target, reels, window: STAT_WINDOWS[index] ?? STAT_WINDOWS[STAT_WINDOWS.length - 1] };
});

const render = (stat, value) => {
  // A mechanical odometer chain: the units wheel rides the value and each higher wheel sits
  // on its digit, rolling only while the wheel beside it travels 9 -> 0. Positions chain
  // through each other, so every resting value reads exactly.
  const pos = [value % 10];
  for (let p = 1; p < stat.reels.length; p++) {
    const digit = Math.floor(value / 10 ** p) % 10;
    pos.push(digit + Math.min(1, Math.max(0, pos[p - 1] - 9)));
  }
  stat.reels.forEach((reel, j) => {
    const k = pos[stat.reels.length - 1 - j];
    reel.style.transform = `translateY(${(-k).toFixed(4)}em)`;
  });
};

const update = (p) => {
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  for (const stat of stats) {
    const [a, b] = stat.window;
    const local = Math.min(1, Math.max(0, (p - a) / (b - a)));
    render(stat, stat.target * ROLL_EASE(local));
  }
};

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    update(self.progress);
  },
});
update(0);
