/**
 * Turn of the crank. A click clamps the can opener's cutter onto the rim and starts the
 * crank: the head walks the front of the rim while the cut part of the lid itself peels —
 * a wide sheet bending up and back over the remaining lid, bright tinplate on one face and
 * the printed underside on the other — and under it the opening grows, showing the dark
 * interior with peaches in syrup. The whole sequence is a pure function of the time since
 * the click, ending with the crank parked and the lid held open, so the captured frames
 * land where they are planned.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CLAMP_END = 0.45;   // s: the clamp press, before the crank starts
const PEEL_END = 2.0;     // s: the peel finishes and the mechanism comes to rest
const CRANK_TURNS = 2.5;  // total turns of the handle across the peel
const CUT_SPAN = 160;     // degrees of front rim the cutter walks, from 170 to 10
const FLAP_MAX = 64;      // px the peeled lid sheet stands above the rim when fully folded
const TRAIL_DEG = 50;     // degrees past the cut start the fold-front wraps at full peel
const SHEET_ARCH = 20;    // px the folded sheet arches above the fold line at full peel
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const roCrank = document.querySelector('[data-crank]');
const roPeel = document.querySelector('[data-peel]');
const roLid = document.querySelector('[data-lid]');
const hint = document.querySelector('[data-hint]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DESIGN_W = 1280;
const DESIGN_H = 720;
const view = { scale: 1, ox: 0, oy: 0 };

const CAN = { cx: 780, rx: 150, rimY: 250, bottom: 556, ry: 28 };
const COUNTER_Y = 556;

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

let damaskNoise = null;
let staticLayer = null;
let startAt = null; // ms timestamp of the click

function rimPoint(deg) {
  const rad = (deg * Math.PI) / 180;
  return [CAN.cx + CAN.rx * Math.cos(rad), CAN.rimY + CAN.ry * Math.sin(rad)];
}

// --- Static layer: pantry wall, counter, tin and its printed label ----------------------------
function buildStatic() {
  staticLayer = document.createElement('canvas');
  staticLayer.width = Math.max(2, canvas.width);
  staticLayer.height = Math.max(2, canvas.height);
  const g = staticLayer.getContext('2d');
  g.setTransform(view.scale * DPR, 0, 0, view.scale * DPR, view.ox, view.oy);
  const W = DESIGN_W;
  const H = DESIGN_H;

  // Warm plaster wall.
  g.fillStyle = '#e6d9c0';
  g.fillRect(-4, -4, W + 8, H + 8);
  const wallLight = g.createRadialGradient(640, 300, 120, 640, 360, 900);
  wallLight.addColorStop(0, 'rgba(255, 246, 224, 0.4)');
  wallLight.addColorStop(1, 'rgba(120, 88, 46, 0.24)');
  g.fillStyle = wallLight;
  g.fillRect(-4, -4, W + 8, H + 8);
  if (damaskNoise) {
    g.save();
    g.globalAlpha = 0.06;
    g.fillStyle = damaskNoise;
    g.fillRect(-4, -4, W + 8, H + 8);
    g.restore();
  }

  // Counter: top face then front boards.
  g.fillStyle = '#8a5a36';
  g.fillRect(-4, COUNTER_Y, W + 8, 38);
  g.fillStyle = 'rgba(255, 232, 200, 0.18)';
  g.fillRect(-4, COUNTER_Y, W + 8, 4);
  const front = g.createLinearGradient(0, COUNTER_Y + 38, 0, H);
  front.addColorStop(0, '#6d4224');
  front.addColorStop(1, '#53301a');
  g.fillStyle = front;
  g.fillRect(-4, COUNTER_Y + 38, W + 8, H - COUNTER_Y - 38 + 8);
  g.strokeStyle = 'rgba(28, 14, 6, 0.45)';
  g.lineWidth = 2;
  for (let x = 90; x < W; x += 170) {
    g.beginPath();
    g.moveTo(x, COUNTER_Y + 38);
    g.lineTo(x, H);
    g.stroke();
  }
  g.strokeStyle = 'rgba(255, 226, 190, 0.1)';
  for (let y = COUNTER_Y + 62; y < H; y += 26) {
    g.beginPath();
    g.moveTo(-4, y);
    g.lineTo(W + 4, y + 2);
    g.stroke();
  }

  // Can shadow on the counter.
  g.fillStyle = 'rgba(40, 22, 8, 0.3)';
  g.beginPath();
  g.ellipse(CAN.cx + 14, COUNTER_Y + 10, CAN.rx + 34, 16, 0, 0, Math.PI * 2);
  g.fill();

  // Tin body.
  g.beginPath();
  g.roundRect(CAN.cx - CAN.rx, CAN.rimY, CAN.rx * 2, CAN.bottom - CAN.rimY, [10, 10, 14, 14]);
  const body = g.createLinearGradient(CAN.cx - CAN.rx, 0, CAN.cx + CAN.rx, 0);
  body.addColorStop(0, '#3e3227');
  body.addColorStop(0.08, '#b3a184');
  body.addColorStop(0.5, '#e7d9ba');
  body.addColorStop(0.92, '#a89274');
  body.addColorStop(1, '#39301f');
  g.fillStyle = body;
  g.fill();

  // Label field, slightly aged.
  const labelTop = CAN.rimY + 52;
  const labelBottom = CAN.bottom - 14;
  g.save();
  g.beginPath();
  g.rect(CAN.cx - CAN.rx + 6, labelTop, CAN.rx * 2 - 12, labelBottom - labelTop);
  g.clip();
  g.fillStyle = '#efe2c2';
  g.fillRect(CAN.cx - CAN.rx + 6, labelTop, CAN.rx * 2 - 12, labelBottom - labelTop);
  // Age spots.
  g.fillStyle = 'rgba(122, 84, 38, 0.1)';
  g.beginPath();
  g.ellipse(680, 500, 60, 26, 0.4, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(880, 330, 44, 20, -0.3, 0, Math.PI * 2);
  g.fill();
  // Print.
  g.textAlign = 'center';
  g.fillStyle = '#a03327';
  g.font = '600 30px "Lora Var", serif';
  g.fillText('· PEERLESS ·', CAN.cx, labelTop + 40);
  g.fillStyle = '#27405e';
  g.font = '500 15px "Lora Var", serif';
  g.fillText('PACKED IN HEAVY SYRUP', CAN.cx, labelTop + 64);
  g.strokeStyle = '#a03327';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(CAN.cx - 108, labelTop + 78);
  g.lineTo(CAN.cx + 108, labelTop + 78);
  g.stroke();
  g.fillStyle = '#a03327';
  g.font = '700 44px "Mona Sans Var", sans-serif';
  g.fontStretch = '110%';
  g.fillText('CLING', CAN.cx, labelTop + 128);
  g.fillText('PEACHES', CAN.cx, labelTop + 176);
  g.fillStyle = '#27405e';
  g.font = '500 17px "Lora Var", serif';
  g.fillText('halves & sliced · extra fancy', CAN.cx, labelTop + 192);
  // Rosette medallion.
  g.strokeStyle = '#a03327';
  g.lineWidth = 2.4;
  g.beginPath();
  g.arc(CAN.cx - 96, labelTop + 118, 26, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(CAN.cx - 96, labelTop + 118, 17, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#a03327';
  g.font = '700 18px "Lora Var", serif';
  g.fillText('9', CAN.cx - 96, labelTop + 125);
  // Weight stamp right.
  g.beginPath();
  g.arc(CAN.cx + 96, labelTop + 118, 26, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#27405e';
  g.font = '600 12px "Lora Var", serif';
  g.fillText('29 OZ', CAN.cx + 96, labelTop + 114);
  g.fillText('NET WT', CAN.cx + 96, labelTop + 130);
  // Bottom rules.
  g.strokeStyle = '#27405e';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(CAN.cx - 108, labelBottom - 34);
  g.lineTo(CAN.cx + 108, labelBottom - 34);
  g.stroke();
  g.fillStyle = '#4c4231';
  g.font = '500 13px "Lora Var", serif';
  g.fillText('PEERLESS PACKING CO. · SAN JOSE · CAL.', CAN.cx, labelBottom - 12);
  g.restore();

  // Cylinder shading over the label.
  const shade = g.createLinearGradient(CAN.cx - CAN.rx, 0, CAN.cx + CAN.rx, 0);
  shade.addColorStop(0, 'rgba(30, 20, 10, 0.42)');
  shade.addColorStop(0.16, 'rgba(30, 20, 10, 0)');
  shade.addColorStop(0.3, 'rgba(255, 250, 235, 0.14)');
  shade.addColorStop(0.82, 'rgba(30, 20, 10, 0)');
  shade.addColorStop(1, 'rgba(30, 20, 10, 0.46)');
  g.fillStyle = shade;
  g.beginPath();
  g.roundRect(CAN.cx - CAN.rx, CAN.rimY, CAN.rx * 2, CAN.bottom - CAN.rimY, [10, 10, 14, 14]);
  g.fill();

  // Top rim and sealed lid.
  g.beginPath();
  g.ellipse(CAN.cx, CAN.rimY, CAN.rx, CAN.ry, 0, 0, Math.PI * 2);
  g.fillStyle = '#d3d7dd';
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = '#b9bfc7';
  g.stroke();
  g.beginPath();
  g.ellipse(CAN.cx, CAN.rimY, CAN.rx - 14, CAN.ry - 9, 0, 0, Math.PI * 2);
  g.fillStyle = '#dfe3e8';
  g.fill();
  // Lid sheen.
  g.save();
  g.beginPath();
  g.ellipse(CAN.cx, CAN.rimY, CAN.rx - 14, CAN.ry - 9, 0, 0, Math.PI * 2);
  g.clip();
  const sheen = g.createLinearGradient(CAN.cx - 130, CAN.rimY - 20, CAN.cx + 60, CAN.rimY + 24);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
  sheen.addColorStop(1, 'rgba(120, 130, 145, 0.25)');
  g.fillStyle = sheen;
  g.fillRect(CAN.cx - CAN.rx, CAN.rimY - CAN.ry, CAN.rx * 2, CAN.ry * 2);
  g.restore();
  // A printed mark on the lid top, faded.
  g.save();
  g.globalAlpha = 0.35;
  g.strokeStyle = '#a03327';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(CAN.cx + 40, CAN.rimY + 2, 34, 11, 0, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#a03327';
  g.font = '600 10px "Lora Var", serif';
  g.textAlign = 'center';
  g.fillText('OPEN HERE', CAN.cx + 40, CAN.rimY + 5);
  g.restore();
}

// --- Dynamic layer: growing opening, peeled lid sheet, cut slit, opener head and crank ---------

// Geometry of the peel at progress c: blade at headDeg on the rim, freed lid bounded by the
// rim arc (from trailDeg behind the start, around the front, to the blade) and the fold-front
// curve (a quadratic through ctrl) across the lid. The fold-front swings deeper as the peel
// advances, so the opening grows from a sliver to most of the lid.
function peelGeom(c) {
  const s2 = easeOutCubic(clamp01((c - 0.55) / 0.45));
  const headDeg = 170 - CUT_SPAN * c;
  const trailDeg = 170 + TRAIL_DEG * s2;
  const A = rimPoint(trailDeg);
  const B = rimPoint(headDeg);
  const lift = 14 + 20 * easeOutCubic(c);
  const earlyCtrl = [(A[0] + B[0]) / 2 + 12, (A[1] + B[1]) / 2 - lift];
  const lateCtrl = [CAN.cx, CAN.rimY - 20];
  const ctrl = [
    earlyCtrl[0] + (lateCtrl[0] - earlyCtrl[0]) * s2,
    earlyCtrl[1] + (lateCtrl[1] - earlyCtrl[1]) * s2,
  ];
  return { s2, headDeg, trailDeg, A, B, ctrl };
}

function openingPath(g) {
  ctx.beginPath();
  ctx.ellipse(
    CAN.cx, CAN.rimY, CAN.rx, CAN.ry, 0,
    (g.trailDeg * Math.PI) / 180, (g.headDeg * Math.PI) / 180, true
  );
  ctx.quadraticCurveTo(g.ctrl[0], g.ctrl[1], g.A[0], g.A[1]);
  ctx.closePath();
}

function creasePath(g) {
  ctx.beginPath();
  ctx.moveTo(g.B[0], g.B[1]);
  ctx.quadraticCurveTo(g.ctrl[0], g.ctrl[1], g.A[0], g.A[1]);
}

// The opening: dark interior with syrup and peach halves, growing under the fold line.
function drawOpening(c) {
  if (c <= 0.001) return;
  const g = peelGeom(c);

  ctx.save();
  // The opening lives on the lid face; the rim ring stays metal all around.
  ctx.beginPath();
  ctx.ellipse(CAN.cx, CAN.rimY, CAN.rx - 14, CAN.ry - 9, 0, 0, Math.PI * 2);
  ctx.clip();

  openingPath(g);
  const deep = ctx.createLinearGradient(0, CAN.rimY - 26, 0, CAN.rimY + 30);
  deep.addColorStop(0, '#150e07');
  deep.addColorStop(0.55, '#271a0e');
  deep.addColorStop(1, '#3d2a15');
  ctx.fillStyle = deep;
  ctx.fill();

  // Now clipped to the opening itself.
  ctx.clip();

  // Syrup sheen across the cavity.
  ctx.fillStyle = 'rgba(226, 148, 58, 0.26)';
  ctx.beginPath();
  ctx.ellipse(CAN.cx + 6, CAN.rimY + 12, 92, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 186, 96, 0.16)';
  ctx.beginPath();
  ctx.ellipse(CAN.cx - 34, CAN.rimY + 15, 44, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shadow the cavity just under the fold line.
  ctx.save();
  creasePath(g);
  ctx.strokeStyle = 'rgba(8, 5, 2, 0.5)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();

  // Peach halves in syrup, once the opening is wide enough to hold them.
  const pa = clamp01((c - 0.5) / 0.28);
  if (pa > 0) {
    ctx.globalAlpha = pa;
    const peach = (x, y, rx, ry) => {
      ctx.fillStyle = 'rgba(120, 70, 22, 0.5)';
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 3, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8963c';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(246, 192, 120, 0.85)';
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.2, y - ry * 0.3, rx * 0.55, ry * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    peach(735, 260, 17, 8);
    peach(842, 262, 15, 7);
    peach(788, 267, 11, 5.5);
    ctx.globalAlpha = 1;
  }

  ctx.restore(); // opening clip
  ctx.restore(); // inner-lid clip

  // The fold line itself: the bright rolled edge of the lid where it lifts.
  ctx.save();
  creasePath(g);
  ctx.strokeStyle = 'rgba(238, 242, 246, 0.95)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.stroke();
  creasePath(g);
  ctx.strokeStyle = 'rgba(143, 153, 164, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

// The peeled lid: a wide sheet hinged at the fold line, arching up and back over the lid that
// is still flat on the rim. Underside (printed) faces the viewer; a strip of bright tinplate
// shows along the free edge.
function drawSheet(c) {
  if (c <= 0.001) return;
  const f = easeOutCubic(c);
  const g = peelGeom(c);
  const arch = SHEET_ARCH * f;
  const H = FLAP_MAX * f;
  const dx = -10 * f;
  const bCtrl = [g.ctrl[0], g.ctrl[1] - 2 * arch];
  const tA = [g.A[0] + dx, g.A[1] - H];
  const tB = [g.B[0] + dx, g.B[1] - H];
  const tCtrl = [bCtrl[0] + dx, bCtrl[1] - H];
  const mid = [
    (g.A[0] + g.B[0] + 2 * bCtrl[0]) / 4,
    (g.A[1] + g.B[1] + 2 * bCtrl[1]) / 4,
  ];

  const bandPath = () => {
    ctx.beginPath();
    ctx.moveTo(g.A[0], g.A[1]);
    ctx.quadraticCurveTo(bCtrl[0], bCtrl[1], g.B[0], g.B[1]);
    ctx.lineTo(tB[0], tB[1]);
    ctx.quadraticCurveTo(tCtrl[0], tCtrl[1], tA[0], tA[1]);
    ctx.closePath();
  };

  // Cast shadow of the sheet on the lid below it.
  ctx.save();
  ctx.fillStyle = 'rgba(28, 20, 10, 0.2)';
  ctx.beginPath();
  ctx.ellipse(mid[0], mid[1] + 8, Math.min(92, 30 + 60 * f), 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sheet face: the lid's printed underside, shaded toward the free edge.
  bandPath();
  const face = ctx.createLinearGradient(0, mid[1] - H, 0, mid[1] + 10);
  face.addColorStop(0, '#efe5cb');
  face.addColorStop(0.5, '#e2d6b6');
  face.addColorStop(1, '#cbbb96');
  ctx.fillStyle = face;
  ctx.fill();

  // Bright tinplate strip along the free edge — the outer face catching the light.
  ctx.beginPath();
  ctx.moveTo(tA[0], tA[1]);
  ctx.quadraticCurveTo(tCtrl[0], tCtrl[1], tB[0], tB[1]);
  ctx.lineTo(tB[0], tB[1] + 8.5);
  ctx.quadraticCurveTo(tCtrl[0], tCtrl[1] + 8.5, tA[0], tA[1] + 8.5);
  ctx.closePath();
  const metal = ctx.createLinearGradient(0, mid[1] - H, 0, mid[1] - H + 12);
  metal.addColorStop(0, '#f7fafc');
  metal.addColorStop(0.55, '#e3e8ed');
  metal.addColorStop(1, '#bcc4cd');
  ctx.fillStyle = metal;
  ctx.fill();

  // Printed underside mark, clipped to the sheet.
  ctx.save();
  bandPath();
  ctx.clip();
  const pa = clamp01((c - 0.22) / 0.3) * 0.9;
  ctx.globalAlpha = pa;
  ctx.strokeStyle = '#a03327';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mid[0] - 48, mid[1] - 16, 7.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mid[0] - 48, mid[1] - 16, 3.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.translate(mid[0] + 22, mid[1] - 12);
  ctx.rotate(-0.09);
  ctx.fillStyle = '#a03327';
  ctx.font = '700 11px "Lora Var", serif';
  ctx.textAlign = 'center';
  ctx.fillText('EST 1926', 0, 0);
  ctx.restore();

  // Edges.
  bandPath();
  ctx.strokeStyle = '#6b7480';
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tA[0], tA[1]);
  ctx.quadraticCurveTo(tCtrl[0], tCtrl[1], tB[0], tB[1]);
  ctx.strokeStyle = 'rgba(86, 95, 106, 0.75)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

// The cut seam along the rim, from behind the start of the cut to the blade.
function drawSlit(g) {
  ctx.beginPath();
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const deg = g.trailDeg + (g.headDeg - g.trailDeg) * (i / steps);
    const [x, y] = rimPoint(deg);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#26211b';
  ctx.lineWidth = 4.5;
  ctx.stroke();
}

function drawHead(c, clampPress, crankAngle) {
  const headDeg = 170 - CUT_SPAN * c;
  const [hx, hy] = rimPoint(headDeg);
  const rad = (headDeg * Math.PI) / 180;
  ctx.save();
  ctx.translate(hx, hy - clampPress);
  ctx.rotate(rad + Math.PI / 2); // local -y points radially outward from the can

  // Clamp thumbscrew above the housing.
  ctx.beginPath();
  ctx.moveTo(-3, -46);
  ctx.lineTo(3, -46);
  ctx.lineTo(3, -34);
  ctx.lineTo(-3, -34);
  ctx.closePath();
  ctx.fillStyle = '#6f7a86';
  ctx.fill();
  ctx.save();
  ctx.translate(0, -50);
  ctx.rotate(clampPress * 2.2);
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#4d5661';
  ctx.fill();
  ctx.strokeStyle = '#2f3740';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-5, 0);
  ctx.lineTo(5, 0);
  ctx.stroke();
  ctx.restore();

  // Housing.
  ctx.beginPath();
  ctx.roundRect(-24, -38, 48, 34, 6);
  const steel = ctx.createLinearGradient(0, -38, 0, -4);
  steel.addColorStop(0, '#e8ebef');
  steel.addColorStop(0.5, '#aeb6c0');
  steel.addColorStop(1, '#78828e');
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.strokeStyle = '#5c6570';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#4d5661';
  ctx.beginPath();
  ctx.arc(-14, -24, 2.6, 0, Math.PI * 2);
  ctx.arc(14, -24, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Cutter wheel biting the rim.
  ctx.beginPath();
  ctx.arc(0, 4, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#39414b';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 4, 13, -2.4, -0.6);
  ctx.strokeStyle = '#c9ced6';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 4, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#c9ced6';
  ctx.fill();

  // Crank axle on the housing's back face: a short dark handle with a knob.
  ctx.save();
  ctx.translate(-32, -20);
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#5c6570';
  ctx.fill();
  ctx.rotate(crankAngle);
  ctx.strokeStyle = '#2b323a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(26, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(26, 0, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#171c22';
  ctx.fill();
  ctx.strokeStyle = '#0d1014';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(24, -2, 3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function render(now) {
  const elapsed = startAt === null ? -1 : (now - startAt) / 1000;
  const active = elapsed >= 0;
  const clampPress = active ? Math.max(0, Math.sin(Math.min(1, elapsed / CLAMP_END) * Math.PI)) * 5 : 0;
  const c = active ? clamp01((elapsed - CLAMP_END) / (PEEL_END - CLAMP_END)) : 0;
  const crankAngle =
    -Math.PI / 2 + (active ? clamp01((elapsed - CLAMP_END) / (PEEL_END - CLAMP_END)) : 0) * CRANK_TURNS * Math.PI * 2;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (staticLayer) ctx.drawImage(staticLayer, 0, 0);
  ctx.setTransform(view.scale * DPR, 0, 0, view.scale * DPR, view.ox, view.oy);

  drawOpening(c);
  drawSheet(c);
  if (c > 0.001) drawSlit(peelGeom(c));
  drawHead(c, clampPress, crankAngle);

  // Readouts agree with the drawing.
  const turns = c * CRANK_TURNS;
  roCrank.textContent = `${turns.toFixed(1)} TURNS`;
  roPeel.textContent = `${Math.round(c * 100)}%`;
  roLid.textContent = c >= 1 ? 'HELD OPEN' : c > 0 ? 'PEELING' : active ? 'CLAMPED' : 'SEALED';
  if (active) hint.classList.add('gone');
  else hint.classList.remove('gone');
}

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  view.scale = Math.max(w / DESIGN_W, h / DESIGN_H);
  view.ox = (w - DESIGN_W * view.scale) / 2;
  view.oy = (h - DESIGN_H * view.scale) / 2;
  buildStatic();
}

stage.addEventListener('click', () => {
  if (startAt === null) startAt = performance.now();
});

new ResizeObserver(layout).observe(stage);

async function start() {
  try {
    await Promise.all([
      document.fonts.load('700 44px "Mona Sans Var"'),
      document.fonts.load('600 30px "Lora Var"'),
      document.fonts.ready,
    ]);
  } catch (err) {
    /* fall back to default serif rendering */
  }
  try {
    const noise = new Image();
    noise.src = '/assets/noise.png';
    await noise.decode();
    damaskNoise = ctx.createPattern(noise, 'repeat');
  } catch (err) {
    damaskNoise = null;
  }
  layout();
  render(performance.now());
  requestAnimationFrame(function frame(now) {
    render(now);
    requestAnimationFrame(frame);
  });
}

start();
