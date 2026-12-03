/**
 * Geometric tessellation morph inspired by Islamic girih strapwork and Escher tilings.
 *
 * A planar lattice of alternating rosettes and bridging polygons continuously rotates while
 * morphing its star contact angle and inner facet radius as pure functions of wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 152; // base lattice spacing in pixels
const MORPH_SPEED = 0.72; // radians per second for symmetry morph cycle
const ROTATION_SPEED = 0.26; // radians per second for counter-rotating rosette rings
const STAR_POINTS = 8; // primary rosette star fold
const LINE_WIDTH = 1.6; // brass strapwork stroke weight
const PALETTE = {
  bg: '#101526',
  tileA: 'rgba(28, 39, 72, 0.78)',
  tileB: 'rgba(186, 102, 78, 0.28)',
  starFill: 'rgba(230, 185, 108, 0.15)',
  coreFill: 'rgba(244, 236, 224, 0.12)',
  gold: '#e6b96c',
  ivory: 'rgba(244, 236, 224, 0.52)',
  seam: 'rgba(16, 21, 38, 0.85)',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleOut = document.querySelector('[data-angle]');
const foldOut = document.querySelector('[data-fold]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawStarPolygon(cx, cy, outerR, innerR, points, rot) {
  ctx.beginPath();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rot + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawRosette(cx, cy, size, morph, rot, parity) {
  const outerR = size * 0.48;
  // Morph star sharpness between deep crystalline star (0.36) and broad octagon (0.76).
  const innerRatio = 0.36 + 0.38 * morph;
  const innerR = outerR * innerRatio;
  const petalR = outerR * (0.72 - 0.16 * morph);
  const sign = parity ? 1 : -1;
  const localRot = rot * sign + (parity ? Math.PI / STAR_POINTS : 0);

  // Outer interlocking octagonal backing tile.
  drawStarPolygon(cx, cy, size * 0.56, size * (0.43 + 0.06 * (1 - morph)), STAR_POINTS, localRot * 0.5);
  ctx.fillStyle = parity ? PALETTE.tileA : PALETTE.tileB;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ivory;
  ctx.lineWidth = LINE_WIDTH * 0.65;
  ctx.stroke();

  // Primary morphing star rosette.
  drawStarPolygon(cx, cy, outerR, innerR, STAR_POINTS, localRot);
  ctx.fillStyle = PALETTE.starFill;
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = LINE_WIDTH;
  ctx.stroke();

  // Counter-rotating inner kite petals (Hankin contact rays).
  const kiteRot = -localRot + Math.PI / STAR_POINTS;
  ctx.beginPath();
  for (let i = 0; i < STAR_POINTS; i++) {
    const a = kiteRot + (i * Math.PI * 2) / STAR_POINTS;
    const aL = a - Math.PI / STAR_POINTS;
    const aR = a + Math.PI / STAR_POINTS;
    const tipX = cx + Math.cos(a) * petalR;
    const tipY = cy + Math.sin(a) * petalR;
    const midR = innerR * (0.58 + 0.25 * morph);
    const lx = cx + Math.cos(aL) * midR;
    const ly = cy + Math.sin(aL) * midR;
    const rx = cx + Math.cos(aR) * midR;
    const ry = cy + Math.sin(aR) * midR;
    ctx.moveTo(lx, ly);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rx, ry);
  }
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = LINE_WIDTH * 0.85;
  ctx.stroke();

  // Inner jewel core.
  drawStarPolygon(cx, cy, innerR * 0.54, innerR * (0.28 + 0.2 * (1 - morph)), STAR_POINTS, -localRot * 1.5);
  ctx.fillStyle = PALETTE.coreFill;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ivory;
  ctx.lineWidth = LINE_WIDTH * 0.7;
  ctx.stroke();
}

function render(now) {
  const morph = 0.5 + 0.5 * Math.sin(now * MORPH_SPEED);
  const rot = now * ROTATION_SPEED;
  const globalTilt = Math.sin(now * 0.22) * 0.14;
  const contactDeg = 45 + morph * 37.5;

  angleOut.textContent = `θ ${contactDeg.toFixed(1)}°`;
  foldOut.textContent = morph > 0.55 ? 'p4m · OCTAGON' : 'p4m · 8-STAR';

  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width * 0.56, height * 0.5);
  ctx.rotate(globalTilt);

  const span = Math.hypot(width, height) * 0.65;
  const step = CELL_SIZE;
  const cols = Math.ceil(span / step) + 1;
  const rows = Math.ceil(span / step) + 1;

  // Draw primary grid rosettes.
  for (let row = -rows; row <= rows; row++) {
    for (let col = -cols; col <= cols; col++) {
      const cx = col * step;
      const cy = row * step;
      const wave = 0.5 + 0.5 * Math.sin(now * MORPH_SPEED + (col + row) * 0.35);
      const localMorph = morph * 0.7 + wave * 0.3;
      drawRosette(cx, cy, step, localMorph, rot, (col + row) & 1);
    }
  }

  // Draw interstitial four-point bridging crosses at cell corners.
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = LINE_WIDTH * 0.9;
  for (let row = -rows; row < rows; row++) {
    for (let col = -cols; col < cols; col++) {
      const bx = (col + 0.5) * step;
      const by = (row + 0.5) * step;
      const rOuter = step * (0.24 + 0.08 * (1 - morph));
      const rInner = step * (0.09 + 0.07 * morph);
      drawStarPolygon(bx, by, rOuter, rInner, 4, rot * 0.75 + Math.PI / 4);
      ctx.fillStyle = PALETTE.seam;
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
