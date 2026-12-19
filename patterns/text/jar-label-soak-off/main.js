/**
 * Jar label soak-off. A DOM-and-CSS scene driven by one GSAP timeline: droplets bead and run
 * down the glass, water dampens the label and feathers its ink, the top corner folds along
 * its crease, the label sways loose, slides whole down the wet glass and settles afloat on
 * the basin, bobbing gently. A status chip in the copy column reads the same clock as the
 * scene, so the words can never disagree with the drawing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WET_AT = 1.85;    // seconds in when water starts to dampen the paper
const FEATHER_AT = 2.3; // seconds in when the ink begins to feather
const PEEL_AT = 1.95;   // seconds in when the top corner peels along its crease
const PEEL2_AT = 2.9;   // seconds in when the second corner lifts
const LOOSEN_AT = 3.38; // seconds in when the label sways loose on the glass
const SLIDE_AT = 3.64;  // seconds in when the label releases and slides
const SETTLE_AT = 4.08; // seconds in when the slide eases into its resting float
const DROP = 210;       // pixels of travel down the glass onto the bath water
const TOUCH_AT = 4.02;  // seconds in when the label meets the water
const BOB_AT = 4.3;     // seconds in when the afloat bob begins
const BOB_LIFT = 3.5;   // pixels of the gentle bob
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('.scene');
const stage = document.querySelector('.stage');
const rig = document.querySelector('.label-rig');
const label = document.querySelector('.label');
const inner = label.querySelector('.label-inner');
const damp = label.querySelector('.damp');
const soakLine = label.querySelector('.soak-line');
const ps1 = label.querySelector('.ps1');
const ps2 = label.querySelector('.ps2');
const waterShadow = document.querySelector('.water-shadow');
const beads = [...document.querySelectorAll('.bead')];
const trail1 = document.querySelector('.t1');
const trail2 = document.querySelector('.t2');
const ripples = [...document.querySelectorAll('.ripple')];
const labelReflect = document.querySelector('.label-reflect');
const floatRing = document.querySelector('.float-ring');
const stateEl = document.querySelector('[data-state]');
const dotEl = document.querySelector('[data-dot]');
const replayBtn = document.querySelector('[data-replay]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Each corner folds around its crease — the box diagonal — so the fold is driven as a plain
// angle and applied as a rotate3d around the (1,1,0) axis through the crease's upper end.
const makeFold = (el) => {
  const state = { angle: 0 };
  const apply = () => {
    el.style.transform = `rotate3d(1, 1, 0, ${state.angle}deg)`;
    const p = Math.max(0, Math.min(1, (state.angle - 60) / 60));
    el.style.setProperty('--fold', p.toFixed(3));
  };
  return { state, apply };
};
const fold1 = makeFold(label.querySelector('.f1'));
const fold2 = makeFold(label.querySelector('.f2'));

const PHASES = [
  [0, 'Label — dry', '#c9a35f'],
  [WET_AT, 'Soaking', '#5f8a80'],
  [LOOSEN_AT, 'Letting go', '#b4501e'],
  [SETTLE_AT + 0.2, 'Afloat', '#3f6b64'],
];

const tl = gsap.timeline({ paused: true });

// Droplets bead on the glass.
const BEAD_AT = [0.3, 0.55, 0.35, 0.75, 0.85];
beads.forEach((bead, i) => {
  tl.fromTo(bead, { scale: 0 }, { scale: 1, duration: 0.7, ease: 'back.out(1.7)' }, BEAD_AT[i]);
});

// Water dampens the paper; the ink begins to feather.
tl.fromTo(inner, { filter: 'brightness(1)' }, { filter: 'brightness(0.94)', duration: 1.05 }, WET_AT);
tl.fromTo(damp, { opacity: 0 }, { opacity: 1, duration: 1.05 }, WET_AT);
tl.call(() => label.classList.add('wet'), null, FEATHER_AT);

// The top corner peels along its crease; a soft shadow gathers under the fold.
tl.fromTo(fold1.state, { angle: 0 }, { angle: 170, duration: 0.85, ease: 'power1.inOut', onUpdate: fold1.apply }, PEEL_AT);
tl.fromTo(ps1, { opacity: 0 }, { opacity: 0.85, duration: 0.6 }, PEEL_AT + 0.25);

// Two drops run down the glass — one of them straight across the label.
tl.fromTo(beads[2], { y: 0 }, { y: 88, duration: 0.9, ease: 'power1.in' }, 1.95);
tl.fromTo(trail1, { height: 0 }, { height: 88, duration: 0.9, ease: 'power1.in' }, 1.95);
tl.fromTo(beads[3], { y: 0 }, { y: 118, duration: 1, ease: 'power1.in' }, 2.55);
tl.fromTo(trail2, { height: 0 }, { height: 118, duration: 1, ease: 'power1.in' }, 2.55);

// The second corner lifts as the glue gives way.
tl.fromTo(fold2.state, { angle: 0 }, { angle: 128, duration: 0.45, onUpdate: fold2.apply }, PEEL2_AT);
tl.fromTo(ps2, { opacity: 0 }, { opacity: 0.7, duration: 0.35 }, PEEL2_AT + 0.1);

// The label loosens with a sway, then slides whole down the wet glass.
tl.to(rig, {
  keyframes: [
    { rotation: 1.3, duration: 0.08 },
    { rotation: -1.1, duration: 0.09 },
    { rotation: 0.5, duration: 0.08 },
  ],
  ease: 'power1.inOut',
}, LOOSEN_AT);
tl.to(rig, { y: DROP - 9, rotation: -4.5, x: -5, duration: 0.44, ease: 'power1.in' }, SLIDE_AT);
tl.to(rig, { y: DROP, rotation: -7, x: -8, duration: 0.2, ease: 'power2.out' }, SETTLE_AT);

// It meets the water: a seated shadow, a wet line, rings spreading on the surface, a soft
// shadow cast on the bath and a ripple ring settling at its bottom edge.
tl.fromTo(waterShadow, { opacity: 0 }, { opacity: 0.9, duration: 0.3 }, TOUCH_AT);
tl.fromTo(soakLine, { opacity: 0 }, { opacity: 1, duration: 0.3 }, TOUCH_AT);
tl.fromTo(labelReflect, { opacity: 0 }, { opacity: 0.6, duration: 0.35 }, TOUCH_AT);
tl.fromTo(floatRing, { opacity: 0 }, { opacity: 0.65, duration: 0.4 }, TOUCH_AT + 0.05);
ripples.forEach((ring, i) => {
  tl.fromTo(ring, { scale: 0.08, opacity: 0.85 }, { scale: 1, opacity: 0, duration: 0.85, ease: 'power1.out' }, TOUCH_AT + 0.02 + i * 0.18);
});

let bob = null;
const addBob = () => {
  if (reduced) return;
  bob = gsap.to(rig, { y: DROP + BOB_LIFT, rotation: -7.7, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
};
tl.call(addBob, null, BOB_AT);

// The status chip reads the same clock as the scene.
let phase = -1;
gsap.ticker.add(() => {
  const t = tl.time();
  let index = 0;
  for (let i = 0; i < PHASES.length; i++) if (t >= PHASES[i][0]) index = i;
  if (index !== phase) {
    phase = index;
    stateEl.textContent = PHASES[index][1];
    dotEl.style.background = PHASES[index][2];
  }
});

replayBtn.addEventListener('click', () => {
  if (bob) { bob.kill(); bob = null; }
  label.classList.remove('wet');
  gsap.set(rig, { x: 0, y: 0, rotation: 0 });
  tl.restart();
});

// Keep the fixed-size stage centred and scaled inside its panel.
const fit = () => {
  const s = Math.min(1, scene.clientWidth / 480, scene.clientHeight / 690);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
};
window.addEventListener('resize', fit);
fit();

// Start on the same beat the reader's clock starts: once the fonts are ready.
document.fonts.ready.then(() => {
  if (reduced) tl.progress(1);
  else tl.play();
});
