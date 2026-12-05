/**
 * Risograph registration align. Clicking "Run the press" lays two spot-ink passes onto a
 * sheet: they arrive badly misregistered, hunt for alignment with a decaying wobble, then
 * snap into perfect registration. Both passes are the same artwork in different inks with
 * multiply blending, so the overlap darkens the moment the sheet resolves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HUNT_AMP_PINK = 38; // px the pink pass starts out of register
const HUNT_AMP_BLUE = 33; // px the blue pass starts out of register, opposite direction
const HUNT_FREQ = 8.2; // rad/s of the registration hunt
const HUNT_DECAY = 1.05; // how fast the hunt tightens (1/s)
const HUNT_TIME = 2.0; // seconds of hunting before the snap
const SNAP_TIME = 0.16; // seconds the snap itself takes
const INK_OPACITY = 0.96; // resting opacity of each ink pass
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('.sheet');
const pink = document.querySelector('.plate--pink');
const blue = document.querySelector('.plate--blue');
const readout = document.querySelector('.readout');
const backBtn = document.querySelector('.back-btn');
const printBtn = document.querySelector('.print-btn');

gsap.set(sheet, { autoAlpha: 0 });
gsap.set([pink, blue], { opacity: 0 });
gsap.set(backBtn, { autoAlpha: 0 });

const hunt = { t: 0 };

// Offset of each pass at hunt time t: a cosine that starts at full misregistration and
// tightens exponentially until the snap.
function applyHunt() {
  const t = hunt.t * HUNT_TIME;
  const f = Math.exp(-HUNT_DECAY * t);
  const px = HUNT_AMP_PINK * f * Math.cos(HUNT_FREQ * t);
  const py = HUNT_AMP_PINK * 0.42 * f * Math.cos(HUNT_FREQ * t * 0.83 + 1.3);
  const bx = -HUNT_AMP_BLUE * f * Math.cos(HUNT_FREQ * t * 1.06 + 0.55);
  const by = HUNT_AMP_BLUE * 0.36 * f * Math.cos(HUNT_FREQ * t * 0.91 + 2.2);
  gsap.set(pink, { x: px, y: py, rotation: 0.5 * f * Math.cos(HUNT_FREQ * t * 0.7) });
  gsap.set(blue, { x: bx, y: by, rotation: -0.4 * f * Math.sin(HUNT_FREQ * t * 0.77) });
  const err = Math.hypot(px - bx, py - by);
  readout.textContent = 'REG ' + err.toFixed(1).padStart(5, '0') + ' px';
}

let tl = null;

function play() {
  if (tl) tl.kill();
  hunt.t = 0;
  gsap.set([pink, blue], { opacity: 0 });
  gsap.set(backBtn, { autoAlpha: 0 });
  tl = gsap.timeline();
  tl.set(sheet, { autoAlpha: 1 }, 0);
  tl.to([pink, blue], { opacity: INK_OPACITY, duration: 0.45, ease: 'power1.out' }, 0);
  tl.to(hunt, { t: 1, duration: HUNT_TIME, ease: 'none', onUpdate: applyHunt }, 0);
  tl.to(pink, { x: 0, y: 0, rotation: 0, duration: SNAP_TIME, ease: 'back.out(2.2)' }, HUNT_TIME + 0.02);
  tl.to(blue, { x: 0, y: 0, rotation: 0, duration: SNAP_TIME, ease: 'back.out(2.2)' }, HUNT_TIME + 0.02);
  tl.to(readout, { duration: 0.25, onStart() { readout.textContent = 'REG 000.0 px — locked'; } }, HUNT_TIME + 0.02);
  tl.to(backBtn, { autoAlpha: 1, duration: 0.35, ease: 'power1.out' }, HUNT_TIME + 0.55);
}

function back() {
  if (tl) tl.kill();
  const btl = gsap.timeline();
  btl.to(pink, { x: 26, y: 10, duration: 0.22, ease: 'power2.in' }, 0);
  btl.to(blue, { x: -26, y: -10, duration: 0.22, ease: 'power2.in' }, 0);
  btl.to(sheet, { autoAlpha: 0, duration: 0.4, ease: 'power1.in' }, 0.14);
  btl.call(() => gsap.set([pink, blue], { opacity: 0 }));
}

printBtn.addEventListener('click', play);
backBtn.addEventListener('click', back);
