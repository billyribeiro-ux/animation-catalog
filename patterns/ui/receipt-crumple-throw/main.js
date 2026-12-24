import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('sceneCanvas');
const ctx = canvas.getContext('2d');
const stageCopy = document.getElementById('stageCopy');
const phaseVal = document.getElementById('phaseVal');
const steps = [...document.querySelectorAll('.step')];

// Build high-res offscreen thermal receipt texture once
const TEX_W = 420;
const TEX_H = 620;
const texCanvas = document.createElement('canvas');
texCanvas.width = TEX_W;
texCanvas.height = TEX_H;

function buildReceiptTexture() {
  const c = texCanvas.getContext('2d');
  c.clearRect(0, 0, TEX_W, TEX_H);

  // Cream thermal paper silhouette with serrated tear top/bottom
  c.save();
  c.beginPath();
  const teeth = 18;
  const toothW = TEX_W / teeth;
  c.moveTo(0, 12);
  for (let i = 0; i < teeth; i++) {
    c.lineTo(i * toothW + toothW * 0.5, 2);
    c.lineTo((i + 1) * toothW, 12);
  }
  c.lineTo(TEX_W, TEX_H - 12);
  for (let i = teeth - 1; i >= 0; i--) {
    c.lineTo(i * toothW + toothW * 0.5, TEX_H - 2);
    c.lineTo(i * toothW, TEX_H - 12);
  }
  c.closePath();
  c.clip();

  const paperGrad = c.createLinearGradient(0, 0, TEX_W, TEX_H);
  paperGrad.addColorStop(0, '#f7f3ea');
  paperGrad.addColorStop(0.55, '#eee8db');
  paperGrad.addColorStop(1, '#e4ddd0');
  c.fillStyle = paperGrad;
  c.fillRect(0, 0, TEX_W, TEX_H);

  // Subtle thermal grain lines
  c.fillStyle = 'rgba(110, 102, 88, 0.04)';
  for (let y = 0; y < TEX_H; y += 6) {
    if ((y * 7) % 13 < 4) c.fillRect(0, y, TEX_W, 1.5);
  }

  // Ink typography
  c.fillStyle = '#1b1d20';
  c.textAlign = 'center';
  c.font = '800 24px "Mona Sans Var", "Inter Var", sans-serif';
  c.fillText('KOPPLER SUPPLY CO.', TEX_W / 2, 62);

  c.font = '600 13px "Inter Var", monospace';
  c.fillStyle = '#4c4b47';
  c.fillText('418 MERCER AVE · TERMINAL 04', TEX_W / 2, 86);
  c.fillText('2026-12-24   14:08:31   SEQ #0418', TEX_W / 2, 108);

  function dash(y) {
    c.strokeStyle = 'rgba(28, 30, 34, 0.42)';
    c.lineWidth = 1.5;
    c.setLineDash([6, 5]);
    c.beginPath();
    c.moveTo(28, y);
    c.lineTo(TEX_W - 28, y);
    c.stroke();
    c.setLineDash([]);
  }

  dash(128);

  const items = [
    ['01  ARCHIVAL BOND ROLL', '148.00'],
    ['02  DRAFTING INK BLACK', '64.50'],
    ['03  BRASS SCALE 30CM', '92.00'],
    ['04  MASKING TAPE 24MM', '28.40'],
    ['05  VELLUM SHEETS A2', '54.00'],
  ];

  c.font = '600 15px "Inter Var", monospace';
  c.fillStyle = '#202226';
  let y = 166;
  items.forEach(([name, price]) => {
    c.textAlign = 'left';
    c.fillText(name, 30, y);
    c.textAlign = 'right';
    c.fillText(price, TEX_W - 30, y);
    y += 34;
  });

  dash(340);

  c.font = '600 15px "Inter Var", monospace';
  c.textAlign = 'left';
  c.fillText('SUBTOTAL', 30, 372);
  c.textAlign = 'right';
  c.fillText('$386.90', TEX_W - 30, 372);

  c.textAlign = 'left';
  c.fillText('SALES TAX (8.22%)', 30, 398);
  c.textAlign = 'right';
  c.fillText('$31.80', TEX_W - 30, 398);

  c.fillStyle = '#121316';
  c.font = '800 28px "Mona Sans Var", "Inter Var", sans-serif';
  c.textAlign = 'left';
  c.fillText('TOTAL', 30, 444);
  c.textAlign = 'right';
  c.fillText('$418.70', TEX_W - 30, 444);

  c.font = '600 12px "Inter Var", monospace';
  c.fillStyle = '#55524c';
  c.textAlign = 'center';
  c.fillText('CARD DECLINED · ISSUER CODE 51', TEX_W / 2, 476);

  // Barcode
  let bx = 66;
  c.fillStyle = '#1b1d20';
  for (let i = 0; i < 42; i++) {
    const bw = (i * 5 + 3) % 7 < 3 ? 4 : 2;
    if (i % 3 !== 1 || i % 5 === 0) {
      c.fillRect(bx, 502, bw, 58);
    }
    bx += bw + 3.2;
    if (bx > TEX_W - 68) break;
  }
  c.font = '600 11px "Inter Var", monospace';
  c.fillText('00418-2026-1224-REJ', TEX_W / 2, 580);

  // Bold vermilion REJECTED rubber stamp angled over center-lower region
  c.save();
  c.translate(TEX_W / 2 + 4, 290);
  c.rotate(-0.24);
  c.strokeStyle = '#d93322';
  c.lineWidth = 7;
  c.strokeRect(-142, -40, 284, 80);
  c.lineWidth = 2.5;
  c.strokeRect(-132, -31, 264, 62);
  c.fillStyle = 'rgba(217, 51, 34, 0.92)';
  c.font = '900 44px "Mona Sans Var", "Inter Var", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('REJECTED', 0, 3);
  c.restore();

  c.restore();
}

// Build deterministic crumpled mesh grid
const COLS = 10;
const ROWS = 14;
const verts = [];

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

for (let r = 0; r <= ROWS; r++) {
  for (let c = 0; c <= COLS; c++) {
    const u = c / COLS;
    const v = r / ROWS;
    const nu = u - 0.5;
    const nv = v - 0.5;

    // Flat resting sheet coords
    const fx = nu * 282;
    const fy = nv * 424;
    const fz = Math.sin(nv * Math.PI * 1.4) * 14 + nu * nu * 26;

    // Sharp mid-crumple ridge offsets (creates authentic angular paper folds!)
    const n1 = hash2(c * 1.3, r * 1.7) - 0.5;
    const n2 = hash2(c * 2.9 + 5, r * 2.1 + 3) - 0.5;
    const foldWave = Math.sin(nu * 9.5 + nv * 6.5) * 32 + Math.cos(nv * 10.5 - nu * 4.5) * 28;
    const mx = fx * 0.58 + n1 * 48 + Math.sin(nv * 7.2) * 22;
    const my = fy * 0.54 + n2 * 52 + Math.cos(nu * 6.4) * 20;
    const mz = foldWave + n1 * 64 + Math.abs(nu * nv) * -90;

    // Tightly crushed sphere-wad ball coords
    const theta = Math.atan2(nv * 1.15, nu) + n1 * 0.85;
    const phi = Math.acos(Math.max(-0.98, Math.min(0.98, nv * 1.85)));
    const rad = 45 + n1 * 11 + Math.sin(c * 2.4 + r * 3.1) * 7;
    const bx = rad * Math.sin(phi) * Math.cos(theta);
    const by = rad * Math.cos(phi) + n2 * 7;
    const bz = rad * Math.sin(phi) * Math.sin(theta);

    verts.push({
      u, v,
      tx: u * TEX_W,
      ty: v * TEX_H,
      fx, fy, fz,
      mx, my, mz,
      bx, by, bz,
      x: fx, y: fy, z: fz,
      px: 0, py: 0,
    });
  }
}

const tris = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const i0 = r * (COLS + 1) + c;
    const i1 = i0 + 1;
    const i2 = i0 + (COLS + 1);
    const i3 = i2 + 1;
    tris.push([i0, i1, i3]);
    tris.push([i0, i3, i2]);
  }
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(t) {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
}

// Affine texture mapping helper for a single triangle
function drawTexturedTriangle(p0, p1, p2) {
  const x0 = p0.px, y0 = p0.py;
  const x1 = p1.px, y1 = p1.py;
  const x2 = p2.px, y2 = p2.py;
  const u0 = p0.tx, v0 = p0.ty;
  const u1 = p1.tx, v1 = p1.ty;
  const u2 = p2.tx, v2 = p2.ty;

  const det = u0 * (v1 - v2) - v0 * (u1 - u2) + (u1 * v2 - u2 * v1);
  if (Math.abs(det) < 1e-4) return;

  const a = (x0 * (v1 - v2) - v0 * (x1 - x2) + (x1 * v2 - x2 * v1)) / det;
  const b = (y0 * (v1 - v2) - v0 * (y1 - y2) + (y1 * v2 - y2 * v1)) / det;
  const c = (u0 * (x1 - x2) - x0 * (u1 - u2) + (u1 * x2 - u2 * x1)) / det;
  const d = (u0 * (y1 - y2) - y0 * (u1 - u2) + (u1 * y2 - u2 * y1)) / det;
  const e = (u0 * (v1 * x2 - v2 * x1) - v0 * (u1 * x2 - u2 * x1) + x0 * (u1 * v2 - u2 * v1)) / det;
  const f = (u0 * (v1 * y2 - v2 * y1) - v0 * (u1 * y2 - u2 * y1) + y0 * (u1 * v2 - u2 * v1)) / det;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(texCanvas, 0, 0);
  ctx.restore();
}

function drawBasket(bx, by, topRx, botRx, h, frontOnly) {
  ctx.save();
  const topY = by - h;
  const botY = by;

  // Cast shadow under basket
  if (!frontOnly) {
    const sh = ctx.createRadialGradient(bx + 10, by + 10, 12, bx + 10, by + 10, botRx * 1.45);
    sh.addColorStop(0, 'rgba(0,0,0,0.68)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(bx + 10, by + 10, botRx * 1.45, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Solid metallic bottom pan
    ctx.beginPath();
    ctx.ellipse(bx, botY, botRx, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#252930';
    ctx.fill();
    ctx.strokeStyle = '#6d747e';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Back mesh wires
    ctx.strokeStyle = 'rgba(130, 140, 152, 0.34)';
    ctx.lineWidth = 1.4;
    const struts = 10;
    for (let i = 0; i <= struts; i++) {
      const t = i / struts;
      const a = Math.PI + t * Math.PI;
      const tx = bx + Math.cos(a) * topRx;
      const ty = topY + Math.sin(a) * 18;
      const ex = bx + Math.cos(a) * botRx;
      const ey = botY + Math.sin(a) * 11;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    // Back upper rim half
    ctx.beginPath();
    ctx.ellipse(bx, topY, topRx, 20, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = '#7c848f';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else {
    // Front diagonal diamond wire lattice
    ctx.strokeStyle = 'rgba(194, 202, 212, 0.44)';
    ctx.lineWidth = 1.3;
    const cols = 12;
    for (let i = 0; i < cols; i++) {
      const a1 = (i / cols) * Math.PI;
      const a2 = ((i + 1.8) / cols) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(a1) * topRx, topY + Math.sin(a1) * 19);
      ctx.lineTo(bx + Math.cos(Math.min(Math.PI, a2)) * botRx, botY + Math.sin(Math.min(Math.PI, a2)) * 11);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(Math.min(Math.PI, a2)) * topRx, topY + Math.sin(Math.min(Math.PI, a2)) * 19);
      ctx.lineTo(bx + Math.cos(a1) * botRx, botY + Math.sin(a1) * 11);
      ctx.stroke();
    }

    // Horizontal reinforcing rings
    [0.32, 0.66].forEach((f) => {
      const ry = lerp(topY, botY, f);
      const rx = lerp(topRx, botRx, f);
      ctx.beginPath();
      ctx.ellipse(bx, ry, rx, lerp(19, 11, f), 0, 0, Math.PI);
      ctx.strokeStyle = 'rgba(175, 184, 194, 0.62)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Side structural bars
    ctx.strokeStyle = '#aeb6c0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx - topRx, topY);
    ctx.lineTo(bx - botRx, botY);
    ctx.moveTo(bx + topRx, topY);
    ctx.lineTo(bx + botRx, botY);
    ctx.stroke();

    // Front thick rolled steel lip
    ctx.beginPath();
    ctx.ellipse(bx, topY, topRx, 20, 0, 0, Math.PI);
    ctx.strokeStyle = '#d3dae2';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.restore();
}

let vw = window.innerWidth;
let vh = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

buildReceiptTexture();
resize();
window.addEventListener('resize', () => {
  resize();
  render(proxy.t);
});

const LIGHT = { x: -0.35, y: -0.52, z: 0.78 };

function render(progress) {
  const p = clamp(progress);
  ctx.clearRect(0, 0, vw, vh);

  // Studio desk horizon plane
  const floorY = vh * 0.81;
  ctx.fillStyle = '#0e0f13';
  ctx.fillRect(0, floorY, vw, vh - floorY);
  const hLine = ctx.createLinearGradient(0, floorY, vw, floorY);
  hLine.addColorStop(0, 'rgba(255,255,255,0)');
  hLine.addColorStop(0.5, 'rgba(242,237,226,0.16)');
  hLine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hLine;
  ctx.fillRect(0, floorY, vw, 1.5);

  const basketX = vw * 0.82;
  const basketY = floorY + 26;
  const basketTopRx = Math.min(82, vw * 0.068);
  const basketBotRx = basketTopRx * 0.7;
  const basketH = Math.min(182, vh * 0.25);

  // Back half of wire basket
  drawBasket(basketX, basketY, basketTopRx, basketBotRx, basketH, false);

  // Stage envelopes
  const c1 = smooth(p / 0.52); // flat -> mid-crumple
  const c2 = smooth((p - 0.5) / 0.24); // mid-crumple -> tight ball
  const flight = smooth((p - 0.64) / 0.36); // ballistic throw arc

  // Receipt center world position along screen
  const startX = vw * 0.51;
  const startY = vh * 0.45;
  const midX = vw * 0.52;
  const midY = vh * 0.47;

  // Parabolic arc soaring clearly toward wire basket mouth (staying inside viewport!)
  const targetX = basketX - 42;
  const targetY = basketY - basketH - 78;

  let cx = lerp(startX, midX, c1);
  let cy = lerp(startY, midY, c1);

  if (flight > 0) {
    cx = lerp(midX, targetX, flight);
    cy = lerp(midY, targetY, flight) - Math.sin(flight * Math.PI) * Math.min(200, vh * 0.28);

    // Draw dashed ballistic trajectory arc behind flying ball
    ctx.save();
    ctx.strokeStyle = `rgba(255, 106, 86, ${(flight * 0.78).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    const arcSteps = 26;
    for (let i = 0; i <= arcSteps; i++) {
      const ft = (i / arcSteps) * flight;
      const ax = lerp(midX, targetX, ft);
      const ay = lerp(midY, targetY, ft) - Math.sin(ft * Math.PI) * Math.min(200, vh * 0.28);
      if (i === 0) ctx.moveTo(ax, ay);
      else ctx.lineTo(ax, ay);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Motion streaks trailing behind spinning wad
    for (let s = 1; s <= 3; s++) {
      const st = Math.max(0, flight - s * 0.055);
      const sx = lerp(midX, targetX, st);
      const sy = lerp(midY, targetY, st) - Math.sin(st * Math.PI) * Math.min(200, vh * 0.28);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(3, 18 - s * 4.5), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(242, 237, 226, ${(0.18 - s * 0.045) * flight})`;
      ctx.fill();
    }
    ctx.restore();
  }

  // Ground cast shadow under paper
  const shRadius = lerp(115, 42, c1 + c2 * 0.35);
  const shGrad = ctx.createRadialGradient(cx, floorY + 12, 6, cx, floorY + 12, shRadius);
  shGrad.addColorStop(0, `rgba(0,0,0,${lerp(0.55, 0.26, flight).toFixed(2)})`);
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(cx, floorY + 12, shRadius, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Compute global 3D tumble rotation
  const rotY = lerp(-0.12, 0.34, c1) + flight * 4.2;
  const rotX = lerp(0.05, 0.26, c1) + flight * 2.8;
  const rotZ = lerp(-0.08, 0.22, c1) + flight * 3.1;

  const cRY = Math.cos(rotY), sRY = Math.sin(rotY);
  const cRX = Math.cos(rotX), sRX = Math.sin(rotX);
  const cRZ = Math.cos(rotZ), sRZ = Math.sin(rotZ);

  const scaleFit = Math.min(1.08, vh / 690, vw / 1180);
  const focal = 860;

  for (let i = 0; i < verts.length; i++) {
    const v = verts[i];
    // Blend flat -> mid-crumple -> ball
    let lx = lerp(v.fx, v.mx, c1);
    let ly = lerp(v.fy, v.my, c1);
    let lz = lerp(v.fz, v.mz, c1);

    if (c2 > 0) {
      lx = lerp(lx, v.bx, c2);
      ly = lerp(ly, v.by, c2);
      lz = lerp(lz, v.bz, c2);
    }

    lx *= scaleFit;
    ly *= scaleFit;
    lz *= scaleFit;

    // Rotate X -> Y -> Z
    const y1 = ly * cRX - lz * sRX;
    const z1 = ly * sRX + lz * cRX;
    const x2 = lx * cRY + z1 * sRY;
    const z2 = -lx * sRY + z1 * cRY;
    const x3 = x2 * cRZ - y1 * sRZ;
    const y3 = x2 * sRZ + y1 * cRZ;

    v.x = x3;
    v.y = y3;
    v.z = z2;

    const persp = focal / (focal - z2);
    v.px = cx + x3 * persp;
    v.py = cy + y3 * persp;
  }

  // Depth sort triangles (painter's algorithm: farthest first)
  const sorted = tris.map((tri) => {
    const a = verts[tri[0]];
    const b = verts[tri[1]];
    const c = verts[tri[2]];
    return { a, b, c, depth: (a.z + b.z + c.z) / 3 };
  });
  sorted.sort((m, n) => m.depth - n.depth);

  // Render faceted triangles with Lambertian crease shading
  for (let i = 0; i < sorted.length; i++) {
    const { a, b, c } = sorted[i];

    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }

    const dot = nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z;
    const shade = clamp(1 - dot, 0, 1);

    // Subtle paper fill seals tiny affine seam hairlines cleanly
    const tone = Math.round(lerp(244, 155, shade * 0.72));
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    ctx.lineTo(b.px, b.py);
    ctx.lineTo(c.px, c.py);
    ctx.closePath();
    ctx.fillStyle = `rgb(${tone}, ${tone - 5}, ${tone - 14})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${tone - 14}, ${tone - 18}, ${tone - 26}, 0.55)`;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Map thermal receipt texture slice onto buckling triangle
    drawTexturedTriangle(a, b, c);

    // Overlay dramatic crease shadow / highlight sheen
    const creaseStrength = lerp(0.14, 0.78, Math.max(c1, c2));
    if (dot < 0.74) {
      const darkA = clamp((0.74 - dot) * creaseStrength);
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.lineTo(c.px, c.py);
      ctx.closePath();
      ctx.fillStyle = `rgba(26, 28, 36, ${darkA.toFixed(3)})`;
      ctx.fill();
    } else if (dot > 0.85) {
      const litA = clamp((dot - 0.85) * 0.65 * creaseStrength);
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.lineTo(c.px, c.py);
      ctx.closePath();
      ctx.fillStyle = `rgba(255, 253, 246, ${litA.toFixed(3)})`;
      ctx.fill();
    }
  }

  // Front half of wire basket drawn on top for depth framing
  drawBasket(basketX, basketY, basketTopRx, basketBotRx, basketH, true);

  // Sync editorial label
  let idx = 0;
  if (p < 0.34) {
    idx = 0;
    phaseVal.textContent = 'FLAT SLIP';
    stageCopy.textContent = 'Thermal slip flagged rejected across the subtotal line, hanging flat before the first fold bites in.';
  } else if (p < 0.7) {
    idx = 1;
    phaseVal.textContent = 'MID-CRUMPLE';
    stageCopy.textContent = 'Sharp diagonal facets pinch inward as crease shadows carve the sheet and the thermal text buckles.';
  } else {
    idx = 2;
    phaseVal.textContent = 'BALL IN FLIGHT';
    stageCopy.textContent = 'Crushed tight into a spinning paper ball, the slip arcs cleanly across the frame toward the wire basket.';
  }
  steps.forEach((el, s) => el.classList.toggle('active', s === idx));
}

const proxy = { t: 0 };
render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.5);
} else {
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.t),
  });
}
