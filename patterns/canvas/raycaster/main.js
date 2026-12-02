/**
 * Grid raycaster in the Wolfenstein style. Each column of the frame is one DDA ray that steps
 * cell by cell until it meets a wall; the hit distance sets the column height and a slice is
 * read from a small procedural texture. Floor and ceiling are cast per scanline, because every
 * pixel of a row lies at the same distance. Scroll walks the camera along a rounded path, under
 * lamps drawn as billboarded sprites.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_WIDTH = 320; // columns cast per frame; the canvas is scaled up with hard pixels
const FOV = 0.66; // half-width of the camera plane: larger is a wider lens
const SCRUB = 0.5; // seconds the walk lags behind the scroll
const FOG = 0.08; // how quickly surfaces sink into the dark with distance
const WAYPOINTS = [ // cells the camera walks through, in order
  [26.5, 3.5],
  [26.5, 11.5],
  [12.5, 11.5],
  [12.5, 15.4],
];
const CORNER_CUT = 0.25; // share of each leg trimmed at a corner when the path is rounded
const LAMP_LIFT = 0.42; // how far above eye level the lamps hang, in cells
const METRES_PER_CELL = 4; // metres per cell shown by the depth readout
// ---------------------------------------------------------------------------------------------

// # slate panel  B brick  L light panel  G the gate  . open
const MAP = [
  '################################',
  '################################',
  '################################',
  '#########################...####',
  '########################B...L###',
  '#########################...B###',
  '########################L...####',
  '#########################...####',
  '########################B...L###',
  '############BBBBBLBBBBBBB...L###',
  '###########L................####',
  '##########L.................B###',
  '##########L.................B###',
  '###########...##L#######LBLB####',
  '##########B...L#################',
  '##########L...B#################',
  '#########B.....L################',
  '#########L.....B################',
  '#########B.....L################',
  '##########GGGGG#################',
].join('');
const MAP_W = 32;

// Textures are tiny procedural atlases packed as 32-bit pixels.
const T = 64;
const unit = (value) => (value < 0 ? 0 : value > 255 ? 255 : value | 0);
const hash = (x, y) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const atlas = (w, h, pixel) => {
  const data = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = pixel(x, y);
      data[y * w + x] = (0xff000000 | (unit(b) << 16) | (unit(g) << 8) | unit(r)) >>> 0;
    }
  }
  return { w, h, data };
};
const sprite = (w, h, pixel) => {
  const data = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = pixel(x, y);
      data[y * w + x] = ((unit(a * 255) << 24) | (unit(b) << 16) | (unit(g) << 8) | unit(r)) >>> 0;
    }
  }
  return { w, h, data, aspect: w / h };
};

const SLATE = atlas(T, T, (x, y) => {
  const joint = x % 32 < 2 || y % 32 < 2;
  const lip = x % 32 === 2 || y % 32 === 2 ? 9 : 0;
  const n = hash(x, y) * 7 + lip;
  return joint ? [30, 35, 46] : [60 + n, 68 + n, 88 + n];
});
const BRICK = atlas(T, T, (x, y) => {
  const row = y >> 4;
  const bx = (x + (row & 1) * 16) % 32;
  const tone = hash(bx >> 4, row) * 18 - 9 + hash(x, y) * 6;
  return y % 16 < 2 || bx < 2 ? [18, 34, 41] : [36 + tone, 90 + tone, 100 + tone];
});
const LIGHT = atlas(T, T, (x, y) => {
  if (x < 7 || x > 56 || y < 7 || y > 56) return [16, 18, 24];
  const inset = Math.min(1, Math.min(x - 7, 56 - x, y - 7, 56 - y) / 7);
  const louver = y % 7 ? 1 : 0.74;
  return [255 * louver, (150 + 96 * inset) * louver, (54 + 150 * inset * inset) * louver];
});
// The gate is one picture across all five of its cells: a vault door of concentric lit rings
// and spokes around a hot core, set in dark slate.
const GATE = atlas(160, T, (x, y) => {
  const dx = x - 80;
  const dy = y - 62;
  const d = Math.hypot(dx, dy);
  if (d < 13) return [255, 236 + 19 * (1 - d / 13), 170 + 85 * (1 - d / 13)];
  const glow = d < 28 ? 1 - (d - 13) / 15 : 0;
  if (d >= 18 && d % 12 < 1.4) return [255, 196 + 50 * glow, 120 + 110 * glow];
  if (d > 15 && Math.abs(Math.sin(Math.atan2(dy, dx) * 6)) < 0.1) return [190, 116, 52];
  const base = 30 + hash(x, y) * 6;
  return [base + glow * 150, base + glow * 92, base + glow * 24];
});
const TEX = { '#': SLATE, B: BRICK, L: LIGHT, G: GATE };
TEX[35] = SLATE;
TEX[66] = BRICK;
TEX[76] = LIGHT;
TEX[71] = GATE;

const FLOOR = atlas(T, T, (x, y) => {
  const n = hash(x, y) * 6 + hash(x >> 4, y >> 4) * 5;
  return x % 32 < 1 || y % 32 < 1 ? [14, 17, 24] : [40 + n, 44 + n, 58 + n];
});
const STRIP_EDGE = (0xff000000 | (88 << 16) | (168 << 8) | 248) >>> 0;
const STRIP_CORE = (0xff000000 | (176 << 16) | (226 << 8) | 255) >>> 0;
const CEIL = atlas(T, T, (x, y) => {
  if (x >= 27 && x <= 36) return x >= 30 && x <= 33 ? [255, 236, 200] : [248, 168, 88];
  const n = hash(x, y) * 5 + (y % 16 ? 0 : -7);
  return [17 + n, 20 + n, 29 + n];
});

const LAMP = sprite(32, 32, (x, y) => {
  const d = Math.hypot(x - 15.5, y - 15.5) / 15.5;
  const a = Math.max(0, 1 - d);
  return [255, 214 + 41 * a, 110 + 145 * a * a, a * a];
});
const TUBE = sprite(12, 64, (x, y) => {
  const a = Math.max(0, 1 - Math.abs(x - 5.5) / 5.5) * Math.min(1, y / 10, (63 - y) / 10);
  return [150 + 105 * a, 236 + 19 * a, 255, a * 0.9];
});
// size is the sprite's height in cells; lift raises it above eye level.
const SPRITES = [
  { x: 26.5, y: 11.5, tex: LAMP, size: 0.34, lift: LAMP_LIFT },
  { x: 12.5, y: 11.5, tex: LAMP, size: 0.34, lift: LAMP_LIFT },
  { x: 19.5, y: 11.5, tex: LAMP, size: 0.34, lift: LAMP_LIFT },
  { x: 10.8, y: 18.5, tex: TUBE, size: 0.9, lift: -0.05 },
  { x: 14.2, y: 18.5, tex: TUBE, size: 0.9, lift: -0.05 },
];

// Two passes of corner cutting round the waypoints; the result is walked by distance.
let points = WAYPOINTS;
for (let pass = 0; pass < 2; pass++) {
  const next = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    next.push([ax + (bx - ax) * CORNER_CUT, ay + (by - ay) * CORNER_CUT], [bx - (bx - ax) * CORNER_CUT, by - (by - ay) * CORNER_CUT]);
  }
  next.push(points[points.length - 1]);
  points = next;
}
const legs = [0];
for (let i = 1; i < points.length; i++) legs.push(legs[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
const TOTAL = legs[legs.length - 1];

function pose(distance) {
  let i = 1;
  while (i < legs.length - 1 && legs[i] < distance) i++;
  const share = (distance - legs[i - 1]) / (legs[i] - legs[i - 1]);
  const x = points[i - 1][0] + (points[i][0] - points[i - 1][0]) * share;
  const y = points[i - 1][1] + (points[i][1] - points[i - 1][1]) * share;
  const heading = (k) => Math.atan2(points[k][1] - points[k - 1][1], points[k][0] - points[k - 1][0]);
  const here = heading(i);
  const next = i < points.length - 1 ? heading(i + 1) : here;
  // Ease the view from this leg's direction into the next, so corners turn instead of snap.
  const angle = here + Math.atan2(Math.sin(next - here), Math.cos(next - here)) * share;
  return { x, y, angle };
}

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
let W = 0;
let H = 0;
let image;
let buf;
let z;

function layout() {
  W = BUFFER_WIDTH;
  H = Math.max(120, Math.min(400, Math.round((W * innerHeight) / innerWidth))) & ~1;
  canvas.width = W;
  canvas.height = H;
  image = ctx.createImageData(W, H);
  buf = new Uint32Array(image.data.buffer);
  z = new Float32Array(W);
  lastDistance = -1;
}

const walk = { distance: 0 };
let lastDistance = -1;

function render() {
  const { x: px, y: py, angle } = pose(walk.distance);
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const planeX = -dirY * FOV;
  const planeY = dirX * FOV;
  const half = H >> 1;
  buf.fill(0xff05070b, half * W, half * W + W);

  // Floor and ceiling: one sweep per scanline at that row's distance.
  const leftX = dirX - planeX;
  const leftY = dirY - planeY;
  for (let y = half + 1; y < H; y++) {
    const dist = half / (y - half);
    const shade = 1 / (1 + FOG * dist * dist * 0.8);
    const lit = 1 / (1 + FOG * dist * dist * 0.25);
    const stepX = (dist * planeX * 2) / W;
    const stepY = (dist * planeY * 2) / W;
    let fx = px + dist * leftX;
    let fy = py + dist * leftY;
    const floorRow = y * W;
    const ceilRow = (H - 1 - y) * W;
    for (let x = 0; x < W; x++, fx += stepX, fy += stepY) {
      const at = (((fy * T) | 0) & 63) * T + (((fx * T) | 0) & 63);
      const f = FLOOR.data[at];
      const c = CEIL.data[at];
      const dim = c === STRIP_EDGE || c === STRIP_CORE ? lit : shade * 0.8;
      buf[floorRow + x] = 0xff000000 | ((((f >>> 16) & 255) * shade) << 16) | ((((f >>> 8) & 255) * shade) << 8) | ((f & 255) * shade);
      buf[ceilRow + x] = 0xff000000 | ((((c >>> 16) & 255) * dim) << 16) | ((((c >>> 8) & 255) * dim) << 8) | ((c & 255) * dim);
    }
  }

  // Walls: one DDA ray per column.
  for (let x = 0; x < W; x++) {
    const cameraX = (2 * x) / W - 1;
    const rayX = dirX + planeX * cameraX;
    const rayY = dirY + planeY * cameraX;
    let mapX = px | 0;
    let mapY = py | 0;
    const deltaX = Math.abs(1 / rayX);
    const deltaY = Math.abs(1 / rayY);
    let stepX;
    let stepY;
    let sideX;
    let sideY;
    let side = 0;
    let hit = 46;
    if (rayX < 0) {
      stepX = -1;
      sideX = (px - mapX) * deltaX;
    } else {
      stepX = 1;
      sideX = (mapX + 1 - px) * deltaX;
    }
    if (rayY < 0) {
      stepY = -1;
      sideY = (py - mapY) * deltaY;
    } else {
      stepY = 1;
      sideY = (mapY + 1 - py) * deltaY;
    }
    for (let steps = 0; steps < 64 && hit === 46; steps++) {
      if (sideX < sideY) {
        sideX += deltaX;
        mapX += stepX;
        side = 0;
      } else {
        sideY += deltaY;
        mapY += stepY;
        side = 1;
      }
      hit = MAP.charCodeAt(mapY * MAP_W + mapX);
    }
    const dist = Math.max(0.02, side ? sideY - deltaY : sideX - deltaX);
    z[x] = dist;
    const line = (H / dist) | 0;
    const top = half - (line >> 1);
    const y0 = Math.max(0, top);
    const y1 = Math.min(H - 1, top + line);
    const tex = TEX[hit];
    let texX;
    if (hit === 71) {
      // The gate is one picture laid across all five of its cells.
      texX = unit((px + dist * rayX - 10) * 32);
    } else {
      let wallX = side ? px + dist * rayX : py + dist * rayY;
      wallX -= Math.floor(wallX);
      texX = (wallX * T) | 0;
      if ((side === 0 && rayX > 0) || (side === 1 && rayY < 0)) texX = T - 1 - texX;
    }
    // Light panels and the gate are emissive: little fog and no darkening on side faces.
    const emissive = hit === 76 || hit === 71;
    const shade = (1 / (1 + FOG * dist * dist * (emissive ? 0.3 : 0.8))) * (side && !emissive ? 0.74 : 1);
    const step = T / line;
    let pos = (y0 - top) * step;
    for (let y = y0; y <= y1; y++, pos += step) {
      const c = tex.data[((pos | 0) & 63) * tex.w + texX];
      buf[y * W + x] = 0xff000000 | ((((c >>> 16) & 255) * shade) << 16) | ((((c >>> 8) & 255) * shade) << 8) | ((c & 255) * shade);
    }
  }

  // Sprites: billboarded, additively blended, hidden behind nearer walls by the depth buffer.
  const invDet = 1 / (planeX * dirY - dirX * planeY);
  for (const item of SPRITES) {
    const rx = item.x - px;
    const ry = item.y - py;
    const across = invDet * (dirY * rx - dirX * ry);
    const depth = invDet * (-planeY * rx + planeX * ry);
    if (depth <= 0.12) continue;
    const size = (Math.abs(H / depth) * item.size) | 0;
    if (!size) continue;
    const acrossPx = (size * item.tex.aspect) | 0;
    if (size < 2 || !acrossPx) continue;
    const cx = (W / 2) * (1 + across / depth);
    const cy = half - ((item.lift / depth) * H);
    const x0 = Math.max(0, Math.ceil(cx - acrossPx / 2));
    const x1 = Math.min(W - 1, Math.floor(cx + acrossPx / 2));
    const y0 = Math.max(0, Math.ceil(cy - size / 2));
    const y1 = Math.min(H - 1, Math.floor(cy + size / 2));
    const gain = 1 / (1 + FOG * depth * depth * 0.25);
    for (let x = x0; x <= x1; x++) {
      if (depth >= z[x]) continue;
      const u = Math.min(item.tex.w - 1, unit(((x - (cx - acrossPx / 2)) / acrossPx) * item.tex.w));
      for (let y = y0; y <= y1; y++) {
        const p = item.tex.data[Math.min(item.tex.h - 1, unit(((y - (cy - size / 2)) / size) * item.tex.h)) * item.tex.w + u];
        if (!(p >>> 24)) continue;
        const a = ((p >>> 24) / 255) * gain;
        const at = y * W + x;
        const under = buf[at];
        buf[at] = 0xff000000 | (Math.min(255, ((under >>> 16) & 255) + ((p >>> 16) & 255) * a) << 16) | (Math.min(255, ((under >>> 8) & 255) + ((p >>> 8) & 255) * a) << 8) | Math.min(255, (under & 255) + (p & 255) * a);
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

const captions = [...document.querySelectorAll('.caption')];
const depth = document.querySelector('[data-depth]');
const fill = document.querySelector('[data-fill]');

// One timeline drives the walk and every caption, so scroll progress maps to the same moment.
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      depth.textContent = `−${String(Math.round(walk.distance * METRES_PER_CELL)).padStart(3, '0')} m`;
      fill.style.transform = `scaleX(${self.progress})`;
    },
  },
});
timeline.to(walk, { distance: TOTAL, ease: 'none', duration: 1 }, 0);

// Captions hold while the camera is on a stop and crossfade while it travels.
captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.06;
  const hidden = last ? 1 : stop + 0.18;
  timeline.fromTo(caption, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.1), ease: 'power2.out' }, first ? 0 : stop - 0.1);
  timeline.to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -12, duration: 0.06, ease: 'power2.in' }, hidden);
});

layout();
new ResizeObserver(layout).observe(canvas);
requestAnimationFrame(function frame() {
  // The scene is perfectly still between scrolls, so only draw when the walk has moved.
  if (walk.distance !== lastDistance) {
    lastDistance = walk.distance;
    render();
  }
  requestAnimationFrame(frame);
});
