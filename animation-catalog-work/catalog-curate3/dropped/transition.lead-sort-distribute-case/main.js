/**
 * Distribute-the-forme page transition. The outgoing headline shatters into lead sorts that
 * arc home into a California job case while loose sorts fly into neighbouring bays; the
 * incoming line gathers on the composing stick and rises into the new view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ARC_HEIGHT = 90;      // pixels the sorts rise above their start before dropping home
const FLIGHT = 0.46;        // seconds for one sort to fly home
const SORT_STAGGER = 0.014; // seconds between successive sorts leaving the headline
const GATHER_AT = 0.85;     // seconds after the click the incoming line starts to gather
const LOOSE_SORTS = 16;     // extra loose sorts that fly into the case
// ---------------------------------------------------------------------------------------------

const oldBits = [...document.querySelectorAll('[data-old]')];
const headline = document.querySelector('[data-headline]');
const caseEl = document.querySelector('[data-case]');
const bays = [...document.querySelectorAll('.bay')];
const stick = document.querySelector('[data-stick]');
const edition = document.querySelector('[data-edition]');
const newHeadline = document.querySelector('[data-new-headline]');
const newBits = [...document.querySelectorAll('[data-new]')];
const flyLayer = document.querySelector('[data-fly]');
const trigger = document.querySelector('.distribute-trigger');
const back = document.querySelector('.distribute-return');

let headChars = [];
let newChars = [];
let pass = null;
let flying = [];

function split(el) {
  const text = el.textContent;
  el.textContent = '';
  const spans = [];
  for (const ch of text) {
    const span = document.createElement('span');
    span.textContent = ch;
    if (ch === ' ') span.style.whiteSpace = 'pre';
    el.appendChild(span);
    spans.push(span);
  }
  return spans;
}

document.fonts.ready.then(() => {
  if (!headChars.length) headChars = split(headline);
  if (!newChars.length) newChars = split(newHeadline);
});

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pickBay(rng, used) {
  let bay = bays[Math.floor(rng() * bays.length)];
  let guard = 0;
  while (used.has(bay) && guard++ < 48) bay = bays[Math.floor(rng() * bays.length)];
  used.add(bay);
  return bay;
}

function bayCenter(bay) {
  const box = bay.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

function toStart() {
  if (pass) {
    pass.kill();
    pass = null;
  }
  flying.forEach((el) => el.remove());
  flying = [];
  headChars.forEach((ch) => {
    ch.style.visibility = '';
  });
  newChars.forEach((ch) => {
    ch.style.visibility = '';
  });
  gsap.set(headline, { autoAlpha: 1 });
  gsap.set(oldBits, { autoAlpha: 1, y: 0 });
  gsap.set(caseEl, { autoAlpha: 0, y: 30 });
  gsap.set(stick, { autoAlpha: 0, y: 22 });
  gsap.set(edition, { autoAlpha: 0 });
  gsap.set(newBits, { autoAlpha: 0, y: 18 });
}

toStart();

function runPass() {
  if (pass) return;
  if (!headChars.length) headChars = split(headline);
  if (!newChars.length) newChars = split(newHeadline);

  const rng = makeRng(20261211);
  const used = new Set();
  pass = gsap.timeline({
    onComplete() {
      pass = null;
    },
  });

  // The supporting copy clears out first; the headline itself becomes the sorts.
  pass.to(oldBits, { autoAlpha: 0, y: -16, duration: 0.22, ease: 'power2.in', stagger: 0.035 }, 0)
    .to(caseEl, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out' }, 0.1);

  // The outgoing headline shatters into sorts that arc home into the case.
  const headFont = getComputedStyle(headline).fontSize;
  let launched = 0;
  headChars.forEach((ch) => {
    if (!ch.textContent.trim()) return;
    const box = ch.getBoundingClientRect();
    const target = bayCenter(pickBay(rng, used));
    const sort = document.createElement('span');
    sort.className = 'sort';
    sort.textContent = ch.textContent;
    sort.style.fontSize = headFont;
    flyLayer.appendChild(sort);
    flying.push(sort);
    ch.style.visibility = 'hidden';
    gsap.set(sort, { x: box.left, y: box.top, autoAlpha: 1, scale: 1, rotation: 0, filter: 'brightness(1)' });
    const t0 = 0.3 + launched * SORT_STAGGER;
    launched += 1;
    const endX = target.x - box.width / 2;
    const endY = target.y - box.height / 2;
    pass.to(sort, {
      x: box.left + (endX - box.left) * 0.42,
      y: Math.min(box.top, endY) - ARC_HEIGHT,
      duration: FLIGHT * 0.45,
      ease: 'power2.out',
    }, t0)
      .to(sort, {
        x: endX,
        y: endY,
        scale: 0.26,
        rotation: (rng() - 0.5) * 80,
        filter: 'brightness(1.9)',
        duration: FLIGHT * 0.55,
        ease: 'power2.in',
      }, t0 + FLIGHT * 0.45)
      .to(sort, { filter: 'brightness(1)', duration: 0.1 }, t0 + FLIGHT)
      .to(sort, { autoAlpha: 0, duration: 0.07 }, t0 + FLIGHT - 0.02);
  });
  pass.set(headline, { autoAlpha: 0 }, 0.3 + launched * SORT_STAGGER + 0.06);

  // Loose sorts fly into the neighbouring bays.
  for (let i = 0; i < LOOSE_SORTS; i++) {
    const w = 10 + rng() * 18;
    const h = 6 + rng() * 10;
    const tile = document.createElement('span');
    tile.className = 'loose';
    tile.style.width = w + 'px';
    tile.style.height = h + 'px';
    flyLayer.appendChild(tile);
    flying.push(tile);
    const x0 = window.innerWidth * (0.03 + rng() * 0.5);
    const y0 = window.innerHeight * (0.5 + rng() * 0.42);
    gsap.set(tile, { x: x0, y: y0, rotation: rng() * 180, autoAlpha: 0 });
    const target = bayCenter(pickBay(rng, used));
    const at = 0.4 + i * 0.016;
    pass.to(tile, { autoAlpha: 1, duration: 0.1 }, at)
      .to(tile, { x: target.x - w / 2, y: target.y - h / 2, rotation: 0, duration: 0.38, ease: 'power2.inOut' }, at)
      .to(tile, { autoAlpha: 0, duration: 0.1 }, at + 0.3);
  }

  // The incoming line gathers on the composing stick, then rises into place.
  const stickBox = stick.getBoundingClientRect();
  const newFont = getComputedStyle(newHeadline).fontSize;
  const line = newChars.filter((ch) => ch.textContent.trim());
  pass.to(stick, { autoAlpha: 1, y: 0, duration: 0.2, ease: 'power2.out' }, GATHER_AT - 0.12);
  line.forEach((ch, i) => {
    const target = ch.getBoundingClientRect();
    const sort = document.createElement('span');
    sort.className = 'sort';
    sort.textContent = ch.textContent;
    sort.style.fontSize = newFont;
    flyLayer.appendChild(sort);
    flying.push(sort);
    const startX = stickBox.left + stickBox.width * (0.05 + 0.9 * (i / Math.max(1, line.length - 1)));
    const startY = stickBox.top + stickBox.height * 0.5;
    gsap.set(sort, { x: startX, y: startY, autoAlpha: 0, filter: 'brightness(1)' });
    const travel = GATHER_AT + 0.1 + i * 0.014;
    pass.to(sort, { autoAlpha: 1, y: startY - 26, duration: 0.14, ease: 'power2.out' }, GATHER_AT + i * 0.014)
      .to(sort, {
        x: target.left,
        y: target.top,
        duration: 0.22,
        ease: 'power2.inOut',
        onComplete() {
          ch.style.visibility = 'visible';
        },
      }, travel)
      .set(sort, { autoAlpha: 0 }, travel + 0.22);
  });

  // The locked line is the new view.
  pass.to(edition, { autoAlpha: 1, duration: 0.25, ease: 'power1.out' }, GATHER_AT + 0.3)
    .to(newBits, { autoAlpha: 1, y: 0, duration: 0.22, stagger: 0.03, ease: 'power2.out' }, GATHER_AT + 0.35)
    .to(stick, { autoAlpha: 0, y: 18, duration: 0.22, ease: 'power1.in' }, GATHER_AT + 0.36)
    .to(caseEl, { autoAlpha: 0, y: 20, duration: 0.24, ease: 'power1.in' }, GATHER_AT + 0.36);
}

trigger.addEventListener('click', runPass);
back.addEventListener('click', toStart);
