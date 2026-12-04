/**
 * Curtain split reveal. Two horizontal curtain halves each carry an identical copy of the
 * light headline layer, folded shut to form one seamless page. Hovering parts them: the
 * slit is a fixed-height band whose centre chases the pointer's vertical position, so the
 * dark contrasting layer underneath is read line by line as the pointer travels. On leave
 * the curtains fold shut again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GAP = 130; // px height of the revealed slit
const FOLLOW = 0.14; // lerp factor for the slit chasing the pointer
const OPEN_TIME = 0.85; // seconds to part the curtains
const CLOSE_TIME = 1.05; // seconds to fold them shut
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const topCurtain = document.querySelector('[data-curtain="top"]');
const bottomCurtain = document.querySelector('[data-curtain="bottom"]');

// Fill both curtains from one template so the closed state is perfectly seamless.
const face = document.querySelector('[data-face]');
document.querySelectorAll('.face').forEach((el) => el.appendChild(face.content.cloneNode(true)));

let height = Math.max(1, stage.clientHeight);
window.addEventListener('resize', () => {
  height = Math.max(1, stage.clientHeight);
});

// `y` is the slit centre as a fraction of the stage, `open` is 0 (shut) to 1 (parted).
const slit = { y: 0.5, open: 0 };
let targetY = 0.5;

const pointerFraction = (e) => {
  const rect = stage.getBoundingClientRect();
  return gsap.utils.clamp(0, 1, (e.clientY - rect.top) / rect.height);
};

stage.addEventListener('pointerenter', (e) => {
  targetY = pointerFraction(e);
  gsap.to(slit, { open: 1, duration: OPEN_TIME, ease: 'power3.out', overwrite: true });
});
stage.addEventListener('pointermove', (e) => {
  targetY = pointerFraction(e);
});
stage.addEventListener('pointerleave', () => {
  gsap.to(slit, { open: 0, duration: CLOSE_TIME, ease: 'power3.inOut', overwrite: true });
});

gsap.ticker.add(() => {
  slit.y += (targetY - slit.y) * FOLLOW;
  const centre = slit.y * height;
  const half = GAP / 2;
  // Top curtain's bottom edge sits at centre - half; bottom curtain's top edge at centre + half.
  gsap.set(topCurtain, { y: slit.open * (centre - half - height) });
  gsap.set(bottomCurtain, { y: slit.open * (centre + half) });
});
