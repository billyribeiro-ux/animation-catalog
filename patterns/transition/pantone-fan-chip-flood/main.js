/**
 * Pantone-fan chip flood. The swatch book riffles like a paper fan, one ink chip lifts out
 * of the deck, and a spot-colour flood bursts from the chip through an animated circular
 * clip-path until the viewport is solid ink. The next page prints inside that colour while
 * the flood holds. A back button reverses the whole pass back to the closed fan.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHIPS = [
  ['653', 'fog', '#c9cbd4'],
  ['9224', 'blotter', '#efe7d2'],
  ['7519', 'rye', '#d9b26a'],
  ['127', 'ochre', '#e0a63c'],
  ['021', 'marmalade', '#e88a1e'],
  ['172', 'signal', '#e0451c'],
  ['173', 'vermilion', '#c2402a'],
  ['188', 'oxblood', '#7e2d3c'],
  ['5467', 'petrol', '#29505d'],
  ['2935', 'ultramarine', '#2d5ba6'],
  ['431', 'slate', '#3d4a52'],
  ['5747', 'peat', '#4a4436'],
];
const SPREAD = 88; // degrees of total fan arc
const SPOT_INDEX = 5; // which chip in the fan is pulled
const FLOOD_TIME = 1.1; // seconds for the spot colour to cross the viewport
const PRINT_AT = 1.45; // timeline position where the new page starts printing
// ---------------------------------------------------------------------------------------------

const fan = document.querySelector('[data-fan]');
const flood = document.querySelector('[data-flood]');
const viewB = document.querySelector('[data-view-b]');
const spans = [...document.querySelectorAll('[data-line]')];
const sub = document.querySelector('[data-sub]');
const plate = document.querySelector('[data-plate]');
const goBtn = document.querySelector('.go-btn');
const backBtn = document.querySelector('.back-btn');

const chipEls = CHIPS.map(([code, name]) => {
  const chip = document.createElement('div');
  chip.className = 'chip';
  chip.style.setProperty('--c', CHIPS.find((c) => c[0] === code)[2]);
  chip.innerHTML = `<b>${code}</b><s>${name}</s>`;
  fan.appendChild(chip);
  return chip;
});
const baseRot = chipEls.map((_, i) => -SPREAD / 2 + (i * SPREAD) / (CHIPS.length - 1));
chipEls.forEach((chip, i) => chip.style.setProperty('--c', CHIPS[i][2]));
gsap.set(chipEls, { rotation: (i) => baseRot[i], transformOrigin: '50% 116%' });

let tl = null;
let busy = false;

function openPass() {
  if (busy) return;
  busy = true;
  const chosen = chipEls[SPOT_INDEX];
  const r = chosen.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const R =
    Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy)) + 60;

  gsap.set(flood, { visibility: 'visible', clipPath: `circle(0px at ${cx}px ${cy}px)` });
  gsap.set(spans, { yPercent: 112 });
  gsap.set([sub, backBtn], { autoAlpha: 0, y: 16 });
  gsap.set(plate, { clipPath: 'inset(0% 100% 0% 0%)' });
  gsap.set(viewB, { autoAlpha: 0 });

  tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
  tl.eventCallback('onReverseComplete', () => {
    busy = false;
    tl = null;
  });
  tl.to(chipEls, { rotation: (i) => baseRot[i] + 7, yPercent: -3, duration: 0.14, stagger: { each: 0.012, from: 'center' }, ease: 'power1.in' }, 0)
    .to(chipEls, { rotation: (i) => baseRot[i], yPercent: 0, duration: 0.14, stagger: { each: 0.012, from: 'edges' }, ease: 'power1.out' }, 0.14)
    .to(chosen, { rotation: -3, scale: 1.5, yPercent: -8, duration: 0.22, ease: 'power3.in' }, 0.28)
    .to(flood, { clipPath: `circle(${R}px at ${cx}px ${cy}px)`, duration: FLOOD_TIME, ease: 'power1.inOut' }, 0.5)
    .to(viewB, { autoAlpha: 1, duration: 0.01 }, PRINT_AT - 0.02)
    .to(spans, { yPercent: 0, duration: 0.28, stagger: 0.07, ease: 'power3.out' }, PRINT_AT)
    .to(plate, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.4, ease: 'power3.inOut' }, PRINT_AT + 0.1)
    .to(sub, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out' }, PRINT_AT + 0.25)
    .to(backBtn, { autoAlpha: 1, y: 0, duration: 0.22, ease: 'power2.out' }, PRINT_AT + 0.4);
}

goBtn.addEventListener('click', openPass);
backBtn.addEventListener('click', () => {
  if (tl && !tl.isActive()) tl.reverse();
});
