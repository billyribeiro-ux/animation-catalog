/**
 * Text split out: a display headline is split into characters with SplitText and fractures along
 * its center so upper/left and lower/right glyphs shoot apart in opposing directions as views swap.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SPLIT_DURATION = 0.78; // seconds for characters to fracture apart and exit
const SPREAD_X = 240; // horizontal travel in px from the headline center
const SPREAD_Y = 175; // vertical travel in px away from the fracture axis
const ROTATION = 22; // max rotation in degrees applied to departing characters
const ENTER_DELAY = 0.54; // seconds before the incoming view assembles
const ENTER_DURATION = 0.5; // seconds for the incoming view to settle
// ---------------------------------------------------------------------------------------------

const panels = gsap.utils.toArray('[data-panel]');
const guide = document.querySelector('[data-guide]');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

const panelData = panels.map((el) => ({
  el,
  eyebrow: el.querySelector('[data-eyebrow]'),
  headline: el.querySelector('[data-headline]'),
  copy: el.querySelector('[data-copy]'),
  plate: el.querySelector('[data-plate]'),
  btn: el.querySelector('button'),
  chars: [],
  vectors: [],
}));

let activeIndex = 0;
let busy = false;

const ready = document.fonts.ready.then(() => {
  panelData.forEach((data, idx) => {
    const split = SplitText.create(data.headline, { type: 'words,chars' });
    data.chars = split.chars;
    const box = data.headline.getBoundingClientRect();
    const cx = box.left + box.width * 0.5;
    const cy = box.top + box.height * 0.5;

    data.vectors = data.chars.map((char, i) => {
      const r = char.getBoundingClientRect();
      const dx = (r.left + r.width * 0.5 - cx) / Math.max(1, box.width * 0.5);
      const dy = (r.top + r.height * 0.5 - cy) / Math.max(1, box.height * 0.5);
      const signY = dy < 0 ? -1 : 1;
      const signX = dx < 0 ? -1 : 1;
      const jitter = ((i % 5) - 2) * 0.14;
      return {
        x: (dx * 0.85 + signX * 0.35 + jitter) * SPREAD_X,
        y: (signY * (0.75 + Math.abs(dy) * 0.55) + jitter * 0.5) * SPREAD_Y,
        rot: (dx * 0.8 + signY * 0.35) * ROTATION,
      };
    });

    if (idx !== 0) {
      gsap.set(data.el, { autoAlpha: 0 });
    }
  });
});

async function transitionTo(nextIndex) {
  await ready;
  if (busy || activeIndex === nextIndex) return;
  busy = true;

  const outData = panelData[activeIndex];
  const inData = panelData[nextIndex];
  activeIndex = nextIndex;

  gsap.set(inData.el, { autoAlpha: 1, pointerEvents: 'none' });
  gsap.set(inData.chars, { x: 0, y: 28, rotation: 0, autoAlpha: 0 });
  gsap.set([inData.eyebrow, inData.copy, inData.btn], { y: 22, autoAlpha: 0 });
  gsap.set(inData.plate, { x: 48, scale: 0.94, autoAlpha: 0 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(outData.el, { autoAlpha: 0, pointerEvents: 'none' });
      outData.el.setAttribute('aria-hidden', 'true');
      gsap.set(outData.chars, { x: 0, y: 0, rotation: 0, autoAlpha: 1 });
      gsap.set([outData.eyebrow, outData.copy, outData.btn, outData.plate], {
        x: 0,
        y: 0,
        scale: 1,
        autoAlpha: 1,
      });
      inData.el.style.pointerEvents = 'auto';
      inData.el.setAttribute('aria-hidden', 'false');
      busy = false;
    },
  });

  // Fracture guide flashes across the split line during departure.
  tl.fromTo(
    guide,
    { scaleX: 0, autoAlpha: 0.9 },
    { scaleX: 1, autoAlpha: 0, duration: 0.56, ease: 'power2.out' },
    0
  );

  // Characters split outward along opposing vectors while staying opaque through mid-flight.
  outData.chars.forEach((char, i) => {
    const v = outData.vectors[i];
    const delay = (i % 7) * 0.012;
    tl.to(
      char,
      {
        x: v.x,
        y: v.y,
        rotation: v.rot,
        duration: SPLIT_DURATION,
        ease: 'power2.in',
      },
      delay
    );
    tl.to(char, { autoAlpha: 0, duration: 0.24, ease: 'power1.in' }, SPLIT_DURATION - 0.22 + delay);
  });

  tl.to(outData.eyebrow, { y: -36, autoAlpha: 0, duration: 0.36, ease: 'power2.in' }, 0);
  tl.to([outData.copy, outData.btn], { y: 42, autoAlpha: 0, duration: 0.38, ease: 'power2.in' }, 0.04);
  tl.to(outData.plate, { x: 70, scale: 0.92, autoAlpha: 0, duration: 0.46, ease: 'power2.in' }, 0.1);

  // Incoming view enters crisply right behind the parting glyphs.
  tl.to(
    inData.chars,
    { y: 0, autoAlpha: 1, duration: ENTER_DURATION, stagger: 0.012, ease: 'power3.out' },
    ENTER_DELAY
  );
  tl.to(
    [inData.eyebrow, inData.copy, inData.btn],
    { y: 0, autoAlpha: 1, duration: ENTER_DURATION, stagger: 0.05, ease: 'power3.out' },
    ENTER_DELAY + 0.05
  );
  tl.to(
    inData.plate,
    { x: 0, scale: 1, autoAlpha: 1, duration: ENTER_DURATION, ease: 'power3.out' },
    ENTER_DELAY + 0.04
  );
}

triggerBtn.addEventListener('click', () => transitionTo(1));
backBtn.addEventListener('click', () => transitionTo(0));
