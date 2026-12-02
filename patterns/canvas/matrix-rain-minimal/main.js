/**
 * Matrix rain minimal: vertical katakana and hexadecimal glyph streams descending across
 * three parallax depth planes, drawn analytically per frame for razor-sharp phosphor trails
 * and zero muddy canvas smearing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEF';
const LAYERS = [
  { count: 30, size: 12, speed: 5.5, trail: 13, alpha: 0.28 },
  { count: 26, size: 16, speed: 9.2, trail: 17, alpha: 0.58 },
  { count: 16, size: 22, speed: 13.8, trail: 20, alpha: 0.96 },
];
const MUTATE_HZ = 6.5; // glyph flicker frequency in Hz
const HEAD_COLOR = '#e9fff1';
const TRAIL_RGB = [56, 232, 134];
const BG_COLOR = '#040906';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const streamsEl = document.querySelector('[data-streams]');
const clockEl = document.querySelector('[data-clock]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let streams = [];
let glowSprite = null;

// Deterministic PRNG for balanced initial distribution across screen width and depth.
let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function makeGlowSprite() {
  const s = document.createElement('canvas');
  s.width = 64;
  s.height = 64;
  const g = s.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(180, 255, 212, 0.72)');
  grad.addColorStop(0.35, 'rgba(64, 240, 140, 0.26)');
  grad.addColorStop(1, 'rgba(4, 9, 6, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return s;
}

function buildStreams() {
  seed = 4219;
  streams = [];
  for (let l = 0; l < LAYERS.length; l++) {
    const layer = LAYERS[l];
    const step = width / layer.count;
    const rows = Math.ceil(height / (layer.size * 1.18)) + layer.trail + 6;
    for (let i = 0; i < layer.count; i++) {
      const jitter = (rand() - 0.5) * step * 0.55;
      const x = Math.round((i + 0.5) * step + jitter);
      const speed = layer.speed * (0.76 + rand() * 0.52);
      const trail = Math.round(layer.trail * (0.72 + rand() * 0.55));
      const offset = rand() * rows;
      const glyphSeed = Math.floor(rand() * 10000);
      streams.push({ layer: l, x, size: layer.size, stepY: layer.size * 1.18, speed, trail, offset, rows, alpha: layer.alpha, glyphSeed });
    }
  }
  streamsEl.textContent = String(streams.length);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildStreams();
}

function glyphAt(streamSeed, row, tick) {
  const h = (streamSeed * 31 + row * 97 + ((row + streamSeed) % 5 === 0 ? tick * 13 : 0)) >>> 0;
  return GLYPHS[h % GLYPHS.length];
}

function render(now) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, width, height);

  // Subtle vertical scanline grid in background.
  ctx.fillStyle = 'rgba(56, 232, 134, 0.025)';
  for (let x = 64; x < width; x += 96) {
    ctx.fillRect(x, 0, 1, height);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tick = Math.floor(now * MUTATE_HZ);
  const [r, g, b] = TRAIL_RGB;

  for (let l = 0; l < LAYERS.length; l++) {
    const layerSize = LAYERS[l].size;
    ctx.font = `${l === 2 ? 600 : 500} ${layerSize}px ${MONO}`;

    for (let i = 0; i < streams.length; i++) {
      const s = streams[i];
      if (s.layer !== l) continue;

      const headFloat = (s.offset + now * s.speed) % s.rows;
      const headRow = Math.floor(headFloat);
      const frac = headFloat - headRow;

      for (let k = 0; k < s.trail; k++) {
        const row = headRow - k;
        const y = (row + frac) * s.stepY;
        if (y < -s.size || y > height + s.size) continue;

        const ch = glyphAt(s.glyphSeed, ((row % 256) + 256) % 256, k === 0 ? tick * 2 : tick);

        if (k === 0) {
          if (l >= 1) {
            const gSize = s.size * (l === 2 ? 3.2 : 2.3);
            ctx.globalAlpha = s.alpha * 0.9;
            ctx.drawImage(glowSprite, s.x - gSize / 2, y - gSize / 2, gSize, gSize);
          }
          ctx.globalAlpha = s.alpha;
          ctx.fillStyle = HEAD_COLOR;
          ctx.fillText(ch, s.x, y);
        } else {
          const t = 1 - k / s.trail;
          const fade = t * t * s.alpha;
          if (fade < 0.02) continue;
          ctx.globalAlpha = fade;
          ctx.fillStyle = k === 1 ? '#9effc8' : `rgb(${r}, ${g}, ${b})`;
          ctx.fillText(ch, s.x, y);
        }
      }
    }
  }

  ctx.globalAlpha = 1;
  clockEl.textContent = `${now.toFixed(1).padStart(4, '0')}s`;
}

glowSprite = makeGlowSprite();
new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
