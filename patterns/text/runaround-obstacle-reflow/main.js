/**
 * Runaround obstacle reflow. Scroll inflates an illustrated vermilion plate
 * that sits between two columns of a magazine spread. The wrap is real: the
 * plate is carved out of the text with float spacers and shape-outside
 * circles, so the headline's and the body's lines bend around the growing
 * curve live, rag following the arc. Past the middle the plate shrinks to
 * nothing, the columns recover their measure, and blue layout guides fade in
 * recording the contour the lines agreed to follow. Everything on the page is
 * a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DESIGN_W = 1280,
  DESIGN_H = 720;
const REST = 52; // the plate's resting radius, in the column gap
const MAXR = 200; // radius at full inflation
const CX = 640; // the plate rides the gutter centre line
const CY0 = 430; // centre height at rest; rises 100 px as it grows
const RISE = 100;
const PAD = 14; // clearance the text keeps from the plate
const INFLATE = [0.06, 0.56]; // scroll window of the growth
const DEFLATE = [0.6, 0.86]; // scroll window of the shrink
const GUIDES = [0.86, 0.96]; // scroll window of the blue guides
const HEAD = { top: 70, bottom: 240 };
const COL_TOP = 280,
  COL_BOT = 660;
const LEFT_COL = { l: 90, r: 560 };
const RIGHT_COL = { l: 720, r: 1190 };
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const disc = document.querySelector('[data-disc]');
const hgap = document.querySelector('[data-hgap]');
const biteL = document.querySelector('[data-bite-l]');
const biteR = document.querySelector('[data-bite-r]');
const guides = document.querySelector('[data-guides]');
const lesson = document.querySelector('[data-lesson]');
const footerBase = document.querySelector('[data-footer-base]');
const LINE2_ROW = 238; // the headline's second line's lowest glyph row

let u = 1;
let p = -1;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function radiusAt(prog) {
  if (prog < INFLATE[0]) return REST;
  if (prog < INFLATE[1]) return REST + (MAXR - REST) * smooth(INFLATE[0], INFLATE[1], prog);
  if (prog < DEFLATE[0]) return MAXR;
  if (prog < DEFLATE[1]) return MAXR * (1 - smooth(DEFLATE[0], DEFLATE[1], prog));
  return 0;
}

// One column's float spacer: a box hugging the inner edge with a circular
// shape carved out of the text, updated as the plate grows.
function setBite(el, hugRight, colL, colR, cx, cy, r) {
  const boxL = hugRight ? Math.max(colL, cx - r) : colL;
  const width = hugRight ? colR - boxL : Math.min(colR, cx + r) - colL;
  const mt = Math.max(0, cy - r - COL_TOP);
  const height = Math.min(cy + r, COL_BOT) - Math.max(cy - r, COL_TOP);
  if (r <= 0.5 || width <= 2 || height <= 2) {
    el.style.display = 'none';
    return;
  }
  el.style.display = 'block';
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  el.style.marginTop = `${mt}px`;
  const relX = cx - boxL;
  const relY = cy - COL_TOP - mt;
  el.style.shapeOutside = `circle(${(r + PAD).toFixed(1)}px at ${relX.toFixed(1)}px ${relY.toFixed(1)}px)`;
}

// The headline's second line makes way through a spacer between its two
// phrases: the spacer's width is the plate's chord at the line's own height,
// so the browser re-centres the words around the growing disc each frame.
function setHead(cx, cy, r) {
  let w = 20;
  const dy = cy - LINE2_ROW;
  if (r > 0.5 && Math.abs(dy) < r) {
    const half = Math.sqrt(r * r - dy * dy);
    w = Math.max(20, 2 * half + PAD * 2);
  }
  hgap.style.width = `${Math.min(w, 640).toFixed(1)}px`;
}

function update() {
  const r = radiusAt(p);
  const cy = CY0 - RISE * clamp((r - REST) / (MAXR - REST), 0, 1);
  if (r > 0.5) {
    disc.style.display = 'block';
    disc.style.left = `${CX - r}px`;
    disc.style.top = `${cy - r}px`;
    disc.style.width = `${r * 2}px`;
    disc.style.height = `${r * 2}px`;
  } else {
    disc.style.display = 'none';
  }
  setBite(biteL, true, LEFT_COL.l, LEFT_COL.r, CX, cy, r);
  setBite(biteR, false, RIGHT_COL.l, RIGHT_COL.r, CX, cy, r);
  setHead(CX, cy, r);
  const g = smooth(GUIDES[0], GUIDES[1], p);
  guides.style.opacity = g.toFixed(3);
  lesson.style.opacity = g.toFixed(3);
  footerBase.style.opacity = (1 - g).toFixed(3);
}

// The engraved sun inside the plate: rings, rays and beads, paper on vermilion.
function buildDiscFace() {
  const parts = [];
  parts.push('<circle r="44" stroke="#faf8f2" stroke-width="1.6"/>');
  parts.push('<circle r="29" stroke="#faf8f2" stroke-width="1.1"/>');
  parts.push('<circle r="8" fill="#faf8f2"/>');
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const c = Math.cos(a);
    const s = Math.sin(a);
    parts.push(
      `<line x1="${(31 * c).toFixed(2)}" y1="${(31 * s).toFixed(2)}" x2="${(43 * c).toFixed(2)}" y2="${(43 * s).toFixed(2)}" stroke="#faf8f2" stroke-width="1.4"/>`
    );
    const b = a + Math.PI / 12;
    parts.push(
      `<circle cx="${(36 * Math.cos(b)).toFixed(2)}" cy="${(36 * Math.sin(b)).toFixed(2)}" r="1.3" fill="#faf8f2"/>`
    );
  }
  disc.innerHTML = `<svg viewBox="-50 -50 100 100" fill="none">${parts.join('')}</svg>`;
}

// The blue guides, kept to the clear paper of the gutter so no dash runs
// through the columns: the wrap contour's arc where it crosses the gutter,
// dashed verticals at the edges the lines wrapped to, the plate's centre
// cross, and one dimension note.
function buildGuides() {
  const cy = CY0 - RISE;
  const cr = MAXR + PAD;
  const gx0 = LEFT_COL.r + 8;
  const gx1 = RIGHT_COL.l - 8;
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const x = gx0 + ((gx1 - gx0) * i) / 24;
    const dy = Math.sqrt(Math.max(0, cr * cr - (x - CX) * (x - CX)));
    pts.push(`${x.toFixed(1)},${(cy + dy).toFixed(1)}`);
  }
  guides.innerHTML = `
    <polyline points="${pts.join(' ')}" fill="none" stroke="#1e49c8" stroke-width="1.8" stroke-dasharray="6 7"/>
    <line x1="${gx0 - 4}" y1="298" x2="${gx0 - 4}" y2="500" stroke="#1e49c8" stroke-width="1.2" stroke-dasharray="3 6"/>
    <line x1="${gx1 + 4}" y1="298" x2="${gx1 + 4}" y2="500" stroke="#1e49c8" stroke-width="1.2" stroke-dasharray="3 6"/>
    <line x1="${CX - 9}" y1="${cy}" x2="${CX + 9}" y2="${cy}" stroke="#1e49c8" stroke-width="1.5"/>
    <line x1="${CX}" y1="${cy - 9}" x2="${CX}" y2="${cy + 9}" stroke="#1e49c8" stroke-width="1.5"/>
    <circle cx="${CX}" cy="${cy}" r="3.2" fill="#1e49c8"/>
    <text x="${CX}" y="590" text-anchor="middle" font-family="Inter Var" font-size="13" font-weight="600" letter-spacing="2" fill="#1e49c8">WRAP CONTOUR · RUNAROUND +${PAD} PX</text>
  `;
}

let lastP = -1;
function tick() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
  if (Math.abs(p - lastP) > 0.0004) {
    lastP = p;
    update();
  }
  requestAnimationFrame(tick);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  u = Math.min(w / DESIGN_W, h / DESIGN_H);
  frame.style.transform = `scale(${u})`;
  frame.style.left = `${(w - DESIGN_W * u) / 2}px`;
  frame.style.top = `${(h - DESIGN_H * u) / 2}px`;
}

buildDiscFace();
buildGuides();
resize();
update();
window.addEventListener('resize', resize);
requestAnimationFrame(tick);
