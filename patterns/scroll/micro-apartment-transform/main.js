import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const svg = document.getElementById('iso-svg');
const progressFill = document.getElementById('progress-fill');
const specBed = document.getElementById('spec-bed');
const specTable = document.getElementById('spec-table');
const specNook = document.getElementById('spec-nook');
const modeEls = Array.from(document.querySelectorAll('.mode'));

// Studio room dimensions in meters
const W = 4.6; // x axis (back-right wall length)
const D = 3.8; // y axis (back-left window wall length)
const H = 2.55; // z ceiling height

// Axonometric projection
const SCALE = 78;
const OX = 382;
const OY = 248;

function iso(x, y, z = 0) {
  return [
    OX + (x - y) * 0.866 * SCALE,
    OY + (x + y) * 0.46 * SCALE - z * SCALE,
  ];
}

function ptsStr(coords) {
  return coords.map((c) => {
    const [sx, sy] = iso(c[0], c[1], c[2]);
    return `${sx.toFixed(1)},${sy.toFixed(1)}`;
  }).join(' ');
}

function poly(coords, fill, stroke = '#2a241e', sw = 0.85, extra = '') {
  return `<polygon points="${ptsStr(coords)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" ${extra}/>`;
}

// Axis-aligned box helper — emits visible top + left (+x-facing? wait: +y front-left & +x front-right)
function box(x0, x1, y0, y1, z0, z1, colors, stroke = '#2c2620', sw = 0.85, showBottom = false) {
  const { top, front, side } = colors;
  let s = '';
  if (showBottom) {
    s += poly([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], colors.bottom || side, stroke, sw);
  }
  // +x face (facing bottom-right)
  s += poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], side, stroke, sw);
  // +y face (facing bottom-left)
  s += poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], front, stroke, sw);
  // top +z face
  s += poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], top, stroke, sw);
  return s;
}

// Generic transformed 3D box (for hinged doors, folding bed, folding desk flap)
function rotatedBox(x0, x1, ly0, ly1, lz0, lz1, xform, colors, stroke = '#2c2620', sw = 0.85) {
  const p = (x, ly, lz) => xform(x, ly, lz);
  const f = {
    top: [p(x0, ly0, lz1), p(x1, ly0, lz1), p(x1, ly1, lz1), p(x0, ly1, lz1)],
    front: [p(x0, ly1, lz0), p(x1, ly1, lz0), p(x1, ly1, lz1), p(x0, ly1, lz1)],
    sideR: [p(x1, ly0, lz0), p(x1, ly1, lz0), p(x1, ly1, lz1), p(x1, ly0, lz1)],
    sideL: [p(x0, ly0, lz0), p(x0, ly1, lz0), p(x0, ly1, lz1), p(x0, ly0, lz1)],
    under: [p(x0, ly0, lz0), p(x1, ly0, lz0), p(x1, ly1, lz0), p(x0, ly1, lz0)],
  };
  // Simple painter order based on mean depth (x+y) and z
  const faces = [
    { c: f.under, fill: colors.bottom || colors.side, key: 'under' },
    { c: f.sideL, fill: colors.sideL || colors.side, key: 'sideL' },
    { c: f.sideR, fill: colors.side, key: 'sideR' },
    { c: f.front, fill: colors.front, key: 'front' },
    { c: f.top, fill: colors.top, key: 'top' },
  ];
  faces.forEach((face) => {
    let mx = 0, my = 0, mz = 0;
    for (const v of face.c) { mx += v[0]; my += v[1]; mz += v[2]; }
    mx /= 4; my /= 4; mz /= 4;
    // Viewer looks toward (-x, -y, -z) roughly along (1,1,0.75)
    face.depth = (mx + my) * 0.9 + mz * 0.85;
  });
  faces.sort((a, b) => a.depth - b.depth);
  return faces.map((fc) => poly(fc.c, fc.fill, stroke, sw)).join('');
}

function smooth(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

// Color palettes
const OAK = { top: '#e2caa7', front: '#c9a374', side: '#ac8558', bottom: '#b58d5e' };
const OAK_DARK = { top: '#bf986b', front: '#a17a4f', side: '#86633d', bottom: '#8c6943' };
const WALNUT = { top: '#6d5540', front: '#5a4431', side: '#463526' };
const SAGE = { top: '#6b8c7c', front: '#506f60', side: '#3d584b' };
const DUVET = { top: '#f7f3ea', front: '#e4ddd0', side: '#d2c9ba', bottom: '#c49d6e' };
const TERRA = { top: '#d97a58', front: '#c06141', side: '#a34e32', bottom: '#c49d6e' };
const STEEL = { top: '#b2bbc0', front: '#879197', side: '#6b757b' };
const CREAM = { top: '#f9f6ef', front: '#e8e2d5', side: '#d7cfbf' };

function renderRoom(rawP) {
  const p = Math.max(0, Math.min(1, rawP));

  // Sub-timelines tuned so p=0 is pure Bedroom, p=0.5 is dramatic 3/4 mid-fold Hybrid, p=1 is open Living Room!
  const bedFold = smooth((p - 0.06) / 0.88); // 0=flat down, 0.5=~36° 3/4 lift, 1=vertical stowed
  const nookOpen = smooth((p - 0.08) / 0.82); // 0=doors closed, 0.5=ajar + flap angled, 1=wide open desk
  const tableExt = smooth((p - 0.05) / 0.88); // 0=compact 0.52m, 0.5=1.34m, 1=full 2.08m
  const sofaOut = smooth((p - 0.1) / 0.84); // 0=slim window bench, 1=deep living sofa

  let out = '';

  // 0. Soft architectural ground shadow under slab
  out += poly(
    [[0.15, 0.15, -0.22], [W + 0.18, 0.15, -0.22], [W + 0.18, D + 0.18, -0.22], [0.15, D + 0.18, -0.22]],
    'rgba(30,27,23,0.09)', 'none', 0
  );

  // 1. Cutaway floor slab & oak planks
  out += poly([[0, D, -0.18], [W, D, -0.18], [W, D, 0], [0, D, 0]], '#c8bfb0', '#2d2721', 1);
  out += poly([[W, 0, -0.18], [W, D, -0.18], [W, D, 0], [W, 0, 0]], '#b4aa9a', '#2d2721', 1);
  out += poly([[0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]], '#e8decb', '#2d2721', 1);

  // Subtle floorboard lines running along x
  for (let y = 0.38; y < D; y += 0.38) {
    const [ax, ay] = iso(0, y, 0);
    const [bx, by] = iso(W, y, 0);
    out += `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="#c7b9a2" stroke-width="0.65" stroke-opacity="0.72"/>`;
  }

  // Sunlit trapezoid projected from window across floor planks!
  out += poly(
    [[0, 0.58, 0.002], [2.25, 0.92, 0.002], [2.85, 3.32, 0.002], [0, 3.22, 0.002]],
    'rgba(255, 249, 224, 0.55)', 'none', 0
  );

  // Woven sage-cream rug (grows slightly as living room opens)
  const rugX1 = 1.15 + sofaOut * 0.9;
  out += poly(
    [[0.22, 1.05, 0.005], [rugX1, 1.05, 0.005], [rugX1, 3.25, 0.005], [0.22, 3.25, 0.005]],
    '#ddd6c7', '#b5aa98', 0.8
  );
  out += poly(
    [[0.30, 1.13, 0.006], [rugX1 - 0.08, 1.13, 0.006], [rugX1 - 0.08, 3.17, 0.006], [0.30, 3.17, 0.006]],
    '#e7e0d2', 'rgba(80,111,96,0.32)', 0.7, 'stroke-dasharray="4 3"'
  );

  // 2. Cutaway Back-Left Window Wall (x = 0) & Back-Right Joinery Wall (y = 0)
  // Thickness 0.14m on exterior behind x<0 and y<0
  out += poly([[0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H]], '#ebe5d9', '#2b251f', 1);
  out += poly([[-0.14, D, 0], [0, D, 0], [0, D, H], [-0.14, D, H]], '#d4cbbd', '#2b251f', 1);
  out += poly([[-0.14, 0, H], [0, 0, H], [0, D, H], [-0.14, D, H]], '#f7f3eb', '#2b251f', 0.9);

  // Back-Right wall (y = 0)
  out += poly([[0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]], '#f4efe5', '#2b251f', 1);
  out += poly([[W, -0.14, 0], [W, 0, 0], [W, 0, H], [W, -0.14, H]], '#cfc6b7', '#2b251f', 1);
  out += poly([[-0.14, -0.14, H], [W, -0.14, H], [W, 0, H], [-0.14, 0, H]], '#faf7f1', '#2b251f', 0.9);

  // Baseboards
  out += poly([[0, 0, 0], [W, 0, 0], [W, 0, 0.12], [0, 0, 0.12]], '#ddd4c5', 'none', 0);
  out += poly([[0, 0, 0], [0, D, 0], [0, D, 0.12], [0, 0, 0.12]], '#d5cbb9', 'none', 0);

  // Tall Mullioned Window on x = 0 wall
  out += `<defs><linearGradient id="sky-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#cfe4ee"/><stop offset="100%" stop-color="#f5f8f5"/></linearGradient></defs>`;
  out += poly([[0.005, 0.56, 0.34], [0.005, 3.24, 0.34], [0.005, 3.24, 2.24], [0.005, 0.56, 2.24]], 'url(#sky-g)', '#2c2620', 1.1);
  // Subtle window mullions
  for (const my of [1.45, 2.35]) {
    const [ax, ay] = iso(0.01, my, 0.34);
    const [bx, by] = iso(0.01, my, 2.24);
    out += `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="#3b342c" stroke-width="2.1"/>`;
  }
  const [hx1, hy1] = iso(0.01, 0.56, 1.72);
  const [hx2, hy2] = iso(0.01, 3.24, 1.72);
  out += `<line x1="${hx1.toFixed(1)}" y1="${hy1.toFixed(1)}" x2="${hx2.toFixed(1)}" y2="${hy2.toFixed(1)}" stroke="#3b342c" stroke-width="1.6"/>`;
  // Oak window sill
  out += box(0, 0.12, 0.48, 3.32, 0.30, 0.36, OAK, '#2c2620', 0.75);

  // Soft sheer linen curtain on back side of window
  out += poly([[0.05, 0.44, 0.08], [0.09, 0.78, 0.08], [0.07, 0.74, 2.28], [0.04, 0.42, 2.28]], 'rgba(252,249,242,0.78)', 'rgba(90,80,68,0.28)', 0.7);

  // 3. Minimalist framed print on small wall pier between bed & wardrobe (x=2.66..3.00)
  out += poly([[2.72, 0.01, 1.15], [2.98, 0.01, 1.15], [2.98, 0.01, 1.62], [2.72, 0.01, 1.62]], '#f9f6f0', '#2d2721', 0.8);
  out += poly([[2.77, 0.015, 1.24], [2.93, 0.015, 1.24], [2.93, 0.015, 1.52], [2.77, 0.015, 1.52]], '#d97a58', 'none', 0);

  // 4. Murphy Bed Cabinet (x=0.92..2.62, y=0..0.40, z=0..2.26)
  const bx0 = 0.92, bx1 = 2.62, byD = 0.40, bzH = 2.26;
  // Back interior dark walnut recess
  out += poly([[bx0, 0.02, 0.04], [bx1, 0.02, 0.04], [bx1, 0.02, bzH - 0.04], [bx0, 0.02, bzH - 0.04]], '#5a4431', '#2c2620', 0.7);
  // Subtle interior reading shelf & warm glow strip
  out += box(bx0 + 0.08, bx1 - 0.08, 0.04, 0.24, 1.48, 1.53, OAK_DARK, '#2c2620', 0.65);
  out += poly([[bx0 + 0.25, 0.06, 1.66], [bx1 - 0.25, 0.06, 1.66], [bx1 - 0.25, 0.06, 1.72], [bx0 + 0.25, 0.06, 1.72]], '#fff1c9', 'none', 0);
  // Cabinet side cheeks & top cornice
  out += box(bx0 - 0.05, bx0 + 0.04, 0, byD, 0, bzH, OAK, '#2c2620', 0.85);
  out += box(bx1 - 0.04, bx1 + 0.05, 0, byD, 0, bzH, OAK, '#2c2620', 0.85);
  out += box(bx0 - 0.05, bx1 + 0.05, 0, byD, bzH - 0.06, bzH + 0.02, OAK, '#2c2620', 0.85);
  // Base plinth
  out += box(bx0, bx1, 0, byD, 0, 0.30, OAK_DARK, '#2c2620', 0.8);

  // Brass hydraulic piston struts on both sides (clearly visible when half-folded!)
  const pivotY = 0.38;
  const pivotZ = 0.34;
  const theta = bedFold * (Math.PI / 2); // 0=flat down (+y), PI/2=vertical up (+z)
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const bedLen = 1.88;
  const xformBed = (x, ly, lz) => [
    x,
    pivotY + ly * cosT - lz * sinT,
    pivotZ + ly * sinT + lz * cosT,
  ];

  // Draw lift struts while bed is lifted/tilting
  if (bedFold > 0.05 && bedFold < 0.96) {
    for (const sx of [bx0 + 0.09, bx1 - 0.09]) {
      const [a1, a2] = iso(sx, 0.22, 0.62);
      const [b1, b2] = iso(...xformBed(sx, 0.72, 0.04));
      out += `<line x1="${a1.toFixed(1)}" y1="${a2.toFixed(1)}" x2="${b1.toFixed(1)}" y2="${b2.toFixed(1)}" stroke="#c29b4d" stroke-width="3" stroke-linecap="round"/>`;
    }
  }

  // Fold-down legs at foot of bed (tuck neatly against underside as bed folds!)
  const legDrop = Math.max(0, 1 - bedFold * 1.4);
  if (legDrop > 0.08) {
    for (const lx of [bx0 + 0.14, bx1 - 0.14]) {
      const [t1, t2] = iso(...xformBed(lx, bedLen - 0.12, 0));
      const [b1, b2] = iso(...xformBed(lx, bedLen - 0.12, -0.34 * legDrop));
      out += `<line x1="${t1.toFixed(1)}" y1="${t2.toFixed(1)}" x2="${b1.toFixed(1)}" y2="${b2.toFixed(1)}" stroke="#5c4734" stroke-width="3.2" stroke-linecap="round"/>`;
    }
  }

  // Bed platform box (underside becomes fluted cabinet door when stowed vertical!)
  out += rotatedBox(bx0 + 0.05, bx1 - 0.05, 0, bedLen, -0.06, 0.04, xformBed, {
    top: '#c7a477', front: '#a78052', side: '#946f45', bottom: '#d8bc93',
  }, '#2c2620', 0.85);

  // Fluted vertical grooves on the underside panel (visible when folding up!)
  if (bedFold > 0.22) {
    for (let gx = bx0 + 0.28; gx < bx1 - 0.15; gx += 0.24) {
      const [a1, a2] = iso(...xformBed(gx, 0.12, -0.062));
      const [b1, b2] = iso(...xformBed(gx, bedLen - 0.12, -0.062));
      out += `<line x1="${a1.toFixed(1)}" y1="${a2.toFixed(1)}" x2="${b1.toFixed(1)}" y2="${b2.toFixed(1)}" stroke="#7a5c3c" stroke-width="0.9" stroke-opacity="${(bedFold * 0.65).toFixed(2)}"/>`;
    }
    // Pull handle bar near top/foot of panel
    const [h1, h2] = iso(...xformBed(bx0 + 0.62, bedLen - 0.22, -0.068));
    const [h3, h4] = iso(...xformBed(bx1 - 0.62, bedLen - 0.22, -0.068));
    out += `<line x1="${h1.toFixed(1)}" y1="${h2.toFixed(1)}" x2="${h3.toFixed(1)}" y2="${h4.toFixed(1)}" stroke="#3b3127" stroke-width="3.2" stroke-linecap="round"/>`;
  }

  // Mattress, pillows, duvet, terracotta throw (only draw front layers while not completely shut flat)
  if (bedFold < 0.92) {
    out += rotatedBox(bx0 + 0.08, bx1 - 0.08, 0.04, bedLen - 0.04, 0.04, 0.22, xformBed, CREAM, '#2e2721', 0.78);
    // Pillows near headboard
    out += rotatedBox(bx0 + 0.16, bx0 + 0.78, 0.12, 0.46, 0.22, 0.34, xformBed, DUVET, '#473e34', 0.72);
    out += rotatedBox(bx0 + 0.92, bx1 - 0.16, 0.12, 0.46, 0.22, 0.34, xformBed, DUVET, '#473e34', 0.72);
    // Crisp cotton duvet
    out += rotatedBox(bx0 + 0.07, bx1 - 0.07, 0.48, bedLen - 0.02, 0.21, 0.28, xformBed, DUVET, '#3e362d', 0.72);
    // Warm terracotta folded throw across foot
    out += rotatedBox(bx0 + 0.06, bx1 - 0.06, 1.32, bedLen + 0.01, 0.22, 0.30, xformBed, TERRA, '#4d2b1f', 0.75);
  }

  // 5. Wardrobe / Hinged Desk Nook (x=3.04..4.44, y=0..0.56, z=0..2.26)
  const wx0 = 3.04, wx1 = 4.44, wyD = 0.54, wzH = 2.26;
  // Bright glowing desk nook interior back panel
  out += poly([[wx0, 0.04, 0.04], [wx1, 0.04, 0.04], [wx1, 0.04, wzH - 0.04], [wx0, 0.04, wzH - 0.04]], '#efe6d5', '#2c2620', 0.7);
  // Warm upper lighting bar & shelf inside nook
  out += poly([[wx0 + 0.12, 0.12, 1.98], [wx1 - 0.12, 0.12, 1.98], [wx1 - 0.12, 0.12, 2.06], [wx0 + 0.12, 0.12, 2.06]], '#fff3cf', 'none', 0);
  out += box(wx0 + 0.06, wx1 - 0.06, 0.04, 0.34, 1.48, 1.54, OAK, '#2c2620', 0.7);
  // Tiny books on nook shelf
  out += box(wx0 + 0.16, wx0 + 0.26, 0.09, 0.27, 1.54, 1.79, SAGE, '#2c2620', 0.6);
  out += box(wx0 + 0.28, wx0 + 0.38, 0.09, 0.27, 1.54, 1.84, TERRA, '#2c2620', 0.6);
  out += box(wx0 + 0.40, wx0 + 0.49, 0.09, 0.27, 1.54, 1.76, CREAM, '#2c2620', 0.6);
  // Fixed lower cabinet shelf
  out += box(wx0 + 0.05, wx1 - 0.05, 0.04, wyD - 0.04, 0.70, 0.76, OAK, '#2c2620', 0.75);
  // Laptop resting inside nook (screen glows on open!)
  out += box(wx0 + 0.48, wx0 + 0.94, 0.18, 0.46, 0.76, 0.79, STEEL, '#2c2620', 0.6);
  out += poly([[wx0 + 0.50, 0.18, 0.79], [wx0 + 0.92, 0.18, 0.79], [wx0 + 0.92, 0.16, 1.07], [wx0 + 0.50, 0.16, 1.07]], '#33424a', '#1d2428', 0.8);
  if (nookOpen > 0.2) {
    out += poly([[wx0 + 0.53, 0.185, 0.82], [wx0 + 0.89, 0.185, 0.82], [wx0 + 0.89, 0.168, 1.04], [wx0 + 0.53, 0.168, 1.04]], `rgba(210, 232, 240, ${(nookOpen * 0.9).toFixed(2)})`, 'none', 0);
  }

  // Wardrobe side cheeks & top cap
  out += box(wx0 - 0.04, wx0 + 0.04, 0, wyD, 0, wzH, OAK, '#2c2620', 0.85);
  out += box(wx1 - 0.04, wx1 + 0.04, 0, wyD, 0, wzH, OAK, '#2c2620', 0.85);
  out += box(wx0 - 0.04, wx1 + 0.04, 0, wyD, wzH - 0.05, wzH + 0.02, OAK, '#2c2620', 0.85);

  // Fold-down oak desk extension flap pivoting at (y = wyD-0.02, z = 0.74)
  const flapAngle = (1 - nookOpen) * (Math.PI / 2); // 0=flat open desk, PI/2=folded vertically up
  const fCos = Math.cos(flapAngle);
  const fSin = Math.sin(flapAngle);
  const xformFlap = (x, ly, lz) => [x, (wyD - 0.02) + ly * fCos - lz * fSin, 0.74 + ly * fSin + lz * fCos];
  out += rotatedBox(wx0 + 0.06, wx1 - 0.06, 0, 0.50, -0.02, 0.025, xformFlap, OAK, '#2c2620', 0.75);

  // Two hinged wardrobe doors swinging wide open clear of the desk nook!
  const doorW = (wx1 - wx0) / 2 - 0.02;
  const leftAng = nookOpen * (Math.PI * 0.72); // swings clear left across pier
  const rightAng = nookOpen * (Math.PI * 0.88); // swings wide right toward cutaway edge

  const xformDoorL = (lx, ly, lz) => [
    wx0 + lx * Math.cos(leftAng) - ly * Math.sin(leftAng),
    wyD + lx * Math.sin(leftAng) + ly * Math.cos(leftAng),
    lz,
  ];
  const xformDoorR = (lx, ly, lz) => [
    wx1 - (doorW - lx) * Math.cos(rightAng) + ly * Math.sin(rightAng),
    wyD + (doorW - lx) * Math.sin(rightAng) + ly * Math.cos(rightAng),
    lz,
  ];

  // Draw open desk stool emerging smoothly under desk nook
  const stoolY = 0.42 + nookOpen * 0.74;
  if (nookOpen > 0.15) {
    out += box(3.56, 3.92, stoolY, stoolY + 0.34, 0, 0.44, OAK_DARK, '#2c2620', 0.72);
    out += box(3.55, 3.93, stoolY - 0.01, stoolY + 0.35, 0.44, 0.49, SAGE, '#2c2620', 0.72);
  }

  out += rotatedBox(0, doorW, 0, 0.04, 0.06, wzH - 0.06, xformDoorL, {
    top: '#dfcaa8', front: '#cca678', side: '#a68053',
  }, '#2c2620', 0.85);
  out += rotatedBox(0, doorW, 0, 0.04, 0.06, wzH - 0.06, xformDoorR, {
    top: '#dfcaa8', front: '#c29b6c', side: '#9b764b',
  }, '#2c2620', 0.85);

  // 6. Window Sofa (expands from slim under-window bench -> full living sofa at the sunlit window!)
  const sofaDepth = 0.48 + sofaOut * 0.54; // 0.48m -> 1.02m
  const backH = 0.38 + sofaOut * 0.40; // rises up as backrest!
  // Oak plinth base
  out += box(0.10, 0.10 + sofaDepth, 1.24, 3.04, 0, 0.14, OAK_DARK, '#2c2620', 0.75);
  // Plush sage seat cushions
  out += box(0.10, 0.12 + sofaDepth, 1.24, 2.13, 0.14, 0.38, SAGE, '#25332c', 0.78);
  out += box(0.10, 0.12 + sofaDepth, 2.15, 3.04, 0.14, 0.38, SAGE, '#25332c', 0.78);
  // Backrest against window wall (grows smoothly!)
  out += box(0.10, 0.28, 1.24, 3.04, 0.38, backH, SAGE, '#25332c', 0.78);
  // Armrests appear as sofa expands
  if (sofaOut > 0.18) {
    const ah = 0.38 + sofaOut * 0.22;
    out += box(0.10, 0.12 + sofaDepth, 1.18, 1.32, 0.14, ah, SAGE, '#25332c', 0.72);
    out += box(0.10, 0.12 + sofaDepth, 2.96, 3.10, 0.14, ah, SAGE, '#25332c', 0.72);
  }
  // Terracotta accent cushion & coffee table arrive with living room!
  if (sofaOut > 0.28) {
    const cH = 0.38 + sofaOut * 0.24;
    out += box(0.28, 0.44, 1.38, 1.72, 0.38, cH, TERRA, '#4d2b1f', 0.7);
    // Low oak & brass coffee table floating in front of window sofa
    const tx = 1.12 + sofaOut * 0.36;
    out += box(tx, tx + 0.56, 1.72, 2.48, 0.26, 0.31, OAK, '#2c2620', 0.75);
    out += box(tx + 0.06, tx + 0.12, 1.78, 1.84, 0, 0.26, WALNUT, '#2c2620', 0.6);
    out += box(tx + 0.06, tx + 0.12, 2.36, 2.42, 0, 0.26, WALNUT, '#2c2620', 0.6);
    out += box(tx + 0.44, tx + 0.50, 1.78, 1.84, 0, 0.26, WALNUT, '#2c2620', 0.6);
    out += box(tx + 0.44, tx + 0.50, 2.36, 2.42, 0, 0.26, WALNUT, '#2c2620', 0.6);
    // Tiny ceramic mug on coffee table
    out += box(tx + 0.22, tx + 0.32, 2.04, 2.14, 0.31, 0.40, CREAM, '#2c2620', 0.6);
  }

  // 7. Telescoping Dining / Work Table (right-front zone, slides left from x=4.46!)
  const tblX1 = 4.46;
  const tblLen = 0.52 + tableExt * 1.56; // 0.52m -> 2.08m
  const tblX0 = tblX1 - tblLen;
  const tblY0 = 2.66;
  const tblY1 = 3.44;
  // Visible brushed-steel telescoping rails beneath extending leaf
  if (tableExt > 0.04) {
    out += box(tblX0 + 0.14, tblX1 - 0.10, tblY0 + 0.14, tblY0 + 0.22, 0.66, 0.71, STEEL, '#2c2620', 0.65);
    out += box(tblX0 + 0.14, tblX1 - 0.10, tblY1 - 0.22, tblY1 - 0.14, 0.66, 0.71, STEEL, '#2c2620', 0.65);
  }
  // Anchor legs right + sliding legs left
  for (const lx of [tblX0 + 0.06, tblX1 - 0.12]) {
    out += box(lx, lx + 0.06, tblY0 + 0.06, tblY0 + 0.12, 0, 0.71, WALNUT, '#2c2620', 0.65);
    out += box(lx, lx + 0.06, tblY1 - 0.12, tblY1 - 0.06, 0, 0.71, WALNUT, '#2c2620', 0.65);
  }
  // Oak tabletop main slab + inset expansion seam
  out += box(tblX0, tblX1, tblY0, tblY1, 0.71, 0.76, OAK, '#2c2620', 0.85);
  if (tableExt > 0.18) {
    const [s1, s2] = iso(tblX1 - 0.52, tblY0, 0.762);
    const [s3, s4] = iso(tblX1 - 0.52, tblY1, 0.762);
    out += `<line x1="${s1.toFixed(1)}" y1="${s2.toFixed(1)}" x2="${s3.toFixed(1)}" y2="${s4.toFixed(1)}" stroke="#7a5d3d" stroke-width="1"/>`;
  }
  // Small ceramic vase on tabletop anchor
  out += box(tblX1 - 0.30, tblX1 - 0.18, tblY0 + 0.30, tblY0 + 0.42, 0.76, 0.96, CREAM, '#2c2620', 0.65);
  out += box(tblX1 - 0.27, tblX1 - 0.21, tblY0 + 0.33, tblY0 + 0.39, 0.96, 1.09, SAGE, '#2c2620', 0.55);

  // Dining chair pops in smoothly along outer edge when table extends past half
  if (tableExt > 0.42) {
    const chVis = Math.min(1, (tableExt - 0.42) / 0.4);
    const cy = tblY1 + 0.12 + (1 - chVis) * 0.18;
    out += box(tblX0 + 0.24, tblX0 + 0.66, cy, cy + 0.38, 0, 0.42, OAK_DARK, '#2c2620', 0.72);
    out += box(tblX0 + 0.24, tblX0 + 0.66, cy + 0.32, cy + 0.38, 0.42, 0.78, OAK, '#2c2620', 0.72);
  }

  // 8. Crisp architectural leader labels tucked neatly OUTSIDE the room perimeter
  const [lbX, lbY] = iso(1.75, 0, 2.55);
  out += `<line x1="${lbX.toFixed(1)}" y1="${(lbY - 4).toFixed(1)}" x2="${lbX.toFixed(1)}" y2="${(lbY - 26).toFixed(1)}" stroke="#1e1b17" stroke-opacity="0.45" stroke-width="0.9"/>`;
  out += `<text x="${lbX.toFixed(1)}" y="${(lbY - 32).toFixed(1)}" text-anchor="middle" font-family="var(--mono)" font-size="9.5" letter-spacing="1.2" fill="#1e1b17" fill-opacity="0.72">MURPHY BED</text>`;

  const [nkX, nkY] = iso(3.75, 0, 2.55);
  out += `<line x1="${nkX.toFixed(1)}" y1="${(nkY - 4).toFixed(1)}" x2="${nkX.toFixed(1)}" y2="${(nkY - 26).toFixed(1)}" stroke="#1e1b17" stroke-opacity="0.45" stroke-width="0.9"/>`;
  out += `<text x="${nkX.toFixed(1)}" y="${(nkY - 32).toFixed(1)}" text-anchor="middle" font-family="var(--mono)" font-size="9.5" letter-spacing="1.2" fill="#1e1b17" fill-opacity="0.72">DESK NOOK</text>`;

  const [sfX, sfY] = iso(0, 2.25, 2.55);
  out += `<line x1="${(sfX - 4).toFixed(1)}" y1="${sfY.toFixed(1)}" x2="${(sfX - 28).toFixed(1)}" y2="${(sfY - 12).toFixed(1)}" stroke="#1e1b17" stroke-opacity="0.45" stroke-width="0.9"/>`;
  out += `<text x="${(sfX - 32).toFixed(1)}" y="${(sfY - 15).toFixed(1)}" text-anchor="end" font-family="var(--mono)" font-size="9.5" letter-spacing="1.2" fill="#1e1b17" fill-opacity="0.72">WINDOW</text>`;

  const [tbX, tbY] = iso(4.15, 3.8, -0.18);
  out += `<line x1="${tbX.toFixed(1)}" y1="${(tbY + 4).toFixed(1)}" x2="${(tbX + 26).toFixed(1)}" y2="${(tbY + 34).toFixed(1)}" stroke="#1e1b17" stroke-opacity="0.45" stroke-width="0.9"/>`;
  out += `<text x="${(tbX + 34).toFixed(1)}" y="${(tbY + 38).toFixed(1)}" font-family="var(--mono)" font-size="9.5" letter-spacing="1.2" fill="#1e1b17" fill-opacity="0.72">TABLE · ${tblLen.toFixed(2)} M</text>`;

  svg.innerHTML = out;

  // Update left column live specs & active mode
  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;
  const deg = Math.round(bedFold * 90);
  specBed.textContent = deg < 5 ? '0° flat' : deg > 85 ? '90° stowed' : `${deg}° fold`;
  specTable.textContent = `${tblLen.toFixed(2)} m`;
  specNook.textContent = nookOpen < 0.12 ? 'Shut' : nookOpen > 0.85 ? 'Open' : 'Ajar';

  const modeIdx = p < 0.3 ? 0 : p < 0.72 ? 1 : 2;
  modeEls.forEach((el, i) => el.classList.toggle('is-active', i === modeIdx));
}

renderRoom(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  window.addEventListener('scroll', () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    renderRoom(window.scrollY / max);
  }, { passive: true });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => renderRoom(proxy.p),
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
  });
}
