/**
 * Tiler's grout. Small ceramic tiles are set into a word on a taped-off panel; a rubber
 * float drives white grout diagonally across the whole field until it hazes white, then
 * a sponge pass wipes every tile face and the letters surface crisp out of white grout
 * lines. Scroll scrubs the job; every frame is a pure function of progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 420;      // scroll range of the page, in viewport heights (matches .track)
const WORD = 'GLAZE';      // the word the tiles spell
const TILE = 13;           // sampling cell in px; each tile draws 10px wide with a 3px gap
const COVER_START = 0.14;  // progress where the float enters the field
const COVER_END = 0.62;    // progress where the field is fully hazed white
const WIPE_START = 0.68;   // progress where the sponge pass starts
const WIPE_END = 0.9;      // progress where the sponge pass ends
// ---------------------------------------------------------------------------------------------

const MASTIC = '#37313e';
const SLURRY = '#f2efe7';
const CLAY = [
  [199, 108, 62], // clay
  [168, 82, 44],  // rust
  [223, 199, 165], // sand
  [238, 229, 211], // cream accent
];

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipLabel = document.querySelector('[data-chip-label]');
const chipValue = document.querySelector('[data-chip-value]');
const chipBar = document.querySelector('[data-chip-bar]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const state = { p: 0 };
let W = 1;
let H = 1;
let wall = null;
let metrics = null;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (p, a, b) => clamp01((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
let seed = 31;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function buildWall() {
  wall = document.createElement('canvas');
  wall.width = canvas.width;
  wall.height = canvas.height;
  const s = wall.getContext('2d');
  s.setTransform(DPR, 0, 0, DPR, 0, 0);
  s.fillStyle = '#d8ceb8';
  s.fillRect(0, 0, W, H);
  seed = 47;
  for (let i = 0; i < 900; i++) {
    s.fillStyle = rnd() > 0.5 ? 'rgba(255,252,242,0.05)' : 'rgba(96,84,60,0.05)';
    s.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 1.4);
  }
  const g = s.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(92,78,54,0.22)');
  s.fillStyle = g;
  s.fillRect(0, 0, W, H);
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildWall();
  const pw = Math.round(W * 0.66);
  const ph = Math.round(H * 0.58);
  const px = Math.round((W - pw) / 2);
  const py = Math.round(H * 0.335);
  const font = Math.min(pw * 0.27, ph * 0.56);
  // Sample the word on an offscreen canvas; every opaque cell becomes a tile.
  const off = document.createElement('canvas');
  off.width = pw;
  off.height = ph;
  const o = off.getContext('2d');
  o.fillStyle = '#fff';
  o.font = `800 ${Math.round(font)}px "Mona Sans Var", sans-serif`;
  o.textAlign = 'center';
  o.textBaseline = 'middle';
  o.fillText(WORD, pw / 2, ph * 0.52);
  const data = o.getImageData(0, 0, pw, ph).data;
  seed = 31;
  const tiles = [];
  for (let cy = TILE / 2; cy < ph; cy += TILE) {
    for (let cx = TILE / 2; cx < pw; cx += TILE) {
      const a = data[(Math.floor(cy) * pw + Math.floor(cx)) * 4 + 3];
      if (a > 120) {
        const r = rnd();
        const base = r < 0.4 ? CLAY[0] : r < 0.62 ? CLAY[1] : r < 0.86 ? CLAY[2] : CLAY[3];
        const j = () => Math.round((rnd() - 0.5) * 14);
        tiles.push({
          x: cx - TILE / 2,
          y: cy - TILE / 2,
          c: [base[0] + j(), base[1] + j(), base[2] + j()],
          xN: cx / pw,
          yN: cy / ph,
          wobble: rnd(),
        });
      }
    }
  }
  metrics = { px, py, pw, ph, font, tiles };
}

function drawFloat(p) {
  const { px, py, pw, ph } = metrics;
  const u = ramp(p, COVER_START, COVER_END);
  const rideX = px + 40 + u * pw * 0.72;
  const rideY = py + 30 + u * ph * 0.62;
  let fx = rideX;
  let fy = rideY;
  if (p >= COVER_END) {
    const t = smooth(ramp(p, COVER_END, 0.72));
    fx = rideX + (W * 0.915 - rideX) * t;
    fy = rideY + (H * 0.52 - rideY) * t;
  }
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(-0.24);
  ctx.fillStyle = 'rgba(20,16,24,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 30, 82, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a4f5a';
  ctx.beginPath();
  ctx.roundRect(-78, -30, 156, 58, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(-70, -26, 140, 8);
  ctx.fillStyle = '#9b7c52';
  ctx.fillRect(-8, -52, 16, 24);
  ctx.fillStyle = '#7c5f3c';
  ctx.beginPath();
  ctx.roundRect(-48, -68, 96, 17, 8);
  ctx.fill();
  ctx.restore();
}

function drawSponge(p) {
  const { px, py, pw, ph } = metrics;
  const wT = ramp(p, WIPE_START, WIPE_END);
  const riding = p > WIPE_START && p < WIPE_END;
  const rideX = px + pw - 70 - wT * (pw - 140);
  const rideY = py + ph * 0.5 + Math.sin(wT * Math.PI * 2.6) * ph * 0.2;
  let sx = W * 0.08;
  let sy = H * 0.52;
  let rot = 0;
  if (p >= WIPE_START && p <= WIPE_END) {
    sx = rideX;
    sy = rideY;
    rot = Math.sin(wT * Math.PI * 2.6) * 0.09;
  } else if (p > WIPE_END) {
    const t = smooth(ramp(p, WIPE_END, 0.96));
    sx = rideX + (W * 0.08 - rideX) * t;
    sy = rideY + (H * 0.52 - rideY) * t;
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rot);
  ctx.fillStyle = 'rgba(20,16,24,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 36, 72, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e6c445';
  ctx.beginPath();
  ctx.roundRect(-62, -38, 124, 72, 14);
  ctx.fill();
  ctx.fillStyle = '#c7a52e';
  ctx.beginPath();
  ctx.roundRect(-62, 6, 124, 28, [2, 2, 12, 12]);
  ctx.fill();
  seed = 63;
  ctx.fillStyle = 'rgba(140,110,30,0.5)';
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.arc(-50 + rnd() * 100, -28 + rnd() * 52, 2 + rnd() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function draw() {
  const p = state.p;
  ctx.drawImage(wall, 0, 0, W, H);
  const { px, py, pw, ph } = metrics;
  // painter's tape framing the work area
  ctx.fillStyle = '#8fb4d6';
  ctx.fillRect(px - 26, py - 26, pw + 52, 15);
  ctx.fillRect(px - 26, py + ph + 11, pw + 52, 15);
  ctx.fillRect(px - 26, py - 26, 15, ph + 52);
  ctx.fillRect(px + pw + 11, py - 26, 15, ph + 52);
  // mastic bed
  ctx.fillStyle = MASTIC;
  ctx.fillRect(px, py, pw, ph);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(px, py, pw, 9);
  ctx.fillRect(px, py, 9, ph);
  // grout slurry swept in diagonally behind the float
  const coverT = ramp(p, COVER_START, COVER_END);
  if (coverT > 0) {
    for (let y0 = 0; y0 < ph; y0 += 18) {
      const yN = Math.min(1, (y0 + 9) / ph); // clamp so the bottom partial band still reaches full width
      const w = (coverT * 1.45 - yN * 0.45) * pw;
      if (w > 0) {
        const bh = Math.min(18, ph - y0);
        ctx.fillStyle = SLURRY;
        ctx.fillRect(px, py + y0, Math.min(pw, w), bh);
        if (w < pw) {
          ctx.fillStyle = 'rgba(150,142,124,0.5)';
          ctx.fillRect(px + Math.max(0, w - 3), py + y0, 3, bh);
        }
      }
    }
  }
  // tiles: visible until the slurry covers them, then again once the sponge wipes them
  const wipeT = ramp(p, WIPE_START, WIPE_END);
  metrics.tiles.forEach((t) => {
    const covered = t.xN + 0.45 * t.yN < coverT * 1.45;
    const wiped = (1 - t.xN) * 0.78 + t.yN * 0.22 + t.wobble * 0.07 < wipeT * 1.08;
    if (covered && !wiped) return;
    const x = px + t.x + 1.5;
    const y = py + t.y + 1.5;
    ctx.fillStyle = `rgb(${t.c[0]},${t.c[1]},${t.c[2]})`;
    ctx.fillRect(x, y, 10, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(x, y, 10, 2);
    ctx.fillStyle = 'rgba(40,20,10,0.18)';
    ctx.fillRect(x, y + 8, 10, 2);
  });
  drawFloat(p);
  drawSponge(p);
}

function updateChip(p) {
  let label = 'Setting tiles';
  if (p >= WIPE_END) label = 'Done';
  else if (p >= WIPE_START) label = 'Sponging';
  else if (p >= COVER_START) label = 'Floating grout';
  chipLabel.textContent = label;
  chipValue.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  chipBar.style.transform = `scaleX(${p})`;
}

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.p = self.progress;
    updateChip(self.progress);
  },
});

function frame() {
  if (metrics) draw();
  requestAnimationFrame(frame);
}

layout();
updateChip(state.p);
requestAnimationFrame(frame);
document.fonts.load('800 80px "Mona Sans Var"').then(layout);
window.addEventListener('resize', layout);
