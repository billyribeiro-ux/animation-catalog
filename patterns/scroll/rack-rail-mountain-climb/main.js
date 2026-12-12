/**
 * Rack railway climb, scrubbed by scroll.
 *
 * A full-viewport canvas holds a side-view cross-section of a mountain: a 25-percent rack
 * grade runs from the valley floor to a summit station. Scroll progress drives the railcar
 * along the rack; the pinion under the car turns with the distance travelled, the car leans
 * with the grade, haze builds over the valley and the altitude readout climbs with it.
 * Every frame is a pure function of scroll progress and a seconds clock.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GRADE = 0.25; // rise per unit run of the rack line (0.25 = 25 percent)
const RAIL_X0 = 60; // rail line passes through (RAIL_X0, RAIL_Y0)
const RAIL_Y0 = 650;
const CAR_START_X = 330; // rail x of the car centre at scroll 0 (valley)
const CAR_END_X = 1000; // rail x of the car centre at scroll 1 (summit)
const ALT_VALLEY = 602; // metres shown at the valley stop
const ALT_SUMMIT = 1420; // metres shown at the summit stop
// ---------------------------------------------------------------------------------------------

const DW = 1280;
const DH = 720;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let vw = 1;
let vh = 1;
function resize() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
}
window.addEventListener('resize', resize);
resize();

const state = { p: 0 };
gsap.to(state, {
  p: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});

const railY = (x) => RAIL_Y0 - (x - RAIL_X0) * GRADE;
const ANGLE = Math.atan(GRADE);
const COS = Math.cos(ANGLE);

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function blob(x, y, rx, ry, rot) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

function cloud(x, y, w, h, a) {
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  blob(x, y, w * 0.5, h * 0.5, 0);
  blob(x - w * 0.32, y + h * 0.18, w * 0.3, h * 0.36, 0);
  blob(x + w * 0.34, y + h * 0.16, w * 0.28, h * 0.34, 0);
}

function poly(pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function pine(x, y, s) {
  ctx.fillStyle = '#4a3a28';
  ctx.fillRect(x - 2, y - s * 0.24, 4, s * 0.24);
  ctx.fillStyle = '#2e5238';
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x - s * 0.42, y - s * 0.36);
  ctx.lineTo(x + s * 0.42, y - s * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.72);
  ctx.lineTo(x - s * 0.32, y - s * 0.1);
  ctx.lineTo(x + s * 0.32, y - s * 0.1);
  ctx.closePath();
  ctx.fill();
}

const TREES = [
  [170, 700, 26], [300, 694, 30], [430, 688, 26], [560, 672, 32], [700, 650, 28],
  [840, 620, 34], [980, 586, 30], [1120, 540, 26], [620, 708, 30], [760, 690, 26],
  [900, 660, 30], [500, 710, 24], [1050, 650, 28], [1180, 516, 24], [1235, 470, 22],
];

function scene(p, t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#dfe9ef';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const s = Math.min(vw / DW, vh / DH);
  ctx.setTransform(s * DPR, 0, 0, s * DPR, ((vw - DW * s) / 2) * DPR, ((vh - DH * s) / 2) * DPR);

  // Sky, sun, drifting clouds.
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#b7d3e8');
  sky.addColorStop(0.55, '#dce9ee');
  sky.addColorStop(1, '#f4e9d4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);
  const glow = ctx.createRadialGradient(760, 88, 12, 760, 88, 430);
  glow.addColorStop(0, 'rgba(255,244,214,0.85)');
  glow.addColorStop(1, 'rgba(255,244,214,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(330, -320, 880, 810);
  ctx.fillStyle = '#fff5da';
  blob(760, 88, 30, 30, 0);
  cloud(560 + Math.sin(t * 0.05) * 22, 128, 96, 20, 0.75);
  cloud(880 + Math.sin(t * 0.04 + 2) * 26, 74, 120, 24, 0.6);
  cloud(1046 + Math.sin(t * 0.06 + 4) * 18, 196, 78, 16, 0.5);

  // Two distant ridge lines with snow caps.
  poly([[0, 470], [180, 380], [360, 430], [560, 350], [760, 420], [940, 340], [1120, 400], [1280, 360], [1280, 720], [0, 720]], '#bccbd8');
  poly([[538, 362], [560, 350], [582, 362]], 'rgba(245,248,250,0.9)');
  poly([[918, 352], [940, 340], [962, 352]], 'rgba(245,248,250,0.9)');
  poly([[158, 392], [180, 380], [202, 392]], 'rgba(245,248,250,0.85)');
  poly([[0, 540], [220, 470], [430, 520], [640, 450], [860, 510], [1060, 440], [1280, 490], [1280, 720], [0, 720]], '#9db3ac');

  // The mountain body below the rail line, mowing stripes and summit rocks.
  const slopePath = () => {
    ctx.beginPath();
    ctx.moveTo(0, railY(0));
    ctx.lineTo(1280, railY(1280));
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
  };
  slopePath();
  const gr = ctx.createLinearGradient(0, 300, 0, 720);
  gr.addColorStop(0, '#93b177');
  gr.addColorStop(0.5, '#6d955e');
  gr.addColorStop(1, '#3f6b46');
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.save();
  slopePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(28,60,34,0.10)';
  ctx.lineWidth = 26;
  for (let k = 1; k < 6; k++) {
    ctx.beginPath();
    ctx.moveTo(-20, railY(-20) + k * 80);
    ctx.lineTo(1300, railY(1300) + k * 80);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(122,112,96,0.55)';
  blob(1040, railY(975) + 24, 76, 30, -ANGLE);
  blob(1170, railY(1095) + 30, 86, 36, -ANGLE);
  blob(1245, railY(1205) + 12, 62, 40, -ANGLE);
  blob(935, railY(890) + 62, 56, 24, -ANGLE);
  ctx.restore();

  // Trees on the slope, well below the track.
  TREES.forEach(([x, y, sz]) => pine(x, y, sz));

  // The rack track, drawn along the slope in rotated space.
  ctx.save();
  ctx.translate(40, railY(40));
  ctx.rotate(-ANGLE);
  const TL = (1240 - 40) / COS;
  ctx.fillStyle = '#b5a688';
  ctx.fillRect(-4, 4, TL + 8, 18);
  ctx.fillStyle = 'rgba(70,60,45,0.4)';
  for (let x = 8; x < TL; x += 26) ctx.fillRect(x, 5, 5, 16);
  ctx.fillStyle = '#333a40';
  ctx.fillRect(0, -2, TL, 4);
  ctx.fillStyle = '#4a443b';
  ctx.fillRect(0, -13, TL, 6);
  ctx.fillStyle = '#38332c';
  for (let x = 6; x < TL - 6; x += 13) ctx.fillRect(x, -21, 5, 9);
  ctx.fillStyle = '#2c2620';
  ctx.fillRect(6, -16, 14, 14);
  ctx.fillRect(TL - 20, -16, 14, 14);
  ctx.restore();

  // Summit station: canopy with sign, posts and the station hut.
  ctx.fillStyle = '#4a3d31';
  ctx.fillRect(940, 95, 300, 18);
  ctx.fillStyle = '#332a22';
  ctx.fillRect(940, 113, 300, 30);
  ctx.fillStyle = '#554638';
  ctx.fillRect(950, 143, 7, railY(950) - 141);
  ctx.fillRect(1150, 143, 7, railY(1150) - 141);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2e6cf';
  ctx.font = '600 15px "Mona Sans", sans-serif';
  ctx.fillText('BERGSTATION · 1420 M', 1090, 129);
  poly([[1158, 240], [1213, 196], [1268, 240]], '#2f2721');
  ctx.fillStyle = '#5d4a3a';
  ctx.fillRect(1170, 240, 86, railY(1213) - 240);
  ctx.fillStyle = '#241d16';
  ctx.fillRect(1204, 300, 28, railY(1213) - 300);
  ctx.fillStyle = `rgba(255,207,138,${0.72 + 0.22 * Math.sin(t * 2.3)})`;
  ctx.fillRect(1180, 258, 18, 22);
  ctx.fillRect(1228, 258, 18, 22);
  ctx.fillStyle = '#241d16';
  ctx.fillRect(1232, 214, 10, 26);

  // Valley haze builds with progress; the car stays above it at the summit.
  if (p > 0.02) {
    const hz = ctx.createLinearGradient(0, 400, 0, 720);
    hz.addColorStop(0, 'rgba(238,236,228,0)');
    hz.addColorStop(1, `rgba(238,236,228,${(0.62 * p).toFixed(3)})`);
    ctx.fillStyle = hz;
    ctx.fillRect(0, 400, 1280, 320);
    const hz2 = ctx.createLinearGradient(0, 0, 460, 0);
    hz2.addColorStop(0, `rgba(238,236,228,${(0.3 * p).toFixed(3)})`);
    hz2.addColorStop(1, 'rgba(238,236,228,0)');
    ctx.fillStyle = hz2;
    ctx.fillRect(0, 380, 460, 340);
  }

  // The railcar, leaning with the grade; the pinion turns with distance travelled.
  const cx = CAR_START_X + (CAR_END_X - CAR_START_X) * p;
  const cy = railY(cx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-ANGLE);
  ctx.fillStyle = 'rgba(20,26,20,0.22)';
  blob(0, 14, 190, 10, 0);
  for (const wx of [-100, 100]) {
    ctx.fillStyle = '#24272c';
    blob(wx, -14, 13, 13, 0);
    ctx.fillStyle = '#454b52';
    blob(wx, -14, 6, 6, 0);
  }
  ctx.fillStyle = '#2e2a26';
  ctx.fillRect(-184, -48, 148, 22);
  ctx.fillRect(36, -48, 148, 22);
  ctx.save();
  ctx.translate(0, -32);
  ctx.rotate(((cx - CAR_START_X) / COS) / 21);
  ctx.fillStyle = '#575d66';
  for (let i = 0; i < 10; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 5);
    ctx.fillRect(-3.5, -27, 7, 9);
    ctx.restore();
  }
  blob(0, 0, 21, 21, 0);
  ctx.fillStyle = '#7d848e';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.fillRect(-2.5, -19, 5, 19);
    ctx.restore();
  }
  ctx.fillStyle = '#2b2f35';
  blob(0, 0, 6, 6, 0);
  ctx.restore();
  ctx.fillStyle = '#c2402c';
  rr(-184, -160, 368, 112, 10);
  ctx.fill();
  ctx.fillStyle = '#99301f';
  rr(-192, -172, 384, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#7d2818';
  ctx.fillRect(-40, -184, 80, 12);
  ctx.fillStyle = '#f2e6cf';
  ctx.fillRect(-184, -98, 368, 16);
  for (let i = 0; i < 5; i++) {
    const wx = -148 + i * 56;
    const wg = ctx.createLinearGradient(0, -144, 0, -108);
    wg.addColorStop(0, '#5d8563');
    wg.addColorStop(1, '#2f4a3a');
    ctx.fillStyle = wg;
    ctx.fillRect(wx, -144, 44, 36);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(wx, -144, 44, 8);
    ctx.strokeStyle = '#f2e6cf';
    ctx.lineWidth = 3;
    ctx.strokeRect(wx + 1.5, -142.5, 41, 33);
  }
  ctx.fillStyle = '#f2e6cf';
  ctx.fillRect(146, -92, 30, 20);
  ctx.fillStyle = '#7d2818';
  ctx.font = '700 13px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('12', 161, -81);
  ctx.fillStyle = '#ffe2ae';
  blob(-176, -64, 4.5, 4.5, 0);
  blob(176, -64, 4.5, 4.5, 0);
  ctx.restore();
}

const altEl = document.querySelector('[data-alt]');
const posEl = document.querySelector('[data-pos]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');
const shown = { alt: '', pos: '', pct: -1, fill: -1 };

function frame(nowMs) {
  const t = nowMs / 1000; // seconds, converted once where the clock is made
  const p = Math.min(1, Math.max(0, state.p));
  scene(p, t);
  const alt = String(Math.round(ALT_VALLEY + (ALT_SUMMIT - ALT_VALLEY) * p));
  const pos = p < 0.22 ? 'Valley' : p < 0.8 ? 'Mid-slope' : 'Summit';
  const pct = Math.round(p * 100);
  if (alt !== shown.alt) { altEl.textContent = alt; shown.alt = alt; }
  if (pos !== shown.pos) { posEl.textContent = pos; shown.pos = pos; }
  if (pct !== shown.pct) { pctEl.textContent = String(pct).padStart(3, '0'); shown.pct = pct; }
  if (pct !== shown.fill) { fillEl.style.transform = `scaleX(${p})`; shown.fill = pct; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
