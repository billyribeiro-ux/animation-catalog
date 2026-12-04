/**
 * Sonar ping rings over procedural bathymetric contours. A heightfield built from
 * value noise is rendered once into a contour layer; expanding rings re-light the
 * contours inside their annulus as they pass, and fixed points answer with small
 * returning echoes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PING_PERIOD = 3.2; // seconds between ping origins (two staggered slots)
const PING_SPEED = 300; // px per second the ring front travels
const LEVELS = 14; // contour bands across the heightfield
const RING_TAIL = 30; // width of the lit band behind the front, px
const ECHO_HOLD = 1.1; // seconds a returning echo stays visible
const RANGE_M = 320; // depth scale for the labels
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthEl = document.querySelector('[data-depth]');
const pingsEl = document.querySelector('[data-pings]');
const echoEl = document.querySelector('[data-echo]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let contourLayer = null;
let source = { x: 0, y: 0 };
let echoes = [];
let pingCount = 0;

let seed = 776689;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Value-noise heightfield in [0, 1], three octaves, deterministic per layout.
function heightAt(lattice, x, y) {
  let value = 0;
  let amp = 0.55;
  for (let octave = 0; octave < 3; octave++) {
    const spacing = 120 >> octave;
    const gx = x / spacing;
    const gy = y / spacing;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = gx - ix;
    const fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const at = (lx, ly) => lattice[((ly * 97 + lx) % 5077 + 5077) % 5077];
    const v00 = at(ix, iy);
    const v10 = at(ix + 1, iy);
    const v01 = at(ix, iy + 1);
    const v11 = at(ix + 1, iy + 1);
    const top = v00 + (v10 - v00) * sx;
    const bottom = v01 + (v11 - v01) * sx;
    value += amp * (top + (bottom - top) * sy);
    amp *= 0.55;
  }
  return value / 1.05;
}

function buildContours() {
  const lattice = [];
  for (let i = 0; i < 5077; i++) lattice.push(random());
  const sw = Math.max(160, Math.round(width / 4));
  const sh = Math.max(90, Math.round(height / 4));
  const field = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) field[y * sw + x] = heightAt(lattice, (x * width) / sw, (y * height) / sh);
  }
  contourLayer = document.createElement('canvas');
  contourLayer.width = sw;
  contourLayer.height = sh;
  const cctx = contourLayer.getContext('2d');
  const img = cctx.createImageData(sw, sh);
  const data = img.data;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const band = Math.floor(field[y * sw + x] * LEVELS);
      const left = x > 0 ? Math.floor(field[y * sw + x - 1] * LEVELS) : band;
      const up = y > 0 ? Math.floor(field[(y - 1) * sw + x] * LEVELS) : band;
      if (band !== left || band !== up) {
        const index = (y * sw + x) * 4;
        const bright = band % 4 === 0;
        data[index] = 96;
        data[index + 1] = 178;
        data[index + 2] = 198;
        data[index + 3] = bright ? 235 : 150;
      }
    }
  }
  cctx.putImageData(img, 0, 0);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  source.x = width * 0.6;
  source.y = height * 0.56;
  buildContours();
  echoes = [];
  let s = 31337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const lattice = [];
  for (let i = 0; i < 5077; i++) lattice.push(rand());
  echoes = [];
  for (let i = 0; i < 6; i++) {
    const ex = width * (0.12 + rand() * 0.76);
    const ey = height * (0.12 + rand() * 0.76);
    echoes.push({ x: ex, y: ey, depth: Math.round(heightAt(lattice, ex, ey) * RANGE_M + 30), last: -99, id: 'W-' + String(i + 1).padStart(2, '0') });
  }
}

function render(now) {
  const t = now / 1000;
  const rmax = Math.hypot(width, height);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(contourLayer, 0, 0, width, height);

  let newestEcho = -99;
  for (let slot = 0; slot < 2; slot++) {
    const age = t - Math.floor((t - (slot * PING_PERIOD) / 2) / PING_PERIOD) * PING_PERIOD - (slot * PING_PERIOD) / 2;
    const r = age * PING_SPEED;
    if (r < 0 || r > rmax) continue;
    const fade = 1 - r / rmax;
    // contours re-lit inside the annulus the front is crossing
    ctx.save();
    ctx.beginPath();
    ctx.arc(source.x, source.y, r + 2, 0, Math.PI * 2);
    ctx.arc(source.x, source.y, Math.max(0.1, r - RING_TAIL), 0, Math.PI * 2, true);
    ctx.clip('evenodd');
    ctx.globalAlpha = Math.min(1, fade * 3.2);
    ctx.drawImage(contourLayer, 0, 0, width, height);
    ctx.restore();
    ctx.globalAlpha = 1;
    // the front itself
    ctx.strokeStyle = `rgba(217, 246, 255, ${0.5 * fade})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(source.x, source.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(143, 227, 242, ${0.14 * fade})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(source.x, source.y, Math.max(1, r - 4), 0, Math.PI * 2);
    ctx.stroke();
    // echo points answering as the front crosses them
    for (const point of echoes) {
      const dist = Math.hypot(point.x - source.x, point.y - source.y);
      if (r >= dist - 6 && r <= dist + 10) point.last = t;
      const eAge = t - point.last;
      if (eAge < ECHO_HOLD && eAge >= 0) {
        newestEcho = Math.max(newestEcho, point.last);
        const f = eAge / ECHO_HOLD;
        ctx.strokeStyle = `rgba(255, 196, 107, ${0.85 * (1 - f)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 3 + eAge * 46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 196, 107, ${1 - f})`;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
        if (f < 0.55) {
          ctx.font = '500 10px ' + MONO;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = `rgba(255, 214, 160, ${1 - f * 1.6})`;
          ctx.fillText(`${point.id} ${point.depth} m`, point.x + 10, point.y - 9);
        }
      }
    }
  }

  // ping origin blip
  ctx.fillStyle = 'rgba(217, 246, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(source.x, source.y, 2.6, 0, Math.PI * 2);
  ctx.fill();

  const count = Math.floor(t / ((PING_PERIOD) / 2));
  if (count > pingCount) pingCount = count;
  depthEl.textContent = (148 + Math.sin(t * 0.5) * 9.2).toFixed(1) + ' m';
  pingsEl.textContent = String(pingCount % 1000).padStart(3, '0');
  echoEl.textContent = newestEcho > 0 ? (t - newestEcho).toFixed(1) + ' s' : '—';
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
