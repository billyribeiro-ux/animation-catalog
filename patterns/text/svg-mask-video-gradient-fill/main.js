/**
 * Plasma-filled lettering. Five radial-gradient orbs drift behind a bold word on independent
 * lissajous clocks; an SVG mask built from the word itself is the only place the plasma can
 * show through, so the fill plays like video while the cutouts hold still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CENTER = [480, 170]; // orbit centre, in viewBox units
const ORBS = [
  { axisX: 300, axisY: 110, speedX: 0.31, speedY: 0.44, phaseX: 0, phaseY: 1.2 },
  { axisX: 320, axisY: 125, speedX: 0.24, speedY: 0.37, phaseX: 2.1, phaseY: 4.0 },
  { axisX: 280, axisY: 100, speedX: 0.19, speedY: 0.29, phaseX: 4.2, phaseY: 0.6 },
  { axisX: 310, axisY: 118, speedX: 0.27, speedY: 0.4, phaseX: 1.3, phaseY: 2.6 },
  { axisX: 290, axisY: 108, speedX: 0.35, speedY: 0.23, phaseX: 5.1, phaseY: 3.3 },
];
// ---------------------------------------------------------------------------------------------

const orbs = [...document.querySelectorAll('[data-orb]')];

function frame(now) {
  const t = now / 1000;
  orbs.forEach((el, index) => {
    const orb = ORBS[index] || ORBS[ORBS.length - 1];
    const cx = CENTER[0] + orb.axisX * Math.sin(t * orb.speedX + orb.phaseX);
    const cy = CENTER[1] + orb.axisY * Math.sin(t * orb.speedY + orb.phaseY);
    el.setAttribute('cx', cx.toFixed(1));
    el.setAttribute('cy', cy.toFixed(1));
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
