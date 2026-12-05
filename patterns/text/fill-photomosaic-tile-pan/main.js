/**
 * Photomosaic tile pan. An endless grid of tiny tiles — each sampled from one of the
 * abstract images at a hashed crop — pans diagonally underneath the headline, and the
 * text itself is the only mask: the mosaic is drawn full-bleed, then destination-in with
 * the wordmark keeps it inside razor-sharp letterforms. Every tile re-samples its crop a
 * couple of times a second on its own phase and carries a slow brightness wave, which is
 * what makes the fill shimmer as the sheet drifts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE = 'MOSAIC';
const CELL = 46; // tile size in px at unit scale
const PAN = 26; // px/s the sheet pans, diagonally
const RESAMPLE = 2.2; // crops re-sampled per second, per tile
const CROPS = 3; // crops per image side (CROPS x CROPS per source)
// ---------------------------------------------------------------------------------------------

// Source images, brightest (cream-based) sheets first; the two near-black sources are
// left out so tiles stay legible inside the letterforms.
const SOURCES = [3, 2, 5, 7, 1, 8];
const IMGS = SOURCES.map((n) => {
  const im = new Image();
  im.src = `/assets/abstract-0${n}.jpg`;
  return im;
});

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tilesOut = document.querySelector('[data-tiles]');
let W = 1;
let H = 1;
let unit = 1;
let fontPx = 100;
let cols = 0;
let rows = 0;

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.max(0.72, Math.min(1.3, Math.min(W / 1280, H / 720)));
  cols = Math.ceil(W / (CELL * unit)) + 1;
  rows = Math.ceil(H / (CELL * unit)) + 1;
  ctx.font = '800 100px "Mona Sans", system-ui, sans-serif';
  const w100 = Math.max(1, ctx.measureText(HEADLINE).width);
  fontPx = Math.min((W * 0.82 * 100) / w100, H * 0.34);
  tilesOut.textContent = `TILES ${cols} × ${rows}`;
}

const hash2 = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) * 1274126177;
  return (h ^ (h >> 16)) >>> 0;
};

function drawTiles(t) {
  const cell = CELL * unit;
  const slide = t * PAN * unit;
  const bx = Math.floor(slide / cell);
  const by = Math.floor(slide / cell);
  const ox = slide % cell;
  const oy = slide % cell;
  for (let iy = -1; iy < rows; iy++) {
    for (let ix = -1; ix < cols; ix++) {
      const wx = bx + ix;
      const wy = by + iy;
      const h = hash2(wx, wy);
      const phase = (h % 997) / 997;
      const age = Math.floor(t * RESAMPLE + phase * RESAMPLE);
      const eff = (h ^ ((age * 2654435761) & 0xffffffff)) >>> 0;
      const img = IMGS[eff % IMGS.length];
      const dx = ix * cell - ox;
      const dy = iy * cell - oy;
      if (img.complete && img.naturalWidth) {
        const cw = img.naturalWidth / CROPS;
        const ch = img.naturalHeight / CROPS;
        const cx = (eff >> 4) % CROPS;
        const cyy = (eff >> 7) % CROPS;
        ctx.drawImage(img, cx * cw, cyy * ch, cw, ch, dx, dy, cell + 0.6, cell + 0.6);
      } else {
        ctx.fillStyle = ['#1d2330', '#26202c', '#20261f', '#2b2418'][(eff >> 2) & 3];
        ctx.fillRect(dx, dy, cell + 0.6, cell + 0.6);
      }
      const wave = 0.5 + 0.5 * Math.sin(t * 0.9 + phase * Math.PI * 2);
      if (wave > 0.55) {
        ctx.fillStyle = `rgba(255, 236, 204, ${((wave - 0.55) * 0.5).toFixed(3)})`;
        ctx.fillRect(dx, dy, cell + 0.6, cell + 0.6);
      } else if (wave < 0.4) {
        ctx.fillStyle = `rgba(6, 8, 12, ${((0.4 - wave) * 0.35).toFixed(3)})`;
        ctx.fillRect(dx, dy, cell + 0.6, cell + 0.6);
      }
    }
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  drawTiles(t);
  // Several sources are near-black; screen a warm tone over the sheet so every tile
  // stays legible inside the letterforms.
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = 'rgba(150, 140, 120, 0.42)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.font = `800 ${fontPx}px "Mona Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(HEADLINE, W / 2, H * 0.5);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(233, 236, 242, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.strokeText(HEADLINE, W / 2, H * 0.5);
}

document.fonts.ready.then(() => {
  layout();
  function frame(ms) {
    render(ms / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});
window.addEventListener('resize', layout);
