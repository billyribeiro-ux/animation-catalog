/**
 * Wind-blown sand dissolve. The photograph is sampled into ~10k grains of sand. Scroll
 * progress drives a gust across the whole page: each grain takes off inside its own window
 * of that progress, streams off-frame to the right, then flies back home near the end of the
 * scroll. Scroll velocity (ScrollTrigger.getVelocity) leans into the grains and the wind
 * streaks, so a fast flick visibly gusts harder than a slow crawl.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 132; // sample grid across
const GRID_ROWS = 82; // sample grid down
const TAKEOFF = [0.1, 0.55]; // progress window in which grains leave home
const FLIGHT = [0.25, 0.35]; // each grain's own flight duration
const RETURN = [0.74, 0.9]; // progress window in which grains fly home again
const DRIFT_X = [560, 1240]; // how far right a grain travels, in px
const DRIFT_Y = [-240, 420]; // vertical scatter of the flight
const GUST_FROM_VELOCITY = 0.00022; // velocity (px/s) to gust strength
const STREAKS = 26;
const SCRUB = 0.6; // seconds the page trails the scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const IMAGE = '/assets/abstract-05.jpg';

let img = null;
let W = 1;
let H = 1;
let rect = { x: 0, y: 0, w: 1, h: 1 };
const N = GRID_COLS * GRID_ROWS;
const homeX = new Float32Array(N);
const homeY = new Float32Array(N);
const take0 = new Float32Array(N);
const flight = new Float32Array(N);
const back0 = new Float32Array(N);
const driftX = new Float32Array(N);
const driftY = new Float32Array(N);
const phase = new Float32Array(N);
const grains = new Array(N);
const streaks = [];

let seed = 9;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = W;
  canvas.height = H;
  const w = Math.min(W * 0.6, H * 0.72 * 1.6);
  const h = w / 1.6;
  rect = { x: (W - w) / 2, y: (H - h) / 2, w, h };
  if (!img) return;
  place();
}

function place() {
  const off = document.createElement('canvas');
  off.width = GRID_COLS;
  off.height = GRID_ROWS;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(img, 0, 0, GRID_COLS, GRID_ROWS);
  const data = octx.getImageData(0, 0, GRID_COLS, GRID_ROWS).data;
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const i = row * GRID_COLS + col;
      homeX[i] = rect.x + ((col + 0.5) * rect.w) / GRID_COLS;
      homeY[i] = rect.y + ((row + 0.5) * rect.h) / GRID_ROWS;
      take0[i] = TAKEOFF[0] + rand() * (TAKEOFF[1] - TAKEOFF[0]);
      flight[i] = FLIGHT[0] + rand() * (FLIGHT[1] - FLIGHT[0]);
      back0[i] = RETURN[0] + rand() * (RETURN[1] - RETURN[0]);
      driftX[i] = DRIFT_X[0] + rand() * (DRIFT_X[1] - DRIFT_X[0]);
      driftY[i] = DRIFT_Y[0] + rand() * (DRIFT_Y[1] - DRIFT_Y[0]);
      phase[i] = rand() * Math.PI * 2;
      const k = 0.9 + rand() * 0.2;
      const r = Math.min(255, Math.round(data[i * 4] * k));
      const g = Math.min(255, Math.round(data[i * 4 + 1] * k));
      const b = Math.min(255, Math.round(data[i * 4 + 2] * k));
      grains[i] = { color: `rgb(${r},${g},${b})` };
    }
  }
  streaks.length = 0;
  for (let i = 0; i < STREAKS; i++) {
    streaks.push({
      x: rand() * (W + 400),
      y: rand() * H,
      len: 90 + rand() * 300,
      speed: 0.5 + rand() * 1.4,
    });
  }
}

function drawCover() {
  const ia = 1.6;
  const ra = rect.w / rect.h;
  let sw;
  let sh;
  let sx;
  let sy;
  if (ra > ia) {
    sw = img.naturalWidth;
    sh = sw / ra;
    sx = 0;
    sy = (img.naturalHeight - sh) / 2;
  } else {
    sh = img.naturalHeight;
    sw = sh * ra;
    sx = (img.naturalWidth - sw) / 2;
    sy = 0;
  }
  ctx.drawImage(img, sx, sy, sw, sh, rect.x, rect.y, rect.w, rect.h);
}

function draw(p, velocity) {
  if (!img) return;
  const gust = Math.max(-0.5, Math.min(0.5, velocity * GUST_FROM_VELOCITY));
  const s1 = smooth(TAKEOFF[0], TAKEOFF[1] + 0.18, p);
  const s2 = smooth(RETURN[0], RETURN[1] + 0.08, p);
  const baseAlpha = Math.max(0, 1 - 0.92 * s1 * (1 - s2));
  ctx.clearRect(0, 0, W, H);
  ctx.globalAlpha = baseAlpha;
  drawCover();
  if (baseAlpha < 0.995) {
    for (let i = 0; i < N; i++) {
      const d0 = take0[i];
      let life = smooth(d0, d0 + flight[i], p);
      const rl = smooth(back0[i], back0[i] + 0.1, p);
      if (life <= 0 && rl <= 0) continue;
      ctx.fillStyle = grains[i].color;
      if (rl > 0) {
        const e = 1 - (1 - rl) * (1 - rl) * (1 - rl);
        ctx.globalAlpha = Math.min(1, rl * 2.5);
        ctx.fillRect(homeX[i] + (driftX[i] * 0.7 + 260) * (1 - e), homeY[i] + driftY[i] * 0.35 * (1 - e), 3, 3);
      } else {
        const e = life * life;
        ctx.globalAlpha = (life > 0.85 ? (1 - life) / 0.15 : 1) * 0.95;
        ctx.fillRect(
          homeX[i] + driftX[i] * e + gust * 220 * life,
          homeY[i] + driftY[i] * life * life + Math.sin(life * 9.4 + phase[i]) * 18 * life,
          3,
          3
        );
      }
    }
  }
  const gustN = Math.min(1, Math.abs(gust) * 2.4);
  const streakAlpha = Math.min(0.5, s1 * (1 - s2) * 0.24 + gustN * 0.4);
  if (streakAlpha > 0.02) {
    ctx.strokeStyle = `rgba(196, 150, 90, ${streakAlpha.toFixed(3)})`;
    ctx.lineWidth = 1;
    for (const st of streaks) {
      const sx = ((st.x + p * 1800 * st.speed + gust * 260) % (W + 400) + W + 400) % (W + 400) - 200;
      ctx.beginPath();
      ctx.moveTo(sx, st.y);
      ctx.lineTo(sx + st.len, st.y - st.len * 0.06);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

layout();
window.addEventListener('resize', layout);

const proxy = { p: 0 };
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
      draw(self.progress, self.getVelocity());
    },
  },
});
tl.to(proxy, { p: 1, ease: 'none', duration: 1 }, 0);
tl.to(captions[0], { autoAlpha: 0, y: -14, duration: 0.09, ease: 'power2.in' }, 0.19);
tl.fromTo(captions[1], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.09, ease: 'power2.out' }, 0.41);
tl.to(captions[1], { autoAlpha: 0, y: -14, duration: 0.09, ease: 'power2.in' }, 0.67);
tl.fromTo(captions[2], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.09, ease: 'power2.out' }, 0.88);
gsap.set(captions[0], { autoAlpha: 1 });

const image = new Image();
image.src = IMAGE;
image.onload = () => {
  img = image;
  place();
  draw(0, 0);
};
