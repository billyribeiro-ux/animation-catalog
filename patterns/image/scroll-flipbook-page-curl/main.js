/**
 * Flipbook page curl. Scrolling flips through a pad of leaves; each leaf carries a frame
 * of the turn sequence and swings around the spine as a strip-projected 3D curl — the
 * free edge leads the turn, catches light, and lands mirrored on the left-hand stack.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PAGES = 10; // leaves in the pad
const STRIDE = 4; // sequence frames advanced per leaf
const FRAME_COUNT = 48;
const STRIPS = 44; // strips the page is projected in
const CURL = 42; // degrees the free edge leads by at mid-turn
const SEQUENCE = (i) => `/assets/sequence/frame-${String(i).padStart(3, '0')}.jpg`;
// ---------------------------------------------------------------------------------------------

const bookEl = document.querySelector('[data-book]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pageEl = document.querySelector('[data-page]');
const frameEl = document.querySelector('[data-frame]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let SPINE = 1;
let PAGE_W = 1;
let PAGE_H = 1;
let PAGE_Y = 1;
const frames = new Map();
const backs = new Map();
let lastProgress = 0;
let ready = false;

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((2 - 2 * t) ** 2) / 2);
const frontIndex = (i) => Math.min(FRAME_COUNT - 1, i * STRIDE);
const padIndex = (i) => Math.min(FRAME_COUNT - 1, (i + 1) * STRIDE);

function layout() {
  W = Math.max(2, Math.round(bookEl.clientWidth * DPR));
  H = Math.max(2, Math.round(bookEl.clientHeight * DPR));
  canvas.width = W;
  canvas.height = H;
  PAGE_W = W * 0.44;
  PAGE_H = H * 0.86;
  PAGE_Y = (H - PAGE_H) / 2;
  SPINE = W * 0.52;
}

function buildBack(i) {
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 563;
  const b = c.getContext('2d');
  b.fillStyle = '#efe8d8';
  b.fillRect(0, 0, c.width, c.height);
  const ghost = frames.get(padIndex(i));
  if (ghost) {
    b.save();
    b.globalAlpha = 0.14;
    b.translate(c.width, 0);
    b.scale(-1, 1);
    b.drawImage(ghost, 0, 0, c.width, c.height);
    b.restore();
  }
  b.fillStyle = 'rgba(26, 23, 18, 0.5)';
  b.font = '500 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  b.textAlign = 'right';
  b.fillText(String(i + 2).padStart(2, '0'), c.width - 24, c.height - 22);
  return c;
}

function drawPage(turnDeg, frontImg, backImg) {
  const stripW = PAGE_W / STRIPS;
  let x = SPINE;
  for (let i = 0; i < STRIPS; i++) {
    const s = i / STRIPS;
    const ang = ((turnDeg + CURL * Math.sin((Math.PI * turnDeg) / 180) * (s ** 1.15)) * Math.PI) / 180;
    const c = Math.cos(ang);
    const wpx = Math.abs(c) * stripW * 1.04;
    if (wpx > 0.4) {
      const sx = (i / STRIPS) * frontImg.width;
      const sw = frontImg.width / STRIPS;
      const shade = 0.62 + 0.38 * Math.abs(c);
      ctx.save();
      if (c >= 0) {
        ctx.drawImage(frontImg, sx, 0, sw, frontImg.height, x, PAGE_Y, wpx + 0.6, PAGE_H);
        ctx.globalAlpha = (1 - shade) * 0.6;
        ctx.fillStyle = '#1a120b';
        ctx.fillRect(x, PAGE_Y, wpx + 0.6, PAGE_H);
      } else {
        ctx.translate(x + wpx, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(backImg, sx, 0, sw, backImg.height, 0, PAGE_Y, wpx + 0.6, PAGE_H);
        ctx.globalAlpha = (1 - shade) * 0.6;
        ctx.fillStyle = '#1a120b';
        ctx.fillRect(0, PAGE_Y, wpx + 0.6, PAGE_H);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    x += c * stripW;
  }
}

function draw(p) {
  lastProgress = p;
  if (!ready) return;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#e9e2d2';
  ctx.fillRect(0, 0, W, H);

  const pageFloat = Math.min(PAGES - 0.0001, p * PAGES);
  const idx = Math.floor(pageFloat);
  const local = pageFloat - idx;
  const turn = 180 * easeInOut(local);

  // landed and remaining stack edges
  ctx.fillStyle = '#d8cfba';
  ctx.globalAlpha = 0.75;
  for (let k = 0; k < idx; k++) {
    ctx.fillRect(SPINE - PAGE_W - 3 - k * 3, PAGE_Y + 2, 2.4, PAGE_H - 4);
  }
  for (let k = 0; k < PAGES - 1 - idx; k++) {
    ctx.fillRect(SPINE + PAGE_W + 1.5 + k * 3, PAGE_Y + 2, 2.4, PAGE_H - 4);
  }
  ctx.globalAlpha = 1;

  // the pad beneath: next leaf's frame, flat
  const padImg = frames.get(padIndex(idx));
  if (padImg) ctx.drawImage(padImg, SPINE, PAGE_Y, PAGE_W, PAGE_H);
  const gut = ctx.createLinearGradient(SPINE, 0, SPINE + PAGE_W * 0.12, 0);
  gut.addColorStop(0, 'rgba(20, 14, 8, 0.28)');
  gut.addColorStop(1, 'rgba(20, 14, 8, 0)');
  ctx.fillStyle = gut;
  ctx.fillRect(SPINE, PAGE_Y, PAGE_W * 0.12, PAGE_H);

  // cast shadow while a leaf is in the air
  const theta = (turn * Math.PI) / 180;
  if (turn > 3 && turn < 177) {
    const reach = Math.max(0.1, Math.cos(theta * 0.55));
    const a = 0.3 * Math.sin(Math.PI * (turn / 180));
    const g = ctx.createLinearGradient(SPINE, 0, SPINE + PAGE_W * reach, 0);
    g.addColorStop(0, `rgba(20, 14, 8, ${a.toFixed(3)})`);
    g.addColorStop(1, 'rgba(20, 14, 8, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(SPINE, PAGE_Y, PAGE_W, PAGE_H);
  }

  const frontImg = frames.get(frontIndex(idx));
  let backImg = backs.get(idx);
  if (!backImg) {
    backImg = buildBack(idx);
    backs.set(idx, backImg);
  }
  if (frontImg) drawPage(turn, frontImg, backImg);

  pageEl.textContent = `${String(Math.min(PAGES, idx + 1)).padStart(2, '0')} / ${String(PAGES).padStart(2, '0')} leaves`;
  const f = Math.min(FRAME_COUNT - 1, idx * STRIDE + Math.round(local * STRIDE));
  frameEl.textContent = `FRAME ${String(f + 1).padStart(2, '0')} / ${FRAME_COUNT}`;
  fill.style.transform = `scaleX(${p.toFixed(4)})`;
}

const needed = new Set();
for (let i = 0; i < PAGES; i++) {
  needed.add(frontIndex(i));
  needed.add(padIndex(i));
}
Promise.all(
  [...needed].map(
    (i) =>
      new Promise((res) => {
        const img = new Image();
        img.onload = () => {
          frames.set(i, img);
          res();
        };
        img.onerror = () => res();
        img.src = SEQUENCE(i);
      })
  )
).then(() => {
  ready = true;
  layout();
  draw(lastProgress);
});

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  draw(lastProgress);
});
