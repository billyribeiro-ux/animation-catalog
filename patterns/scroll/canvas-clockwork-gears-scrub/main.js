/**
 * Clockwork gear train: four gears whose radii are proportional to their tooth counts,
 * laid out so neighbours mesh exactly (child directions are snapped to the parent's
 * tooth pitch, and phases satisfy the mesh invariant). Scroll turns the spindle; each
 * wheel rotates at -N_parent/N_child the rate, so the train stays meshed at any scroll
 * position, forward or back.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TOOTH_PITCH = 15; // px of pitch circumference per tooth at reference size
const MASTER_TURNS = 3; // spindle revolutions across the full scroll range
const SCRUB = 0.8; // seconds the train lags behind the scroll
// First gear is placed at x/y (viewport fractions); the rest chain from the previous
// wheel towards `dir` radians, snapped onto the parent's tooth pitch so teeth mesh.
const TRAIN = [
  { N: 30, x: 0.33, y: 0.7 },
  { N: 52, dir: 0 },
  { N: 16, dir: -0.96 },
  { N: 44, dir: -0.35 },
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const turnsOut = document.querySelector('[data-turns]');
const TAU = Math.PI * 2;
let w = 1;
let h = 1;
let gears = [];

function layout() {
  w = Math.max(1, window.innerWidth);
  h = Math.max(1, window.innerHeight);
  canvas.width = Math.round(w * Math.min(window.devicePixelRatio || 1, 1.5));
  canvas.height = Math.round(h * Math.min(window.devicePixelRatio || 1, 1.5));
  ctx.setTransform(ctx.canvas.width / w, 0, 0, ctx.canvas.height / h, 0, 0);

  const scale = Math.min(1.15, Math.max(0.72, Math.min(w, h) / 720));
  const pitch = TOOTH_PITCH * scale;
  const radius = (N) => (N * pitch) / TAU;

  // Place the train. A gear shows either a tooth or a gap towards its child; the child's
  // direction is snapped to the matching residue so the teeth interleave exactly.
  gears = [
    {
      N: TRAIN[0].N, x: w * TRAIN[0].x, y: h * TRAIN[0].y, r: radius(TRAIN[0].N),
      residue: 0, sign: 1, base: 0,
    },
  ];
  for (let i = 1; i < TRAIN.length; i++) {
    const parent = gears[i - 1];
    const spec = TRAIN[i];
    const pp = TAU / parent.N;
    const pc = TAU / spec.N;
    let best = null;
    for (const offset of [0, pp / 2]) {
      const residue = parent.residue + offset; // tooth (0) or gap (half pitch) towards child
      const m = Math.round((spec.dir - residue) / pp);
      const phi = residue + m * pp;
      let err = Math.abs(((phi - spec.dir + Math.PI * 3) % TAU) - Math.PI);
      if (!best || err < best.err) best = { err, phi, toothTowards: offset === 0 };
    }
    const r = radius(spec.N);
    const gear = {
      N: spec.N,
      x: parent.x + (parent.r + r) * Math.cos(best.phi),
      y: parent.y + (parent.r + r) * Math.sin(best.phi),
      r,
      sign: -parent.sign,
      // Parent tooth towards child -> child shows a gap (half pitch off); else a tooth.
      base: best.toothTowards ? best.phi + Math.PI - pc / 2 : best.phi + Math.PI,
    };
    gear.residue = ((gear.base % pc) + pc) % pc;
    gears.push(gear);
  }
}

function gearPath(gear, angle) {
  const { x, y, r, N } = gear;
  const pitch = TOOTH_PITCH * gearScale;
  const tip = r + pitch * 0.55;
  const root = r - pitch * 0.62;
  const pa = TAU / N;
  const pt = (radius, a) => [x + Math.cos(a) * radius, y + Math.sin(a) * radius];
  ctx.beginPath();
  for (let k = 0; k < N; k++) {
    const c = angle + k * pa;
    const [sx, sy] = pt(root, c - pa * 0.5);
    if (k === 0) ctx.moveTo(sx, sy);
    ctx.arc(x, y, root, c - pa * 0.5, c - pa * 0.3);
    const [t0x, t0y] = pt(tip, c - pa * 0.16);
    ctx.lineTo(t0x, t0y);
    ctx.arc(x, y, tip, c - pa * 0.16, c + pa * 0.16);
    const [b0x, b0y] = pt(root, c + pa * 0.3);
    ctx.lineTo(b0x, b0y);
    ctx.arc(x, y, root, c + pa * 0.3, c + pa * 0.5);
  }
  ctx.closePath();
}

let gearScale = 1;

function drawGear(gear, angle) {
  const { x, y, r } = gear;
  const pitch = TOOTH_PITCH * gearScale;
  const root = r - pitch * 0.62;

  // Drop shadow
  ctx.save();
  ctx.translate(x, y + root * 1.02);
  ctx.scale(1, 0.16);
  const shadow = ctx.createRadialGradient(0, 0, root * 0.2, 0, 0, root);
  shadow.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
  shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(0, 0, root, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Body with teeth
  gearPath(gear, angle);
  const brass = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, root);
  brass.addColorStop(0, '#ecd093');
  brass.addColorStop(0.55, '#b28a45');
  brass.addColorStop(1, '#6d5222');
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 12, 5, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Spoke windows cut into the web
  const rIn = r * 0.34;
  const rOut = root - pitch * 0.55;
  ctx.fillStyle = '#101318';
  for (let k = 0; k < 5; k++) {
    const a0 = angle + (k * TAU) / 5 + 0.16;
    const a1 = angle + ((k + 1) * TAU) / 5 - 0.16;
    ctx.beginPath();
    ctx.arc(x, y, rOut, a0, a1);
    ctx.arc(x, y, rIn, a1, a0, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30, 22, 8, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, rIn, 0, TAU);
  ctx.stroke();

  // Hub and jewel
  const hub = ctx.createRadialGradient(x - r * 0.05, y - r * 0.06, r * 0.02, x, y, r * 0.24);
  hub.addColorStop(0, '#d9b36c');
  hub.addColorStop(1, '#5d4319');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.24, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8a2f2b';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.075, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 210, 0.55)';
  ctx.beginPath();
  ctx.arc(x - r * 0.02, y - r * 0.03, r * 0.02, 0, TAU);
  ctx.fill();
}

function render() {
  const p = Math.min(1, Math.max(0, state.p));
  gearScale = Math.min(1.15, Math.max(0.72, Math.min(w, h) / 720));
  ctx.clearRect(0, 0, w, h);

  const master = p * MASTER_TURNS * TAU;
  for (let i = 0; i < gears.length; i++) {
    const gear = gears[i];
    const angle = gear.base + gear.sign * master * (gears[0].N / gear.N);
    drawGear(gear, i === 0 ? master : angle);
    // Engraved ratio label above the wheel
    const labelY = gear.y - gear.r - TOOTH_PITCH * gearScale * 0.62 - 16;
    ctx.strokeStyle = 'rgba(217, 179, 108, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gear.x, gear.y - gear.r - TOOTH_PITCH * gearScale * 0.62);
    ctx.lineTo(gear.x, labelY + 6);
    ctx.stroke();
    ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(216, 200, 160, 0.85)';
    ctx.fillText(`${gear.N}T`, gear.x, labelY - 2);
    ctx.fillStyle = 'rgba(150, 138, 112, 0.7)';
    ctx.fillText(`${(gears[0].N / gear.N).toFixed(2)}x`, gear.x, labelY - 16);
  }

  turnsOut.textContent = `${(p * MASTER_TURNS).toFixed(2)} REV`;
}

// --- Scroll wiring ----------------------------------------------------------------------------
const state = { p: 0 };

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

function loop() {
  render();
  requestAnimationFrame(loop);
}
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(loop);
