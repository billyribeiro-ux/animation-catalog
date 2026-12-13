/**
 * Corset lace cinch swap. The page's centre seam carries two columns of giant brass
 * eyelets with a loose criss-cross cord. On click the cord ratchets tight through the
 * eyelets, pulling the outgoing page together to a cinched waist of fabric: the sheet's
 * silhouette is gathered to a waist while its copy and plate pull in with it, and the
 * pinched fabric then slips down out of the lacing. The incoming sheet, waiting pinched
 * behind it, is let out to full width as the laces slacken onto the new page and stay
 * there, slack on the seam, for the next fitting.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const G0 = 90; // px from the centre line to each eyelet column at full width
const ROWS = [150, 240, 330, 420, 510]; // y of each eyelet row
const TIE_Y = 104; // y the top lacing loop rises to
const BOW_Y = 596; // y of the knot and bow under the last row
const SAG_BASE = 6; // px of sag when the laces are tightest
const SAG_FULL = 30; // px of sag on the loose laces
const CINCH_AT = 0.35; // timeline second the cinch starts
const CINCH_DUR = 1.1; // seconds the cinch takes
const CINCHED = 0.26; // lacing gap fraction once the laces are fully drawn
const RELEASE_AT = 1.58; // timeline second the new sheet starts opening
const GATHER_AT = 0.55; // cinch progress at which waist, content and laces finish gathering
const PINCH = 320; // px the waist pulls in from each side edge at full cinch
const SHRINK = 0.35; // how far the gathered copy and plate scale down at full cinch
const T_COPY = 195; // px the copy drifts toward the seam at full cinch
const T_PLATE = -182; // px the plate drifts toward the seam at full cinch
// -----------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const seam = document.querySelector('[data-seam]');
const parts = ['[data-sheet-old]', '[data-sheet-new]'].map((sel) => {
  const el = document.querySelector(sel);
  return {
    el,
    fabric: el.querySelector('[data-fabric]'),
    copy: el.querySelector('.copy'),
    plate: el.querySelector('.plate'),
  };
});
const [oldPart, newPart] = parts;
const oldSheet = oldPart.el;
const newSheet = newPart.el;

let W = window.innerWidth;
let H = window.innerHeight;
let CX = W / 2;
const rings = [];
const crosses = [];
let tie, tailL, tailR;

function make(kind, attrs) {
  const el = document.createElementNS(NS, kind);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

// Build the seam once: eyelet rings, criss-cross laces, the top loop, the bow and tails.
function buildSeam() {
  seam.replaceChildren();
  rings.length = 0;
  crosses.length = 0;
  ROWS.forEach((y) => {
    ['l', 'r'].forEach(() => {
      const ring = make('circle', { r: 15, fill: '#1d090e', stroke: '#d8ae62', 'stroke-width': 5 });
      seam.appendChild(ring);
      rings.push(ring);
    });
  });
  for (let i = 0; i < ROWS.length - 1; i++) {
    const a = make('path', { fill: 'none', stroke: '#f0e0c4', 'stroke-width': 3.5, 'stroke-linecap': 'round' });
    const b = make('path', { fill: 'none', stroke: '#f0e0c4', 'stroke-width': 3.5, 'stroke-linecap': 'round' });
    seam.append(a, b);
    crosses.push(a, b);
  }
  tie = make('path', { fill: 'none', stroke: '#f0e0c4', 'stroke-width': 3.5, 'stroke-linecap': 'round' });
  tailL = make('path', { fill: 'none', stroke: '#f0e0c4', 'stroke-width': 3.5, 'stroke-linecap': 'round' });
  tailR = make('path', { fill: 'none', stroke: '#f0e0c4', 'stroke-width': 3.5, 'stroke-linecap': 'round' });
  seam.append(tie, tailL, tailR);
  // the bow: two static loops and a knot, always on the centre line
  seam.append(
    make('circle', { cx: CX - 16, cy: BOW_Y - 6, r: 13, fill: 'none', stroke: '#f0e0c4', 'stroke-width': 3.5 }),
    make('circle', { cx: CX + 16, cy: BOW_Y - 6, r: 13, fill: 'none', stroke: '#f0e0c4', 'stroke-width': 3.5 }),
    make('circle', { cx: CX, cy: BOW_Y, r: 6, fill: '#f0e0c4' })
  );
  sizeSeam();
}

function sizeSeam() {
  W = window.innerWidth;
  H = window.innerHeight;
  CX = W / 2;
  seam.setAttribute('viewBox', `0 0 ${W} ${H}`);
}

// One number — the eyelet gap — draws the whole lacing: rings ride it, every lace's sag
// shrinks as it closes, so a tight cinch and a loose slack are the same drawing at two gaps.
let gap = G0;
function redraw() {
  const sag = SAG_BASE + (SAG_FULL - SAG_BASE) * (gap / G0);
  const lx = CX - gap;
  const rx = CX + gap;
  ROWS.forEach((y, i) => {
    rings[i * 2].setAttribute('cx', lx);
    rings[i * 2].setAttribute('cy', y);
    rings[i * 2 + 1].setAttribute('cx', rx);
    rings[i * 2 + 1].setAttribute('cy', y);
  });
  crosses.forEach((path, i) => {
    const row = Math.floor(i / 2);
    const fromLeft = i % 2 === 0;
    const x1 = fromLeft ? lx : rx;
    const x2 = fromLeft ? rx : lx;
    const y1 = ROWS[row];
    const y2 = ROWS[row + 1];
    path.setAttribute('d', `M ${x1} ${y1} Q ${CX} ${(y1 + y2) / 2 + sag} ${x2} ${y2}`);
  });
  tie.setAttribute('d', `M ${lx} ${ROWS[0]} Q ${CX} ${TIE_Y - sag} ${rx} ${ROWS[0]}`);
  const midY = (ROWS[ROWS.length - 1] + BOW_Y) / 2 + sag * 0.5;
  tailL.setAttribute('d', `M ${lx} ${ROWS[ROWS.length - 1]} Q ${CX - 10} ${midY} ${CX - 5} ${BOW_Y}`);
  tailR.setAttribute('d', `M ${rx} ${ROWS[ROWS.length - 1]} Q ${CX + 10} ${midY} ${CX + 5} ${BOW_Y}`);
}

// The waist silhouette in the sheet's own coordinates: full width along the top and bottom
// edges, sweeping in to a cinched waist of half-width `wh` at mid-height and flaring again.
// Only the fabric layer is clipped; the copy and plate above it are never cut by it.
function waistClip(wh) {
  const wl = CX - wh;
  const wr = CX + wh;
  return (
    `path("M0 0 H${W} V130 C ${W} 255 ${wr} 245 ${wr} 360 C ${wr} 475 ${W} 465 ${W} 590 ` +
    `V${H} H0 V590 C 0 465 ${wl} 475 ${wl} 360 C ${wl} 245 0 255 0 130 Z")`
  );
}

// Dress one sheet for the cinch: the fabric gathers to a waist and the copy and plate pull
// in with it; at rest the sheet is cleared back to the open page.
function dressSheet(part, cq) {
  const { fabric, copy, plate } = part;
  if (cq <= 0.001) {
    fabric.style.clipPath = 'none';
    copy.style.transform = '';
    plate.style.transform = '';
    return;
  }
  fabric.style.clipPath = waistClip(CX - PINCH * cq);
  const k = 1 - SHRINK * cq;
  copy.style.transform = `translateX(${(T_COPY * cq).toFixed(2)}px) scale(${k.toFixed(4)})`;
  plate.style.transform = `translateX(${(T_PLATE * cq).toFixed(2)}px) scale(${k.toFixed(4)})`;
}

// The cinch runs on the lacing state s (1 = open, CINCHED = fully drawn); q is the eased
// cinch progress and cq how far the gathering has been pulled — one number drives the laces,
// the waist clip and the gathered copy and plate, so they always move together.
const oldState = { s: 1 };
const newState = { s: CINCHED };
const qOf = (s) => Math.min(Math.max((1 - s) / (1 - CINCHED), 0), 1);
const gatherOf = (s) => Math.min(qOf(s) / GATHER_AT, 1);

buildSeam();
gsap.set(newSheet, { autoAlpha: 0 });
dressSheet(oldPart, 0);
dressSheet(newPart, 1);
redraw();

const tl = gsap.timeline({ paused: true });
tl
  // the cord ratchets shut and gathers the sheet into a waist
  .to(oldState, {
    s: CINCHED,
    duration: CINCH_DUR,
    ease: 'power1.inOut',
    onUpdate() {
      const cq = gatherOf(oldState.s);
      gap = G0 * (1 - (1 - CINCHED) * cq);
      dressSheet(oldPart, cq);
      redraw();
    },
  }, CINCH_AT)
  .to(oldSheet, { rotation: -1.4, duration: 0.5, ease: 'sine.inOut' }, CINCH_AT + 0.05)
  .to(oldSheet, { rotation: 0.9, duration: 0.5, ease: 'sine.inOut' }, CINCH_AT + 0.55)
  .to(oldSheet, { rotation: 0, duration: 0.25, ease: 'sine.inOut' }, CINCH_AT + 1.0)
  // the pinched new sheet is waiting behind; the old fabric slips down out of the lacing
  .set(newSheet, { autoAlpha: 1 }, RELEASE_AT - 0.14)
  .to(oldSheet, { y: H * 0.6, autoAlpha: 0, duration: 0.32, ease: 'power2.in' }, RELEASE_AT - 0.06)
  // the laces slacken onto the new page as it is let out to full width
  .to(newState, {
    s: 1,
    duration: 0.32,
    ease: 'power3.out',
    onUpdate() {
      const cq = gatherOf(newState.s);
      gap = G0 * (1 - (1 - CINCHED) * cq);
      dressSheet(newPart, cq);
      redraw();
    },
  }, RELEASE_AT);

document.querySelector('.trigger').addEventListener('click', () => {
  if (!tl.isActive()) tl.play(0);
});
document.querySelector('.return').addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() > 0.99) tl.reverse();
});
window.addEventListener('resize', () => {
  if (!tl.isActive() && tl.progress() === 0) {
    sizeSeam();
    buildSeam();
    redraw();
  }
});
