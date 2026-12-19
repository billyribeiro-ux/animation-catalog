/**
 * Combine harvest header pass. A side-view combine crosses a wheat field as you scroll:
 * the reel turns, the cut line advances (standing gold behind the header, stubble and
 * swathe rows behind it), the grain tank visibly fills, chaff and dust ghost the header,
 * and in the last stretch the unloading auger swings out and pours an arc into a chaser
 * bin parked in the standing crop. Every moving part reads off scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_X = 180; // combine nose x at the top of the page
const END_X = 690; // combine nose x once the pass stops
const STOP_AT = 0.75; // progress when the combine halts to unload
const GROUND_Y = 640;
const TANK_LOW = 0.1;
const TANK_END = 0.55; // tank level after unloading
const BIN_FILL_END = 0.72; // chaser bin level in the last frame
const BIN_X = 1040;
const BIN_TOP = 505;
const REEL_DIV = 19; // px of travel per reel revolution-radian
const WHEEL_DIV = 58;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const tankEl = document.querySelector('[data-tank]');
const cutEl = document.querySelector('[data-cut]');
let W = 2;
let H = 2;
let dpr = 1;

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp01(t);
  return t * t * (3 - 2 * t);
};
const hash = (x) => {
  const s = Math.sin(x * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

function state(p) {
  const cx = p < STOP_AT ? lerp(START_X, END_X, p / STOP_AT) : END_X;
  const travel = cx - START_X;
  return {
    cx,
    reelA: travel / REEL_DIV,
    wheelA: travel / WHEEL_DIV,
    tank: p < STOP_AT ? lerp(TANK_LOW, 1, p / STOP_AT) : lerp(1, TANK_END, (p - STOP_AT) / (1 - STOP_AT)),
    bin: clamp01((p - 0.8) / 0.2) * BIN_FILL_END,
    auger: smooth((p - 0.72) / 0.1),
    cut: cx + 330,
    dust: clamp01(travel / 260) * (p < 0.8 ? 1 : clamp01(1 - (p - 0.8) / 0.12)),
    pour: p > 0.8,
  };
}

function drawField(cut) {
  ctx.fillStyle = '#cf9d33';
  ctx.fillRect(-20, 406, 1320, 316);
  ctx.fillStyle = '#dcc387';
  ctx.fillRect(-20, 406, Math.min(1300, cut + 20), 316);
  ctx.strokeStyle = 'rgba(178, 152, 84, 0.4)';
  ctx.lineWidth = 3;
  for (let y = 424; y < 730; y += 27) {
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.lineTo(Math.min(1300, cut + 10), y);
    ctx.stroke();
  }
  for (let r = 0; r < 6; r++) {
    const baseY = 470 + r * 33;
    ctx.strokeStyle = 'rgba(170, 145, 80, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, baseY + 6);
    ctx.lineTo(Math.min(1300, cut + 6), baseY + 6);
    ctx.stroke();
    for (let x = 6; x < 1284; x += 9) {
      const h1 = hash(x * 1.7 + r * 57.3);
      if (x < cut - 4) {
        ctx.fillStyle = 'rgba(150, 124, 58, 0.55)';
        ctx.fillRect(x, baseY - (8 + h1 * 6), 2.5, 8 + h1 * 6);
      } else if (x > cut + 4) {
        const h = 46 + h1 * 30 + r * 5;
        const lean = (hash(x * 2.3 + r) - 0.5) * 10;
        ctx.strokeStyle = '#a87b1e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, baseY);
        ctx.quadraticCurveTo(x + lean * 0.4, baseY - h * 0.6, x + lean, baseY - h);
        ctx.stroke();
        ctx.fillStyle = '#e3b75a';
        ctx.beginPath();
        ctx.ellipse(x + lean, baseY - h - 6, 3.2, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawBin(bin) {
  ctx.fillStyle = 'rgba(60, 40, 10, 0.22)';
  ctx.beginPath();
  ctx.ellipse(1140, 644, 110, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d444d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(1042, 560);
  ctx.lineTo(1006, 592);
  ctx.stroke();
  ctx.fillStyle = '#5d6672';
  ctx.beginPath();
  ctx.moveTo(1040, BIN_TOP);
  ctx.lineTo(1240, BIN_TOP);
  ctx.lineTo(1226, GROUND_Y);
  ctx.lineTo(1054, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3d444d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 46, 54, 0.45)';
  ctx.lineWidth = 2;
  for (let x = 1064; x < 1230; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, BIN_TOP + 6);
    ctx.lineTo(x + 1, GROUND_Y - 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#1d2126';
  for (const wx of [1085, 1195]) {
    ctx.beginPath();
    ctx.arc(wx, 618, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a939e';
    ctx.beginPath();
    ctx.arc(wx, 618, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d2126';
  }
  if (bin > 0.03) {
    ctx.fillStyle = '#e3b75a';
    ctx.beginPath();
    ctx.ellipse(1140, BIN_TOP, 40 + 40 * bin, 8 + 26 * bin, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#c9992e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(1140, BIN_TOP, 40 + 40 * bin, 8 + 26 * bin, 0, Math.PI, 0);
    ctx.stroke();
  }
}

function drawMachine(st) {
  const { cx, reelA, wheelA, tank, auger, pour } = st;
  ctx.save();
  ctx.translate(cx, 0);
  ctx.fillStyle = 'rgba(60, 40, 10, 0.25)';
  ctx.beginPath();
  ctx.ellipse(165, 646, 185, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // chassis and wheels
  ctx.fillStyle = '#1d2126';
  ctx.fillRect(12, 560, 316, 40);
  for (const [wx, wr, wa] of [[95, 58, wheelA], [255, 36, wheelA * 1.6]]) {
    ctx.fillStyle = '#14171c';
    ctx.beginPath();
    ctx.arc(wx, GROUND_Y - wr, wr, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(wx, GROUND_Y - wr);
    ctx.rotate(wa);
    ctx.strokeStyle = '#c9a24a';
    ctx.lineWidth = 3;
    for (let k = 0; k < 8; k++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -wr + 6);
      ctx.lineTo(0, -wr + 14);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#c9a24a';
    ctx.beginPath();
    ctx.arc(wx, GROUND_Y - wr, wr * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  // body
  ctx.fillStyle = '#973425';
  ctx.fillRect(20, 448, 260, 114);
  ctx.fillStyle = '#ead9b0';
  ctx.fillRect(20, 520, 260, 8);
  ctx.strokeStyle = 'rgba(60, 18, 8, 0.5)';
  ctx.lineWidth = 2;
  for (const px of [70, 130, 190]) {
    ctx.beginPath();
    ctx.moveTo(px, 450);
    ctx.lineTo(px, 518);
    ctx.stroke();
  }
  // grain tank with a level window
  ctx.fillStyle = '#7e2a1d';
  ctx.fillRect(40, 340, 115, 110);
  ctx.strokeStyle = '#ead9b0';
  ctx.lineWidth = 3;
  ctx.strokeRect(55, 352, 85, 86);
  const gh = 86 * tank;
  ctx.fillStyle = '#e3b75a';
  ctx.fillRect(57, 352 + 86 - gh, 81, gh);
  ctx.fillStyle = '#f7e3a8';
  ctx.fillRect(57, 352 + 86 - gh, 81, 6);
  // exhaust
  ctx.fillStyle = '#2a2e33';
  ctx.fillRect(160, 310, 12, 140);
  ctx.fillRect(154, 304, 24, 8);
  // cab
  ctx.fillStyle = '#973425';
  ctx.fillRect(205, 382, 80, 68);
  ctx.fillStyle = '#d7e6ea';
  ctx.fillRect(215, 392, 58, 40);
  ctx.strokeStyle = '#ead9b0';
  ctx.lineWidth = 3;
  ctx.strokeRect(215, 392, 58, 40);
  ctx.fillStyle = '#ead9b0';
  ctx.fillRect(200, 374, 90, 10);
  // header, knife bar and reel
  ctx.fillStyle = '#7e2a1d';
  ctx.beginPath();
  ctx.moveTo(262, 548);
  ctx.lineTo(330, 614);
  ctx.lineTo(330, GROUND_Y);
  ctx.lineTo(250, GROUND_Y);
  ctx.lineTo(250, 570);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ead9b0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(252, 636);
  ctx.lineTo(334, 636);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let tx = 256; tx < 332; tx += 8) {
    ctx.beginPath();
    ctx.moveTo(tx, 636);
    ctx.lineTo(tx + 4, 630);
    ctx.stroke();
  }
  ctx.strokeStyle = '#3a3f4c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(250, 500);
  ctx.lineTo(288, 486);
  ctx.stroke();
  ctx.save();
  ctx.translate(300, 486);
  ctx.rotate(reelA);
  ctx.strokeStyle = '#d8d3c4';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#8f96a3';
  ctx.lineWidth = 4;
  for (let k = 0; k < 6; k++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -54);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -54, 6, -0.5, 1.8);
    ctx.stroke();
  }
  ctx.fillStyle = '#2b2f36';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // unloading auger: folded along the tank, swung out for the pour
  const a = lerp(3.14, 5.66, auger);
  ctx.save();
  ctx.translate(95, 336);
  ctx.rotate(a);
  ctx.fillStyle = '#3d444d';
  ctx.fillRect(0, -5, 218, 10);
  ctx.fillRect(206, 5, 20, 16);
  ctx.restore();
  ctx.restore();

  // grain arc into the chaser bin
  if (pour) {
    const tipX = cx + 95 + 218 * Math.cos(a);
    const tipY = 336 + 218 * Math.sin(a);
    const cpx = (tipX + 1140) / 2;
    const cpy = tipY + 130;
    const strand = (w, col) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo(cpx, cpy, 1140, BIN_TOP - 4);
      ctx.stroke();
    };
    strand(9, 'rgba(217, 169, 62, 0.85)');
    strand(5, 'rgba(232, 196, 100, 0.9)');
    strand(2, 'rgba(247, 227, 168, 0.95)');
    ctx.fillStyle = '#f2d98a';
    for (let k = 0; k < 5; k++) {
      const t = 0.25 + k * 0.16;
      const ix = lerp(lerp(tipX, cpx, t), lerp(cpx, 1140, t), t);
      const iy = lerp(lerp(tipY, cpy, t), lerp(cpy, BIN_TOP - 4, t), t);
      ctx.beginPath();
      ctx.arc(ix + (k % 2 ? 8 : -8), iy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(242, 217, 138, 0.9)';
    ctx.lineWidth = 2.5;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(1140, BIN_TOP, 14 + k * 10, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  }
}

function draw(p) {
  const st = state(p);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = Math.min(W / 1280, H / 720);
  const ox = (W - 1280 * s) / 2;
  const oy = (H - 720 * s) / 2;
  ctx.fillStyle = '#e9e2cf';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);

  const sky = ctx.createLinearGradient(0, 0, 0, 408);
  sky.addColorStop(0, '#c7dae3');
  sky.addColorStop(1, '#f2dfb6');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, 1320, 430);
  ctx.fillStyle = '#96a06e';
  ctx.beginPath();
  ctx.moveTo(-20, 408);
  for (let px = 0; px <= 1280; px += 48) ctx.lineTo(px, 384 + hash(px * 0.7) * 18);
  ctx.lineTo(1300, 408);
  ctx.closePath();
  ctx.fill();

  drawField(st.cut);

  // dust halo at the header
  if (st.dust > 0.02) {
    const dx = st.cut - 14;
    ctx.fillStyle = `rgba(230, 211, 160, ${(0.4 * st.dust).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(dx, 600, 60, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(230, 211, 160, ${(0.32 * st.dust).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(dx - 40, 586, 40, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(dx + 30, 592, 44, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(238, 222, 176, ${(0.42 * st.dust).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(dx - 10, 596, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBin(st.bin);
  drawMachine(st);

  // chaff ghosting back off the header
  for (let k = 0; k < 26; k++) {
    const ph = ((k * 0.137 + p * 1.6) % 1 + 1) % 1;
    const a = (1 - ph) * 0.9 * st.dust;
    if (a > 0.03) {
      ctx.save();
      ctx.translate(st.cut - 30 - ph * 190, 560 - ph * 100 + Math.sin(k * 2.7) * 22);
      ctx.rotate(ph * 6 + k);
      ctx.fillStyle = `rgba(236, 217, 162, ${a.toFixed(3)})`;
      ctx.fillRect(-3, -1.5, 6 + hash(k) * 3.5, 3);
      ctx.restore();
    }
  }

  // foreground: standing stalks ahead of the cut, stubs behind it
  for (let x = 8; x < 1284; x += 16) {
    const h1 = hash(x * 3.1);
    if (h1 < 0.3) continue;
    if (x > st.cut + 6) {
      const h = 60 + h1 * 36;
      ctx.strokeStyle = '#8f6a19';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, 718);
      ctx.quadraticCurveTo(x + 3, 718 - h * 0.6, x + 6, 718 - h);
      ctx.stroke();
      ctx.fillStyle = '#d9a93e';
      ctx.beginPath();
      ctx.ellipse(x + 6, 718 - h - 7, 3.6, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(140, 114, 52, 0.6)';
      ctx.fillRect(x, 706, 3, 12);
    }
  }

  ctx.restore();
  return st;
}

function render(p) {
  const st = draw(p);
  tankEl.textContent = Math.round(st.tank * 100) + '%';
  cutEl.textContent = Math.round(st.cut / 12.8) + '%';
}

let current = 0;
ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    current = self.progress;
    render(current);
  },
});
layout();
render(0);
window.addEventListener('resize', () => {
  layout();
  render(current);
});
document.fonts.ready.then(() => render(current));
