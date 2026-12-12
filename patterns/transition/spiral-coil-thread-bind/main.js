/**
 * Spiral coil thread bind. The incoming sheet slides in behind the old one; a plastic
 * coil then screws its way down the gutter, ring by ring, transferring from the old
 * sheet's punched holes to the incoming sheet's holes. The emptied old sheet tips and
 * slides off to the right, and the bound sheet is cinched flat into place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RINGS = 9;            // coils in the binding
const FIRST_VH = 10;        // top ring's height on the sheet
const LAST_VH = 86;         // bottom ring's height
const HOLE_IN_VW = 3.2;     // punched holes sit this far inside the sheet's left edge
const SHIFT_VW = 2;         // the incoming sheet sits this far right of the old one
const SCREW_BOB = 14;       // px a ring travels down and back as it screws into its hole
const WIND_AT = 0.35;       // seconds after the click when the coil starts winding
const WIND_STAGGER = 0.06;  // seconds between successive rings
const WIND_S = 0.30;        // seconds for one ring to transfer
const EXIT_AT = 0.60;       // when the unspiralled old sheet slides off
const CINCH_AT = 1.38;      // when the bound sheet is cinched into place
const COPY_AT = 1.52;       // the incoming page's copy arrives once the old sheet is gone
// ---------------------------------------------------------------------------------------------

const sheetIn = document.querySelector('.sheet-in');
const sheetOld = document.querySelector('.sheet-old');
const coil = document.querySelector('[data-coil]');

const vw = (v) => (v * window.innerWidth) / 100;
const vh = (v) => (v * window.innerHeight) / 100;
const holeX = () => vw(10 + HOLE_IN_VW);            // old sheet's hole line
const shiftPx = () => vw(SHIFT_VW);                 // incoming sheet's offset (and hole line shift)
const holeYs = () =>
  Array.from({ length: RINGS }, (_, i) => vh(FIRST_VH + (i * (LAST_VH - FIRST_VH)) / (RINGS - 1)));

// Punched holes on both sheets plus the coil rings themselves. Rings live on the coil
// layer at x = 0 and are positioned with transforms, so the winding tween is a plain
// relative shift to the incoming sheet's hole line.
const rings = [];
const holes = [];
(function build() {
  const ys = holeYs();
  [sheetOld, sheetIn].forEach((sheet) => {
    ys.forEach((y) => {
      const hole = document.createElement('i');
      hole.className = 'punch';
      hole.style.top = `${y}px`;
      sheet.appendChild(hole);
      holes.push(hole);
    });
  });
  ys.forEach((y) => {
    const ring = document.createElement('i');
    ring.className = 'ring';
    gsap.set(ring, { x: holeX(), y });
    coil.appendChild(ring);
    rings.push(ring);
  });
})();

function reposition() {
  const ys = holeYs();
  rings.forEach((ring, i) => {
    const moved = gsap.getProperty(ring, 'x') - holeX();
    gsap.set(ring, { x: holeX() + moved, y: ys[i] });
  });
  holes.forEach((hole, i) => {
    hole.style.top = `${ys[i % ys.length]}px`;
    hole.style.left = '';
  });
}

gsap.set(sheetIn, { x: () => window.innerWidth * 1.02 });
gsap.set('.sheet-in .rise', { autoAlpha: 0, y: 24 });

const pass = gsap.timeline({ paused: true });

// The incoming sheet slides in from the right and stops one pitch short, peeking past
// the old sheet's edge.
pass.fromTo(sheetIn,
  { x: () => window.innerWidth * 1.02 },
  { x: () => shiftPx(), duration: 0.34, ease: 'power3.out' }, 0.04);

// The coil winds: each ring screws out of the old hole and into the incoming sheet's
// hole — a short travel right, a full turn, a bob down the pitch — one ring after
// another down the gutter. The travel stays left of the sheets' text columns.
rings.forEach((ring, i) => {
  const at = WIND_AT + i * WIND_STAGGER;
  pass.to(ring, { x: `+=${shiftPx()}`, rotation: 165, duration: WIND_S, ease: 'power2.inOut' }, at);
  pass.to(ring, { y: `+=${SCREW_BOB}`, duration: WIND_S / 2, ease: 'sine.inOut' }, at);
  pass.to(ring, { y: `-=${SCREW_BOB}`, duration: WIND_S / 2, ease: 'sine.inOut' }, at + WIND_S / 2);
  pass.fromTo(ring, { scale: 1 }, { scale: 1.7, duration: WIND_S / 2, yoyo: true, repeat: 1, ease: 'power1.inOut' }, at);
});

// Freed from the coil, the old sheet tips and slides off the right edge.
pass.to(sheetOld, {
  x: () => window.innerWidth * 1.15,
  rotation: 6.5,
  transformOrigin: '15% 50%',
  duration: 0.75,
  ease: 'power1.in',
}, EXIT_AT);

// The bound sheet is cinched flat into the old sheet's position, coil and all.
pass.to(sheetIn, { x: 0, duration: 0.35, ease: 'power2.inOut' }, CINCH_AT);
pass.to(coil, { x: () => -shiftPx(), duration: 0.35, ease: 'power2.inOut' }, CINCH_AT);

// The incoming page's copy arrives once the old sheet has fully left.
pass.to('.sheet-in .rise', { autoAlpha: 1, y: 0, duration: 0.22, stagger: 0.04, ease: 'power3.out' }, COPY_AT);

document.querySelector('.bind-next').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 0) pass.play(0);
});
document.querySelector('.btn-back').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 1) pass.reverse();
});

window.addEventListener('resize', () => {
  if (!pass.isActive()) {
    reposition();
    gsap.set(sheetIn, { x: window.innerWidth * 1.02 });
  }
});
