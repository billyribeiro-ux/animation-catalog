/**
 * Animator's lightbox flip transition. Six punched drawings hang on a peg bar over a glowing
 * acrylic disc. On click they turn over the peg bar one after another — the disc strobing on
 * each flip — until the incoming page's drawing lands and settles flat. The drawings are
 * canvas-drawn frames of one ball drop, drawn once at load (and again once fonts arrive).
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_AT = 0.38;  // seconds after the click when the first drawing flips
const FLIP_T = 0.55;    // seconds one drawing takes to turn over the peg bar
const FLIP_STEP = 0.28; // seconds between flip starts
const SETTLE_AT = 1.66; // when the incoming drawing lands and settles
const FLIP_OVER = 170;  // degrees a drawing turns over the bar before it fades
const DISC_HI = 0.92;   // disc brightness at rest
const DISC_LO = 0.3;    // disc brightness at each strobe dip
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const stage = document.querySelector('[data-stage]');
const cards = [...stage.querySelectorAll('.card')];
const disc = document.querySelector('[data-disc]');
const chipEl = document.querySelector('[data-chip]');
const panelA = document.querySelector('[data-panelA]');
const panelB = document.querySelector('[data-panelB]');

const CW = 480;
const CH = 340;
const GROUND = CH * 0.87;
const PEGX = [0.18, 0.5, 0.82];
// one ball drop told across the six drawings: high, falling, impact, rebound, settling, rest
const BALL = [
  { x: 0.26, y: 0.3, r: 34, squash: 0, dashes: 1 },
  { x: 0.42, y: 0.47, r: 33, squash: 0, dashes: 1 },
  { x: 0.56, y: (GROUND - 23) / CH, r: 0, squash: 1, dashes: 0 },
  { x: 0.66, y: 0.56, r: 30, squash: 0, dashes: 1 },
  { x: 0.72, y: (GROUND - 29) / CH, r: 33, squash: 0.25, dashes: 0 },
  { x: 0.74, y: (GROUND - 33) / CH, r: 33, squash: 0, dashes: 0 },
];

function drawCard(cv, phase) {
  cv.width = CW;
  cv.height = CH;
  const c = cv.getContext('2d');
  c.fillStyle = '#f4ecd9';
  c.fillRect(0, 0, CW, CH);
  c.strokeStyle = 'rgba(92, 62, 26, 0.18)';
  c.lineWidth = 2;
  c.strokeRect(4, 4, CW - 8, CH - 8);
  c.strokeStyle = 'rgba(92, 62, 26, 0.08)';
  c.lineWidth = 1;
  for (let k = 0; k < 8; k++) {
    const y = 46 + k * 36;
    c.beginPath();
    c.moveTo(16, y);
    c.lineTo(CW - 16, y + (k % 3 - 1) * 5);
    c.stroke();
  }
  if (phase <= 1) {
    c.setLineDash([7, 9]);
    c.strokeStyle = 'rgba(92, 62, 26, 0.42)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(BALL[0].x * CW, BALL[0].y * CH);
    c.quadraticCurveTo(CW * 0.44, CH * 0.02, BALL[2].x * CW, GROUND - 24);
    c.stroke();
    c.setLineDash([]);
  }
  c.strokeStyle = 'rgba(70, 48, 26, 0.6)';
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(CW * 0.08, GROUND);
  c.lineTo(CW * 0.92, GROUND);
  c.stroke();
  c.lineWidth = 1;
  c.strokeStyle = 'rgba(70, 48, 26, 0.3)';
  for (let x = CW * 0.12; x < CW * 0.88; x += 26) {
    c.beginPath();
    c.moveTo(x, GROUND + 4);
    c.lineTo(x + 12, GROUND + 12);
    c.stroke();
  }
  const b = BALL[phase];
  if (b.dashes) {
    c.strokeStyle = 'rgba(92, 62, 26, 0.5)';
    c.lineWidth = 2;
    for (let d = 0; d < 3; d++) {
      const ox = -30 - d * 16;
      const oy = -18 + d * 18;
      c.beginPath();
      c.moveTo(b.x * CW + ox, b.y * CH + oy);
      c.lineTo(b.x * CW + ox + 18, b.y * CH + oy + 4);
      c.stroke();
    }
  }
  const cx = b.x * CW;
  const cy = b.y * CH;
  const rx = b.squash ? (b.r ? b.r * (1 + b.squash) : 45) : b.r;
  const ry = b.squash ? (b.r ? b.r * (1 - b.squash) : 23) : b.r;
  c.beginPath();
  c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = '#b8451a';
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = '#7c2c0e';
  c.stroke();
  c.beginPath();
  c.arc(cx - rx * 0.34, cy - ry * 0.38, Math.max(5, rx * 0.2), 0, Math.PI * 2);
  c.fillStyle = 'rgba(255, 240, 220, 0.8)';
  c.fill();
  if (cy > GROUND - 90) {
    c.beginPath();
    c.ellipse(cx, GROUND + 3, 40, 6, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(60, 40, 20, 0.25)';
    c.fill();
  }
  PEGX.forEach((fx) => {
    c.beginPath();
    c.arc(CW * fx, CH * 0.045, 8, 0, Math.PI * 2);
    c.fillStyle = '#1d130a';
    c.fill();
    c.beginPath();
    c.arc(CW * fx - 2, CH * 0.045 - 2, 2.6, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255, 240, 214, 0.55)';
    c.fill();
  });
  if (phase === 5) {
    c.fillStyle = '#54402a';
    c.font = '700 22px "Mona Sans Var", "Inter Var", sans-serif';
    c.textAlign = 'left';
    c.fillText('SC-12 · SETTLED', 22, 66);
    c.strokeStyle = '#54402a';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(22, 76);
    c.lineTo(206, 76);
    c.stroke();
    c.save();
    c.translate(CW * 0.3, CH * 0.58);
    c.rotate(-0.12);
    c.strokeStyle = '#3f6d47';
    c.lineWidth = 3;
    c.strokeRect(-66, -20, 132, 40);
    c.fillStyle = '#3f6d47';
    c.font = '800 20px "Mona Sans Var", "Inter Var", sans-serif';
    c.textAlign = 'center';
    c.fillText('APPROVED', 0, 7);
    c.restore();
    c.textAlign = 'left';
  }
}

const phaseOf = (i) => (i === 4 ? 5 : i);
cards.forEach((cardEl, i) => {
  drawCard(cardEl.querySelector('canvas'), phaseOf(i));
  cardEl.style.zIndex = String(60 - i * 8);
});
document.fonts.ready.then(() => {
  cards.forEach((cardEl, i) => drawCard(cardEl.querySelector('canvas'), phaseOf(i)));
});

gsap.set(cards, { rotationX: 0, opacity: 1, transformOrigin: '50% 0%' });
gsap.set(disc, { opacity: DISC_HI });
gsap.set(cards[4], { scale: 1 });
gsap.set(cards[5], { autoAlpha: 0 });

const tl = gsap.timeline({ paused: true });
for (let i = 0; i < 4; i++) {
  const at = FIRST_AT + i * FLIP_STEP;
  tl.to(cards[i], { rotationX: FLIP_OVER, duration: FLIP_T, ease: 'none' }, at);
  tl.to(cards[i], { opacity: 0, duration: 0.12, ease: 'none' }, at + 0.44);
  tl.to(disc, { opacity: DISC_LO, duration: 0.05, yoyo: true, repeat: 3, ease: 'none' }, at);
}
tl.fromTo(cards[4], { scale: 1.04 }, { scale: 1, duration: 0.26, ease: 'power2.out', immediateRender: false }, SETTLE_AT);
tl.to(disc, { opacity: DISC_HI, duration: 0.3, ease: 'none' }, SETTLE_AT);
tl.to(panelA, { autoAlpha: 0, duration: 0.25, ease: 'none' }, 1.5);
tl.to(panelB, { autoAlpha: 1, duration: 0.25, ease: 'none' }, 1.62);
tl.call(() => {
  chipEl.textContent = 'IN FLIGHT';
}, null, 0.1);

document.querySelector('[data-run]').addEventListener('click', () => tl.play(0));
document.querySelector('[data-reset]').addEventListener('click', () => {
  tl.pause(0);
  gsap.set(cards, { rotationX: 0, opacity: 1 });
  gsap.set(cards[5], { autoAlpha: 0 });
  gsap.set(cards[4], { scale: 1 });
  gsap.set(disc, { opacity: DISC_HI });
  gsap.set(panelA, { autoAlpha: 1 });
  gsap.set(panelB, { autoAlpha: 0 });
  chipEl.textContent = 'AT REST';
});
