/**
 * Transparency-key decode. The cipher plate hides a photograph in its even stripes,
 * interleaved with drifting noise. A glass key transparence carries the matching slit
 * pattern: wherever its slits meet the cipher's photo stripes, the photograph snaps into
 * register; anywhere else the glass shows only frosted noise. Dragging is 1:1 with the
 * pointer, with a magnetic seat into exact register.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 10; // px of the cipher's stripe period (also the key's)
const PHOTO_DUTY = 6; // px of photo stripe per period; the rest is noise
const PARK = 275; // px the key rests right of register: half a period off, so it starts encrypted
const DRAG = 265; // px the gate drags left; the glass ends one period off and the seat closes it
const SEAT_RANGE = 12; // px within which the key magnetically seats into exact register
const DRIFT = 9; // px/s the cipher noise drifts
const PHOTO = '/assets/abstract-05.jpg';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const key = document.querySelector('[data-key]');
const plateFrame = document.querySelector('[data-plate]');
const offEl = document.querySelector('[data-off]');
const stateEl = document.querySelector('[data-state]');
const chip = document.querySelector('.chip');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sstep = (a, b, x) => {
  const c = clamp01((x - a) / (b - a));
  return c * c * (3 - 2 * c);
};
const pad3 = (v) => String(Math.max(0, Math.round(v))).padStart(3, '0');

let W = 1;
let H = 1;
let plate = { x: 0, y: 0, w: 0, h: 0 };
let photoCanvas = null;
let ghost = null;
let raw = PARK; // pointer-driven offset from register, px
let disp = PARK; // eased offset the glass actually shows
let dragging = false;
let startX = 0;
let startRaw = PARK;

// frosted bars tile, drawn back over the decoded photo so only slits show it
const frostTile = document.createElement('canvas');
frostTile.width = PERIOD;
frostTile.height = 4;
const ftc = frostTile.getContext('2d');
ftc.fillStyle = 'rgba(226, 238, 246, 0.88)';
ftc.fillRect(PHOTO_DUTY, 0, PERIOD - PHOTO_DUTY, 4);
const frostPattern = ctx.createPattern(frostTile, 'repeat');

// drifting noise tile
const noiseTile = document.createElement('canvas');
noiseTile.width = 48;
noiseTile.height = 48;
{
  let ns = 7;
  const rnd = () => {
    ns = (ns * 16807) % 2147483647;
    return ns / 2147483647;
  };
  const ntc = noiseTile.getContext('2d');
  for (let y = 0; y < 48; y += 4) {
    for (let x = 0; x < 48; x += 4) {
      const v = 88 + Math.floor(rnd() * 112);
      ntc.fillStyle = `rgb(${v}, ${v - 4}, ${v - 9})`;
      ntc.fillRect(x, y, 4, 4);
    }
  }
}
const noisePattern = ctx.createPattern(noiseTile, 'repeat');

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  plate = { x: W * 0.228, y: H * 0.2333, w: W * 0.5234, h: H * 0.6528 };
  plateFrame.style.left = `${plate.x}px`;
  plateFrame.style.top = `${plate.y}px`;
  plateFrame.style.width = `${plate.w}px`;
  plateFrame.style.height = `${plate.h}px`;
  key.style.left = `${plate.x + disp}px`;
  key.style.top = `${plate.y}px`;
  key.style.width = `${plate.w}px`;
  key.style.height = `${plate.h}px`;
  if (photoCanvas) buildGhost();
}

function buildPhoto() {
  const w = Math.max(2, Math.round(plate.w));
  const h = Math.max(2, Math.round(plate.h));
  photoCanvas = document.createElement('canvas');
  photoCanvas.width = w;
  photoCanvas.height = h;
  const pc = photoCanvas.getContext('2d');
  pc.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 0, 0, w, h);
  buildGhost();
}

// the plate's own stripes carry a faint misregistered ghost of the photograph
function buildGhost() {
  const w = photoCanvas.width;
  const h = photoCanvas.height;
  ghost = document.createElement('canvas');
  ghost.width = w;
  ghost.height = h;
  const gc = ghost.getContext('2d');
  gc.globalAlpha = 0.3;
  gc.beginPath();
  for (let x = 0; x < w; x += PERIOD) gc.rect(x, 0, PHOTO_DUTY, h);
  gc.clip();
  gc.drawImage(photoCanvas, 0, 0);
}

function draw(nowMs) {
  const t = nowMs / 1000;
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = '#23282d';
  ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
  if (ghost) ctx.drawImage(ghost, plate.x, plate.y);

  // drifting noise fills the cipher's uneven stripes
  ctx.save();
  ctx.beginPath();
  for (let x = PHOTO_DUTY; x < plate.w - 1; x += PERIOD) {
    ctx.rect(plate.x + x, plate.y, PERIOD - PHOTO_DUTY, plate.h);
  }
  ctx.clip();
  ctx.fillStyle = '#3a4046';
  ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
  const ox = ((t * DRIFT) % 48 + 48) % 48;
  const oy = (((t * DRIFT * 0.55) % 48) + 48) % 48;
  ctx.translate(ox, oy);
  ctx.fillStyle = noisePattern;
  ctx.fillRect(plate.x - 48, plate.y - 48, plate.w + 96, plate.h + 96);
  ctx.restore();

  // decode: where the glass sits in register, the photograph snaps in under the slits
  const m = (((disp % PERIOD) + PERIOD) % PERIOD);
  const dd = Math.min(m, PERIOD - m);
  const alpha = 1 - sstep(1.0, 2.2, dd);
  const locked = disp < 2.5 && dd < 2.5 && alpha > 0.85;
  key.classList.toggle('locked', locked);

  if (photoCanvas && alpha > 0.01) {
    const kx = plate.x + disp;
    const ix0 = Math.max(kx, plate.x);
    const ix1 = Math.min(kx + plate.w, plate.x + plate.w);
    if (ix1 - ix0 > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ix0, plate.y, ix1 - ix0, plate.h);
      ctx.clip();
      ctx.globalAlpha = alpha * 0.92;
      ctx.drawImage(photoCanvas, plate.x, plate.y);
      ctx.globalAlpha = 1;
      ctx.translate(kx, 0);
      ctx.fillStyle = frostPattern;
      ctx.fillRect(ix0 - kx, plate.y, ix1 - ix0, plate.h);
      ctx.restore();
    }
  }

  offEl.textContent = pad3(disp);
  const state = locked ? 'REGISTER LOCKED' : disp < SEAT_RANGE ? 'SEATING' : 'SEARCHING';
  if (stateEl.textContent !== state) {
    stateEl.textContent = state;
    chip.classList.toggle('ok', locked);
  }
}

key.addEventListener('pointerdown', (e) => {
  dragging = true;
  startX = e.clientX;
  startRaw = raw;
  key.setPointerCapture(e.pointerId);
  e.preventDefault();
});
key.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  raw = Math.min(PARK + 30, Math.max(0, startRaw + (e.clientX - startX)));
});
key.addEventListener('pointerup', () => {
  dragging = false;
});
key.addEventListener('pointercancel', () => {
  dragging = false;
});

new ResizeObserver(layout).observe(hero);
layout();

const img = new Image();
img.onload = () => {
  buildPhoto();
};
img.src = PHOTO;

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  const target = raw < SEAT_RANGE ? 0 : raw;
  disp += (target - disp) * Math.min(1, dt * 30);
  if (Math.abs(disp) < 0.05) disp = 0;
  key.style.left = `${plate.x + disp}px`;
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
