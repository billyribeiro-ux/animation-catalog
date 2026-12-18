/**
 * Encaustic wax fuse. Scroll scrubs one process over a photograph: translucent beeswax
 * passes are brushed across the plate, a heat gun travels the plate fusing the layers
 * under a molten sheen, and the plate settles into a deep-waxed state where the image
 * glows from underneath. Every frame is drawn straight from scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PASS_COUNT = 3; // translucent wax passes brushed over the plate
const WET_END = 0.4; // progress where the brush leaves and the heat gun takes over
const FUSE_END = 0.72; // progress where fusing ends and the deep-waxed state holds
const WAX_ALPHA = 0.14; // opacity of one brush blob
const WET_BASE = 0.2; // share of the first pass already laid down at scroll 0
const GLOW = 0.1; // how much the photograph brightens under the final wax
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const track = document.querySelector('[data-track]');
const steps = [...document.querySelectorAll('[data-step]')];
const pct = document.querySelector('[data-pct]');

let width = 1;
let height = 1;
let plate = { x: 0, y: 0, w: 1, h: 1 };
let lastP = 0;

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Brush blobs: three passes, four rows each, revealed along each row's sweep.
const blobs = [];
for (let pass = 0; pass < PASS_COUNT; pass++) {
  for (let row = 0; row < 4; row++) {
    const flip = (pass + row) % 2 === 1;
    const y = 0.13 + (row + 0.5) * (0.74 / 4);
    for (let i = 0; i < 16; i++) {
      const along = flip ? 1 - i / 15 : i / 15;
      blobs.push({
        x: 0.04 + along * 0.92 + (rnd() - 0.5) * 0.02,
        y: y + (rnd() - 0.5) * 0.025,
        rx: 0.05 + rnd() * 0.03,
        ry: 0.06 + rnd() * 0.04,
        rot: (rnd() - 0.5) * 1.2,
        a: WAX_ALPHA * (0.75 + rnd() * 0.6),
        tone: rnd(),
      });
    }
  }
}

const image = new Image();
image.src = '/assets/depth-color.jpg';
image.addEventListener('load', () => draw(lastP));

function layout() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  plate = { x: width * 0.46, y: height * 0.08, w: width * 0.47, h: height * 0.84 };
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function cover(x, y, w, h, iw, ih) {
  const scale = Math.max(w / iw, h / ih);
  return [x + (w - iw * scale) / 2, y + (h - ih * scale) / 2, iw * scale, ih * scale];
}

function draw(p) {
  lastP = p = clamp01(p);
  const wet = clamp01(p / WET_END);
  const fuse = clamp01((p - WET_END) / (FUSE_END - WET_END));
  const deep = clamp01((p - FUSE_END) / (1 - FUSE_END));
  const shown = Math.max(1, Math.ceil((WET_BASE + (1 - WET_BASE) * wet) * blobs.length));
  const { x, y, w, h } = plate;

  // Studio ground and a warm pool of light behind the plate.
  ctx.fillStyle = '#16120d';
  ctx.fillRect(0, 0, width, height);
  const pool = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.1, x + w / 2, y + h / 2, h * 0.95);
  pool.addColorStop(0, 'rgba(255, 190, 120, 0.12)');
  pool.addColorStop(1, 'rgba(255, 190, 120, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, width, height);

  // The plate and its photograph, clipped while the wax and sheen go on.
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = '#0e0b08';
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  if (image.complete && image.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.filter = `brightness(${(1 + GLOW * deep).toFixed(3)}) saturate(${(1 + 0.42 * deep).toFixed(3)})`;
    const [ix, iy, iw, ih] = cover(x, y, w, h, image.naturalWidth, image.naturalHeight);
    ctx.drawImage(image, ix, iy, iw, ih);
    ctx.filter = 'none';

    // Wet wax passes, revealed along each row's sweep.
    for (let i = 0; i < shown; i++) {
      const b = blobs[i];
      ctx.globalAlpha = (b.a * (1 - 0.45 * deep)).toFixed(3);
      ctx.fillStyle = b.tone < 0.33 ? '#f4e2ba' : b.tone < 0.66 ? '#efd9b0' : '#f8eccd';
      ctx.beginPath();
      ctx.ellipse(x + b.x * w, y + b.y * h, b.rx * w, b.ry * h, b.rot, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Molten sheen that trails the heat gun across the plate.
    if (fuse > 0 && fuse < 1) {
      const fx = x + w * (0.12 + 0.76 * fuse);
      const band = ctx.createLinearGradient(fx - w * 0.24, 0, fx + w * 0.16, 0);
      band.addColorStop(0, 'rgba(255, 240, 214, 0.14)');
      band.addColorStop(0.7, 'rgba(255, 240, 214, 0.2)');
      band.addColorStop(1, 'rgba(255, 240, 214, 0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = band;
      ctx.fillRect(x, y, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }

    // The deep-waxed state: warm veil, specular arcs, edge vignette.
    if (deep > 0) {
      ctx.fillStyle = `rgba(255, 205, 140, ${(0.14 * deep).toFixed(3)})`;
      ctx.fillRect(x, y, w, h);
      const spec = (cx, cy, rx, ry, ang, a) => {
        ctx.save();
        ctx.translate(x + cx * w, y + cy * h);
        ctx.rotate(ang);
        ctx.scale(rx * w, ry * h);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, `rgba(255, 246, 228, ${a.toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 246, 228, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      spec(0.34, 0.3, 0.3, 0.1, -0.5, 0.1 * deep);
      spec(0.62, 0.64, 0.26, 0.09, -0.5, 0.08 * deep);
      const rim = ctx.createLinearGradient(x, y, x, y + h);
      rim.addColorStop(0, 'rgba(10, 8, 6, 0.2)');
      rim.addColorStop(0.18, 'rgba(10, 8, 6, 0)');
      rim.addColorStop(0.82, 'rgba(10, 8, 6, 0)');
      rim.addColorStop(1, 'rgba(10, 8, 6, 0.24)');
      ctx.fillStyle = rim;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  // Heat gun and its cone while the fuse runs.
  if (fuse > 0 && fuse < 1) {
    const fx = x + w * (0.12 + 0.76 * fuse);
    const fy = y + h * 0.45;
    ctx.globalAlpha = Math.min(clamp01(fuse * 8), clamp01((1 - fuse) * 6));
    const glow = ctx.createRadialGradient(fx, fy, 4, fx, fy, h * 0.18);
    glow.addColorStop(0, 'rgba(255, 150, 60, 0.4)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(fx, fy, h * 0.18, 0, Math.PI * 2);
    ctx.fill();
    const gunTop = y + 22;
    const cone = ctx.createLinearGradient(0, gunTop + 92, 0, fy);
    cone.addColorStop(0, 'rgba(255, 170, 80, 0.3)');
    cone.addColorStop(1, 'rgba(255, 170, 80, 0.02)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(fx - 9, gunTop + 92);
    ctx.lineTo(fx + 9, gunTop + 92);
    ctx.lineTo(fx + 62, fy);
    ctx.lineTo(fx - 62, fy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#14171b';
    ctx.beginPath();
    ctx.moveTo(fx - 16, gunTop + 46);
    ctx.lineTo(fx + 16, gunTop + 46);
    ctx.lineTo(fx + 9, gunTop + 92);
    ctx.lineTo(fx - 9, gunTop + 92);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#262a30';
    ctx.beginPath();
    ctx.roundRect(fx - 58, gunTop, 116, 42, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 138, 61, 0.9)';
    ctx.fillRect(fx - 44, gunTop + 16, 88, 5);
    ctx.save();
    ctx.translate(fx + 44, gunTop + 40);
    ctx.rotate(0.35);
    ctx.fillStyle = '#1b1e23';
    ctx.beginPath();
    ctx.roundRect(-9, 0, 18, 74, 8);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // The brush, parked on the wet front while the passes run.
  if (wet < 1) {
    const b = blobs[shown - 1];
    const bx = x + b.x * w;
    const by = y + b.y * h;
    ctx.save();
    ctx.globalAlpha = clamp01((1 - wet) * 12);
    ctx.translate(bx, by);
    ctx.rotate(-0.6);
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath();
    ctx.roundRect(-7, -128, 14, 112, 6);
    ctx.fill();
    ctx.fillStyle = '#cfc8ba';
    ctx.beginPath();
    ctx.roundRect(-9, -20, 18, 22, 3);
    ctx.fill();
    ctx.strokeStyle = '#d9c9a3';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 2.4, 2);
      ctx.quadraticCurveTo(i * 4, 16, i * 6, 30);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.ellipse(bx, by, b.rx * w * 0.5, b.ry * h * 0.4, b.rot, 0, Math.PI * 2);
    ctx.fill();
  }

  // Frame the plate.
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  // Readouts agree with the drawing.
  const stage = deep > 0 ? 2 : fuse > 0 ? 1 : 0;
  steps.forEach((el, i) => el.classList.toggle('on', i === stage));
  pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
}

ScrollTrigger.create({
  trigger: track,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  draw(lastP);
});

layout();
draw(0);
