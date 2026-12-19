/**
 * CD-ROM diffraction read. The disc is a prerendered polar remap: its data side carries an
 * iridescent diffraction surface (hue keyed to radius and angle, with interference rings)
 * and the photograph remapped around the hub as the label. Scroll turns the disc under a
 * fixed read head and walks the lens inward: an annulus of photograph is revealed behind
 * the head, a glow lights the sector under the lens, and the diffraction hue drifts as
 * tracks pass — until the rainbow has collapsed into the flat label photo at rest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHOTO_URL = '/assets/abstract-07.jpg';
const TRACK_VH = 520; // page height in viewport heights
const TURNS = 2.75; // disc revolutions over the full scroll
const HUE_SHIFT = 100; // degrees of diffraction hue drift across the read
const TRACKS = 220; // readable tracks, outer to inner
const READ_END = 0.94; // scroll progress by which the read is complete and the disc rests
const FACE_PX = 640; // prerendered face resolution
const DATA_OUTER_F = 0.958; // data-side outer radius, as a fraction of the disc
const DATA_INNER_F = 0.303; // mirror-band edge, as a fraction of the disc
const HOLE_F = 0.145; // spindle hole, as a fraction of the disc
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readEl = document.querySelector('[data-read]');
const trackEl = document.querySelector('[data-tracknum]');
const radiusEl = document.querySelector('[data-radius]');
const fillEl = document.querySelector('[data-fill]');
const chipEl = document.querySelector('[data-chip]');
const scrollTrack = document.querySelector('[data-scrolltrack]');

scrollTrack.style.height = `${TRACK_VH}vh`;

let W = 320;
let H = 240;
let R = 200;
let DATA_OUTER = 190;
let DATA_INNER = 60;
let CX = 200;
let CY = 150;

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  R = Math.min(H * 0.4, W * 0.225);
  DATA_OUTER = R * DATA_OUTER_F;
  DATA_INNER = R * DATA_INNER_F;
  CX = W * 0.64;
  CY = H * 0.47;
}
layout();
window.addEventListener('resize', layout);

// --- Prerendered faces ------------------------------------------------------------------------
const FACE = FACE_PX;
const FR = FACE / 2;
const rainbowFace = document.createElement('canvas');
const photoFace = document.createElement('canvas');
const hub = document.createElement('canvas');
let ready = false;
let lastDrawn = -1;

function buildFaces(photoData) {
  rainbowFace.width = FACE;
  rainbowFace.height = FACE;
  photoFace.width = FACE;
  photoFace.height = FACE;
  const rctx = rainbowFace.getContext('2d');
  const pctx = photoFace.getContext('2d');
  const rimg = rctx.createImageData(FACE, FACE);
  const pimg = pctx.createImageData(FACE, FACE);
  const rd = rimg.data;
  const pd = pimg.data;
  for (let y = 0; y < FACE; y++) {
    for (let x = 0; x < FACE; x++) {
      const nx = (x - FR + 0.5) / FR;
      const ny = (y - FR + 0.5) / FR;
      const nr = Math.hypot(nx, ny);
      if (nr > DATA_OUTER_F || nr < DATA_INNER_F - 0.004) continue;
      const ang = Math.atan2(ny, nx);
      const i = (y * FACE + x) * 4;
      // The label photo, remapped around the hub.
      const pr = clamp(nr / DATA_OUTER_F, 0, 1);
      const px = clamp(Math.round(800 + Math.cos(ang) * pr * 770), 0, 1599);
      const py = clamp(Math.round(500 + Math.sin(ang) * pr * 470), 0, 999);
      const pi = (py * 1600 + px) * 4;
      pd[i] = photoData[pi];
      pd[i + 1] = photoData[pi + 1];
      pd[i + 2] = photoData[pi + 2];
      pd[i + 3] = 255;
      // The diffraction surface: hue keyed to radius and angle, with interference rings.
      const hue = nr * 520 + 55 * Math.sin(ang * 3 + nr * 9) + 130 * Math.sin(ang * 2 - nr * 16);
      const light = clamp(0.62 + 0.18 * Math.sin(nr * 95) + 0.06 * Math.sin(nr * 230), 0.3, 0.88);
      const rgb = hsl(hue, 0.62, light);
      rd[i] = rgb[0];
      rd[i + 1] = rgb[1];
      rd[i + 2] = rgb[2];
      rd[i + 3] = 255;
    }
  }
  rctx.putImageData(rimg, 0, 0);
  pctx.putImageData(pimg, 0, 0);

  // The hub: mirror band with radial streaks around a spindle hole.
  const HS = 176;
  hub.width = HS;
  hub.height = HS;
  const hctx = hub.getContext('2d');
  const himg = hctx.createImageData(HS, HS);
  const hd = himg.data;
  for (let y = 0; y < HS; y++) {
    for (let x = 0; x < HS; x++) {
      const nx = (x - HS / 2 + 0.5) / (HS / 2);
      const ny = (y - HS / 2 + 0.5) / (HS / 2);
      const hr = Math.hypot(nx, ny);
      const i = (y * HS + x) * 4;
      if (hr <= HOLE_F / DATA_INNER_F) {
        // The spindle hole: the dark page shows through it.
        hd[i] = 10;
        hd[i + 1] = 11;
        hd[i + 2] = 14;
        hd[i + 3] = 255;
        continue;
      }
      if (hr > 1) continue;
      const ang = Math.atan2(ny, nx);
      let v = 158 + 26 * Math.sin(ang * 7 + hr * 9) + 12 * Math.sin(ang * 3 - hr * 4);
      if (hr > 0.94) v *= 0.7;
      if (hr < 0.56) v *= 0.86;
      hd[i] = v;
      hd[i + 1] = v + 3;
      hd[i + 2] = v + 8;
      hd[i + 3] = 255;
    }
  }
  hctx.putImageData(himg, 0, 0);
  ready = true;
}

const img = new Image();
img.src = PHOTO_URL;
function prepare() {
  const off = document.createElement('canvas');
  off.width = 1600;
  off.height = 1000;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(img, 0, 0, 1600, 1000);
  buildFaces(octx.getImageData(0, 0, 1600, 1000).data);
  // The faces just arrived: repaint the current state even if the scroll has not moved.
  lastDrawn = -1;
  renderNow();
}
if (img.complete && img.naturalWidth) prepare();
else {
  img.onload = prepare;
  img.onerror = () => {};
}

// --- Drawing ----------------------------------------------------------------------------------
let lastRead = '';
let lastTrack = -1;
let lastRadius = '';

function drawHead(rHead, p) {
  const lx = CX;
  const ly = CY - rHead;

  // Arm and mount at the top edge.
  ctx.fillStyle = '#232932';
  ctx.fillRect(CX + 198, 0, 68, 12);
  ctx.strokeStyle = '#2a313b';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CX + 232, 8);
  ctx.lineTo(lx + 26, ly - 20);
  ctx.stroke();
  ctx.strokeStyle = '#3a4350';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(CX + 232, 8);
  ctx.lineTo(lx + 26, ly - 20);
  ctx.stroke();

  // Housing, lens glass, crosshair, LED.
  ctx.beginPath();
  ctx.roundRect(lx - 30, ly - 24, 60, 48, 8);
  ctx.fillStyle = '#1a1f26';
  ctx.fill();
  ctx.strokeStyle = '#39414d';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const glass = ctx.createRadialGradient(lx, ly, 0, lx, ly, 17);
  glass.addColorStop(0, '#bfe3ff');
  glass.addColorStop(0.55, '#2c4a63');
  glass.addColorStop(1, '#101d28');
  ctx.beginPath();
  ctx.arc(lx, ly, 17, 0, Math.PI * 2);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(230, 240, 255, 0.55)';
  ctx.beginPath();
  ctx.moveTo(lx - 8, ly);
  ctx.lineTo(lx + 8, ly);
  ctx.moveTo(lx, ly - 8);
  ctx.lineTo(lx, ly + 8);
  ctx.stroke();
  ctx.fillStyle = '#ff6247';
  ctx.beginPath();
  ctx.arc(lx + 20, ly - 16, 3, 0, Math.PI * 2);
  ctx.fill();

  // Leader to the readout chip.
  const chipX = lx + 62;
  const chipY = Math.max(14, ly - 66);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lx + 30, ly - 18);
  ctx.lineTo(chipX - 8, chipY + 26);
  ctx.stroke();
  chipEl.style.left = `${Math.round(chipX)}px`;
  chipEl.style.top = `${Math.round(chipY)}px`;

  const track = Math.round(((DATA_OUTER - rHead) / (DATA_OUTER - DATA_INNER)) * TRACKS);
  const mm = (rHead / R) * 60;
  const trackTxt = String(clamp(track, 0, TRACKS)).padStart(3, '0');
  const radiusTxt = mm.toFixed(1);
  if (trackTxt !== lastTrack) {
    lastTrack = trackTxt;
    trackEl.textContent = trackTxt;
  }
  if (radiusTxt !== lastRadius) {
    lastRadius = radiusTxt;
    radiusEl.textContent = radiusTxt;
  }
  const readTxt = `${String(Math.round(p * 100)).padStart(3, '0')}% · TRACK ${trackTxt}/${TRACKS}`;
  if (readTxt !== lastRead) {
    lastRead = readTxt;
    readEl.textContent = readTxt;
    fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
  }
}

function draw(p) {
  ctx.fillStyle = '#0b0c0f';
  ctx.fillRect(0, 0, W, H);

  const th = p * TURNS * Math.PI * 2;
  const rHead = lerp(DATA_OUTER, DATA_INNER, smooth(Math.min(1, p / READ_END)));

  ctx.save();
  ctx.translate(CX, CY);

  // Disc body and rim.
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fillStyle = '#14171d';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, R - 2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (ready) {
    // The disc face turns with the disc: diffraction under it, the read label on top.
    ctx.save();
    ctx.rotate(th);
    ctx.filter = `hue-rotate(${(p * HUE_SHIFT).toFixed(1)}deg)`;
    ctx.drawImage(rainbowFace, -R, -R, R * 2, R * 2);
    ctx.filter = 'none';
    if (rHead <= DATA_INNER + 0.5) {
      // The read is complete: the flat label photo covers the whole data side.
      ctx.drawImage(photoFace, -R, -R, R * 2, R * 2);
    } else if (rHead < DATA_OUTER - 0.5) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, DATA_OUTER, 0, Math.PI * 2);
      ctx.arc(0, 0, rHead, 0, Math.PI * 2, true);
      ctx.clip();
      ctx.drawImage(photoFace, -R, -R, R * 2, R * 2);
      ctx.restore();
    }
    ctx.restore();

    // The sector under the lens lights up.
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(0, -rHead, 0, 0, -rHead, R * 0.24);
    glow.addColorStop(0, 'rgba(190, 224, 255, 0.42)');
    glow.addColorStop(1, 'rgba(190, 224, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -rHead, R * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150, 200, 255, 0.07)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, Math.min(DATA_OUTER, rHead + R * 0.1), -Math.PI / 2 - 0.24, -Math.PI / 2 + 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // Mirror band and spindle hole.
    ctx.save();
    ctx.rotate(th);
    ctx.drawImage(hub, -DATA_INNER, -DATA_INNER, DATA_INNER * 2, DATA_INNER * 2);
    ctx.restore();
  }

  ctx.restore();

  drawHead(rHead, p);
}

// --- Loop -------------------------------------------------------------------------------------
function progress() {
  const max = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
  return clamp((window.scrollY || window.pageYOffset || 0) / max, 0, 1);
}

function renderNow() {
  const p = progress();
  if (p !== lastDrawn) {
    lastDrawn = p;
    draw(p);
  }
}
// The frame is a pure function of scroll progress: paint it the moment the scroll moves,
// not only on the next animation frame, so the canvas never trails the readouts.
window.addEventListener('scroll', renderNow, { passive: true });
function frame() {
  renderNow();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
