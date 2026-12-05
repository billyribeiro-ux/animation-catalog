/**
 * Rotary dial wind-and-return transition.
 *
 * Clicking a finger hole winds the dial clockwise to the stop with an effort ease, holds
 * a beat, then releases: the rotor clicks back home in stepped pulses (a stepped ease,
 * one step per dial tooth) while the readout counts the clicks. The line lamp lights,
 * the exchange view slides away to the left and the connected "party line" view arrives
 * from the right with a ringing badge. The digit's distance to the stop decides the wind
 * angle, exactly like a real pulse dial: 1 is a short wind, 0 the full turn.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIND_DUR = 0.42;      // seconds to wind to the stop
const HOLD = 0.08;          // seconds held at the stop
const RETURN_DUR = 0.72;    // seconds for the stepped click back home
const CONNECT_AT = 1.2;     // second the line lamp lights
const EXIT_AT = 1.24;       // second the exchange view starts easing back
const ENTER_AT = 1.28;      // second the party-line panel starts sliding over
const SWAP_DUR = 0.6;       // seconds for the panel slide
const STOP_ANGLE = 100;     // where the finger stop sits, degrees from 12 o'clock
// ---------------------------------------------------------------------------------------------

const rotor = document.querySelector('[data-rotor]');
const readout = document.querySelector('[data-readout]');
const lamp = document.querySelector('[data-lamp]');
const exchangeView = document.querySelector('.view--exchange');
const partyView = document.querySelector('.view--party');

// A red index line on the rotor, pointing at digit 1 when at rest. It sweeps the whole
// wind and sweeps back step by step, so the dial's travel is unmistakable.
const indexLine = document.createElement('span');
indexLine.className = 'index-line';
rotor.appendChild(indexLine);

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const holes = [];

DIGITS.forEach((digit, i) => {
  const angle = STOP_ANGLE - 55 - i * 30; // digit 1 sits nearest the stop, 0 farthest
  const slot = document.createElement('div');
  slot.className = 'slot';
  slot.style.transform = `rotate(${angle}deg) translateY(-215%)`;
  const hole = document.createElement('button');
  hole.type = 'button';
  hole.className = 'hole' + (digit === '5' ? ' hole-5' : '');
  hole.dataset.digit = digit;
  const mark = document.createElement('span');
  mark.className = 'digit';
  mark.textContent = digit;
  hole.appendChild(mark);
  slot.appendChild(hole);
  rotor.appendChild(slot);
  holes.push(hole);
});

const holdProxy = { v: 0 };

// The connected view parks fully off-screen right; the slide itself is an opaque panel,
// so the swap reads as a clean push at any point mid-flight. It starts visible (autoAlpha
// 1) but hidden until parked, to avoid a flash before the script runs.
gsap.set(partyView, { autoAlpha: 1, xPercent: 100 });
gsap.set(exchangeView, { autoAlpha: 1, xPercent: 0 });

function readoutWinding(digit) {
  return function () {
    const ratio = gsap.getProperty(rotor, 'rotation') / 360;
    const pulses = Math.min(digit === '0' ? 10 : Number(digit), Math.max(1, Math.round(ratio * 12)));
    readout.textContent = `winding ${digit} — ${'· '.repeat(pulses)}`.trim();
  };
}

function readoutReturning(digit) {
  return function () {
    const rotation = gsap.getProperty(rotor, 'rotation');
    const steps = Math.max(2, (digit === '0' ? 10 : Number(digit)) + 4);
    const tick = Math.max(0, Math.round((rotation / 360) * steps));
    readout.textContent = `clicking home — ${tick}`;
  };
}

const tl = gsap.timeline({ paused: true });

function dial(digit) {
  if (tl.isActive()) return;
  const idx = digit === '0' ? 9 : Number(digit) - 1;
  const wind = 55 + idx * 30; // degrees of clockwise travel until the hole meets the stop
  const pulses = digit === '0' ? 10 : Number(digit);

  tl.clear();
  tl.to(rotor, { rotation: wind, duration: WIND_DUR, ease: 'power3.in', onUpdate: readoutWinding(digit) }, 0)
    .to(holdProxy, { v: 1, duration: HOLD, ease: 'none' }, WIND_DUR)
    .to(rotor, { rotation: 0, duration: RETURN_DUR, ease: `steps(${pulses + 4})`, onUpdate: readoutReturning(digit) }, WIND_DUR + HOLD)
    .to(lamp, { autoAlpha: 1, duration: 0.15, ease: 'none' }, CONNECT_AT)
    .call(() => {
      readout.textContent = `line ${digit} connected ✓`;
    }, null, CONNECT_AT)
    .to(exchangeView, { xPercent: -14, duration: SWAP_DUR, ease: 'power2.inOut' }, EXIT_AT)
    .to(partyView, { xPercent: 0, duration: SWAP_DUR, ease: 'power3.inOut' }, ENTER_AT);
  tl.play(0);
}

function hangUp() {
  tl.pause(0);
  tl.clear();
  gsap.set(rotor, { rotation: 0 });
  gsap.set(lamp, { autoAlpha: 0 });
  gsap.set(exchangeView, { autoAlpha: 1, xPercent: 0 });
  gsap.set(partyView, { autoAlpha: 1, xPercent: 100 });
  readout.textContent = 'lift · dial · connect';
}

holes.forEach((hole) => {
  hole.addEventListener('click', () => dial(hole.dataset.digit));
});
// The labelled button dials 5 for anyone not aiming at a hole.
document.querySelector('[data-dial-any]').addEventListener('click', () => dial('5'));
document.querySelector('.back-btn').addEventListener('click', hangUp);
