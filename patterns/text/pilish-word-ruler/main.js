/**
 * Pilish word ruler. The six words of "How I wish I could calculate pi" carry 3, 1, 4, 1, 5
 * and 9 letters. Each word snaps down onto a pica-marked baseline and, on impact, its digit
 * coin chimes — a pulse and an expanding ring — until 3.14159 is complete and a proof circle
 * closes around π. One pass, then the finished sheet holds.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DIGITS = ['3', '1', '4', '1', '5', '9'];
const FIRST_LAND = 1300; // ms before the first word starts its drop
const STEP = 600;        // ms between successive words
const FLIGHT = 480;      // ms of one word's drop onto the rule
const CHIME = 1.22;      // coin pulse scale on impact
const RING_LAG = 300;    // ms between the last chime and the closing circle
const RING_MS = 550;     // ms the circle takes to close
const PI_MS = 250;       // ms the π glyph takes to surface
// ---------------------------------------------------------------------------------------------

const RING_START = FIRST_LAND + (DIGITS.length - 1) * STEP + FLIGHT + RING_LAG;

const ticksEl = document.querySelector('[data-ticks]');
const coins = [...document.querySelectorAll('[data-coin]')];
const words = [...document.querySelectorAll('.word')];
const ringEl = document.querySelector('[data-ring]');
const pi = document.querySelector('[data-pi]');
const countEl = document.querySelector('[data-count]');
const valueEl = document.querySelector('[data-value]');

const valueAt = (n) => (n === 0 ? '—' : n === 1 ? '3' : `3.${DIGITS.slice(1, n).join('')}`);
const setCount = (n) => {
  countEl.textContent = `${n} / ${DIGITS.length}`;
  valueEl.textContent = valueAt(n);
};

// Pica ticks: a minor mark every step, a longer mark and a numeral on the eighths.
const buildTicks = () => {
  const w = ticksEl.clientWidth;
  const n = 34;
  const step = w / n;
  let html = '';
  for (let i = 0; i <= n; i++) {
    const major = i % 4 === 0;
    html += `<span class="${major ? 'major' : ''}" style="left:${(i * step).toFixed(1)}px;height:${major ? 30 : 17}px"></span>`;
    if (i % 8 === 0) html += `<i style="left:${(i * step).toFixed(1)}px">${i}</i>`;
  }
  ticksEl.innerHTML = html;
};
buildTicks();

document.fonts.ready.then(() => {
  requestAnimationFrame(() => {
    const tl = gsap.timeline();
    tl.from('[data-topline]', { scaleX: 0, duration: 0.4, ease: 'power2.out' }, 0.05);
    tl.from('[data-ticks] span', { scaleY: 0, duration: 0.3, stagger: 0.006, ease: 'power2.out' }, 0.12);
    tl.from('[data-baseline]', { scaleX: 0, duration: 0.42, ease: 'power2.out' }, 0.1);
    words.forEach((word, i) => {
      const t = (FIRST_LAND + i * STEP) / 1000;
      const hit = t + FLIGHT / 1000;
      tl.fromTo(word, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: 'power1.out' }, t);
      tl.fromTo(word, { y: -56 }, { y: 0, duration: FLIGHT / 1000, ease: 'power2.out' }, t);
      const coin = coins[i];
      tl.to(coin, {
        color: '#e8703f',
        borderColor: 'rgba(232, 112, 63, 0.9)',
        backgroundColor: 'rgba(232, 112, 63, 0.1)',
        scale: CHIME,
        duration: 0.16,
        ease: 'power2.out',
      }, hit);
      tl.to(coin, { scale: 1, duration: 0.34, ease: 'back.out(2.5)' }, hit + 0.16);
      tl.fromTo(coin.querySelector('.ring'), { scale: 0.55, opacity: 0.9 }, { scale: 1.8, opacity: 0, duration: 0.55, ease: 'power2.out', immediateRender: false }, hit);
      tl.call(setCount, [i + 1], hit);
    });
    tl.to(ringEl, { strokeDashoffset: 0, duration: RING_MS / 1000, ease: 'power2.inOut' }, RING_START / 1000);
    tl.fromTo(pi, { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: PI_MS / 1000, ease: 'power2.out' }, (RING_START + RING_MS - PI_MS) / 1000);
  });
});
