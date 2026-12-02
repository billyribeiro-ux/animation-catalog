/**
 * Two ways to bring a number to life. Statistics count up from zero when they scroll into view,
 * keeping their currency sign, separators and decimals. Below them an odometer shows a live
 * figure: each digit sits in a one-line window with a strip of digits behind it, and when the
 * value changes the strips roll to the new digits, right to left.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COUNT_DURATION = 2; // seconds for a statistic to reach its value
const COUNT_EASE = 'power2.out';
const COUNT_START = 'top 85%'; // statistics begin when their row crosses this line
const COUNT_STAGGER = 0.1; // seconds between statistics
const ROLL_DURATION = 0.9; // seconds for an odometer column to roll
const ROLL_EASE = 'power3.inOut';
const ROLL_STAGGER = 0.04; // seconds between odometer columns, counted from the right
const UPDATE_EVERY = 2.4; // seconds between live updates of the odometer
const ODOMETER_START = 'top 65%'; // the odometer starts rolling when its section crosses this line
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDigit = (character) => character >= '0' && character <= '9';

// ---------- Count-up ----------
function countUp(element, delay) {
  const finalText = element.textContent.trim();
  const parts = /^(\D*?)([\d.,]*\d)(.*)$/.exec(finalText);
  if (!parts) return;
  const [, prefix = '', figure = '', suffix = ''] = parts;
  const decimals = (figure.split('.')[1] ?? '').length;
  const target = Number(figure.replace(/,/g, ''));
  const format = new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  // Reserve the final width so neighbours do not shift while the digits grow, and keep the
  // final value in the markup for assistive technology.
  element.style.minWidth = `${element.getBoundingClientRect().width}px`;
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  const spoken = document.createElement('span');
  spoken.className = 'sr-only';
  spoken.textContent = finalText;
  element.replaceChildren(shown, spoken);
  const write = (value) => {
    shown.textContent = `${prefix}${format.format(value)}${suffix}`;
  };
  write(0);
  const counter = { value: 0 };
  gsap.to(counter, {
    value: target,
    duration: COUNT_DURATION,
    delay,
    ease: COUNT_EASE,
    onUpdate: () => write(counter.value),
  });
}

const stats = gsap.utils.toArray('[data-count]');
if (reduced) {
  // The markup already shows the final values; nothing to do.
} else {
  ScrollTrigger.create({
    trigger: '[data-stats]',
    start: COUNT_START,
    once: true,
    onEnter: () => stats.forEach((element, index) => countUp(element, index * COUNT_STAGGER)),
  });
}

// ---------- Odometer ----------
// Each column holds the digits 0-9 twice, so a roll can pass 9 to 0 without a visible jump.
const TURNS = 20;
const STEP = 100 / TURNS; // percent of the strip's height taken by one digit

function createOdometer(element) {
  const initial = element.textContent.trim();
  const spoken = document.createElement('span');
  spoken.className = 'sr-only';
  spoken.textContent = initial;
  const columns = [];
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  shown.style.display = 'flex';
  for (const character of initial) {
    if (!isDigit(character)) {
      const mark = document.createElement('span');
      mark.textContent = character;
      shown.append(mark);
      continue;
    }
    const column = document.createElement('span');
    column.className = 'odo__col';
    const strip = document.createElement('span');
    strip.className = 'odo__strip';
    for (let turn = 0; turn < TURNS; turn++) {
      const line = document.createElement('span');
      line.textContent = String(turn % 10);
      strip.append(line);
    }
    column.append(strip);
    shown.append(column);
    const offset = Number(character); // position in 0-19
    gsap.set(strip, { yPercent: -offset * STEP });
    columns.push({ strip, digit: Number(character), offset });
  }
  element.replaceChildren(shown, spoken);
  const digits = [...initial].filter(isDigit).length;

  return {
    set(next) {
      spoken.textContent = next;
      const targets = [...next].filter(isDigit).map(Number);
      columns.forEach((column, index) => {
        const target = targets[index];
        const distance = (target - column.digit + 10) % 10; // rolls upward only
        if (!distance) return;
        // Run out of strip? Shift back one full turn first; it looks identical.
        if (column.offset + distance >= TURNS) {
          column.offset -= 10;
          gsap.set(column.strip, { yPercent: -column.offset * STEP });
        }
        column.offset += distance;
        column.digit = target;
        gsap.to(column.strip, {
          yPercent: -column.offset * STEP,
          duration: ROLL_DURATION,
          delay: (digits - 1 - index) * ROLL_STAGGER,
          ease: ROLL_EASE,
          overwrite: true,
        });
      });
    },
  };
}

const odometerElement = document.querySelector('[data-odometer]');
const integerFormat = new Intl.NumberFormat('en-US');
let value = Number(odometerElement.textContent.replace(/\D/g, ''));

if (!reduced) {
  const odometer = createOdometer(odometerElement);
  ScrollTrigger.create({
    trigger: '[data-odometer-section]',
    start: ODOMETER_START,
    once: true,
    onEnter: () => {
      const step = () => odometer.set(integerFormat.format((value += gsap.utils.random(18, 260, 1))));
      step(); // roll as soon as the figure is on screen, then keep it live
      window.setInterval(step, UPDATE_EVERY * 1000);
    },
  });
}
