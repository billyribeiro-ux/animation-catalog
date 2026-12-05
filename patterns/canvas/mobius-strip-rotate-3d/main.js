/**
 * Mobius strip, rotating in a 2D canvas projection.
 *
 * The strip is the parametric surface x = (R + v cos(u/2)) cos u, y = v sin(u/2),
 * z = (R + v cos(u/2)) sin u. Every frame the grid of quads is rotated by a slowly increasing
 * yaw (the camera orbit) plus a fixed tilt, projected with perspective, depth-sorted far to
 * near, and filled with Lambert shading from a numeric normal per quad. A bright current
 * flows along u forever — on a Mobius strip that single band visits both "sides" — so the
 * one-sided surface reads at a glance.
 */

// --- Tunables ---------------------------------------------------------------------------------
const U_SEG = 72;        // quads around the strip
const V_SEG = 10;        // quads across the strip
const RADIUS = 140;      // ring radius in px at design height 720
const HALF_W = 52;       // half strip width in px at design height 720
const YAW = 0.3;         // rad/s — camera orbit speed
const TILT = 0.45;       // fixed downward tilt of the camera
const STRIPE_SPEED = 1.5; // rad/s the bright current flows along the strip
const PROJ = 1.15;       // focal length as a fraction of the smaller viewport edge
const EYE = 3.2;         // eye distance as a multiple of the ring radius
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const Q = U_SEG * V_SEG;

// Precomputed colour table: 16 Lambert levels x 8 current strengths, steel shading tinted
// toward cyan by the flowing current. Built once; the frame loop only looks strings up.
const STEEL_DARK = [30, 38, 48];
const STEEL_LIT = [168, 189, 210];
const CYAN = [110, 225, 255];
const COLOR = [];
for (let s = 0; s < 16; s++) {
  const row = [];
  for (let b = 0; b < 8; b++) {
    const base = [
      STEEL_DARK[0] + ((STEEL_LIT[0] - STEEL_DARK[0]) * s) / 15,
      STEEL_DARK[1] + ((STEEL_LIT[1] - STEEL_DARK[1]) * s) / 15,
      STEEL_DARK[2] + ((STEEL_LIT[2] - STEEL_DARK[2]) * s) / 15,
    ];
    const mix = (b / 7) * 0.65;
    const r = Math.round(base[0] + (CYAN[0] - base[0]) * mix);
    const g = Math.round(base[1] + (CYAN[1] - base[1]) * mix);
    const bl = Math.round(base[2] + (CYAN[2] - base[2]) * mix);
    row.push('rgb(' + r + ',' + g + ',' + bl + ')');
  }
  COLOR.push(row);
}

// Quad parameter grid, fixed for the life of the page.
const quadU = new Float64Array(Q);
const quadV = new Float64Array(Q);
for (let iu = 0; iu < U_SEG; iu++) {
  for (let iv = 0; iv < V_SEG; iv++) {
    const q = iu * V_SEG + iv;
    quadU[q] = ((iu + 0.5) / U_SEG) * TAU;
    quadV[q] = -1 + ((iv + 0.5) / V_SEG) * 2;
  }
}

// Per-frame scratch, all preallocated.
const sxArr = new Float64Array(Q * 4);
const syArr = new Float64Array(Q * 4);
const depthArr = new Float64Array(Q);
const shadeArr = new Float64Array(Q);
const boostArr = new Float64Array(Q);
const order = new Array(Q);
for (let q = 0; q < Q; q++) order[q] = q;
const depthSort = (a, b) => depthArr[b] - depthArr[a];

const pA = new Float64Array(3);
const pB = new Float64Array(3);
const pC = new Float64Array(3);
const pD = new Float64Array(3);
const tU = new Float64Array(3);
const tV = new Float64Array(3);
const nrm = new Float64Array(3);
const corners = [pA, pB, pC, pD];

let W = 1;
let H = 1;
let unit = 1;
let radius = 140;
let halfW = 52;
let focal = 600;
let eye = 450;
let vignette = null;

function surf(u, v, out) {
  const c = Math.cos(u / 2);
  const s = Math.sin(u / 2);
  const r = radius + v * c;
  out[0] = Math.cos(u) * r;
  out[1] = v * s;
  out[2] = Math.sin(u) * r;
}

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  radius = RADIUS * unit;
  halfW = HALF_W * unit;
  focal = Math.min(W, H) * PROJ;
  eye = radius * EYE;
  vignette = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.15, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  vignette.addColorStop(0, '#161d29');
  vignette.addColorStop(1, '#0b0f16');
}

function render(t) {
  ctx.fillStyle = '#0b0f16';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  const cx = W * 0.58;
  const cy = H * 0.52;
  const yaw = t * YAW + 0.6;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosT = Math.cos(TILT);
  const sinT = Math.sin(TILT);
  const stripePos = (t * STRIPE_SPEED) % TAU;

  // Camera-space transform shared by points and normals.
  const toCam = (p, out) => {
    const xr = p[0] * cosY + p[2] * sinY;
    const zr = -p[0] * sinY + p[2] * cosY;
    out[0] = xr;
    out[1] = p[1] * cosT - zr * sinT;
    out[2] = p[1] * sinT + zr * cosT;
  };

  for (let q = 0; q < Q; q++) {
    const u = quadU[q];
    const v = quadV[q] * halfW;
    const du = TAU / U_SEG;
    const dv = (2 * halfW) / V_SEG;

    // Four corners.
    surf(u - du / 2, v - dv / 2, pA);
    surf(u + du / 2, v - dv / 2, pB);
    surf(u + du / 2, v + dv / 2, pC);
    surf(u - du / 2, v + dv / 2, pD);
    toCam(pA, pA);
    toCam(pB, pB);
    toCam(pC, pC);
    toCam(pD, pD);

    // Project the corners while they are still intact.
    let zsum = 0;
    for (let k = 0; k < 4; k++) {
      const p = corners[k];
      const zc = eye + p[2];
      const kx = focal / zc;
      sxArr[q * 4 + k] = cx + p[0] * kx;
      syArr[q * 4 + k] = cy + p[1] * kx;
      zsum += zc;
    }
    depthArr[q] = zsum / 4;

    // Numeric normal from the surface partials (reuses the point vectors).
    surf(u + 0.01, v, pB);
    surf(u - 0.01, v, pC);
    surf(u, v + 0.5, pD);
    surf(u, v - 0.5, pA);
    tU[0] = pB[0] - pC[0];
    tU[1] = pB[1] - pC[1];
    tU[2] = pB[2] - pC[2];
    tV[0] = pD[0] - pA[0];
    tV[1] = pD[1] - pA[1];
    tV[2] = pD[2] - pA[2];
    nrm[0] = tU[1] * tV[2] - tU[2] * tV[1];
    nrm[1] = tU[2] * tV[0] - tU[0] * tV[2];
    nrm[2] = tU[0] * tV[1] - tU[1] * tV[0];
    toCam(nrm, nrm);
    const nl = Math.hypot(nrm[0], nrm[1], nrm[2]) || 1;
    // Light direction in camera space; abs() because the surface has only one side.
    const lam = Math.abs((nrm[0] * -0.45 + nrm[1] * 0.6 + nrm[2] * 0.66) / nl);
    shadeArr[q] = 0.18 + 0.82 * lam;

    // Flowing current: a gaussian bump travelling along u, wrapping at the seam.
    let duS = u - stripePos;
    duS = ((duS + Math.PI) % TAU + TAU) % TAU - Math.PI;
    boostArr[q] = Math.exp(-Math.pow(duS / 0.55, 2));
  }

  // Painter's algorithm: far quads first.
  order.sort(depthSort);

  for (let i = 0; i < Q; i++) {
    const q = order[i];
    const style = COLOR[Math.min(15, Math.round(shadeArr[q] * 15))][Math.min(7, Math.round(boostArr[q] * 7))];
    ctx.fillStyle = style;
    ctx.strokeStyle = style;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sxArr[q * 4], syArr[q * 4]);
    ctx.lineTo(sxArr[q * 4 + 1], syArr[q * 4 + 1]);
    ctx.lineTo(sxArr[q * 4 + 2], syArr[q * 4 + 2]);
    ctx.lineTo(sxArr[q * 4 + 3], syArr[q * 4 + 3]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // The single boundary edge, stroked through both corners of the strip.
  for (let side = 0; side < 2; side++) {
    const v = side === 0 ? -halfW : halfW;
    ctx.strokeStyle = 'rgba(215, 235, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= U_SEG; i++) {
      const u = (i / U_SEG) * TAU;
      surf(u, v, pA);
      toCam(pA, pA);
      const zc = eye + pA[2];
      const k = focal / zc;
      const x = cx + pA[0] * k;
      const y = cy + pA[1] * k;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Readout.
  ctx.font = '500 11px ' + MONO;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(151, 163, 180, 0.75)';
  ctx.fillText('orbit ' + (yaw % TAU).toFixed(2) + ' rad \u00B7 current ' + stripePos.toFixed(2), W - 44, H - 40);
  ctx.textAlign = 'left';
}

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
