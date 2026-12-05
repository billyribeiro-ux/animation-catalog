/**
 * Photogram: cameraless exposure. An enlarger beam floods sensitised paper laid with
 * silhouettes — a fern, a hand, a wine glass, leaves. Scroll runs the print: the beam
 * darkens the exposed ground while blocked shapes bloom white with a scattered halo,
 * then a developer bath sweeps up the sheet turning latent into a tonal photograph,
 * and a final fix settles contrast. Everything is a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EXPOSE_TO = 0.42; // scroll fraction where the beam finishes its exposure
const DEV_FROM = 0.46;  // where the developer bath starts rising
const DEV_TO = 0.86;    // where the sheet is fully developed
const FIX_FROM = 0.88;  // where the fix starts cleaning contrast
const BEAM_SECONDS = 46; // wall-clock seconds the timer counts across the scroll
const SW = 480;         // process resolution (paper is 2:1)
const SH = 240;
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cone = document.querySelector('[data-cone]');
const phaseEl = document.querySelector('[data-phase]');
const timerEl = document.querySelector('[data-timer]');
const expoEl = document.querySelector('[data-expo]');
const devEl = document.querySelector('[data-dev]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const N = SW * SH;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth01 = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, x) => smooth01(clamp((x - a) / (b - a), 0, 1));

let Be = null;   // beam intensity per pixel
let O = null;    // object mask per pixel (0 or 1)
let B = null;    // scattered bloom halo per pixel
let P = null;    // developed print target, RGBA
let W = 2;
let H = 2;
let drawnP = -1;
let lastPhase = '';

// The arrangement, drawn twice: solid into the mask, toned into the print.
function drawArrangement(g, mode) {
  const mask = mode === 'mask';
  const fill = (c) => {
    g.fillStyle = mask ? '#ffffff' : c;
  };
  const stroke = (c, w) => {
    g.strokeStyle = mask ? '#ffffff' : c;
    g.lineWidth = w;
  };

  // Fern frond, lower left, arcing up.
  g.save();
  g.beginPath();
  g.moveTo(52, 218);
  g.quadraticCurveTo(96, 142, 150, 52);
  if (mask) {
    stroke('#fff', 5);
  } else {
    stroke('#7e7e78', 4.5);
  }
  g.stroke();
  for (let t = 0.08; t < 0.94; t += 0.055) {
    const x = (1 - t) * (1 - t) * 52 + 2 * (1 - t) * t * 96 + t * t * 150;
    const y = (1 - t) * (1 - t) * 218 + 2 * (1 - t) * t * 142 + t * t * 52;
    const ang = -0.62 + t * 1.15;
    const len = 36 * (1 - t * 0.62);
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(x, y, len * 0.5, 4.6, ang + side * 1.15, 0, Math.PI * 2);
      fill(mask ? '#fff' : t < 0.5 ? '#9a9a92' : '#8a8a82');
      g.fill();
    }
  }
  g.restore();

  // Hand, centre, palm up out of the bottom edge.
  const skin = (c) => (mask ? '#ffffff' : c);
  const capsule = (x1, y1, x2, y2, r, c) => {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.lineWidth = r * 2;
    g.lineCap = 'round';
    stroke(skin(c), r * 2);
    g.stroke();
  };
  capsule(222, 176, 246, 244, 22, '#76766f');            // wrist into the frame edge
  capsule(208, 128, 202, 86, 11, '#9c9c94');             // index
  capsule(222, 124, 220, 76, 11.5, '#a2a29a');           // middle
  capsule(236, 128, 238, 82, 11, '#9c9c94');             // ring
  capsule(249, 134, 256, 96, 9.5, '#94948c');            // little
  capsule(252, 152, 286, 126, 12.5, '#8e8e86');          // thumb
  g.beginPath();
  g.roundRect(198, 124, 62, 64, 20);
  fill(skin('#8a8a82'));
  g.fill();

  // Eucalyptus sprig, upper middle.
  g.beginPath();
  g.moveTo(252, 58);
  g.quadraticCurveTo(282, 78, 314, 62);
  stroke(mask ? '#fff' : '#82827a', 3.5);
  g.stroke();
  const sprig = [
    [262, 66, 10], [276, 74, 12], [292, 76, 11], [306, 70, 9.5], [284, 62, 8.5],
  ];
  for (const [x, y, r] of sprig) {
    g.beginPath();
    g.ellipse(x, y, r, r * 0.82, 0.4, 0, Math.PI * 2);
    fill(mask ? '#fff' : '#94948c');
    g.fill();
  }

  // Wine glass, right.
  g.beginPath();
  g.moveTo(336, 74);
  g.bezierCurveTo(336, 118, 348, 138, 362, 148);
  g.lineTo(362, 178);
  g.lineTo(390, 178);
  g.lineTo(390, 148);
  g.bezierCurveTo(404, 138, 416, 118, 416, 74);
  g.closePath();
  fill(mask ? '#fff' : 'rgba(236, 236, 230, 0.42)');
  g.fill();
  if (!mask) {
    g.beginPath();
    g.ellipse(376, 74, 40, 6, 0, 0, Math.PI * 2);
    stroke('rgba(250, 250, 245, 0.92)', 3);
    g.stroke();
    stroke('rgba(250, 250, 245, 0.5)', 2);
    g.beginPath();
    g.moveTo(336, 76);
    g.bezierCurveTo(336, 118, 348, 138, 362, 148);
    g.stroke();
    g.beginPath();
    g.moveTo(416, 76);
    g.bezierCurveTo(416, 118, 404, 138, 390, 148);
    g.stroke();
    g.beginPath();
    g.roundRect(358, 148, 36, 30, 3);
    fill('rgba(230, 230, 224, 0.55)');
    g.fill();
    g.beginPath();
    g.ellipse(376, 180, 34, 5.5, 0, 0, Math.PI * 2);
    fill('rgba(244, 244, 238, 0.85)');
    g.fill();
  } else {
    g.beginPath();
    g.ellipse(376, 180, 34, 5.5, 0, 0, Math.PI * 2);
    fill('#fff');
    g.fill();
  }

  // Two scattered leaves, bottom middle.
  const leaf = (x, y, rot, s, tone) => {
    g.beginPath();
    g.ellipse(x, y, 26 * s, 10 * s, rot, 0, Math.PI * 2);
    fill(mask ? '#fff' : tone);
    g.fill();
    if (!mask) {
      g.beginPath();
      g.moveTo(x - Math.cos(rot) * 24 * s, y - Math.sin(rot) * 24 * s);
      g.lineTo(x + Math.cos(rot) * 24 * s, y + Math.sin(rot) * 24 * s);
      stroke('rgba(60, 60, 56, 0.5)', 1.6);
      g.stroke();
    }
  };
  leaf(300, 196, -0.45, 1, '#8e8e86');
  leaf(318, 214, 0.85, 0.72, '#82827a');
}

let noiseImg = null;

function buildStatic() {
  const maskCv = document.createElement('canvas');
  maskCv.width = SW;
  maskCv.height = SH;
  const mg = maskCv.getContext('2d');
  drawArrangement(mg, 'mask');
  const mData = mg.getImageData(0, 0, SW, SH).data;

  const blurCv = document.createElement('canvas');
  blurCv.width = SW;
  blurCv.height = SH;
  const bg = blurCv.getContext('2d');
  bg.filter = 'blur(6px)';
  bg.drawImage(maskCv, 0, 0);
  bg.filter = 'none';
  const bData = bg.getImageData(0, 0, SW, SH).data;

  // The developed print: textured ground, toned objects, soft haloes.
  const printCv = document.createElement('canvas');
  printCv.width = SW;
  printCv.height = SH;
  const pg = printCv.getContext('2d');
  const ground = pg.createLinearGradient(0, 0, 0, SH);
  ground.addColorStop(0, '#3a3a37');
  ground.addColorStop(0.55, '#2f2f2c');
  ground.addColorStop(1, '#262624');
  pg.fillStyle = ground;
  pg.fillRect(0, 0, SW, SH);
  if (noiseImg) {
    pg.globalAlpha = 0.16;
    pg.globalCompositeOperation = 'overlay';
    pg.drawImage(noiseImg, 0, 0, SW, SH);
    pg.globalAlpha = 1;
    pg.globalCompositeOperation = 'source-over';
  }
  drawArrangement(pg, 'tonal');
  pg.globalAlpha = 0.24;
  pg.globalCompositeOperation = 'lighter';
  pg.drawImage(blurCv, 0, 0);
  pg.globalAlpha = 1;
  pg.globalCompositeOperation = 'source-over';
  const vig = pg.createRadialGradient(SW / 2, SH / 2, SW * 0.22, SW / 2, SH / 2, SW * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.5)');
  pg.fillStyle = vig;
  pg.fillRect(0, 0, SW, SH);
  P = pg.getImageData(0, 0, SW, SH).data;

  // Beam + masks.
  Be = new Float32Array(N);
  O = new Float32Array(N);
  B = new Float32Array(N);
  const cx = SW * 0.5;
  for (let y = 0; y < SH; y++) {
    const v = y / SH;
    const spread = (0.08 + 0.38 * Math.pow(v, 0.75)) * SW;
    const vy = 0.6 + 0.4 * (1 - v);
    for (let x = 0; x < SW; x++) {
      const i = y * SW + x;
      const dx = Math.abs(x - cx);
      const edge = 1 - smooth01(clamp((dx - spread * 0.68) / (spread * 0.32), 0, 1));
      const core = 1 + 0.28 * (1 - clamp(dx / spread, 0, 1));
      Be[i] = clamp(edge * vy * core, 0, 1);
      O[i] = mData[i * 4] / 255;
      B[i] = bData[i * 4] / 255;
    }
  }
}

const out = new ImageData(SW, SH);
const proc = document.createElement('canvas');
proc.width = SW;
proc.height = SH;
const procCtx = proc.getContext('2d');

function draw(p) {
  if (!Be) return;
  const d = out.data;
  const expo = smooth01(clamp(p / EXPOSE_TO, 0, 1));
  const devT = smooth(DEV_FROM, DEV_TO, p);
  const fix = smooth(FIX_FROM, 0.985, p);
  const devLine = SH * (1.06 - devT * 1.14);
  const contrast = 1 + fix * 0.13;
  for (let y = 0; y < SH; y++) {
    let dv = 0;
    if (devT >= 1) dv = 1;
    else if (devT > 0.001) dv = smooth01(clamp((y - (devLine - 16)) / 34, 0, 1));
    const meniscus =
      devT > 0.001 && devT < 1 && Math.abs(y - devLine) < 13
        ? (1 - Math.abs(y - devLine) / 13) * 44
        : 0;
    for (let x = 0; x < SW; x++) {
      const i = y * SW + x;
      const latent = clamp(1 - expo * (Be[i] * 1.12 * (1 - O[i]) + B[i] * 0.5), 0, 1);
      const lr = latent * 230 + 26;
      const lg = latent * 118 + 16;
      const lb = latent * 72 + 10;
      const j = i * 4;
      const pr = P[j];
      const pg = P[j + 1];
      const pb = Math.min(255, P[j + 2] * 1.04 + 3);
      let r = lr + (pr - lr) * dv + meniscus;
      let g = lg + (pg - lg) * dv + meniscus;
      let b = lb + (pb - lb) * dv + meniscus;
      if (fix > 0) {
        r = (r - 118) * contrast + 118 + fix * 5;
        g = (g - 118) * contrast + 118 + fix * 5;
        b = (b - 118) * contrast + 118 + fix * 5;
      }
      d[j] = r;
      d[j + 1] = g;
      d[j + 2] = b;
      d[j + 3] = 255;
    }
  }
  procCtx.putImageData(out, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(proc, 0, 0, W, H);

  cone.style.opacity = (0.9 * (1 - smooth(EXPOSE_TO, EXPOSE_TO + 0.13, p))).toFixed(3);
  expoEl.style.transform = `scaleX(${expo.toFixed(3)})`;
  devEl.style.transform = `scaleX(${devT.toFixed(3)})`;
  const secs = p * BEAM_SECONDS;
  timerEl.textContent = `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}.${Math.floor((secs * 10) % 10)}`;
  const phase = p < DEV_FROM ? 'exposing' : p < DEV_TO ? 'developing' : 'fixed';
  if (phase !== lastPhase) {
    lastPhase = phase;
    phaseEl.textContent = phase;
  }
}

function layout() {
  const box = canvas.getBoundingClientRect();
  W = Math.max(2, Math.round(box.width * DPR));
  H = Math.max(2, Math.round(box.height * DPR));
  canvas.width = W;
  canvas.height = H;
}

function progress() {
  const max = Math.max(1, track.offsetHeight - window.innerHeight);
  return clamp(window.scrollY / max, 0, 1);
}

function frame() {
  const p = progress();
  if (Math.abs(p - drawnP) > 0.0006) {
    drawnP = p;
    draw(p);
  }
  requestAnimationFrame(frame);
}

// The noise texture dresses the developed ground; draw the first frame as soon as the
// static arrays exist, and rebuild once the texture arrives.
async function build() {
  buildStatic();
  layout();
  drawnP = -1;
  draw(progress());
  await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      noiseImg = img;
      resolve();
    };
    img.onerror = resolve;
    img.src = '/assets/noise.png';
  });
  buildStatic();
  drawnP = -1;
}

layout();
build();
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  layout();
  drawnP = -1;
});
