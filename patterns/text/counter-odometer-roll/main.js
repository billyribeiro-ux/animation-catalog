/**
 * Odometer roll. Every digit is a vertical strip of numerals inside a clipped window, and
 * the strip translates upward like a mechanical odometer wheel. The opening roll gives the
 * low wheels more travel than the high ones so all of them arrive together, then live
 * traffic keeps ticking the low wheels forward — carries included, never backwards.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TARGET = '1284907'; // the figure the odometer rolls up to
const ROLL = 4.4; // seconds for the opening roll
const EASE = 'power2.inOut';
const TICK = 0.85; // seconds between live increments
const TICK_MAX = 3; // largest live increment, in kilometres
const ROLL_MS = 0.55; // seconds one live tick takes to roll
// -----------------------------------------------------------------------------------------------

const host = document.querySelector('[data-odometer]');

class Wheel {
  constructor() {
    this.el = document.createElement('span');
    this.el.className = 'reel';
    this.el.style.width = 'calc(var(--dw, 0.62em) + 2px)';
    this.strip = document.createElement('span');
    this.strip.className = 'strip';
    this.el.appendChild(this.strip);
    this.pos = 0; // strip index currently aligned with the window
  }
  live() {
    // a settled wheel holds 0-9 twice, so short rolls never run off an edge
    this.strip.innerHTML = Array.from({ length: 20 }, (_, i) => `<b>${i % 10}</b>`).join('');
  }
  show(digit) {
    this.pos = digit;
    gsap.set(this.strip, { yPercent: -digit * 5 });
  }
  rollTo(digit) {
    // always forward, wrapping through zero like a real wheel
    const delta = (digit - (Math.round(this.pos) % 10) + 10) % 10;
    if (!delta) return;
    this.pos += delta;
    gsap.to(this.strip, {
      yPercent: -this.pos * 5,
      duration: ROLL_MS,
      ease: 'power2.out',
      onComplete: () => {
        this.pos %= 10;
        gsap.set(this.strip, { yPercent: -this.pos * 5 });
      },
    });
  }
}

const wheels = [];

function measure() {
  // size each window to one tabular digit of the current font
  const probe = document.createElement('b');
  probe.textContent = '0';
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
  host.appendChild(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  host.style.setProperty('--dw', `${width.toFixed(2)}px`);
}

document.fonts.ready.then(() => {
  measure();
  [...TARGET].forEach((char, index) => {
    const digit = Number(char);
    const fromRight = TARGET.length - 1 - index;
    const wheel = new Wheel();
    const travel = 10 + fromRight * 4 + digit; // low wheels travel farther, like a real odometer
    const seq = Array.from({ length: travel }, (_, k) => k % 10);
    seq.push(digit);
    wheel.strip.innerHTML = seq.map((d) => `<b>${d}</b>`).join('');
    host.appendChild(wheel.el);
    if (fromRight % 3 === 0 && index < TARGET.length - 1) {
      const sep = document.createElement('span');
      sep.className = 'sep';
      sep.textContent = ',';
      host.appendChild(sep);
    }
    wheels.push({ wheel, digit, frames: seq.length });
  });

  gsap.delayedCall(0.15, () => {
    wheels.forEach(({ wheel, digit, frames }) => {
      gsap.to(wheel.strip, {
        yPercent: -((frames - 1) * 100) / frames,
        duration: ROLL,
        ease: EASE,
        onComplete: () => {
          wheel.live();
          wheel.show(digit);
        },
      });
    });
  });

  let value = Number(TARGET);
  setInterval(() => {
    value += 1 + Math.floor(Math.random() * TICK_MAX);
    const digits = String(value).padStart(TARGET.length, '0');
    wheels.forEach(({ wheel }, i) => wheel.rollTo(Number(digits[i])));
  }, TICK * 1000);
});

window.addEventListener('resize', measure);
