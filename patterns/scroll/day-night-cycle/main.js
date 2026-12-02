/**
 * Day-night cycle: one scroll runs a full day over a harbour skyline. Sky gradient, sun,
 * moon, stars, building silhouettes, street and copy colours all interpolate between day,
 * dusk and night keys; windows switch on one by one as the light falls. The skyline is
 * generated from a small data spec so every window gets its own switch-on threshold.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SKY_TOP = ['#8fc3ea', '#585a93', '#0b1130'];   // day, dusk, night
const SKY_BOT = ['#d9ecf7', '#f5a35c', '#26345f'];
const BACK_C = ['#93aec3', '#8a6a8f', '#131a2e'];    // back building row
const FRONT_C = ['#5f7d97', '#4c4570', '#0a1122'];   // front building row
const STREET_C = ['#8b9aa8', '#5c5674', '#0b1018'];  // street band
const INK_C = ['#1d2733', '#2e2440', '#eef1f7'];     // headline / clock
const KICK_C = ['#a03d16', '#8a4a3a', '#ffd9a0'];    // kicker accent
const LEDE_C = ['#3d4756', '#4a3f5e', '#b9c2d4'];    // lede / hint
const CLOCK = [10 * 60, 23 * 60 + 50];               // minutes shown at top and bottom
const WARM_UP = 0.55;                                // progress where the sunset glow peaks
const WARM_WIDTH = 0.16;                             // spread of the sunset glow
const STARS = 90;
const SCRUB = 1;                                     // seconds the light lags behind the scroll
const BACK = [
  [-30, 170, 150], [150, 120, 215], [275, 95, 165], [372, 135, 245],
  [512, 105, 150], [622, 150, 205], [778, 100, 172], [884, 145, 262],
  [1035, 118, 158], [1158, 165, 222],
]; // [x, w, h] in the 1280x430 skyline space
const FRONT = [
  [30, 150, 195], [205, 118, 148], [336, 170, 258], [524, 142, 158],
  [678, 158, 214], [856, 150, 128], [1022, 188, 236], [1228, 108, 168],
];
const W_COLOR = ['#ffd27a', '#ffbd5c', '#ffe3a1'];
const LAMP_T = [0.56, 0.62, 0.68]; // switch-on progress per street lamp
// ---------------------------------------------------------------------------------------------

const sky = document.querySelector('[data-sky]');
const starsBox = document.querySelector('[data-stars]');
const sun = document.querySelector('[data-sun]');
const moon = document.querySelector('[data-moon]');
const back = document.querySelector('[data-back]');
const front = document.querySelector('[data-front]');
const wins = document.querySelector('[data-wins]');
const street = document.querySelector('[data-street]');
const warm = document.querySelector('[data-warm]');
const kick = document.querySelector('[data-kick]');
const h1 = document.querySelector('[data-h1]');
const lede = document.querySelector('[data-lede]');
const hint = document.querySelector('[data-hint]');
const clock = document.querySelector('[data-clock]');
const clockLabel = document.querySelector('.clock span');

const SVG_NS = 'http://www.w3.org/2000/svg';
const rect = (group, x, y, w, h) => {
  const r = document.createElementNS(SVG_NS, 'rect');
  r.setAttribute('x', x);
  r.setAttribute('y', y);
  r.setAttribute('width', w);
  r.setAttribute('height', h);
  group.appendChild(r);
  return r;
};

BACK.forEach(([x, w, h]) => rect(back, x, 430 - h, w, h));
rect(back, 428, 430 - 245 - 26, 5, 26); // antenna on the tallest back building
rect(back, 906, 430 - 262 - 18, 44, 18); // roof box

const winList = [];
let seed = 23;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
FRONT.forEach(([x, w, h]) => {
  rect(front, x, 430 - h, w, h);
  const cols = Math.max(2, Math.floor((w - 16) / 26));
  const rows = Math.max(2, Math.floor((h - 18) / 34));
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (rnd() < 0.22) continue;
      const win = rect(wins, x + 10 + c * 26, 430 - h + 14 + r * 34, 11, 15);
      win.setAttribute('class', 'w');
      win.style.setProperty('--c', W_COLOR[Math.floor(rnd() * W_COLOR.length)]);
      winList.push({ el: win, t: 0.42 + rnd() * 0.42 });
    }
  }
});

for (let i = 0; i < STARS; i++) {
  const star = document.createElement('i');
  star.style.left = `${(rnd() * 100).toFixed(2)}%`;
  star.style.top = `${(rnd() * 62).toFixed(2)}%`;
  const d = (0.8 + rnd() * 1.5).toFixed(2);
  star.style.width = `${d}px`;
  star.style.height = `${d}px`;
  star.style.opacity = (0.4 + rnd() * 0.6).toFixed(2);
  starsBox.appendChild(star);
}

const lamps = [...document.querySelectorAll('[data-lamp]')].map((el, i) => ({
  el,
  halo: el.querySelector('.halo'),
  t: LAMP_T[i],
}));

const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => gsap.utils.interpolate(a, b)(t);
const mix3 = (keys, t) => (t <= 0.5 ? mix(keys[0], keys[1], t * 2) : mix(keys[1], keys[2], (t - 0.5) * 2));
const pad = (n) => String(n).padStart(2, '0');

function render(p) {
  sky.style.background = `linear-gradient(to bottom, ${mix3(SKY_TOP, p)}, ${mix3(SKY_BOT, p)})`;
  back.style.fill = mix3(BACK_C, p);
  front.style.fill = mix3(FRONT_C, p);
  street.style.background = mix3(STREET_C, p);
  h1.style.color = mix3(INK_C, p);
  clock.style.color = mix3(INK_C, p);
  clockLabel.style.color = mix3(LEDE_C, p);
  kick.style.color = mix3(KICK_C, p);
  lede.style.color = mix3(LEDE_C, p);
  hint.style.color = mix3(LEDE_C, p);

  // The sun sinks behind the skyline, the moon rises late, stars fade in.
  sun.style.top = `${(16 + 70 * (p ** 1.12)).toFixed(2)}%`;
  const mIn = smooth(seg(p, 0.35, 0.85));
  moon.style.top = `${(96 - 78 * mIn).toFixed(2)}%`;
  moon.style.opacity = smooth(seg(p, 0.4, 0.66)).toFixed(3);
  starsBox.style.opacity = smooth(seg(p, 0.45, 0.8)).toFixed(3);
  warm.style.opacity = (Math.exp(-(((p - WARM_UP) / WARM_WIDTH) ** 2)) * 0.9).toFixed(3);

  winList.forEach((w) => w.el.classList.toggle('on', p >= w.t));
  lamps.forEach((lamp) => {
    lamp.el.classList.toggle('on', p >= lamp.t);
    lamp.halo.style.opacity = smooth(seg(p, lamp.t - 0.04, lamp.t + 0.1)).toFixed(3);
  });

  const mins = Math.round(CLOCK[0] + (CLOCK[1] - CLOCK[0]) * p);
  clock.textContent = `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
}

const state = { p: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, { p: 1, ease: 'none', duration: 1, onUpdate: () => render(state.p) }, 0);

render(0);
