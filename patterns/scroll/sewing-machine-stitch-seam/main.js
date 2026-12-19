/**
 * Straight-stitch machine sewing a seam, close up. Scroll progress drives one canvas
 * draw call: the needle bar stabs, the bobbin hook catches the thread loop in a cutaway
 * under the brass throat plate, the feed dogs walk the indigo cloth along a chalk line,
 * and the seam grows stitch by stitch to a backtacked end. Every frame is a pure
 * function of scroll progress, so the captured stops are stable, composed pictures.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6;           // seconds the scene lags behind the scroll
const STITCHES = 36;         // forward stitches in the seam (seam ends 22 mm before the cloth edge)
const BACKTACK = 4;          // stitches sewn back over the seam end
const PITCH = 8;             // scene millimetres between stitches
const REVERSE_MM = 24;       // cloth backs up during the backtack
const RUN = [0.149, 0.8];    // scroll span of the forward run (0.149 puts the hook catch on the 50% stop)
const BACK = [0.8, 0.92];    // backtack span
const SEAM_MM = STITCHES * PITCH;
// ---------------------------------------------------------------------------------------------

const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const smooth = (t) => t * t * (3 - 2 * t);

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stitchEl = document.querySelector('[data-stitch]');
const seamEl = document.querySelector('[data-seam]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1280;
let H = 720;
let U = 1;

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.min(W / 1280, H / 720);
}

// Scene geometry, in a 1280 × 720 design space. The needle station is fixed; the cloth moves.
const NEEDLE_X = 470;
const CLOTH_TOP = 452;
const CLOTH_BOT = 490;
const CLOTH_X0 = 430;
const CLOTH_X1 = 780;
const CHALK_END = 750;      // cloth coordinate where the chalk line stops
const TOTAL = STITCHES + BACKTACK;

// Needle stroke: phase 0 = top of travel, quick stab down, hold while the hook catches,
// slow lift. Returns 0 (up) … 1 (bottom, through the cloth).
function needleDown(phase) {
  if (phase < 0.3) return smooth(phase / 0.3);
  if (phase < 0.55) return 1;
  return 1 - smooth((phase - 0.55) / 0.45);
}

function drawBed() {
  ctx.fillStyle = '#262119';
  ctx.fillRect(50, 502, 798, 142);
  ctx.fillStyle = '#34302a';
  ctx.fillRect(50, 502, 798, 8);
  ctx.fillStyle = '#1b1712';
  ctx.fillRect(50, 638, 798, 6);
  ctx.fillStyle = '#b98a3e';
  ctx.fillRect(388, 502, 168, 20);
  ctx.fillStyle = '#8f6527';
  ctx.fillRect(388, 518, 168, 4);
  ctx.fillStyle = 'rgba(255, 232, 180, 0.25)';
  ctx.fillRect(388, 502, 168, 2);
  ctx.fillStyle = '#14100c';
  ctx.fillRect(462, 502, 16, 20);
  ctx.fillRect(424, 502, 32, 20);
  ctx.fillRect(484, 502, 32, 20);
  ctx.fillStyle = '#8f6527';
  [398, 416, 524, 542].forEach((sx) => {
    ctx.beginPath();
    ctx.arc(sx, 512, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawTeeth(feed) {
  const off = ((feed % 12) + 12) % 12;
  const strip = (x0) => {
    for (let k = 0; k < 3; k++) {
      const tx = x0 + ((k * 12 - off + 36) % 36);
      ctx.fillStyle = '#9aa0a6';
      ctx.fillRect(tx, 458, 6, 44);
      ctx.fillStyle = '#6d7278';
      ctx.fillRect(tx + 1, 490, 4, 12);
    }
  };
  strip(424);
  strip(484);
}

function drawHookWindow(phase, loopA) {
  const cx = NEEDLE_X;
  const cy = 572;
  ctx.fillStyle = '#120e0a';
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a332a';
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 211, 172, 0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 7 + i * 6, 0.3 + i, 2.6 + i);
    ctx.stroke();
  }
  const a = ((phase * 720 - 32) * Math.PI) / 180;
  ctx.strokeStyle = '#cdd3d8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, a, a + 1.25);
  ctx.stroke();
  ctx.fillStyle = '#eef1f4';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34, 3.5, 0, Math.PI * 2);
  ctx.fill();
  if (loopA > 0.01) {
    ctx.strokeStyle = `rgba(226, 211, 172, ${loopA})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, 522);
    ctx.bezierCurveTo(cx - 13, 530, cx - 13, 544, cx, 546);
    ctx.bezierCurveTo(cx + 13, 544, cx + 13, 530, cx, 522);
    ctx.stroke();
  }
  ctx.strokeStyle = '#b98a3e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 47, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 232, 180, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 50, 0, Math.PI * 2);
  ctx.stroke();
}

function drawColumn() {
  ctx.fillStyle = '#262019';
  ctx.fillRect(410, 64, 120, 438);
  ctx.fillStyle = '#332b22';
  ctx.fillRect(410, 64, 10, 438);
  ctx.fillStyle = '#191410';
  ctx.fillRect(524, 64, 6, 438);
  ctx.fillStyle = 'rgba(190, 140, 60, 0.85)';
  ctx.fillRect(424, 160, 2, 336);
  ctx.fillRect(430, 160, 1, 336);
  ctx.strokeStyle = 'rgba(190, 140, 60, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(500, 208, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#b98a3e';
  ctx.beginPath();
  ctx.arc(437, 348, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5c4426';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(437 + Math.cos(a) * 9, 348 + Math.sin(a) * 9);
    ctx.lineTo(437 + Math.cos(a) * 14, 348 + Math.sin(a) * 14);
    ctx.stroke();
  }
  ctx.fillStyle = '#1d1813';
  ctx.fillRect(436, 366, 68, 108);
  ctx.fillStyle = '#120e0a';
  ctx.fillRect(452, 372, 36, 98);
}

function drawArm() {
  ctx.fillStyle = '#262019';
  ctx.beginPath();
  ctx.roundRect(410, 64, 438, 88, 12);
  ctx.fill();
  ctx.fillStyle = '#332b22';
  ctx.fillRect(414, 64, 430, 8);
  ctx.fillStyle = 'rgba(190, 140, 60, 0.85)';
  ctx.fillRect(416, 142, 426, 2);
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(190, 140, 60, 0.8)';
  ctx.fillText('SEAMWRIGHT 7', 620, 106);
  ctx.fillStyle = '#262019';
  ctx.fillRect(800, 148, 48, 356);
  ctx.fillStyle = '#191410';
  ctx.fillRect(800, 148, 6, 356);
  ctx.fillStyle = '#2e2a24';
  ctx.beginPath();
  ctx.arc(820, 108, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b98a3e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(820, 108, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#5c4a30';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.5;
    ctx.beginPath();
    ctx.moveTo(820, 108);
    ctx.lineTo(820 + Math.cos(a) * 23, 108 + Math.sin(a) * 23);
    ctx.stroke();
  }
  ctx.fillStyle = '#8d9296';
  ctx.beginPath();
  ctx.arc(820, 108, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2f22';
  ctx.fillRect(442, 32, 6, 36);
  ctx.fillRect(492, 32, 6, 36);
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(448, 38, 44, 26);
  ctx.strokeStyle = 'rgba(226, 211, 172, 0.8)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(450, 43 + i * 5);
    ctx.lineTo(490, 41 + i * 5);
    ctx.stroke();
  }
}

function drawCloth(feed) {
  const left = CLOTH_X0 - feed;
  const right = CLOTH_X1 - feed;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, CLOTH_TOP, right - left, CLOTH_BOT - CLOTH_TOP);
  ctx.clip();
  ctx.fillStyle = '#2e3f5c';
  ctx.fillRect(left, CLOTH_TOP, right - left, CLOTH_BOT - CLOTH_TOP);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1.5;
  for (let x = left - 18; x < right; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, CLOTH_BOT);
    ctx.lineTo(x + 18, CLOTH_TOP);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(180, 200, 230, 0.3)';
  ctx.fillRect(left, CLOTH_TOP, right - left, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(left, CLOTH_BOT - 4, right - left, 4);
  ctx.fillStyle = '#7d2f28';
  ctx.fillRect(right - 5, CLOTH_TOP, 5, CLOTH_BOT - CLOTH_TOP);
}

function drawChalk(feed) {
  const x0 = Math.max(NEEDLE_X + 8, NEEDLE_X + 8 - feed);
  const x1 = CHALK_END - feed;
  if (x1 <= x0 + 4) return;
  ctx.save();
  ctx.setLineDash([12, 8]);
  ctx.strokeStyle = 'rgba(238, 231, 214, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, 471);
  ctx.lineTo(x1, 471);
  ctx.stroke();
  ctx.restore();
}

function drawStitches(feed, marks, bt) {
  ctx.strokeStyle = '#e6d7b2';
  ctx.lineWidth = 3;
  const clothLeft = CLOTH_X0 - feed;
  for (let i = 0; i < marks; i++) {
    const x = NEEDLE_X - feed + i * PITCH;
    if (x < clothLeft + 4) continue;
    ctx.beginPath();
    ctx.moveTo(x, 448);
    ctx.lineTo(x + 1.5, 496);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f2e6c8';
  for (let j = 0; j < bt; j++) {
    const x = NEEDLE_X - feed + (STITCHES - 1 - j) * PITCH + 2;
    ctx.beginPath();
    ctx.moveTo(x, 448);
    ctx.lineTo(x + 1.5, 496);
    ctx.stroke();
  }
}

function drawFoot() {
  ctx.fillStyle = '#8d9296';
  ctx.fillRect(462, 388, 16, 40);
  ctx.fillStyle = '#9aa0a8';
  ctx.beginPath();
  ctx.moveTo(428, CLOTH_TOP);
  ctx.lineTo(428, 424);
  ctx.lineTo(512, 424);
  ctx.lineTo(512, CLOTH_TOP);
  ctx.lineTo(482, CLOTH_TOP);
  ctx.lineTo(482, 438);
  ctx.lineTo(458, 438);
  ctx.lineTo(458, CLOTH_TOP);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 16, 12, 0.4)';
  ctx.fillRect(428, CLOTH_TOP - 4, 84, 4);
}

function drawNeedleBar(down) {
  const barBottom = 422 + down * 66;
  ctx.fillStyle = '#9aa0a8';
  ctx.fillRect(458, barBottom - 56, 24, 56);
  ctx.fillStyle = '#c3c9cf';
  ctx.fillRect(458, barBottom - 56, 24, 4);
  ctx.fillStyle = '#6d7278';
  ctx.fillRect(458, barBottom - 8, 24, 4);
  const tip = 448 + down * 66;
  ctx.strokeStyle = '#c3c9cf';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(NEEDLE_X, barBottom);
  ctx.lineTo(NEEDLE_X, tip - 6);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(NEEDLE_X, tip - 6);
  ctx.lineTo(NEEDLE_X, tip);
  ctx.stroke();
  ctx.fillStyle = '#8d9296';
  ctx.beginPath();
  ctx.arc(NEEDLE_X, tip - 4, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (down > 0.25) {
    ctx.fillStyle = 'rgba(10, 8, 6, 0.6)';
    ctx.beginPath();
    ctx.ellipse(NEEDLE_X, CLOTH_TOP, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTakeUp(down) {
  ctx.fillStyle = '#1d1813';
  ctx.fillRect(438, 254, 64, 64);
  const tipY = 288 - down * 24;
  ctx.strokeStyle = '#9aa0a8';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(448, 308);
  ctx.lineTo(496, tipY);
  ctx.stroke();
  ctx.fillStyle = '#c3c9cf';
  ctx.beginPath();
  ctx.arc(496, tipY, 5, 0, Math.PI * 2);
  ctx.fill();
  const eyeY = 448 + down * 66 - 8;
  ctx.fillStyle = '#8d9296';
  ctx.beginPath();
  ctx.arc(506, 200, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e2d3ac';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(494, 46);
  ctx.quadraticCurveTo(516, 120, 506, 200);
  ctx.lineTo(496, tipY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(496, tipY);
  ctx.quadraticCurveTo(492, (tipY + eyeY) / 2, NEEDLE_X, eyeY);
  ctx.stroke();
}

function render(p) {
  const feed =
    p < RUN[0] ? 0 :
    p < RUN[1] ? SEAM_MM * seg(p, RUN[0], RUN[1]) :
    p < BACK[1] ? SEAM_MM - REVERSE_MM * Math.sin(Math.PI * seg(p, BACK[0], BACK[1])) :
    SEAM_MM;
  const phase = (feed / PITCH) % 1;
  const down = p < RUN[0] ? 0 : needleDown(phase);
  const maxFeed = p < RUN[1] ? feed : SEAM_MM;
  const marks = Math.min(STITCHES, Math.floor(maxFeed / PITCH + 1e-4));
  const bt = Math.floor(seg(p, BACK[0], BACK[1]) * BACKTACK + 1e-4);
  const loopA = Math.max(0, (down - 0.75) / 0.25);

  const stitchIdx = p < RUN[0] ? 0 : p < RUN[1] ? marks + 1 : STITCHES + bt;
  stitchEl.textContent = `${String(Math.min(TOTAL, stitchIdx)).padStart(2, '0')} / ${TOTAL}`;
  seamEl.textContent = `${String(Math.round(maxFeed)).padStart(3, '0')} MM`;
  fillEl.style.transform = `scaleX(${p})`;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.scale(U, U);
  ctx.fillStyle = '#ccc5b6';
  ctx.fillRect(0, 0, 1280, 720);
  const vg = ctx.createRadialGradient(500, 360, 200, 500, 400, 860);
  vg.addColorStop(0, 'rgba(255, 246, 226, 0.16)');
  vg.addColorStop(1, 'rgba(58, 48, 38, 0.32)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(40, 32, 24, 0.28)';
  ctx.beginPath();
  ctx.ellipse(450, 664, 430, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  drawBed();
  drawTeeth(feed);
  drawHookWindow(phase, loopA);
  drawColumn();
  drawArm();
  drawCloth(feed);
  drawChalk(feed);
  drawStitches(feed, marks, bt);
  drawFoot();
  drawNeedleBar(down);
  drawTakeUp(down);
  ctx.restore();
}

const state = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
timeline.eventCallback('onUpdate', () => render(state.p));

layout();
render(0);
window.addEventListener('resize', () => {
  layout();
  render(state.p);
});
document.fonts.ready.then(() => render(state.p));
