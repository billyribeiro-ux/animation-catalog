/**
 * Shard triangle assemble. A plate is cut into irregular triangular glass shards that lie
 * scattered across the studio; a pinned scroll track scrubs them home one after another,
 * each shard flying, rotating and scaling into place until the plate is whole again.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RIM_SHARDS = 26; // wedges around the hub; each splits into two triangular shards
const SHARD_SPAN = 0.3; // share of the scroll range one shard takes to fly home
const SCATTER_NEAR = 0.3; // nearest scatter distance, in plate-radius units
const SCATTER_FAR = 0.95; // farthest scatter distance, in plate-radius units
const SEED = 4471; // PRNG seed: the same shatter on every visit
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const image = new Image();
image.src = '/assets/abstract-07.jpg';

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let R = 1;
let rim = [];
let shards = [];
let cover = { x: 0, y: 0, w: 0, h: 0 };
let progress = 0;

let state = SEED;
const random = () => {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);

function build() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  state = SEED;

  R = Math.min(W, H) * 0.36;
  cx = W * 0.585; // right of centre so the whole plate clears the headline copy
  cy = H * 0.5;
  const hub = [R * (random() - 0.5) * 0.6, R * (random() - 0.5) * 0.6];
  rim = [];
  for (let k = 0; k < RIM_SHARDS; k++) {
    const ang = ((k + 0.15 + 0.7 * random()) / RIM_SHARDS) * Math.PI * 2;
    const radius = R * (0.78 + 0.22 * random());
    rim.push([Math.cos(ang) * radius, Math.sin(ang) * radius]);
  }

  shards = [];
  for (let k = 0; k < RIM_SHARDS; k++) {
    const a = rim[k];
    const b = rim[(k + 1) % RIM_SHARDS];
    const mid = [
      ((a[0] + b[0]) / 2) * (0.78 + 0.3 * random()),
      ((a[1] + b[1]) / 2) * (0.78 + 0.3 * random()),
    ];
    [
      [hub, a, mid],
      [hub, mid, b],
    ].forEach((tri) => {
      const mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
      const my = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
      const dir = Math.atan2(my, mx) + (random() - 0.5) * 1.3;
      const dist = (SCATTER_NEAR + (SCATTER_FAR - SCATTER_NEAR) * random()) * Math.min(W, H) * 0.62;
      shards.push({
        tri,
        ox: Math.cos(dir) * dist,
        oy: Math.sin(dir) * dist,
        rot: (random() < 0.5 ? -1 : 1) * (0.5 + 1.2 * random()),
        sc: 0.55 + 0.35 * random(),
        sheen: 0.1 + 0.16 * random(),
        rank: 0,
      });
    });
  }
  // Flight order: a sweep around the plate, so the assembly reads as choreography.
  shards
    .map((s) => ({ s, key: Math.atan2(s.oy, s.ox) }))
    .sort((p, q) => p.key - q.key)
    .forEach((p, rank) => {
      p.s.rank = rank;
    });

  const scale = Math.max(W / image.naturalWidth, H / image.naturalHeight);
  cover.w = image.naturalWidth * scale;
  cover.h = image.naturalHeight * scale;
  cover.x = (W - cover.w) / 2;
  cover.y = (H - cover.h) / 2;

  draw(progress);
}

function draw(p) {
  progress = p;
  ctx.fillStyle = '#f2ede3';
  ctx.fillRect(0, 0, W, H);
  const floor = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 2.1);
  floor.addColorStop(0, 'rgba(31, 27, 20, 0.1)');
  floor.addColorStop(1, 'rgba(31, 27, 20, 0)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, W, H);

  const total = shards.length;
  const settle = clamp01((p - 0.97) / 0.03);

  // The empty platter outline fades away as the plate assembles over it.
  ctx.save();
  ctx.setLineDash([5, 9]);
  ctx.strokeStyle = `rgba(31, 27, 20, ${(0.4 * (1 - settle)).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  for (const s of shards) {
    const start = (s.rank / Math.max(1, total - 1)) * (1 - SHARD_SPAN);
    const e = smooth(clamp01((p - start) / SHARD_SPAN));
    const off = 1 - e;
    const sc = s.sc + (1 - s.sc) * e;
    ctx.save();
    ctx.translate(cx + s.ox * off, cy + s.oy * off);
    ctx.rotate(s.rot * off);
    ctx.scale(sc, sc);
    const path = new Path2D();
    s.tri.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    ctx.clip(path);
    // The shard space is translated by the plate centre, so the cover-fit image has to be
    // drawn back by that amount to land at its true stage position when a shard arrives.
    if (image.complete && image.naturalWidth && cover.w > 0) {
      ctx.drawImage(image, cover.x - cx, cover.y - cy, cover.w, cover.h);
    }
    // A milky facet sheen that fades as the shard settles into the surface.
    ctx.fillStyle = `rgba(255, 255, 255, ${(s.sheen * off + 0.06).toFixed(3)})`;
    ctx.fill(path);
    ctx.lineWidth = 1.4 / sc;
    ctx.strokeStyle = 'rgba(26, 23, 17, 0.5)';
    ctx.stroke(path);
    ctx.restore();
  }

  // A crisp rim rings the finished plate.
  if (settle > 0) {
    ctx.save();
    ctx.beginPath();
    rim.forEach(([x, y], k) => (k ? ctx.lineTo(cx + x, cy + y) : ctx.moveTo(cx + x, cy + y)));
    ctx.closePath();
    ctx.strokeStyle = `rgba(26, 23, 17, ${(0.55 * settle).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')} %`;
  gsap.set(fill, { scaleX: p });
}

// Build only once the artwork is really decodable: decode() has raced the load here and
// then naturalWidth is still 0 and the cover-fit comes out empty.
if (image.complete && image.naturalWidth) build();
else image.addEventListener('load', build);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', build);
