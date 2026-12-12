/**
 * Rail grinder spark fan, scrubbed by scroll. The night scene is a pure function of scroll
 * progress: the car approaches over feathered rail with its stones raised, mid-scroll the
 * stone frames drop and a fan of orange sparks lights the car from below while the railhead
 * behind it turns to a polished streak, and the run ends with the section complete — stones
 * up, meter at full length, the finished rail running bright into the dark.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560;      // scroll track height, in vh
const CAR_L = 520;         // grinder car length, scene px
const FRONT_START = 660;   // car front (leading end) x at the first stop
const FRONT_GRIND = 430;   // car front when the stones come down
const FRONT_END = 60;      // car front at the last stop
const GRIND_FROM = 0.28;   // scroll progress where the stones drop
const GRIND_TO = 0.90;     // scroll progress where the section is complete
const STONE_OFFSET = 180;  // stone frames behind the leading end
const STONE_UP = 566;      // stone y while raised
const STONE_DOWN = 600;    // stone y while cutting
const SECTION_M = 2150;    // metres of rail in the possession
const SPARK_N = 260;       // particles in the spark fan
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const groundEl = document.querySelector('[data-ground]');
const stateEl = document.querySelector('[data-state]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let u = 1;
let ox = 0;
let oy = 0;
let lastP = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * clamp01(t);
const smooth = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

let seed = 37;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const STARS = [];
for (let i = 0; i < 70; i++) STARS.push([rnd() * 1280, rnd() * 430, 0.5 + rnd() * 1.1, 0.1 + rnd() * 0.5]);
const SPECKS = [];
for (let i = 0; i < 160; i++) SPECKS.push([rnd() * 1280, 556 + rnd() * 104, 0.7 + rnd() * 1.5, 0.05 + rnd() * 0.12]);
const RIDGE = [];
{
  let x = 0;
  while (x < 1300) {
    const w2 = 90 + rnd() * 130;
    RIDGE.push([x, w2, 470 + rnd() * 26]);
    x += w2;
  }
}
const FLECKS = [];
{
  let x = 0;
  while (x < 1300) {
    const w2 = 8 + rnd() * 16;
    FLECKS.push([x, w2, rnd()]);
    x += w2 + 2;
  }
}
const SPARKS = [];
for (let i = 0; i < SPARK_N; i++) {
  SPARKS.push({ ph: rnd(), vx: 120 + rnd() * 300, vy: -30 + rnd() * 50, g: 320 + rnd() * 140, size: 1.4 + rnd() * 2.2, hot: rnd() });
}
const EMBERS = [];
for (let i = 0; i < 26; i++) EMBERS.push([260 + rnd() * 660, 636 + rnd() * 46, 0.08 + rnd() * 0.2]);

const sprite = (inner) => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const cc = c.getContext('2d');
  const gr = cc.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  cc.fillStyle = gr;
  cc.fillRect(0, 0, 64, 64);
  return c;
};
const SPR = {
  warm: sprite('rgba(255,190,90,0.9)'),
  amber: sprite('rgba(240,170,60,0.9)'),
  moon: sprite('rgba(210,224,244,0.8)'),
  smoke: sprite('rgba(170,178,190,0.4)'),
  steel: sprite('rgba(200,218,238,0.75)'),
  spark: sprite('rgba(255,236,190,1)'),
};
const blot = (spr, x, y, r, alpha) => {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
};

function roundRect(x, y, w2, h2, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w2, y, x + w2, y + h2, r);
  ctx.arcTo(x + w2, y + h2, x, y + h2, r);
  ctx.arcTo(x, y + h2, x, y, r);
  ctx.arcTo(x, y, x + w2, y, r);
  ctx.closePath();
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = H / 720;
  ox = (W - 1280 * u) / 2;
  oy = (H - 720 * u) / 2;
}

const frontAt = (p) =>
  p < GRIND_FROM
    ? lerp(FRONT_START, FRONT_GRIND, p / GRIND_FROM)
    : p < GRIND_TO
      ? lerp(FRONT_GRIND, FRONT_END, (p - GRIND_FROM) / (GRIND_TO - GRIND_FROM))
      : lerp(FRONT_END, FRONT_END - 22, (p - GRIND_TO) / (1 - GRIND_TO));
const stoneY = (p) =>
  p < 0.26
    ? STONE_UP
    : p < 0.31
      ? lerp(STONE_UP, STONE_DOWN, smooth((p - 0.26) / 0.05))
      : p < 0.88
        ? STONE_DOWN
        : lerp(STONE_DOWN, STONE_UP, smooth((p - 0.88) / 0.06));
const sparkAmt = (p) => smooth((p - 0.30) / 0.06) * (1 - smooth((p - 0.88) / 0.06));
const groundM = (p) => Math.round(SECTION_M * clamp01((p - GRIND_FROM) / (GRIND_TO - GRIND_FROM)));

function wheel(x, y, r, ang) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.2832);
  ctx.fillStyle = '#141519';
  ctx.fill();
  ctx.strokeStyle = '#33373e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.3, 0, 6.2832);
  ctx.fillStyle = '#262a31';
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.strokeStyle = 'rgba(150,156,168,0.45)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32);
    ctx.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRailhead(p, sx, amt) {
  const polished = p > 0.295;
  const px0 = polished ? sx : 1280;
  ctx.fillStyle = '#66462a';
  ctx.fillRect(0, 609, Math.max(0, px0), 3.6);
  for (const [x, w2, r] of FLECKS) {
    if (x + w2 > px0) break;
    ctx.fillStyle = r > 0.5 ? '#7d5a34' : '#53381c';
    ctx.fillRect(x, 609, w2, 3.6);
  }
  if (polished) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.3 + 0.12 * amt;
    ctx.drawImage(SPR.steel, sx - 90, 594, 1280 - sx + 180, 38);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#a9b2bc';
    ctx.fillRect(sx, 609, 1280 - sx, 3.6);
    ctx.fillStyle = '#e8eef5';
    ctx.fillRect(sx, 610, 1280 - sx, 1.5);
  }
}

function drawCar(front, sx, sy, amt) {
  const travel = FRONT_START - front;
  const rot = -travel / 30;
  [[40, 582], [96, 582], [380, 582], [436, 582]].forEach(([o, y]) => wheel(front + o, y, 30, rot));
  ctx.fillStyle = '#141519';
  ctx.fillRect(front + 6, 536, CAR_L - 12, 18);
  ctx.strokeStyle = '#191a1e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - 24, 540);
  ctx.lineTo(sx - 24, sy - 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx + 24, 540);
  ctx.lineTo(sx + 24, sy - 8);
  ctx.stroke();
  ctx.fillStyle = '#191a1e';
  ctx.fillRect(sx - 34, (540 + sy) / 2 - 3, 68, 6);
  for (const o of [-24, 0, 24]) {
    ctx.beginPath();
    ctx.arc(sx + o, sy, 13, 0, 6.2832);
    ctx.fillStyle = '#2e3136';
    ctx.fill();
    ctx.strokeStyle = '#43474e';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#8a6a1c';
  roundRect(front + 8, 428, CAR_L - 16, 110, 8);
  ctx.fill();
  ctx.fillStyle = '#a8842a';
  ctx.fillRect(front + 8, 428, CAR_L - 16, 24);
  ctx.fillStyle = 'rgba(14,12,8,0.45)';
  ctx.fillRect(front + 8, 512, CAR_L - 16, 26);
  ctx.strokeStyle = 'rgba(20,16,8,0.4)';
  ctx.lineWidth = 1.5;
  for (let x = front + 104; x < front + CAR_L - 20; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x, 452);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  ctx.fillStyle = '#23241f';
  ctx.fillRect(front + 4, 420, CAR_L - 8, 10);
  ctx.globalCompositeOperation = 'lighter';
  blot(SPR.amber, front + 300, 414, 16, 0.6);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#e09a2a';
  ctx.beginPath();
  ctx.arc(front + 300, 414, 4.5, 0, 6.2832);
  ctx.fill();
  ctx.fillStyle = '#1c1c18';
  ctx.fillRect(front + 478, 406, 14, 22);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const f = (i + 0.6) / 3;
    blot(SPR.smoke, front + 487 + 20 * f, 400 - 16 * f, 7 + 10 * f, 0.12);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#96761f';
  roundRect(front + 8, 430, 96, 108, 6);
  ctx.fill();
  ctx.fillStyle = '#e5b05c';
  roundRect(front + 20, 446, 30, 40, 3);
  ctx.fill();
  roundRect(front + 58, 446, 30, 40, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(22,14,7,0.85)';
  ctx.beginPath();
  ctx.arc(front + 74, 468, 9, 0, 6.2832);
  ctx.fill();
  ctx.fillRect(front + 63, 476, 22, 10);
  ctx.fillStyle = '#1c1a14';
  ctx.fillRect(front - 2, 506, 14, 15);
  ctx.globalCompositeOperation = 'lighter';
  blot(SPR.warm, front - 8, 513, 20, 0.85);
  ctx.fillStyle = 'rgba(255,214,150,0.09)';
  ctx.beginPath();
  ctx.moveTo(front - 4, 504);
  ctx.lineTo(front - 4, 528);
  ctx.lineTo(front - 262, 600);
  ctx.lineTo(front - 262, 546);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  if (amt > 0) {
    ctx.globalCompositeOperation = 'lighter';
    blot(SPR.warm, sx, 540, 130, 0.28 * amt);
    ctx.globalCompositeOperation = 'source-over';
  }
}

function drawWork(p, sx, sy, amt) {
  if (amt <= 0.01) return;
  ctx.globalCompositeOperation = 'lighter';
  blot(SPR.warm, sx, sy + 8, 150, 0.5 * amt);
  blot(SPR.warm, sx + 46, sy + 22, 90, 0.3 * amt);
  ctx.fillStyle = `rgba(255,190,110,${0.55 * amt})`;
  ctx.fillRect(sx - 34, 608, 150, 5);
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const L = 150 + i * 46;
    const drop = 46 + i * 22;
    ctx.strokeStyle = `rgba(255,150,60,${0.15 * amt})`;
    ctx.lineWidth = 7 - i;
    ctx.beginPath();
    ctx.moveTo(sx + 4, sy + 2);
    ctx.quadraticCurveTo(sx + L * 0.55, sy - 4, sx + L, sy + drop);
    ctx.stroke();
  }
  for (const s of SPARKS) {
    const t = (p * 2.6 + s.ph) % 1;
    if (t > 0.62) continue;
    const x = sx + s.vx * t;
    const y = sy + s.vy * t + s.g * t * t;
    const a = Math.min(1, (0.62 - t) / 0.26) * amt;
    blot(SPR.spark, x, y, s.size * 3, a * 0.8);
    ctx.fillStyle = s.hot > 0.5 ? `rgba(255,244,214,${a})` : `rgba(255,158,66,${a * 0.9})`;
    ctx.fillRect(x - s.size / 2, y - s.size / 2, s.size, s.size);
  }
  for (const [ex, ey, ea] of EMBERS) {
    ctx.fillStyle = `rgba(255,140,60,${ea * amt})`;
    ctx.fillRect(ex, ey, 2.2, 2.2);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function scene(p) {
  const front = frontAt(p);
  const sx = front + STONE_OFFSET;
  const sy = stoneY(p);
  const amt = sparkAmt(p);
  const sky = ctx.createLinearGradient(0, 0, 0, 508);
  sky.addColorStop(0, '#080c15');
  sky.addColorStop(0.62, '#0f1626');
  sky.addColorStop(1, '#1a2336');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 508);
  ctx.fillStyle = '#dfe7f4';
  for (const [x, y, r, a] of STARS) {
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.2832);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  blot(SPR.moon, 1064, 126, 62, 0.55);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#dde6f2';
  ctx.beginPath();
  ctx.arc(1064, 126, 20, 0, 6.2832);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,176,196,0.5)';
  ctx.beginPath();
  ctx.arc(1058, 120, 5, 0, 6.2832);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1071, 132, 4, 0, 6.2832);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,14,22,0.5)';
  ctx.beginPath();
  ctx.ellipse(360, 150, 210, 12, 0, 0, 6.2832);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(900, 90, 240, 10, 0, 0, 6.2832);
  ctx.fill();
  ctx.fillStyle = '#090d14';
  ctx.beginPath();
  ctx.moveTo(0, 508);
  for (const [x, w2, h2] of RIDGE) {
    ctx.lineTo(x + w2 * 0.5, h2);
    ctx.lineTo(x + w2, 492);
  }
  ctx.lineTo(1280, 508);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0c100c';
  ctx.fillRect(0, 506, 1280, 50);
  ctx.fillStyle = '#1c1915';
  ctx.fillRect(0, 554, 1280, 112);
  ctx.fillStyle = '#131009';
  ctx.fillRect(0, 664, 1280, 56);
  ctx.fillStyle = '#b7ab97';
  for (const [x, y, r, a] of SPECKS) {
    ctx.globalAlpha = a;
    ctx.fillRect(x, y, r, r);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0d0a07';
  for (let x = 4; x < 1300; x += 44) ctx.fillRect(x, 597, 24, 13);
  ctx.fillStyle = '#38332a';
  ctx.fillRect(0, 584, 1280, 3);
  ctx.fillStyle = '#494236';
  ctx.fillRect(0, 610, 1280, 6);
  drawRailhead(p, sx, amt);
  drawCar(front, sx, sy, amt);
  drawWork(p, sx, sy, amt);
}

function draw(p) {
  groundEl.textContent = `${String(groundM(p)).padStart(4, '0')} / ${SECTION_M} M`;
  stateEl.textContent =
    p < 0.26 ? 'APPROACHING · STONES UP' : p < 0.88 ? 'GRINDING · STONES DOWN' : 'SECTION COMPLETE · STONES UP';
  ctx.fillStyle = '#0a0e17';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(u, u);
  scene(p);
  ctx.restore();
}

const st = ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => {
    lastP = self.progress;
    draw(lastP);
  },
});
layout();
draw(st.progress);
window.addEventListener('resize', () => {
  layout();
  draw(lastP);
});
