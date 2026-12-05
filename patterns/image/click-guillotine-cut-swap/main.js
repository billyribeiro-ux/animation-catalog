/**
 * Guillotine cut swap.
 *
 * The photograph hangs in a press frame as two halves. Clicking drops a blade to the centre
 * line; at impact a cut line flashes, the frame shudders, the old plate's halves part, and the
 * next plate slides in as two halves from opposite sides to assemble along the same line. The
 * blade lifts clear once the new plate is seated.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0); // keep tweens on the wall clock under slow software rendering

// --- Tunables ---------------------------------------------------------------------------------
const PLATES = [
  { src: '/assets/abstract-07.jpg', title: 'Ellipse overlap' },
  { src: '/assets/abstract-03.jpg', title: 'Rust stripes' },
  { src: '/assets/abstract-05.jpg', title: 'Dune relief' },
];
const BLADE_FALL = 0.32; // seconds for the blade to reach the cut line
const PART_TIME = 0.6; // seconds the old halves take to slide apart
const ASSEMBLE_TIME = 0.85; // seconds the new halves take to meet
const PART_OVER = 104; // percent of its own height a half travels off-frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const frame = document.querySelector('.frame');
const blade = document.querySelector('[data-blade]');
const cutline = document.querySelector('[data-cutline]');
const titleEl = document.querySelector('[data-title]');
const counterEl = document.querySelector('[data-counter]');
const aTop = document.querySelector('.stack.a .half.top');
const aBottom = document.querySelector('.stack.a .half.bottom');
const bTop = document.querySelector('.stack.b .half.top');
const bBottom = document.querySelector('.stack.b .half.bottom');
const aImgs = [document.querySelector('[data-atop]'), document.querySelector('[data-abottom]')];
const bImgs = [document.querySelector('[data-btop]'), document.querySelector('[data-bbottom]')];

let cur = 0;
let nxt = 1;
let busy = false;
let tl = null;
let park = 0;

PLATES.forEach((p) => {
  const img = new Image();
  img.src = p.src;
});

function measure() {
  const half = frame.clientHeight / 2;
  park = half + 70;
  if (!busy) gsap.set(blade, { y: -park });
}

function rollMeta(plate) {
  titleEl.textContent = plate.title;
  counterEl.textContent = `plate 0${nxt + 1} — 0${PLATES.length}`;
  gsap.fromTo([titleEl, counterEl], { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out', stagger: 0.05 });
}

function advance() {
  if (busy) {
    tl.progress(1);
  }
  nxt = (cur + 1) % PLATES.length;
  bImgs.forEach((img) => {
    img.src = PLATES[nxt].src;
  });
  rollMeta(PLATES[nxt]);
  busy = true;
  tl = gsap.timeline({
    onComplete() {
      cur = nxt;
      nxt = (cur + 1) % PLATES.length;
      aImgs.forEach((img) => {
        img.src = PLATES[cur].src;
      });
      gsap.set(aTop, { yPercent: 0 });
      gsap.set(aBottom, { yPercent: 0 });
      gsap.set(bTop, { xPercent: -PART_OVER, rotation: -4 });
      gsap.set(bBottom, { xPercent: PART_OVER, rotation: 4 });
      gsap.set(blade, { y: -park });
      busy = false;
    },
  });
  tl.to(blade, { y: 0, duration: BLADE_FALL, ease: 'power3.in' }, 0)
    .fromTo(cutline, { opacity: 1 }, { opacity: 0, duration: 0.32, ease: 'power2.out' }, BLADE_FALL + 0.02)
    .fromTo(stage, { x: 0 }, { x: 4, duration: 0.045, repeat: 5, yoyo: true, ease: 'none' }, BLADE_FALL)
    .to(aTop, { yPercent: -PART_OVER, duration: PART_TIME, ease: 'power2.in' }, BLADE_FALL + 0.04)
    .to(aBottom, { yPercent: PART_OVER, duration: PART_TIME, ease: 'power2.in' }, BLADE_FALL + 0.04)
    .to(bTop, { xPercent: 0, rotation: 0, duration: ASSEMBLE_TIME, ease: 'power3.out' }, BLADE_FALL + 0.24)
    .to(bBottom, { xPercent: 0, rotation: 0, duration: ASSEMBLE_TIME, ease: 'power3.out' }, BLADE_FALL + 0.24)
    .to(blade, { y: -park, duration: 0.55, ease: 'power2.inOut' }, 1.5);
}

gsap.set(bTop, { xPercent: -PART_OVER, rotation: -4, transformOrigin: '0% 50%' });
gsap.set(bBottom, { xPercent: PART_OVER, rotation: 4, transformOrigin: '100% 50%' });
measure();
stage.addEventListener('click', advance);
window.addEventListener('resize', measure);
