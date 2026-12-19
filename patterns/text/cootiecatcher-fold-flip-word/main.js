/**
 * Cootie catcher — a paper fortune teller folded into a four-point star, pinched under two
 * thumbs. A press plays one round: the chosen word picks itself with a ring on its flap tip,
 * the flaps slide off their faces two at a time (north-east and south-west first, then the
 * other pair), and the centre lifts with the chosen word before the teller refolds. The word
 * cycles each round. Every frame is drawn from the round's clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORDS_OUTER = ['MOON', 'STAR', 'SEA', 'SUN']; // words on the flap tips: NE, SE, SW, NW
const WORDS_INNER = ['TWICE', 'BRAVELY', 'AT DAWN', 'MAYBE']; // faces under NE, SE, SW, NW
const CHOSEN_CYCLE = [0, 1, 3, 2]; // which outer word the centre lifts with, round by round
const RING_AT = 0.05; // second the chosen tip picks itself
const RING_DUR = 0.3;
const FLIP1_AT = 0.3; // first pair (NE, SW) begins to slide off
const FLIP2_AT = 0.7; // second pair (SE, NW) begins
const FLIP_DUR = 0.35;
const PAIR_GAP = 0.06; // stagger inside a pair
const LIFT_AT = 1.05; // the centre begins to lift with the chosen word
const LIFT_DUR = 0.24;
const HOLD_OPEN = 2.6; // seconds the open teller holds before it refolds
const REFOLD_AT = LIFT_AT + LIFT_DUR + HOLD_OPEN;
const REFOLD_DUR = 0.55;
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (u) => u * u * (3 - 2 * u);
const bell = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u));

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 320;
let H = 240;
let CX = 0;
let CY = 0;
let R = 100;
let vignette = null;
let dots = null;

function makeDots() {
  const c = document.createElement('canvas');
  c.width = 26;
  c.height = 26;
  const d = c.getContext('2d');
  d.fillStyle = 'rgba(255,255,255,0.14)';
  d.beginPath();
  d.arc(13, 13, 2.4, 0, Math.PI * 2);
  d.fill();
  dots = ctx.createPattern(c, 'repeat');
}

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  CX = W * 0.56;
  CY = H * 0.52;
  R = Math.min(W, H) * 0.29;
  vignette = ctx.createRadialGradient(CX, CY, R * 0.4, CX, CY, Math.max(W, H) * 0.75);
  vignette.addColorStop(0, 'rgba(90,70,40,0)');
  vignette.addColorStop(1, 'rgba(90,70,40,0.16)');
  makeDots();
}
new ResizeObserver(layout).observe(stage);
layout();

// Quadrants: 0 NE, 1 SE, 2 SW, 3 NW. Corners: 0 N, 1 E, 2 S, 3 W.
const CORNERS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const QUADS = [
  { ai: 0, bi: 1, bis: [Math.SQRT1_2, -Math.SQRT1_2], rot: Math.PI / 4 },
  { ai: 1, bi: 2, bis: [Math.SQRT1_2, Math.SQRT1_2], rot: -Math.PI / 4 },
  { ai: 2, bi: 3, bis: [-Math.SQRT1_2, Math.SQRT1_2], rot: Math.PI / 4 },
  { ai: 3, bi: 0, bis: [-Math.SQRT1_2, -Math.SQRT1_2], rot: -Math.PI / 4 },
];
const corner = (i) => [CX + CORNERS[i][0] * R, CY + CORNERS[i][1] * R];
const tipOut = (q) => {
  const a = corner(q.ai);
  const b = corner(q.bi);
  return [a[0] + b[0] - CX, a[1] + b[1] - CY];
};

// --- Round state ------------------------------------------------------------------------------
let playing = false;
let playStart = 0;
let round = 0;
stage.addEventListener('click', () => {
  if (!playing) {
    playing = true;
    playStart = performance.now();
  }
});

function flapU(qi, tr) {
  if (tr < 0) return 0;
  const pair1 = qi === 0 || qi === 2;
  const base = (pair1 ? FLIP1_AT : FLIP2_AT) + (qi === 2 || qi === 3 ? PAIR_GAP : 0);
  let u = clamp01((tr - base) / FLIP_DUR);
  if (tr > REFOLD_AT) u = Math.min(u, 1 - clamp01((tr - REFOLD_AT - (3 - qi) * 0.05) / REFOLD_DUR));
  return u;
}

function tri(a, b, c) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(c[0], c[1]);
  ctx.closePath();
}

function drawThumb(side, spread, lu, nowMs) {
  const bob = Math.sin(nowMs * 0.0012 + (side > 0 ? 1.4 : 0)) * 4;
  const tx = CX + side * (0.3 * R + 14 * spread + 12 * lu);
  const ty = CY + 0.7 * R + bob + spread * 6;
  const wdt = Math.max(18, R * 0.15);
  const len = R * 0.46;
  ctx.save();
  ctx.translate(tx, ty);
  // The body must run away from the centre: down-left for the left thumb, down-right for the right.
  ctx.rotate(side < 0 ? -0.663 : Math.PI + 0.663);
  ctx.fillStyle = '#d99e7e';
  ctx.strokeStyle = 'rgba(120,70,40,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-len, -wdt / 2, len, wdt, wdt / 2);
  ctx.fill();
  ctx.stroke();
  // Nail near the tip.
  ctx.beginPath();
  ctx.ellipse(-wdt * 0.34, 0, wdt * 0.22, wdt * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#eccfb6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,100,60,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Knuckle crease.
  ctx.beginPath();
  ctx.moveTo(-len * 0.55, -wdt * 0.28);
  ctx.lineTo(-len * 0.55, wdt * 0.28);
  ctx.strokeStyle = 'rgba(150,95,55,0.35)';
  ctx.stroke();
  ctx.restore();
}

function render(nowMs) {
  const tr = playing ? (nowMs - playStart) / 1000 : -1;
  const chosen = CHOSEN_CYCLE[round % CHOSEN_CYCLE.length];

  if (playing && tr > REFOLD_AT + REFOLD_DUR + 0.25) {
    playing = false;
    round++;
  }

  const us = QUADS.map((_, qi) => flapU(qi, tr));
  let lu = 0;
  if (tr > LIFT_AT) lu = ease(clamp01((tr - LIFT_AT) / LIFT_DUR));
  if (tr > REFOLD_AT) lu = Math.min(lu, 1 - ease(clamp01((tr - REFOLD_AT) / 0.2)));
  let ring = 0;
  if (tr > RING_AT && tr < LIFT_AT) ring = 0.9 * clamp01((tr - RING_AT) / RING_DUR);
  if (tr >= LIFT_AT) ring = 0.9 * (1 - lu);
  let spread = 0;
  if (playing && tr > FLIP1_AT) spread = bell(clamp01((tr - FLIP1_AT) / (FLIP2_AT + FLIP_DUR - FLIP1_AT)));

  // Desk.
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#e9e0cc';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  // Catcher shadow.
  ctx.beginPath();
  ctx.ellipse(CX, CY + R * 1.04, R * 1.08, R * 0.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(60,45,20,0.16)';
  ctx.fill();

  // Back paper with its dot pattern.
  tri(corner(0), corner(1), corner(2));
  ctx.lineTo(corner(3)[0], corner(3)[1]);
  ctx.closePath();
  ctx.fillStyle = '#2e4d96';
  ctx.fill();
  ctx.fillStyle = dots;
  ctx.fill();
  ctx.strokeStyle = '#243d78';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Creases.
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(...corner(0));
  ctx.lineTo(...corner(2));
  ctx.moveTo(...corner(1));
  ctx.lineTo(...corner(3));
  ctx.stroke();

  // Inner faces: revealed as each flap slides off them.
  QUADS.forEach((q, qi) => {
    tri(corner(q.ai), corner(q.bi), [CX, CY]);
    ctx.fillStyle = '#f6efdd';
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,63,126,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.save();
    ctx.translate(CX + q.bis[0] * R * 0.42, CY + q.bis[1] * R * 0.42);
    ctx.rotate(q.rot);
    ctx.font = `600 ${Math.round(Math.max(16, R * 0.14))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1e2a4a';
    ctx.fillText(WORDS_INNER[qi], 0, 0);
    ctx.restore();
  });

  // Flaps: quadrant triangles meeting at the centre, sliding off across their outer edge.
  QUADS.forEach((q, qi) => {
    const u = us[qi];
    const out = tipOut(q);
    const k = ease(u);
    const tip = [CX + (out[0] - CX) * k, CY + (out[1] - CY) * k];
    if (bell(u) > 0.02) {
      // The flap is lifted while it travels: draw its shadow, then the flap above it.
      ctx.save();
      ctx.translate(6, 10);
      tri(corner(q.ai), corner(q.bi), tip);
      ctx.fillStyle = `rgba(40,28,12,${0.16 * bell(u)})`;
      ctx.fill();
      ctx.restore();
    }
    tri(corner(q.ai), corner(q.bi), tip);
    ctx.fillStyle = qi % 2 === 0 ? '#3a5cae' : '#33519c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Tip badge with the flap's word.
    const badgeIn = [CX + q.bis[0] * R * 0.3, CY + q.bis[1] * R * 0.3];
    const badgeOut = [out[0] - q.bis[0] * R * 0.16, out[1] - q.bis[1] * R * 0.16];
    const bp = [badgeIn[0] + (badgeOut[0] - badgeIn[0]) * k, badgeIn[1] + (badgeOut[1] - badgeIn[1]) * k];
    const br = R * 0.115;
    const isChosen = qi === chosen;
    ctx.beginPath();
    ctx.arc(bp[0], bp[1], br, 0, Math.PI * 2);
    ctx.fillStyle = '#f6efdd';
    ctx.fill();
    ctx.strokeStyle = isChosen ? '#d84d2a' : '#243d78';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `600 ${Math.round(Math.max(10, R * 0.072))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isChosen ? '#d84d2a' : '#2a3f7e';
    ctx.fillText(WORDS_OUTER[qi], bp[0], bp[1] + 1);
    if (isChosen && ring > 0.01) {
      ctx.beginPath();
      ctx.arc(bp[0], bp[1], br + 7, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(216,77,42,${ring})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  });

  // The centre lifting with the chosen word.
  if (lu > 0.02) {
    const half = R * (0.26 + 0.2 * lu);
    ctx.save();
    ctx.translate(0, 10 * lu + 5);
    ctx.beginPath();
    ctx.ellipse(CX, CY + half * 0.55, half * 0.75, half * 0.24, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(45,30,12,${0.13 * lu})`;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(CX, CY - half);
    ctx.lineTo(CX + half, CY);
    ctx.lineTo(CX, CY + half);
    ctx.lineTo(CX - half, CY);
    ctx.closePath();
    ctx.fillStyle = '#d84d2a';
    ctx.fill();
    ctx.strokeStyle = '#b03a1e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = `700 ${Math.round(Math.max(20, R * 0.225))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8f1e0';
    ctx.fillText(WORDS_OUTER[chosen], CX, CY + 2);
  }

  // Thumbs over the paper, pinching the lower edges.
  drawThumb(-1, spread, lu, nowMs);
  drawThumb(1, spread, lu, nowMs);
}

let last = 0;
function frame(now) {
  last = now;
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
