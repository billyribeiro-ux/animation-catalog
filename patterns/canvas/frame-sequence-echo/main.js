/**
 * Frame sequence with additive echo ghosts.
 *
 * The 48-frame reel plays off the wall clock. Instead of showing only the current frame, an
 * accumulation buffer keeps the past: each tick it is faded with a destination-out pass (which
 * multiplies every pixel's alpha down) and the fresh frame is drawn on top with 'lighter', so
 * bright areas of successive frames add up into soft phosphor smears that trail the motion.
 * The display canvas just blits the buffer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_DT = 1 / 24; // seconds per sequence frame
const DECAY = 0.26; // fraction of the buffer's presence erased per tick (lower = longer tails)
const ECHO_ALPHA = 0.24; // opacity of each frame as it is added to the buffer
const ECHO_SCALE = 0.5; // accumulation buffer scale relative to the reel element
const THUMB_W = 420; // working width each sequence frame is downscaled to
const COUNT = 48;
// ---------------------------------------------------------------------------------------------

const reel = document.querySelector('.reel');
const canvas = document.querySelector('[data-canvas]');
const frameLabel = document.querySelector('[data-frame]');
const tailLabel = document.querySelector('[data-tail]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const frames = [];
let loaded = 0;
for (let i = 0; i < COUNT; i++) {
  const img = new Image();
  img.onload = () => {
    const thumb = document.createElement('canvas');
    thumb.width = THUMB_W;
    thumb.height = Math.round((THUMB_W * img.naturalHeight) / img.naturalWidth);
    thumb.getContext('2d').drawImage(img, 0, 0, thumb.width, thumb.height);
    frames[i] = thumb;
    loaded++;
  };
  img.src = `/assets/sequence/frame-${String(i).padStart(3, '0')}.jpg`;
}

const acc = document.createElement('canvas');
const actx = acc.getContext('2d');

let width = 1;
let height = 1;
function layout() {
  width = Math.max(1, reel.clientWidth);
  height = Math.max(1, reel.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  const aw = Math.max(2, Math.round(width * ECHO_SCALE));
  const ah = Math.max(2, Math.round(height * ECHO_SCALE));
  if (acc.width !== aw || acc.height !== ah) {
    acc.width = aw;
    acc.height = ah;
  }
}
layout();

let playT = 0;
let lastIndex = -1;

function drawIntoBuffer() {
  const idx = Math.floor(playT / FRAME_DT) % COUNT;
  const thumb = frames[idx];
  if (!thumb) return;
  const w = acc.width;
  const h = acc.height;
  // fade the past: multiply every pixel's alpha down
  actx.globalCompositeOperation = 'destination-out';
  actx.fillStyle = `rgba(0, 0, 0, ${DECAY})`;
  actx.fillRect(0, 0, w, h);
  // add the present
  actx.globalCompositeOperation = 'lighter';
  actx.globalAlpha = ECHO_ALPHA;
  const ia = thumb.width / thumb.height;
  const da = w / h;
  let dw;
  let dh;
  if (ia > da) {
    dh = h;
    dw = h * ia;
  } else {
    dw = w;
    dh = w / ia;
  }
  actx.drawImage(thumb, (w - dw) / 2, (h - dh) / 2, dw, dh);
  actx.globalAlpha = 1;
  actx.globalCompositeOperation = 'source-over';
}

function render(dt) {
  playT += dt;
  const idx = Math.floor(playT / FRAME_DT) % COUNT;
  if (idx !== lastIndex) {
    lastIndex = idx;
    drawIntoBuffer();
  }

  const w = canvas.width;
  const h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a0c10';
  ctx.fillRect(0, 0, w, h);
  if (loaded > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(acc, 0, 0, w, h);
  } else {
    // first moments before any frame decodes: a quiet tube glow, never a blank screen
    const glow = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.min(w, h) * 0.45);
    glow.addColorStop(0, 'rgba(120, 255, 190, 0.14)');
    glow.addColorStop(1, 'rgba(120, 255, 190, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }

  if (frameLabel) {
    frameLabel.textContent = `${String(idx + 1).padStart(2, '0')} / ${COUNT}`;
  }
  if (tailLabel) {
    const tails = Math.log(0.01) / Math.log(1 - DECAY); // ticks until 1% presence remains
    tailLabel.textContent = `${(tails * FRAME_DT).toFixed(1)}s`;
  }
}

let last = performance.now();
function frameLoop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  render(dt);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);

new ResizeObserver(layout).observe(reel);
