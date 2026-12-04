/**
 * Film leader countdown. A vintage Academy leader is drawn on canvas as a pure
 * function of the clock: sprocket rows, crosshair rings, a radar wipe that sweeps a
 * full circle per second while the big numeral steps 3, 2, 1, then a white flash cuts
 * to the photograph crossfading up, with film grain shimmering on top. Clicking the
 * screen rolls the leader again from standby.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 0.85; // seconds per countdown numeral
const CROSSFADE = 0.85; // seconds from leader to photograph
const SOURCE = '/assets/abstract-03.jpg';
const NUMERALS = [3, 2, 1];
const GRAIN_ALPHA = 0.055;
// ---------------------------------------------------------------------------------------------

const screenEl = document.querySelector('[data-screen]');
const canvas = document.querySelector('[data-canvas]');
const statusEl = document.querySelector('[data-status]');
const ctx = canvas.getContext('2d');

let width = 1;
let height = 1;
let photoLayer = null;
let grainTile = null;
let grainPattern = null;
let mode = 'standby'; // standby | rolling | feature
let rollStart = 0;

// Grain tile drawn once, tiled with a fresh offset each frame for film shimmer.
{
  grainTile = document.createElement('canvas');
  grainTile.width = 128;
  grainTile.height = 128;
  const gctx = grainTile.getContext('2d');
  const image = gctx.createImageData(128, 128);
  for (let index = 0; index < image.data.length; index += 4) {
    const v = 90 + Math.random() * 165;
    image.data[index] = v;
    image.data[index + 1] = v;
    image.data[index + 2] = v;
    image.data[index + 3] = 255;
  }
  gctx.putImageData(image, 0, 0);
}

const photo = new Image();
photo.src = SOURCE;

function buildLayers() {
  photoLayer = document.createElement('canvas');
  photoLayer.width = width;
  photoLayer.height = height;
  const pctx = photoLayer.getContext('2d');
  const scale = Math.max(width / photo.width, height / photo.height);
  pctx.drawImage(photo, (width - photo.width * scale) / 2, (height - photo.height * scale) / 2, photo.width * scale, photo.height * scale);
}

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = Math.max(1, screenEl.clientWidth);
  height = Math.max(1, screenEl.clientHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (photo.complete && photo.naturalWidth) buildLayers();
  grainPattern = ctx.createPattern(grainTile, 'repeat');
}

photo.onload = layout;
layout();

function drawSprockets(inset, holeW, holeH) {
  ctx.fillStyle = '#0d0b08';
  const pitch = holeW * 1.9;
  const count = Math.floor((width - inset * 2) / pitch);
  const span = count * pitch;
  const start = (width - span) / 2 + pitch * 0.45;
  for (let index = 0; index < count; index++) {
    ctx.beginPath();
    ctx.roundRect(start + index * pitch, inset, holeW, holeH, 4);
    ctx.roundRect(start + index * pitch, height - inset - holeH, holeW, holeH, 4);
    ctx.fill();
  }
}

function drawLeader(alpha, elapsed) {
  const cx = width / 2;
  const cy = height / 2;
  const R = Math.min(width, height) * 0.33;
  const rolling = mode === 'rolling';
  const step = rolling ? Math.min(NUMERALS.length - 1, Math.floor(elapsed / SWEEP)) : 0;
  const frac = rolling && elapsed < SWEEP * NUMERALS.length ? ((elapsed % SWEEP) / SWEEP) : 0;

  ctx.save();
  ctx.globalAlpha = alpha;
  // Gate weave: the whole frame drifts a pixel or two like film running through a gate.
  const weave = rolling || mode === 'feature' ? 1.4 : 0.4;
  ctx.translate(Math.sin(elapsed * 37) * weave, Math.cos(elapsed * 29) * weave);

  ctx.strokeStyle = 'rgba(228, 220, 200, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(width, cy);
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, height);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(232, 224, 200, 0.85)';
  ctx.lineWidth = Math.max(1.5, R * 0.02);
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 224, 200, 0.4)';
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.6, 0, Math.PI * 2);
  ctx.stroke();

  // Radar wipe: the swept sector fills as the leading edge travels clockwise.
  if (frac > 0) {
    const a0 = -Math.PI / 2;
    const a1 = a0 + frac * Math.PI * 2;
    ctx.fillStyle = 'rgba(232, 224, 200, 0.13)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R * 0.985, a0, a1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 233, 214, 0.9)';
    ctx.lineWidth = Math.max(1.5, R * 0.016);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
    ctx.stroke();
  }

  const numeral = NUMERALS[step];
  ctx.fillStyle = 'rgba(236, 228, 206, 0.94)';
  ctx.font = `800 ${Math.round(R * 1.02)}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(numeral), cx, cy + R * 0.04);

  if (mode === 'standby') {
    ctx.font = `500 ${Math.round(R * 0.13)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = 'rgba(226, 216, 192, 0.55)';
    ctx.fillText('PICTURE START — CLICK TO ROLL', cx, cy + R * 1.32);
  }
  ctx.restore();
}

function drawGrain() {
  ctx.save();
  ctx.globalAlpha = GRAIN_ALPHA;
  ctx.globalCompositeOperation = 'overlay';
  ctx.translate(Math.random() * 128, Math.random() * 128);
  ctx.fillStyle = grainPattern;
  ctx.fillRect(-128, -128, width + 256, height + 256);
  ctx.restore();
}

function render(now) {
  const t = now / 1000;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#16130e';
  ctx.fillRect(0, 0, width, height);
  drawSprockets(Math.max(14, height * 0.035), Math.max(26, width * 0.032), Math.max(15, height * 0.034));

  let elapsed = 0;
  if (mode === 'rolling') {
    elapsed = (now - rollStart) / 1000;
    const cut = SWEEP * NUMERALS.length + 0.12;
    if (elapsed >= cut + CROSSFADE) {
      mode = 'feature';
      statusEl.textContent = 'FEATURE — CLICK TO RE-ROLL';
    } else {
      statusEl.textContent = `ROLLING — ${NUMERALS[Math.min(2, Math.floor(elapsed / SWEEP))]} …`;
    }
  }

  const cut = SWEEP * NUMERALS.length + 0.12;
  let photoAlpha = mode === 'feature' ? 1 : 0;
  if (mode === 'rolling' && elapsed > cut) photoAlpha = Math.min(1, (elapsed - cut) / CROSSFADE);

  if (photoAlpha < 1) drawLeader(1 - photoAlpha * 0.9, elapsed);

  if (photoAlpha > 0 && photoLayer) {
    ctx.globalAlpha = photoAlpha;
    ctx.drawImage(photoLayer, 0, 0);
    ctx.globalAlpha = 1;
  }

  // White flash right at the cut from leader to feature.
  if (mode === 'rolling' && elapsed > cut && elapsed < cut + 0.14) {
    ctx.globalAlpha = 0.85 * (1 - (elapsed - cut) / 0.14);
    ctx.fillStyle = '#f4ecd9';
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }

  drawGrain();
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

screenEl.addEventListener('click', () => {
  rollStart = performance.now();
  mode = 'rolling';
});

window.addEventListener('resize', layout);
