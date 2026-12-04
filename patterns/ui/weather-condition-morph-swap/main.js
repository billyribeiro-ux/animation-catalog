/**
 * Weather condition morph swap.
 *
 * Switching cities morphs the condition glyph (sun disc to cloud, cloud to rain cloud) with
 * MorphSVG while the two temperature digits roll vertically to the new reading. City name,
 * condition pill, stat values and the sky gradient all swap on the same beat, so one click
 * reads as one coherent weather change.
 */
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_TIME = 1.35; // seconds for the glyph morph
const ROLL_TIME = 1.5; // seconds for the digit roll
const CITIES = [
  {
    name: 'Lisbon', cond: 'Clear', temp: '24', sky: 'sun', body: '#ffab2e',
    path: 'M80 44 C97.7 44 112 58.3 112 76 C112 93.7 97.7 108 80 108 C62.3 108 48 93.7 48 76 C48 58.3 62.3 44 80 44 Z',
    rays: true, drops: false, humidity: '42%', wind: '12 km/h', feels: '26°',
  },
  {
    name: 'Bergen', cond: 'Rain', temp: '11', sky: 'rain', body: '#7d93a8',
    path: 'M50 100 C36 100 28 90 30 79 C32 69 42 64 51 65 C52 51 63 42 77 44 C89 46 97 55 98 65 C110 64 121 72 121 82 C121 93 112 100 101 100 Z',
    rays: false, drops: true, humidity: '81%', wind: '24 km/h', feels: '9°',
  },
  {
    name: 'Milan', cond: 'Overcast', temp: '18', sky: 'cloud', body: '#a5b8c9',
    path: 'M50 100 C36 100 28 90 30 79 C32 69 42 64 51 65 C52 51 63 42 77 44 C89 46 97 55 98 65 C110 64 121 72 121 82 C121 93 112 100 101 100 Z',
    rays: false, drops: false, humidity: '55%', wind: '9 km/h', feels: '16°',
  },
];
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('.next-city');
const citySpan = document.querySelector('[data-city]');
const condEl = document.querySelector('[data-cond]');
const bodyPath = document.querySelector('[data-body]');
const rays = document.querySelector('[data-rays]');
const drops = document.querySelector('[data-drops]');
const reels = [...document.querySelectorAll('[data-reel]')];
const dots = [...document.querySelectorAll('[data-dots] i')];
const statEls = {
  humidity: document.querySelector('[data-stat="humidity"]'),
  wind: document.querySelector('[data-stat="wind"]'),
  feels: document.querySelector('[data-stat="feels"]'),
};

reels.forEach((reel) => {
  reel.innerHTML = Array.from({ length: 10 }, (_, d) => `<b>${d}</b>`).join('');
});

let current = 0;
let busy = false;
let dropLoop = null;

function applyStatic(city) {
  citySpan.textContent = city.name;
  condEl.textContent = city.cond;
  statEls.humidity.textContent = city.humidity;
  statEls.wind.textContent = city.wind;
  statEls.feels.textContent = city.feels;
  city.temp.split('').forEach((d, i) => gsap.set(reels[i], { yPercent: -10 * Number(d) }));
  gsap.set(bodyPath, { morphSVG: city.path, fill: city.body });
  gsap.set(rays, { svgOrigin: '80 76', scale: city.rays ? 1 : 0.3, autoAlpha: city.rays ? 1 : 0, rotation: 0 });
  gsap.set(drops, { autoAlpha: 0 });
  gsap.set(`[data-sky="${city.sky}"]`, { autoAlpha: 1 });
  dots[current].classList.add('on');
}

function setCity(next) {
  const city = CITIES[next];
  busy = true;
  const tl = gsap.timeline({ onComplete: () => (busy = false) });

  // City name and condition pill roll out and back in. Callbacks sit at explicit times so the
  // text swaps while the label is still hidden.
  tl.to(citySpan, { yPercent: -112, duration: 0.42, ease: 'power2.in' }, 0)
    .add(() => (citySpan.textContent = city.name), 0.42)
    .fromTo(citySpan, { yPercent: 112 }, { yPercent: 0, duration: 0.52, ease: 'power3.out' }, 0.44)
    .to(condEl, { autoAlpha: 0, y: -6, duration: 0.3, ease: 'power2.in' }, 0)
    .add(() => (condEl.textContent = city.cond), 0.34)
    .fromTo(condEl, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 0.5);

  // Temperature digits roll to the new reading, staggered by one beat.
  city.temp.split('').forEach((d, i) => {
    tl.to(reels[i], { yPercent: -10 * Number(d), duration: ROLL_TIME, ease: 'power3.inOut' }, 0.1 + i * 0.07);
  });

  // Glyph morphs between sun disc and cloud; tint follows the condition.
  tl.to(bodyPath, { morphSVG: city.path, duration: MORPH_TIME, ease: 'power2.inOut' }, 0.12).to(
    bodyPath,
    { fill: city.body, duration: 0.9, ease: 'power1.inOut' },
    0.12
  );

  // Sun rays fold away for cloud and rain, spring back for clear skies.
  if (city.rays) {
    tl.fromTo(
      rays,
      { svgOrigin: '80 76', scale: 0.3, autoAlpha: 0, rotation: -30 },
      { svgOrigin: '80 76', scale: 1, autoAlpha: 1, rotation: 0, duration: 0.7, ease: 'back.out(1.5)' },
      0.6
    );
  } else {
    tl.to(rays, { svgOrigin: '80 76', scale: 0.3, autoAlpha: 0, rotation: 40, duration: 0.45, ease: 'power2.in' }, 0);
  }

  // Rain drops fall on a loop while the city is rainy.
  if (dropLoop) {
    dropLoop.kill();
    dropLoop = null;
  }
  if (city.drops) {
    gsap.set(drops, { y: 0, autoAlpha: 1, visibility: 'visible' });
    dropLoop = gsap.fromTo(
      drops,
      { y: 0, autoAlpha: 1 },
      { y: 16, autoAlpha: 0, duration: 0.9, ease: 'power1.in', stagger: 0.14, repeat: -1, repeatDelay: 0.3 }
    );
  } else {
    gsap.to(drops, { autoAlpha: 0, duration: 0.3, onComplete: () => gsap.set(drops, { visibility: 'hidden' }) });
  }

  // Sky gradient crossfades to the new condition.
  ['sun', 'rain', 'cloud'].forEach((key) => {
    tl.to(`[data-sky="${key}"]`, { autoAlpha: key === city.sky ? 1 : 0, duration: 0.9, ease: 'power1.inOut' }, 0.1);
  });

  // Stat values swap out with a small slide; the text changes while each value is hidden.
  (['humidity', 'wind', 'feels']).forEach((key, i) => {
    const el = statEls[key];
    tl.to(el, { autoAlpha: 0, y: -6, duration: 0.28, ease: 'power2.in' }, 0.05 + i * 0.04)
      .add(() => (el.textContent = city[key]), 0.36 + i * 0.04)
      .fromTo(el, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 0.42 + i * 0.05);
  });

  tl.add(() => {
    dots.forEach((dot, i) => dot.classList.toggle('on', i === next));
  }, 0.4);

  current = next;
}

applyStatic(CITIES[0]);

button.addEventListener('click', () => {
  if (busy) return;
  setCity((current + 1) % CITIES.length);
});
