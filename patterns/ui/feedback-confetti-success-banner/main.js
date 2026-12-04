/**
 * Confetti success banner. Clicking Save pops a banner down from the top of the viewport
 * with a soft overshoot while a burst of geometric confetti fires from behind the check
 * badge: each piece is thrown upward in a fan, then falls past the banner with its own
 * spin and drift before fading out. The check mark itself is drawn on with DrawSVG.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const BANNER_TIME = 0.85; // seconds for the banner to pop in
const BANNER_EASE = 'back.out(1.5)'; // the pop's overshoot
const BURST_COUNT = 30; // pieces of confetti per burst
const SPREAD = 240; // px of horizontal travel across the fan
const LIFT = 56; // px a piece rises before it turns and falls
const FALL = 310; // px below the burst point a piece lands
const PIECE_TIME = 2.5; // seconds a piece spends in the air
const HOLD = 4.8; // seconds the banner stays before it slips away
// ---------------------------------------------------------------------------------------------

const banner = document.querySelector('[data-banner]');
const burstLayer = document.querySelector('[data-burst]');
const checkPath = document.querySelector('[data-check]');
const saveBtn = document.querySelector('.save-btn');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SHAPES = ['square', 'dot', 'bar', 'tri'];
const COLORS = ['#2f9e63', '#3aa0ff', '#ffb020', '#ff5a1f', '#e2483d', '#1d1a15'];

const pieces = [];
for (let i = 0; i < BURST_COUNT; i++) {
  const piece = document.createElement('span');
  piece.className = `piece ${SHAPES[i % SHAPES.length]}`;
  piece.style.background = COLORS[i % COLORS.length];
  burstLayer.appendChild(piece);
  pieces.push(piece);
}

gsap.set(checkPath, { drawSVG: '0%' });
gsap.set(pieces, { autoAlpha: 0 });

let hideCall = null;

function play() {
  if (hideCall) hideCall.kill();
  gsap.killTweensOf(banner);
  pieces.forEach((piece) => gsap.killTweensOf(piece));

  gsap.fromTo(
    banner,
    { y: -96, scale: 0.92, autoAlpha: 0 },
    { y: 0, scale: 1, autoAlpha: 1, duration: BANNER_TIME, ease: BANNER_EASE, overwrite: true }
  );
  gsap.fromTo(
    checkPath,
    { drawSVG: '0%' },
    { drawSVG: '100%', duration: 0.5, delay: 0.3, ease: 'power2.out', overwrite: true }
  );

  pieces.forEach((piece) => {
    const scale = gsap.utils.random(0.7, 1.35);
    const side = Math.random() < 0.5 ? -1 : 1;
    const angle = gsap.utils.random(8, 78) * (Math.PI / 180); // fan measured from straight up
    const reach = SPREAD * gsap.utils.random(0.35, 1);
    const endX = Math.sin(angle) * reach * side;
    const rise = LIFT * gsap.utils.random(0.55, 1) * Math.cos(angle * 0.6);
    const drop = FALL + gsap.utils.random(-30, 60);
    const spin = gsap.utils.random(-320, 320);

    gsap
      .timeline({ delay: Math.random() * 0.12, onComplete: () => gsap.set(piece, { autoAlpha: 0 }) })
      .set(piece, { scale, rotation: gsap.utils.random(-45, 45) })
      .fromTo(
        piece,
        { x: 0, y: 0, autoAlpha: 1 },
        { x: endX * 0.4, y: -rise, rotation: `+=${spin * 0.4}`, duration: PIECE_TIME * 0.28, ease: 'power2.out' }
      )
      .to(piece, { x: endX, y: drop, rotation: `+=${spin * 0.6}`, duration: PIECE_TIME * 0.72, ease: 'power1.in' });
  });

  hideCall = gsap.delayedCall(HOLD, () => {
    gsap.to(banner, { y: -96, autoAlpha: 0, duration: 0.45, ease: 'power2.in' });
  });
}

saveBtn.addEventListener('click', () => {
  if (reduced) {
    gsap.set(banner, { y: 0, scale: 1, autoAlpha: 1 });
    gsap.set(checkPath, { drawSVG: '100%' });
    if (hideCall) hideCall.kill();
    hideCall = gsap.delayedCall(HOLD, () => gsap.set(banner, { autoAlpha: 0 }));
    return;
  }
  play();
});

document.querySelectorAll('.switch').forEach((toggle) => {
  toggle.addEventListener('click', () => toggle.classList.toggle('on'));
});
