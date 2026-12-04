/**
 * Random-dot stereogram with a hidden word. A depth map (the word ORBIT at full depth, a
 * horizon band at mid depth) is encoded into a wallpaper of random dots with the classic
 * single-image stereogram algorithm: each pixel copies the dot SEP columns to its left,
 * where the separation shrinks for near depths. The word rides a slow cycle — surfaces,
 * holds, sinks — by scaling the depth each frame, and the whole rigid wallpaper drifts
 * sideways so the field is never still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_W = 640; // internal resolution, stretched to the viewport by CSS
const RENDER_H = 360;
const EYE = 72; // px between fused dots at zero depth (the lens width)
const STRENGTH = 0.72; // how deep the word rides (0..1 of the eye separation)
const WORD = 'ORBIT';
const RISE = 3.2; // seconds surfacing
const HOLD = 2.6; // seconds held up
const SINK = 3.2; // seconds sinking
const REST = 1.8; // seconds flat before the next cycle
const DRIFT = 14; // px per second the wallpaper slides left
const PALETTE = ['#2a303c', '#3c4656', '#59647a', '#8d99ad', '#c9d2de'];
const GOLD = '#e8b04a'; // rare warm speckle
// ---------------------------------------------------------------------------------------------

const pool = document.querySelector('[data-pool]');
const levelReadout = document.querySelector('[data-level]');
const ctx = pool.getContext('2d');
pool.width = RENDER_W;
pool.height = RENDER_H;

const off = document.createElement('canvas');
off.width = RENDER_W;
off.height = RENDER_H;
const octx = off.getContext('2d');

const img = octx.createImageData(RENDER_W, RENDER_H);
const out32 = new Uint32Array(img.data.buffer);

const to32 = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
};
const pal32 = PALETTE.map(to32);
const gold32 = to32(GOLD);

// Depth map: band at 0.3, word at 1.0, everything else 0. Rebuilt once the display font lands.
const depth = new Float32Array(RENDER_W * RENDER_H);

function buildDepth() {
  const dc = document.createElement('canvas');
  dc.width = RENDER_W;
  dc.height = RENDER_H;
  const d = dc.getContext('2d');
  d.fillStyle = '#000';
  d.fillRect(0, 0, RENDER_W, RENDER_H);
  d.fillStyle = 'rgb(77, 77, 77)'; // horizon band at depth 0.3
  d.fillRect(0, 152, RENDER_W, 62);
  let size = 132;
  d.font = `800 ${size}px "Mona Sans Var", sans-serif`;
  const w = d.measureText(WORD).width;
  const maxW = RENDER_W * 0.64;
  if (w > maxW) {
    size = Math.floor(size * (maxW / w));
    d.font = `800 ${size}px "Mona Sans Var", sans-serif`;
  }
  d.fillStyle = '#fff';
  d.textAlign = 'center';
  d.textBaseline = 'middle';
  d.fillText(WORD, RENDER_W / 2, 184);
  const data = d.getImageData(0, 0, RENDER_W, RENDER_H).data;
  for (let i = 0; i < depth.length; i++) depth[i] = data[i * 4] / 255;
}
buildDepth();
document.fonts.ready.then(buildDepth);

const CYCLE = RISE + HOLD + SINK + REST;
const ease = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
};

function levelAt(now) {
  const p = now % CYCLE;
  if (p < RISE) return ease(p / RISE);
  if (p < RISE + HOLD) return 1;
  if (p < RISE + HOLD + SINK) return 1 - ease((p - RISE - HOLD) / SINK);
  return 0;
}

function render(now) {
  const level = levelAt(now);
  for (let y = 0; y < RENDER_H; y++) {
    const row = y * RENDER_W;
    for (let x = 0; x < RENDER_W; x++) {
      const z = depth[row + x] * level;
      const sep = (EYE - z * EYE * STRENGTH) | 0;
      let c;
      if (x < sep) {
        // white-noise hash of (x, y): unbiased dots, no visible periodicity
        let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + 0x9e3779b9) >>> 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
        h ^= h >>> 16;
        c = (h >>> 11) % 509 === 37 ? gold32 : pal32[(h >>> 8) % pal32.length];
      } else {
        c = out32[row + x - sep];
      }
      out32[row + x] = c;
    }
  }
  octx.putImageData(img, 0, 0);
  const dx = -((now * DRIFT) % RENDER_W);
  ctx.drawImage(off, dx, 0);
  ctx.drawImage(off, dx + RENDER_W, 0);
  levelReadout.textContent = `${String(Math.round(level * 100)).padStart(3, '0')}%`;
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
