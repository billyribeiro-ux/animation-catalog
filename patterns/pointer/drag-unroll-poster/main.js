/**
 * Unroll poster. A screen print hangs rolled at its dowel on a gallery wall: a top band flat,
 * the rest wound on a paper roll, a beaded cord hanging from the roll. Pressing the cord and
 * dragging down unrolls the poster live — the roll sways as it walks down the wall, the flat
 * sheet bows and tilts with the sway, the print is revealed band by band, and the roll spends
 * itself into a narrow roller hem at the poster's foot. Everything on the canvas is a pure
 * function of the pull and the wall clock, so it seeks, holds and never jumps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_RANGE = 320; // pointer travel, in px, that unrolls the poster fully
const DRAG_SNAP = 0.97; // the pull reads complete just before the travel ends
const EASE = 0.4; // how fast the rendered pull chases the pointer
const SWING_AMP = 7; // design px the roll sways either side
const SWING_SPEED = 1.7; // radians per second of the sway
const ROLL_CY0 = 284; // roll centre at rest, design px
const ROLL_CY1 = 622; // roll centre fully unrolled
const ROLL_R0 = 56; // roll radius at rest
const ROLL_R1 = 18; // spent roller radius
// ---------------------------------------------------------------------------------------------
const DW = 1280; // design width
const DH = 720; // design height
const BURGUNDY = '#6b1e26';
const CREAM = '#efe4cf';
const INK = '#2a2620';

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
let S = 1;
let dpr = 1;
let vignette = null;
let wallLight = null;
let poster = null;
let posterH = 1;

const state = { p: 0 };
let targetP = 0;
let dragOffset = 0;
let dragging = false;
let startY = 0;

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const pad3 = (value) => String(Math.max(0, Math.round(value))).padStart(3, '0');

// The print: burgundy and cream, drawn once to an offscreen canvas at device resolution.
function renderPoster() {
  const pw = Math.round(850 * S);
  const ph = Math.round(452 * S);
  if (pw < 60 || ph < 40) return;
  poster = document.createElement('canvas');
  poster.width = Math.round(pw * dpr);
  poster.height = Math.round(ph * dpr);
  posterH = ph;
  const p = poster.getContext('2d');
  p.setTransform(dpr, 0, 0, dpr, 0, 0);
  p.fillStyle = CREAM;
  p.fillRect(0, 0, pw, ph);
  p.strokeStyle = BURGUNDY;
  p.lineWidth = 6 * S;
  p.strokeRect(20 * S, 20 * S, pw - 40 * S, ph - 40 * S);
  p.lineWidth = 1.5 * S;
  p.strokeRect(34 * S, 34 * S, pw - 68 * S, ph - 68 * S);
  p.fillStyle = BURGUNDY;
  p.textBaseline = 'alphabetic';
  p.letterSpacing = `${Math.round(10 * S)}px`;
  p.font = `800 ${Math.round(30 * S)}px "Mona Sans Var", "Mona Sans", sans-serif`;
  p.fillText('THE', 58 * S, 122 * S);
  p.letterSpacing = `${Math.round(2 * S)}px`;
  p.font = `900 ${Math.round(86 * S)}px "Mona Sans Var", "Mona Sans", sans-serif`;
  p.fillText('VERMILION', 56 * S, 210 * S);
  p.fillText('HOUR', 56 * S, 298 * S);
  // Rising sun: a half disc on a horizon with fanned rays.
  const cx = pw - 195 * S;
  const cyy = 335 * S;
  const r = 88 * S;
  p.beginPath();
  p.arc(cx, cyy, r, Math.PI, 0);
  p.closePath();
  p.fill();
  p.fillRect(cx - 130 * S, cyy - 2 * S, 260 * S, 4 * S);
  for (let angle = -60; angle <= 60; angle += 30) {
    p.save();
    p.translate(cx, cyy);
    p.rotate((angle * Math.PI) / 180);
    p.fillRect(-3 * S, -(r + 40 * S), 6 * S, 28 * S);
    p.restore();
  }
  p.letterSpacing = `${Math.round(3 * S)}px`;
  p.font = `500 ${Math.round(16 * S)}px "Mona Sans Var", "Mona Sans", sans-serif`;
  p.fillText('SCREEN PRINT IN THREE PASSAGES', 58 * S, 424 * S);
  p.textAlign = 'right';
  p.font = `700 ${Math.round(16 * S)}px "Mona Sans Var", "Mona Sans", sans-serif`;
  p.fillText('№ 047 / 120', pw - 58 * S, 424 * S);
  p.textAlign = 'left';
  p.letterSpacing = '0px';
}

function layout() {
  W = Math.max(300, stage.clientWidth);
  H = Math.max(200, stage.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.min(W / DW, H / DH);
  vignette = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.3, W / 2, H * 0.52, Math.max(W, H) * 0.78);
  vignette.addColorStop(0, 'rgba(40, 36, 32, 0)');
  vignette.addColorStop(1, 'rgba(40, 36, 32, 0.26)');
  wallLight = ctx.createRadialGradient(W / 2, 330 * S, 60 * S, W / 2, 340 * S, 520 * S);
  wallLight.addColorStop(0, 'rgba(255, 246, 232, 0.1)');
  wallLight.addColorStop(1, 'rgba(255, 246, 232, 0)');
  renderPoster();
}

function render(now) {
  state.p += (targetP - state.p) * EASE;
  const p = clamp(state.p, 0, 1);
  const t = now / 1000;
  const swing = Math.sin(t * SWING_SPEED) * SWING_AMP * S * (1 - 0.45 * p);

  const pw = 850 * S;
  const px = (W - pw) / 2;
  const py = 152 * S;
  const sb = (228 + 376 * p) * S; // where the flat sheet meets the roll
  const cy = (ROLL_CY0 + (ROLL_CY1 - ROLL_CY0) * p) * S;
  const rr = (ROLL_R0 + (ROLL_R1 - ROLL_R0) * p) * S;
  const tilt = swing * 1.6;

  ctx.fillStyle = '#b2aeaa';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = wallLight;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  // Skirting and floor.
  ctx.fillStyle = '#7e7a74';
  ctx.fillRect(0, 640 * S, W, 18 * S);
  ctx.fillStyle = '#6f6b65';
  ctx.fillRect(0, 640 * S, W, 2.5 * S);
  ctx.fillStyle = '#9a958f';
  ctx.fillRect(0, 658 * S, W, H - 658 * S);

  // Wall readout, right of the poster.
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#57534e';
  ctx.letterSpacing = `${Math.round(3 * S)}px`;
  ctx.font = `500 ${Math.round(12 * S)}px "Mona Sans Var", "Mona Sans", sans-serif`;
  ctx.fillText('UNROLLED', W - 40 * S, 214 * S);
  ctx.fillStyle = INK;
  ctx.letterSpacing = `${Math.round(1 * S)}px`;
  ctx.font = `700 ${Math.round(30 * S)}px "Mona Sans Var", "Mona Sans", sans-serif`;
  ctx.fillText(`${pad3(p * 100)} %`, W - 40 * S, 250 * S);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';

  // Wall placard beside the print.
  const pcw = 148 * S;
  const pch = 96 * S;
  const pcx = W - 40 * S - pcw;
  const pcy = 292 * S;
  ctx.fillStyle = '#dcd7cf';
  ctx.fillRect(pcx, pcy, pcw, pch);
  ctx.strokeStyle = 'rgba(42, 38, 32, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(pcx + 0.5, pcy + 0.5, pcw - 1, pch - 1);
  ctx.fillStyle = BURGUNDY;
  ctx.font = `700 ${Math.round(11 * S)}px "Mona Sans Var", "Mona Sans", sans-serif`;
  ctx.fillText('THE VERMILION HOUR', pcx + 12 * S, pcy + 24 * S);
  ctx.fillStyle = '#4a453e';
  ctx.font = `400 ${Math.round(10.5 * S)}px "Mona Sans Var", "Mona Sans", sans-serif`;
  ctx.fillText('Three-passage print', pcx + 12 * S, pcy + 46 * S);
  ctx.fillText('Ed. 120 · Paper Room', pcx + 12 * S, pcy + 64 * S);

  // Poster shadow on the wall, kept behind the sheet and the roll.
  ctx.fillStyle = 'rgba(35, 30, 26, 0.16)';
  ctx.fillRect(px + 8 * S, py + 10 * S, pw - 16 * S, sb - py + 6 * S);

  // The flat sheet, bottom edge bowed and tilted with the sway, print revealed band by band.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + pw, py);
  ctx.lineTo(px + pw, sb - tilt);
  ctx.quadraticCurveTo(W / 2 + swing, sb + tilt * 0.5, px, sb + tilt);
  ctx.closePath();
  ctx.clip();
  if (poster) {
    const reveal = clamp(sb - py, 0, posterH);
    ctx.drawImage(
      poster,
      0, 0, poster.width, Math.max(2, Math.round((reveal / posterH) * poster.height)),
      px, py, pw, reveal
    );
  }
  const curl = ctx.createLinearGradient(0, sb - 36 * S, 0, sb);
  curl.addColorStop(0, 'rgba(70, 25, 25, 0)');
  curl.addColorStop(1, 'rgba(70, 25, 25, 0.22)');
  ctx.fillStyle = curl;
  ctx.fillRect(px, sb - 36 * S, pw, 36 * S);
  ctx.restore();

  // The paper roll, swaying as it walks down the wall. Every sheen, stripe and shade is
  // clipped to the roll's own rounded silhouette so nothing bleeds onto the wall.
  const rx = px + swing;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rx, cy - rr, pw, rr * 2, rr);
  ctx.fillStyle = '#7a2129';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 240, 220, 0.16)';
  ctx.fillRect(rx, cy - rr, pw, rr * 0.5);
  ctx.fillStyle = 'rgba(20, 4, 6, 0.28)';
  ctx.fillRect(rx, cy + rr * 0.35, pw, rr * 0.65);
  ctx.fillStyle = 'rgba(20, 4, 6, 0.3)';
  ctx.fillRect(rx, cy - rr * 0.42, pw, 1.6 * S);
  ctx.fillRect(rx, cy - rr * 0.05, pw, 1.6 * S);
  ctx.fillRect(rx, cy + rr * 0.58, pw, 1.6 * S);
  ctx.fillStyle = 'rgba(239, 228, 207, 0.9)';
  ctx.fillRect(rx, cy - rr, pw, 2.5 * S); // cream sheet edge feeding the roll
  ctx.restore();
  for (const endX of [rx + 5 * S, rx + pw - 5 * S]) {
    ctx.beginPath();
    ctx.arc(endX, cy, Math.max(4, rr * 0.22), 0, Math.PI * 2);
    ctx.fillStyle = '#3a2d22';
    ctx.fill();
  }

  // Beaded cord and toggle; both wind away as the pull completes.
  const cordAlpha = 1 - smoothstep(0.88, 0.995, p);
  if (cordAlpha > 0.02) {
    const cordX = px + pw / 2 + swing * 0.8;
    const rollBottom = cy + rr;
    const toggleTop = clamp(358 * S + dragOffset, rollBottom + 6 * S, 636 * S);
    ctx.globalAlpha = cordAlpha;
    ctx.strokeStyle = '#e7ddcb';
    ctx.lineWidth = 3 * S;
    ctx.beginPath();
    ctx.moveTo(cordX, rollBottom);
    ctx.lineTo(cordX, toggleTop);
    ctx.stroke();
    for (const at of [0.35, 0.7]) {
      ctx.beginPath();
      ctx.arc(cordX, rollBottom + (toggleTop - rollBottom) * at, 3.5 * S, 0, Math.PI * 2);
      ctx.fillStyle = '#c9b8a0';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.roundRect(cordX - 23 * S, toggleTop, 46 * S, 32 * S, 8 * S);
    ctx.fillStyle = '#4a3a2c';
    ctx.fill();
    ctx.fillStyle = 'rgba(238, 226, 200, 0.35)';
    ctx.fillRect(cordX - 17 * S, toggleTop + 5 * S, 34 * S, 2.5 * S);
    ctx.globalAlpha = 1;
  }

  // The walnut dowel everything hangs from.
  ctx.beginPath();
  ctx.roundRect(px - 28 * S, 138 * S, pw + 56 * S, 14 * S, 7 * S);
  ctx.fillStyle = '#4a3a2c';
  ctx.fill();
  ctx.fillStyle = 'rgba(238, 226, 200, 0.28)';
  ctx.fillRect(px - 22 * S, 140.5 * S, pw + 44 * S, 2.5 * S);
}

const fontsReady = Promise.race([
  Promise.all([
    document.fonts.load('900 90px "Mona Sans Var"'),
    document.fonts.load('800 30px "Mona Sans Var"'),
    document.fonts.load('500 16px "Mona Sans Var"'),
    document.fonts.load('700 30px "Mona Sans Var"'),
  ]),
  new Promise((resolve) => setTimeout(resolve, 1600)),
]);
fontsReady.then(renderPoster);

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  startY = event.clientY;
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  dragOffset = Math.max(0, event.clientY - startY);
  targetP = clamp(dragOffset / (DRAG_RANGE * DRAG_SNAP), 0, 1);
});
const endDrag = () => {
  dragging = false;
};
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

new ResizeObserver(layout).observe(stage);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
