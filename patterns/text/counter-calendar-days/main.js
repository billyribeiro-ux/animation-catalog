/**
 * Launch countdown on falling odometer wheels. The board shows days, hours and minutes; a
 * sped-up mission clock removes a chunk of minutes on every tick and the wheels roll down,
 * borrowing through hours into days exactly as a real countdown would. The hairline gauge
 * beneath drains with the remaining window.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START = { d: 12, h: 8, m: 47 }; // countdown head start
const DELTA = 163; // minutes the sped-up clock removes per tick
const TICK = 0.9; // seconds between ticks
const ROLL_MS = 0.52; // seconds a wheel takes to fall
const EASE = 'power2.inOut';
// -----------------------------------------------------------------------------------------------

const count = document.querySelector('[data-count]');
const gauge = document.querySelector('[data-gauge]');
const remainEl = document.querySelector('[data-remain]');
const pad = (n) => String(n).padStart(2, '0');

class Wheel {
  constructor(host) {
    this.el = document.createElement('span');
    this.el.className = 'r';
    this.el.style.width = 'calc(var(--dw, 0.62em) + 2px)';
    this.strip = document.createElement('span');
    this.strip.className = 'strip';
    this.strip.innerHTML = Array.from({ length: 20 }, (_, i) => `<b>${i % 10}</b>`).join('');
    this.el.appendChild(this.strip);
    host.appendChild(this.el);
    this.pos = 0;
  }
  show(digit) {
    this.pos = digit;
    gsap.set(this.strip, { yPercent: -digit * 5 });
  }
  fallTo(digit) {
    // roll downward; crossing zero shifts the strip a full decade so the fall stays visible
    const cur = Math.round(this.pos) % 10;
    const delta = (cur - digit + 10) % 10;
    if (!delta) return;
    if (cur < digit) {
      this.pos += 10;
      gsap.set(this.strip, { yPercent: -this.pos * 5 });
    }
    this.pos -= delta;
    gsap.to(this.strip, {
      yPercent: -this.pos * 5,
      duration: ROLL_MS,
      ease: EASE,
      onComplete: () => {
        this.pos = ((Math.round(this.pos) % 10) + 10) % 10;
        gsap.set(this.strip, { yPercent: -this.pos * 5 });
      },
    });
  }
}

function measure() {
  // size each window to one tabular digit of the roller font
  const rollers = count.querySelector('.rollers');
  const probe = document.createElement('b');
  probe.textContent = '0';
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
  rollers.appendChild(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  count.style.setProperty('--dw', `${width.toFixed(2)}px`);
}

let total = (START.d * 24 + START.h) * 60 + START.m;
const TOTAL0 = total;
let wheels = null;

function pairFor(name) {
  const host = count.querySelector(`[data-pair="${name}"]`);
  return [new Wheel(host), new Wheel(host)];
}

function fall(pair, value) {
  const str = pad(value);
  pair[0].fallTo(Number(str[0]));
  pair[1].fallTo(Number(str[1]));
}

function tick() {
  total -= DELTA;
  if (total <= 0) total = TOTAL0;
  const d = Math.floor(total / 1440);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  fall(wheels.d, d);
  fall(wheels.h, h);
  fall(wheels.m, m);
  gsap.to(gauge, { scaleX: total / TOTAL0, duration: 0.7, ease: 'power1.inOut' });
  remainEl.textContent = `T − ${d}d ${pad(h)}h ${pad(m)}m`;
}

document.fonts.ready.then(() => {
  measure();
  wheels = { d: pairFor('days'), h: pairFor('hours'), m: pairFor('minutes') };
  fall(wheels.d, START.d);
  fall(wheels.h, START.h);
  fall(wheels.m, START.m);
  // seat the wheels on their starting digits without a first roll
  const seat = (pair, value) => {
    const str = pad(value);
    pair[0].show(Number(str[0]));
    pair[1].show(Number(str[1]));
  };
  seat(wheels.d, START.d);
  seat(wheels.h, START.h);
  seat(wheels.m, START.m);
  setInterval(tick, TICK * 1000);
});

window.addEventListener('resize', measure);
