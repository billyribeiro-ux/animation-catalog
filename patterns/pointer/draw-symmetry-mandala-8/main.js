/**
 * 8-fold mirrored drawing canvas.
 *
 * Each pointer segment is replayed through FOLD rotations around the room's centre and,
 * when MIRROR is on, through a flipped copy of each rotation — 16 transformed strokes per
 * gesture. Faint guide circles and spokes live on their own canvas underneath, so they
 * survive resizes cleanly while ink accumulates on the layer above. Small persimmon dots
 * mark random points along the path and multiply the same way, beading the petals.
 */

const stage = document.querySelector('[data-stage]');
const guidesCanvas = document.querySelector('[data-guides]');
const inkCanvas = document.querySelector('[data-ink]');
const gtx = guidesCanvas.getContext('2d');
const ink = inkCanvas.getContext('2d');

// --- Tunables ---------------------------------------------------------------------------------
const FOLD = 8; // rotations around the centre
const MIRROR = true; // replay every rotation flipped as well
const LINE_WIDTH = 2.2; // ink stroke width
const INK_ALPHA = 0.85; // opacity of the ink strokes
const DOT_CHANCE = 0.22; // chance per segment of beading a persimmon dot
const INK = '45, 38, 66'; // rgb of the ink
const ACCENT = '179, 84, 46'; // rgb of the persimmon accent
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let cx = 0;
let cy = 0;
let last = null;

function sizeCanvases() {
  const rect = stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width * DPR));
  const h = Math.max(1, Math.round(rect.height * DPR));
  const snapshot = document.createElement('canvas');
  snapshot.width = inkCanvas.width;
  snapshot.height = inkCanvas.height;
  if (snapshot.width > 0) snapshot.getContext('2d').drawImage(inkCanvas, 0, 0);
  for (const c of [guidesCanvas, inkCanvas]) {
    c.width = w;
    c.height = h;
  }
  gtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ink.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = rect.width / 2;
  cy = rect.height / 2;
  drawGuides(rect.width, rect.height);
  if (snapshot.width > 0) {
    ink.drawImage(snapshot, 0, 0, snapshot.width, snapshot.height, 0, 0, rect.width, rect.height);
  }
}

function drawGuides(w, h) {
  gtx.clearRect(0, 0, w, h);
  gtx.save();
  gtx.translate(cx, cy);
  gtx.strokeStyle = `rgba(${INK}, 0.14)`;
  gtx.lineWidth = 1;
  for (const radius of [64, 128, 208, 300]) {
    gtx.beginPath();
    gtx.arc(0, 0, radius, 0, TAU);
    gtx.stroke();
  }
  gtx.strokeStyle = `rgba(${INK}, 0.08)`;
  for (let k = 0; k < FOLD; k++) {
    const angle = (k * TAU) / FOLD;
    gtx.beginPath();
    gtx.moveTo(Math.cos(angle) * 40, Math.sin(angle) * 40);
    gtx.lineTo(Math.cos(angle) * 330, Math.sin(angle) * 330);
    gtx.stroke();
  }
  gtx.fillStyle = `rgba(${ACCENT}, 0.55)`;
  gtx.beginPath();
  gtx.arc(0, 0, 3, 0, TAU);
  gtx.fill();
  gtx.restore();
}

function segment(x0, y0, x1, y1) {
  const dot = Math.random() < DOT_CHANCE;
  ink.lineCap = 'round';
  for (let k = 0; k < FOLD; k++) {
    const angle = (k * TAU) / FOLD;
    for (const m of MIRROR ? [1, -1] : [1]) {
      ink.save();
      ink.translate(cx, cy);
      ink.rotate(angle);
      ink.scale(1, m);
      ink.translate(-cx, -cy);
      ink.strokeStyle = `rgba(${INK}, ${INK_ALPHA})`;
      ink.lineWidth = LINE_WIDTH;
      ink.beginPath();
      ink.moveTo(x0, y0);
      ink.lineTo(x1, y1);
      ink.stroke();
      if (dot) {
        ink.fillStyle = `rgba(${ACCENT}, 0.8)`;
        ink.beginPath();
        ink.arc(x1, y1, 2.2, 0, TAU);
        ink.fill();
      }
      ink.restore();
    }
  }
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const p = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  if (!last) {
    last = p;
    return;
  }
  segment(last.x, last.y, p.x, p.y);
  last = p;
});
stage.addEventListener('pointerdown', (e) => {
  const rect = stage.getBoundingClientRect();
  last = { x: e.clientX - rect.left, y: e.clientY - rect.top };
});
stage.addEventListener('pointerleave', () => {
  last = null;
});
window.addEventListener('resize', () => {
  sizeCanvases();
  last = null;
});

sizeCanvases();
