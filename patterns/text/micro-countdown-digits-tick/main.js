/**
 * Launch countdown: HH:MM:SS on odometer reels. A rAF clock watches the second boundary; when
 * it crosses, each changed digit rolls its clipped reel to the new numeral, the seconds group
 * gives a quick scale pulse, and the colons breathe. The colon fade is a pure function of the
 * clock so it never fights the tweens; the reels use a doubled 0-9 strip so 0 can roll to 9
 * without a jump.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OFFSET_MS = (2 * 3600 + 47 * 60 + 21) * 1000; // remaining time when the page opens
const ROLL_DURATION = 0.62; // seconds one digit takes to roll to its next numeral
const ROLL_EASE = 'power3.inOut';
const PULSE = 1.05; // peak scale of the seconds group on each tick
const BLINK_LOW = 0.35; // colon opacity at the dim end of its per-second blink
// ---------------------------------------------------------------------------------------------

const target = Date.now() + OFFSET_MS;
const digits = [...document.querySelectorAll('.digit')];
const colons = [...document.querySelectorAll('.colon')];
const secGroup = document.querySelector('[data-unit="s"] .digits');

const reels = digits.map((digit) => {
  const reel = document.createElement('span');
  reel.className = 'reel';
  reel.innerHTML = '01234567890123456789'
    .split('')
    .map((d) => `<span>${d}</span>`)
    .join('');
  digit.appendChild(reel);
  return { digit, reel, pos: 10, shown: -1 };
});

const unitReels = {
  h: reels.filter((r) => r.digit.closest('[data-unit="h"]')),
  m: reels.filter((r) => r.digit.closest('[data-unit="m"]')),
  s: reels.filter((r) => r.digit.closest('[data-unit="s"]')),
};

const cell = () => reels[0].digit.offsetHeight || 1;

function roll(item, d) {
  if (item.shown === d) return;
  const c = cell();
  if (item.shown < 0) {
    item.shown = d;
    item.pos = 10 + d; // rest in the middle copy so the window can also travel downward
    gsap.set(item.reel, { y: -item.pos * c });
    return;
  }
  // A countdown always decrements the numeral (mod 10), so the window slides one cell
  // down the doubled 0-9 strip per decrement.
  const steps = (item.shown - d + 10) % 10;
  item.shown = d;
  item.pos -= steps;
  gsap.to(item.reel, {
    y: -item.pos * c,
    duration: ROLL_DURATION,
    ease: ROLL_EASE,
    onComplete() {
      if (item.pos < 10) {
        item.pos += 10;
        gsap.set(item.reel, { y: -item.pos * cell() });
      }
    },
  });
}

let last = '';

function render(instant) {
  const total = Math.max(0, Math.floor((target - Date.now()) / 1000));
  if (`${total}` === last) return;
  last = `${total}`;
  const two = (v) => String(v).padStart(2, '0');
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  [[unitReels.h, two(h)], [unitReels.m, two(m)], [unitReels.s, two(s)]].forEach(([list, txt]) => {
    list.forEach((item, i) => roll(item, Number(txt[i])));
  });
  if (!instant) {
    gsap
      .timeline()
      .fromTo(secGroup, { scale: 1 }, { scale: PULSE, duration: 0.13, ease: 'power2.out' }, 0)
      .to(secGroup, { scale: 1, duration: 0.42, ease: 'power2.inOut' }, 0.13);
  }
}

render(true);

gsap.from(digits, { yPercent: 112, autoAlpha: 0, duration: 0.85, ease: 'power3.out', stagger: 0.06, delay: 0.15 });
gsap.from(['.top', '.kicker', '.meta', '.foot'], {
  autoAlpha: 0,
  y: 14,
  duration: 0.7,
  ease: 'power2.out',
  stagger: 0.08,
  delay: 0.3,
});

function frame() {
  render(false);
  const into = ((target - Date.now()) % 1000 + 1000) % 1000; // ms since the last tick
  const k = Math.min(1, into / 850);
  const o = BLINK_LOW + (1 - BLINK_LOW) * k;
  for (const c of colons) c.style.opacity = o.toFixed(3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const c = cell();
  reels.forEach((r) => gsap.set(r.reel, { y: -r.pos * c, overwrite: 'auto' }));
});
