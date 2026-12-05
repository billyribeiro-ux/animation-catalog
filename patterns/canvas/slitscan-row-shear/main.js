/**
 * Slitscan row shear.
 *
 * The 48-frame reel plays on the wall clock, but each band of the working buffer samples it at
 * a progressively older moment: band y reads the frame that was current y * ROW_DELAY seconds
 * ago, plus a small lateral shear that drifts. Time becomes the vertical axis and the turning
 * chrome form smears into liquid horizontal streaks. Everything is processed on a 480x300
 * buffer and upscaled to the stage, so the cost is one drawImage per band.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_DT = 1 / 24; // seconds per sequence frame
const ROW_DELAY = 0.055; // extra seconds of delay per band, top to bottom
const SHEAR = 14; // px of lateral drift across the delay ramp
const BAND = 3; // px height of one band on the 300px-tall buffer
const BUF_W = 480; // working buffer width
const BUF_H = 300; // working buffer height
const THUMB_W = 384; // working width each sequence frame is downscaled to
const COUNT = 48;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const delayLabel = document.querySelector('[data-delay]');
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

const buffer = document.createElement('canvas');
buffer.width = BUF_W;
buffer.height = BUF_H;
const bctx = buffer.getContext('2d');
const BANDS = Math.ceil(BUF_H / BAND);

let width = 1;
let height = 1;
function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
}
layout();

const mod = (n, m) => ((n % m) + m) % m;

function render(time) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#131215';
  ctx.fillRect(0, 0, w, h);

  if (loaded > 0) {
    const fh = frames[0] ? frames[0].height : 1;
    const srcBand = fh / BANDS;
    for (let band = 0; band < BANDS; band++) {
      const delayed = time - band * ROW_DELAY;
      const fi = mod(Math.floor(delayed / FRAME_DT), COUNT);
      const src = frames[fi] || frames[0];
      if (!src) break;
      const dy = band * BAND;
      const dx = Math.sin(time * 0.7 + band * 0.045) * SHEAR * (band / BANDS);
      bctx.drawImage(src, 0, band * srcBand, THUMB_W, Math.max(1, srcBand), dx, dy, BUF_W, BAND);
    }
    // undelayed edge bands read a warm tint as a scan hint
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // the pour lives on the right of the stage so the copy column stays clear
    const sceneW = Math.round(w * 0.46);
    const sceneX = w - sceneW;
    ctx.drawImage(buffer, 0, 0, BUF_W, BUF_H, sceneX, 0, sceneW, h);
    // feather the seam into the page ground
    const fadeW = Math.round(w * 0.1);
    const fade = ctx.createLinearGradient(sceneX, 0, sceneX + fadeW, 0);
    fade.addColorStop(0, '#131215');
    fade.addColorStop(1, 'rgba(19, 18, 21, 0)');
    ctx.fillStyle = fade;
    ctx.fillRect(sceneX, 0, fadeW, h);
  }

  if (delayLabel) delayLabel.textContent = `${((BANDS - 1) * ROW_DELAY).toFixed(2)} s`;
}

function frameLoop(now) {
  render(now / 1000);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);

new ResizeObserver(layout).observe(stage);
