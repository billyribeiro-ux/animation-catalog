/**
 * Pin-tumbler cutaway. One paused timeline holds the whole sequence — key slide, pin lift,
 * shear-line alignment, cam turn, latch throw — and the click toggles play/reverse, so the
 * page is always a truthful snapshot of the lock's state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const KEY_PARK = 400; // px the key waits to the right of the shell
const CAM_TURN = 42; // degrees the cam swings once the shear line aligns
const LATCH_THROW = 160; // px the bolt travels when thrown
const TEETH = [26, 34, 30, 38, 24]; // tooth heights per chamber, deepest first
const CHAMBER_X = [140, 220, 300, 380, 460];
const SHEAR_Y = 302; // plug top edge, the shear line
const FLOOR_Y = 360; // keyway roof, where the pins rest
const ROOF_Y = 190; // cavity roof, where the springs hang
const BLADE_TOP = 378; // top of the key blade
const SEQ = 1.9; // seconds from click to fully unlocked
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const make = (name, attrs, parent) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.appendChild(node);
  return node;
};

const slotsLayer = document.querySelector('[data-slots]');
const stacksLayer = document.querySelector('[data-stacks]');
const springsLayer = document.querySelector('[data-springs]');
const dotsLayer = document.querySelector('[data-dots]');
const keyLayer = document.querySelector('[data-key]');
const cam = document.querySelector('[data-cam]');
const bolt = document.querySelector('[data-bolt]');
const rodline = document.querySelector('[data-rodline]');
const chipText = document.querySelector('[data-chip]');
const chipDot = document.querySelector('[data-dot]');
const button = document.querySelector('[data-act]');
const stamp = document.querySelector('[data-stamp]');

// Five pin stacks: key pin (brass) under driver pin (steel) under spring. Drawn at rest,
// where every driver still crosses the shear line and binds the plug.
const stacks = CHAMBER_X.map((cx, i) => {
  const tooth = TEETH[i];
  const pinH = 76 - tooth; // key pin length that lands its split on the shear line
  const lift = tooth - 18; // how far this stack rises once the key is seated
  make('rect', { x: cx - 16, y: SHEAR_Y, width: 32, height: FLOOR_Y + 38 - SHEAR_Y, rx: 5, fill: '#241b0d' }, slotsLayer);
  const g = make('g', {}, stacksLayer);
  make('rect', { x: cx - 13, y: FLOOR_Y - pinH, width: 26, height: pinH, rx: 3, fill: '#d9b264', stroke: 'rgba(0,0,0,0.4)' }, g);
  make('rect', { x: cx - 13, y: FLOOR_Y - pinH - 34, width: 26, height: 34, rx: 3, fill: '#9aa2ad', stroke: 'rgba(0,0,0,0.4)' }, g);
  const top = FLOOR_Y - pinH - 34; // driver top, where the spring ends at rest
  let d = `M ${cx - 13} ${ROOF_Y + 4}`;
  for (let k = 1; k <= 6; k++) {
    d += ` L ${cx + (k % 2 ? 13 : -13)} ${(ROOF_Y + 6 + (top - ROOF_Y - 10) * (k / 6)).toFixed(1)}`;
  }
  const spring = make('path', { d, fill: 'none', stroke: '#cfc7ae', 'stroke-width': 2.5 }, springsLayer);
  const dot = make('circle', { cx, cy: SHEAR_Y, r: 4.5, fill: '#c0392b' }, dotsLayer);
  return { g, spring, dot, lift, springScale: 78 / (top - ROOF_Y - 4) };
});

// The key: blade with five cut teeth plus a bowed grip, parked right of the shell.
const key = make('g', {}, keyLayer);
make('rect', { x: 118, y: BLADE_TOP, width: 360, height: 16, rx: 3, fill: 'url(#steel)', stroke: 'rgba(0,0,0,0.35)' }, key);
TEETH.forEach((tooth, i) => {
  const cx = CHAMBER_X[i];
  make('path', {
    d: `M ${cx - 14} ${BLADE_TOP + 16} L ${cx - 10} ${BLADE_TOP - tooth} L ${cx + 10} ${BLADE_TOP - tooth} L ${cx + 14} ${BLADE_TOP + 16} Z`,
    fill: 'url(#steel)',
    stroke: 'rgba(0,0,0,0.35)',
    'stroke-width': 0.8,
  }, key);
});
const bow = make('g', {}, key);
make('rect', { x: 478, y: 348, width: 92, height: 76, rx: 24, fill: 'url(#steel)', stroke: 'rgba(0,0,0,0.4)' }, bow);
make('circle', { cx: 524, cy: 386, r: 14, fill: '#f1ebdf', stroke: 'rgba(0,0,0,0.35)' }, bow);
make('line', { x1: 552, y1: 362, x2: 552, y2: 410, stroke: 'rgba(0,0,0,0.25)', 'stroke-width': 3 }, bow);
make('line', { x1: 560, y1: 364, x2: 560, y2: 408, stroke: 'rgba(0,0,0,0.25)', 'stroke-width': 3 }, bow);

gsap.set(key, { x: KEY_PARK });
gsap.set(stamp, { opacity: 0, scale: 1.6, svgOrigin: '850 93' });

const tl = gsap.timeline({ paused: true });
tl.to(key, { x: 0, duration: 0.8, ease: 'power2.inOut' }, 0);
stacks.forEach((s, i) => {
  const at = 0.14 + 0.09 * i;
  tl.to(s.g, { y: -s.lift, duration: 0.28, ease: 'power1.inOut' }, at);
  tl.to(s.spring, { scaleY: s.springScale, transformOrigin: '50% 0%', duration: 0.28, ease: 'power1.inOut' }, at);
});
tl.to(stacks.map((s) => s.dot), { fill: '#1f9d55', duration: 0.14, stagger: 0.02 }, 0.84);
tl.to(cam, { rotation: CAM_TURN, svgOrigin: '70 350', duration: 0.55, ease: 'power2.inOut' }, 0.95);
tl.to(bow, { rotation: 7, transformOrigin: '0% 50%', duration: 0.55, ease: 'power2.inOut' }, 0.95);
tl.to(rodline, { attr: { x1: 104, y1: 306 }, duration: 0.55, ease: 'power2.inOut' }, 0.95);
tl.to(bolt, { x: LATCH_THROW, duration: 0.35, ease: 'power3.out' }, 1.55);
tl.to(rodline, { attr: { x2: 164 + LATCH_THROW }, duration: 0.35, ease: 'power3.out' }, 1.55);
tl.to(stamp, { opacity: 0.96, scale: 1, duration: 0.32, ease: 'back.out(2)' }, 1.52);
tl.to(button, { opacity: 1, duration: 0.01 }, SEQ - 0.01);

const STATES = [
  [0.8, 'Locked', '#c0392b', 'Turn the key'],
  [1.5, 'Shear line aligned', '#1f9d55', 'Turning…'],
  [Number.POSITIVE_INFINITY, 'Unlocked', '#1f9d55', 'Relock'],
];
const sync = () => {
  const state = STATES.find(([limit]) => tl.time() < limit);
  chipText.textContent = state[1];
  chipDot.style.background = state[2];
  button.textContent = state[3];
};
tl.eventCallback('onUpdate', sync);
sync();

let open = false;
button.addEventListener('click', () => {
  open = !open;
  if (open) tl.play();
  else tl.reverse();
});
