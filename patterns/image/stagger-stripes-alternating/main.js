/**
 * Alternating stripes in two beats. Twelve full-height stripe covers sit over one
 * photograph. On the first beat the even-numbered covers slide away upward, stripe by
 * stripe; on the second beat the odd covers answer by sliding away downward. Scroll scrubs
 * both beats, so halfway down the page the image shows through alternating stripes only.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STRIPES = 12; // full-height stripe covers across the frame
const TRAVEL = 104; // percent of its height a cover travels to clear its stripe
const SLIDE = 0.3; // seconds one cover takes to clear, on the 0-1 scrub timeline
const BEAT_SPREAD = 0.14; // seconds from the first cover of a beat starting to the last
const SECOND_BEAT = 0.56; // timeline position where the odd covers take their turn
const SCRUB = 0.8; // seconds the beats lag behind the scroll
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const covers = [];
for (let index = 0; index < STRIPES; index++) {
  const cell = document.createElement('div');
  cell.className = 'cell';
  cell.style.left = `calc(100% / ${STRIPES} * ${index})`;
  cell.style.width = `calc(100% / ${STRIPES} + 1px)`;
  const face = document.createElement('div');
  face.className = 'face';
  // Each face is the whole picture, shifted so this stripe's slice lines up with its
  // window; the extra 2px overlaps the neighbouring stripe and hides hairline seams.
  face.style.width = `calc(${STRIPES * 100}% + 2px)`;
  face.style.left = `calc(${(index * -100) / STRIPES}% - 1px)`;
  const cover = document.createElement('div');
  cover.className = 'cover';
  cover.innerHTML = `<i>${String(index + 1).padStart(2, '0')}</i>`;
  cell.appendChild(face);
  cell.appendChild(cover);
  stage.appendChild(cell);
  covers.push(cover);
}

// First beat: the even covers slide up and away. Second beat: the odd ones answer downward.
const evens = covers.filter((_, index) => index % 2 === 0);
const odds = covers.filter((_, index) => index % 2 === 1);

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const open = Math.min(STRIPES, Math.round(self.progress * STRIPES));
      readout.textContent = `${String(open).padStart(2, '0')} / ${STRIPES}`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

// Beat one spans 0 to SECOND_BEAT - 0.12; beat two lands exactly on 1 at its last stripe.
timeline
  .to(evens, { yPercent: -TRAVEL, duration: SLIDE, stagger: { amount: BEAT_SPREAD }, ease: 'power3.inOut' }, 0)
  .to(odds, { yPercent: TRAVEL, duration: SLIDE, stagger: { amount: BEAT_SPREAD }, ease: 'power3.inOut' }, SECOND_BEAT);
