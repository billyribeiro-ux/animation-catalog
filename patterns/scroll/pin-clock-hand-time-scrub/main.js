/**
 * Clock hand time scrub. A pinned watch face scrubs a stretch of time with the scroll: the
 * hands are SVG lines rotated about the centre with svgOrigin, driven by two linear tweens on
 * one scrubbed timeline. Rotations are unwrapped (hours * 360), so the minute hand makes a
 * full revolution per scrubbed hour and both hands always move forward, never backwards.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_HOURS = 9 + 7 / 60; // the shift opens at 09:07
const END_HOURS = 17 + 52 / 60; // and closes at 17:52
const SCRUB = 1; // seconds the movement lags behind the scroll
// ---------------------------------------------------------------------------------------------

const ticksGroup = document.querySelector('[data-ticks]');
const hourHand = document.querySelector('[data-hand="hour"]');
const minuteHand = document.querySelector('[data-hand="minute"]');
const timeEl = document.querySelector('[data-time]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// Sixty ticks, one per minute mark, heavier every five.
for (let index = 0; index < 60; index++) {
  const major = index % 5 === 0;
  const angle = (index / 60) * Math.PI * 2;
  const inner = major ? 214 : 228;
  const tick = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  tick.setAttribute('x1', 280 + Math.sin(angle) * inner);
  tick.setAttribute('y1', 280 - Math.cos(angle) * inner);
  tick.setAttribute('x2', 280 + Math.sin(angle) * 238);
  tick.setAttribute('y2', 280 - Math.cos(angle) * 238);
  tick.setAttribute('class', major ? 'tick major' : 'tick');
  ticksGroup.appendChild(tick);
}

// Starting positions live outside the timeline so scroll 0 shows 09:07 exactly.
gsap.set(hourHand, { svgOrigin: '280 280', rotation: START_HOURS * 30 });
gsap.set(minuteHand, { svgOrigin: '280 280', rotation: START_HOURS * 360 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const hours = START_HOURS + (END_HOURS - START_HOURS) * self.progress;
      timeEl.textContent = `${String(Math.floor(hours) % 24).padStart(2, '0')}:${String(Math.floor((hours * 60) % 60)).padStart(2, '0')}`;
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline
  .to(hourHand, { rotation: END_HOURS * 30 }, 0)
  .to(minuteHand, { rotation: END_HOURS * 360 }, 0);
