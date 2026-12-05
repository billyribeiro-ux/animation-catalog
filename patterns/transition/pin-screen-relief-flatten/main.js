/**
 * Pin-screen relief transition.
 *
 * On one click, a bed of several thousand brass pins pushes through from behind the old
 * page — a wave running out from the clicked corner — until the new page stands as a
 * glittering nail-bed relief. After a short hold every pin retracts flush while the flat
 * new page crossfades underneath. The relief is a 2D canvas: pin heights are sampled once
 * from a canvas replica of the destination page, so the sculpture and the flat page share
 * one composition.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 72; // pins across the frame
const WAVE_SECONDS = 0.3; // stagger of the push wave from the clicked corner
const GROW_SECONDS = 0.4; // seconds an individual pin takes to rise
const HOLD_SECONDS = 0.55; // the formed relief holds before retracting
const RETRACT_SECONDS = 0.35; // seconds for the whole bed to fall flush
const HEIGHT_GAMMA = 0.6; // contrast of the height field; low keeps type blocks tall
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-pins]');
const ctx = canvas.getContext('2d');
const pageA = document.querySelector('[data-page-a]');
const pageB = document.querySelector('[data-page-b]');
const button = document.querySelector('[data-go]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let unit = 1;
let fieldA = null;
let fieldB = null;
let anim = null;
let assetsReady = false;

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const outQuad = (t) => 1 - (1 - t) * (1 - t);
const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const RETRACT_START = WAVE_SECONDS + GROW_SECONDS + HOLD_SECONDS;
const RETRACT_END = RETRACT_START + RETRACT_SECONDS;
const CROSS_START = 0.45; // the flat destination page fades in while the bed rises
const CROSS_END = RETRACT_START;

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function brass(hh) {
  const dark = [92, 66, 28];
  const mid = [172, 130, 58];
  const lite = [235, 202, 122];
  const c = hh < 0.5 ? mix(dark, mid, hh / 0.5) : mix(mid, lite, (hh - 0.5) / 0.5);
  return `rgb(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0})`;
}

function setupCanvas() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.55, Math.min(W / 1280, H / 720));
}

function headSize() {
  return Math.min(96 * unit, W * 0.066);
}

// Canvas replica of each page, used only to sample the height field.
function drawReplica(g, toB, imgs) {
  const a = toB
    ? {
        bg: '#1a150e',
        accent: '#d9a84e',
        h1a: 'Brass in',
        h1b: 'relief',
        lede: ['Three thousand heads rise through the board', 'and the page arrives in metal.'],
        img: imgs.img07,
      }
    : {
        bg: '#171210',
        accent: '#d3743f',
        h1a: 'Flat as a',
        h1b: 'catalogue',
        lede: ['Ninety years of prints pinned under glass.', 'Nothing in this room casts a shadow.'],
        img: imgs.img02,
      };
  g.fillStyle = a.bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255, 255, 255, 0.045)';
  g.fillRect(0, 0, W, H);
  const x = W * 0.07;
  const size = headSize();
  let y = H * 0.28;
  // fat, glowing strokes so the shapes survive box-downsampling into the pin grid
  g.shadowColor = 'rgba(242, 232, 212, 0.9)';
  g.shadowBlur = 12 * unit;
  g.fillStyle = a.accent;
  g.font = `600 ${13 * unit}px "Inter Var", sans-serif`;
  g.fillText('THE PIN ROOMS', x, y);
  y += size * 1.2;
  g.fillStyle = '#f2e8d4';
  g.font = `400 ${size}px "Lora Var", Georgia, serif`;
  g.fillText(a.h1a, x, y);
  y += size * 1.04;
  g.fillStyle = a.accent;
  g.fillText(a.h1b, x, y);
  y += size * 0.95;
  g.fillStyle = 'rgba(210, 198, 178, 0.9)';
  g.font = `400 ${19 * unit}px "Inter Var", sans-serif`;
  a.lede.forEach((line) => {
    g.fillText(line, x, y);
    y += 30 * unit;
  });
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  const px = W * 0.92 - W * 0.34;
  const py = H * 0.19;
  const pw = W * 0.34;
  const ph = H * 0.58;
  g.fillStyle = '#efe6d4';
  g.fillRect(px, py, pw, ph);
  if (a.img && a.img.complete && a.img.naturalWidth) {
    g.drawImage(a.img, px, py, pw, ph);
  }
  g.fillStyle = 'rgba(10, 6, 3, 0.25)';
  g.fillRect(px, py, pw, ph * 0.12);
}

function makeField(toB, imgs) {
  const rows = Math.max(2, Math.round((COLS * H) / W));
  const off = document.createElement('canvas');
  off.width = Math.max(2, W);
  off.height = Math.max(2, H);
  const g = off.getContext('2d');
  drawReplica(g, toB, imgs);
  // box-downsample the replica into the pin grid, so each pin carries its block's
  // average luminance and the page's shapes stay readable at pin resolution
  const small = document.createElement('canvas');
  small.width = COLS;
  small.height = rows;
  const sg = small.getContext('2d');
  sg.imageSmoothingEnabled = true;
  sg.imageSmoothingQuality = 'high';
  sg.drawImage(off, 0, 0, COLS, rows);
  const data = sg.getImageData(0, 0, COLS, rows).data;
  const cw = W / COLS;
  const ch = H / rows;
  const hs = new Float32Array(COLS * rows);
  for (let i = 0; i < COLS * rows; i++) {
    const lum = (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) / 255;
    hs[i] = 0.07 + 0.93 * Math.pow(lum, HEIGHT_GAMMA);
  }
  return { hs, cols: COLS, rows, cw, ch };
}

function renderPins(elapsed, toB) {
  const field = toB ? fieldB : fieldA;
  if (!field) return;
  const { hs, cols, rows, cw, ch } = field;
  ctx.clearRect(0, 0, W, H);
  const ox = W * 0.11;
  const oy = H * 0.9;
  const maxD = Math.hypot(W - ox, oy);
  for (let ry = 0; ry < rows; ry++) {
    for (let cx = 0; cx < cols; cx++) {
      const i = ry * cols + cx;
      const h0 = hs[i];
      const px0 = (cx + 0.5) * cw;
      const py0 = (ry + 0.5) * ch;
      const d = Math.hypot(px0 - ox, py0 - oy) / maxD;
      const lp = outQuad(clamp01((elapsed - d * WAVE_SECONDS) / GROW_SECONDS));
      const rr = inOut(clamp01((elapsed - RETRACT_START) / RETRACT_SECONDS));
      const hh = h0 * lp * (1 - rr);
      if (hh < 0.04) continue;
      const s = cw * 0.58 * (0.5 + 0.5 * hh);
      const px = px0 + cw * 0.09 * hh;
      const py = py0 + ch * 0.09 * hh;
      ctx.fillStyle = brass(hh);
      ctx.fillRect(px - s / 2, py - s / 2, s, s);
      if (hh > 0.5) {
        ctx.fillStyle = `rgba(255, 243, 206, ${0.2 + 0.45 * hh})`;
        ctx.fillRect(px - s / 2, py - s / 2, s * 0.5, s * 0.38);
      }
      if (hh > 0.8) {
        const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 14 + i * 2.13));
        ctx.fillStyle = `rgba(255, 253, 240, ${a})`;
        ctx.fillRect(px + s * 0.1, py - s * 0.55, 2.6, 2.6);
      }
    }
  }
}

function tick(now) {
  if (!anim) return;
  const el = (now - anim.t0) / 1000;
  renderPins(el, anim.toB);
  const fade = clamp01((el - CROSS_START) / (CROSS_END - CROSS_START));
  const dest = anim.toB ? pageB : pageA;
  const src = anim.toB ? pageA : pageB;
  dest.style.opacity = String(fade);
  dest.style.visibility = fade > 0 ? 'visible' : 'hidden';
  src.style.opacity = String(1 - fade);
  let veil = el < 0.12 ? el / 0.12 : 1;
  if (el > RETRACT_END) veil = Math.max(0, 1 - (el - RETRACT_END) / 0.16);
  canvas.style.opacity = String(veil);
  if (el >= RETRACT_END + 0.18) {
    canvas.style.opacity = '0';
    ctx.clearRect(0, 0, W, H);
    dest.style.opacity = '1';
    dest.style.visibility = 'visible';
    src.style.opacity = '0';
    src.style.visibility = 'hidden';
    anim = null;
    return;
  }
  requestAnimationFrame(tick);
}

function run(toB) {
  if (anim) return;
  if (!fieldA || !fieldB) buildFields();
  const src = toB ? pageA : pageB;
  const dest = toB ? pageB : pageA;
  src.style.opacity = '1';
  src.style.visibility = 'visible';
  dest.style.opacity = '0';
  dest.style.visibility = 'hidden';
  button.textContent = toB ? 'Lower it again' : 'Raise the bed';
  anim = { t0: performance.now(), toB };
  requestAnimationFrame(tick);
}

const img07 = new Image();
img07.src = '/assets/abstract-07.jpg';
const img02 = new Image();
img02.src = '/assets/abstract-02.jpg';

function buildFields() {
  fieldA = makeField(false, { img02, img07 });
  fieldB = makeField(true, { img02, img07 });
}

setupCanvas();
Promise.all([
  document.fonts.ready,
  Promise.all([img07.decode(), img02.decode()]).catch(() => {}),
]).then(() => {
  assetsReady = true;
  buildFields();
});
window.addEventListener('resize', () => {
  setupCanvas();
  if (assetsReady) buildFields();
  if (!anim) ctx.clearRect(0, 0, W, H);
});

button.addEventListener('click', () => {
  run(pageB.style.visibility !== 'visible');
});
