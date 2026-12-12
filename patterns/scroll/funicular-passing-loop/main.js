/**
 * Funicular passing loop, scrubbed by scroll.
 *
 * A dusk incline runs corner to corner. Two funicular cars hang on one cable: as scroll
 * advances, the cream car climbs from the valley while the green car descends from the upper
 * terminus, the sheave wheels turn with the cable, and at the mid stop the two cars stand
 * side by side on the four rails of the passing loop — the hinge of the whole mechanic.
 * Positions are a pure function of scroll progress; stars and lit windows breathe on a
 * seconds clock.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const INCLINE = 0.512; // rise per unit run of the funicular (~27 degrees)
const RAIL_X0 = 120; // rail line passes through (RAIL_X0, RAIL_Y0)
const RAIL_Y0 = 660;
const CAR_START_X = 235; // up-car centre x at scroll 0 (valley platform)
const CAR_END_X = 1010; // up-car centre x at scroll 1 (upper terminus)
const LOOP_OFFSET = 32; // perpendicular offset of each car inside the passing loop
const PASS_STAGGER = 90; // along-track separation of the two cars at the passing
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

const railY = (x) => RAIL_Y0 - (x - RAIL_X0) * INCLINE;
const ANGLE = Math.atan(INCLINE);
const COS = Math.cos(ANGLE);
const SIN = Math.sin(ANGLE);
const smooth = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const bell = (x) => smooth(470, 540, x) * (1 - smooth(710, 780, x));

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function blob(x, y, rx, ry, rot) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

function poly(pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function pine(x, y, s2) {
  ctx.fillStyle = '#231b14';
  ctx.fillRect(x - 1.5, y - s2 * 0.2, 3, s2 * 0.2);
  ctx.fillStyle = '#17251d';
  ctx.beginPath();
  ctx.moveTo(x, y - s2);
  ctx.lineTo(x - s2 * 0.4, y - s2 * 0.32);
  ctx.lineTo(x + s2 * 0.4, y - s2 * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y - s2 * 0.7);
  ctx.lineTo(x - s2 * 0.3, y - s2 * 0.08);
  ctx.lineTo(x + s2 * 0.3, y - s2 * 0.08);
  ctx.closePath();
  ctx.fill();
}

// Deterministic stars, kept above the rail line so none sit on the slope.
const STARS = [];
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
while (STARS.length < 30) {
  const x = 60 + rnd() * 1160;
  const y = 24 + rnd() * 220;
  if (y < railY(x) - 36) STARS.push([x, y, rnd()]);
}

const HOUSES = [
  [70, 664, 46, 30], [128, 656, 40, 38], [184, 668, 52, 26], [248, 660, 42, 34],
  [376, 662, 48, 30], [436, 652, 40, 40], [488, 666, 54, 28], [556, 656, 44, 36],
  [610, 668, 50, 26], [820, 700, 40, 22],
];
const PINES = [
  [420, 640, 26], [520, 600, 30], [610, 560, 26], [700, 530, 30], [790, 490, 26],
  [880, 450, 30], [960, 420, 26], [1040, 380, 24], [300, 700, 30], [150, 694, 26],
  [90, 700, 24], [1100, 470, 26],
];

function house(x, y, w, h, t, i) {
  poly([[x - 4, y], [x + w / 2, y - 15], [x + w + 4, y]], '#121824');
  ctx.fillStyle = '#1b2231';
  ctx.fillRect(x, y, w, h);
  const lit = 0.72 + 0.26 * Math.sin(t * 1.7 + i * 2.3);
  ctx.fillStyle = `rgba(255,195,122,${lit})`;
  ctx.fillRect(x + 7, y + 8, 5, 7);
  ctx.fillRect(x + w - 13, y + 8, 5, 7);
}

// One funicular car. side +1 takes the downhill track of the loop, -1 the uphill one.
function car(xc, side, body, band, num, t, phase) {
  const off = LOOP_OFFSET * bell(xc) * side;
  ctx.save();
  ctx.translate(xc + SIN * off, railY(xc) + COS * off);
  ctx.rotate(-ANGLE);
  ctx.fillStyle = 'rgba(8,12,16,0.28)';
  blob(0, 6, 160, 8, 0);
  for (const wx of [-100, 100]) {
    ctx.fillStyle = '#191d22';
    blob(wx, -11, 11, 11, 0);
    ctx.fillStyle = '#39404a';
    blob(wx, -11, 4.5, 4.5, 0);
  }
  ctx.fillStyle = '#1c2126';
  ctx.fillRect(-150, -32, 300, 14);
  ctx.fillStyle = body;
  rr(-150, -118, 300, 88, 9);
  ctx.fill();
  ctx.fillStyle = band;
  ctx.fillRect(-150, -66, 300, 18);
  ctx.fillStyle = body === '#e8dfc9' ? '#c9bfa5' : '#24473a';
  rr(-158, -130, 316, 16, 8);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const wx = -116 + i * 62;
    ctx.fillStyle = `rgba(255,199,132,${(0.78 + 0.2 * Math.sin(t * 2.1 + phase + i)).toFixed(3)})`;
    ctx.fillRect(wx, -108, 40, 30);
    ctx.strokeStyle = band;
    ctx.lineWidth = 3;
    ctx.strokeRect(wx + 1.5, -106.5, 37, 27);
  }
  ctx.fillStyle = band;
  ctx.fillRect(-13, -64, 26, 22);
  ctx.fillStyle = body;
  ctx.font = '700 13px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 0, -52);
  ctx.fillStyle = '#ffd9a0';
  blob(146, -44, 4, 4, 0);
  blob(-146, -44, 4, 4, 0);
  ctx.restore();
}

function scene(p, t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1a2030';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const s = Math.min(vw / DW, vh / DH);
  ctx.setTransform(s * DPR, 0, 0, s * DPR, ((vw - DW * s) / 2) * DPR, ((vh - DH * s) / 2) * DPR);

  // Dusk sky, stars, moon.
  const sky = ctx.createLinearGradient(0, 0, 0, 560);
  sky.addColorStop(0, '#20294a');
  sky.addColorStop(0.42, '#3a3a5c');
  sky.addColorStop(0.68, '#8a5a58');
  sky.addColorStop(1, '#d98a5c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 560);
  STARS.forEach(([x, y, r], i) => {
    ctx.fillStyle = `rgba(235,240,255,${(0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.7))) * r})`;
    blob(x, y, 1.2, 1.2, 0);
  });
  const mg = ctx.createRadialGradient(950, 100, 8, 950, 100, 110);
  mg.addColorStop(0, 'rgba(244,232,200,0.45)');
  mg.addColorStop(1, 'rgba(244,232,200,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(840, -10, 220, 220);
  ctx.fillStyle = '#f4e8c8';
  blob(950, 100, 30, 30, 0);
  ctx.fillStyle = '#2c3450';
  blob(938, 92, 26, 26, 0);

  // Ridge silhouettes.
  poly([[0, 430], [200, 360], [420, 420], [640, 340], [860, 410], [1060, 330], [1280, 380], [1280, 720], [0, 720]], '#2c3350');
  poly([[0, 520], [240, 460], [480, 510], [720, 440], [960, 500], [1180, 430], [1280, 460], [1280, 720], [0, 720]], '#232a44');

  // The slope body below the rail line.
  ctx.beginPath();
  ctx.moveTo(100, 722);
  ctx.lineTo(1280, railY(1280));
  ctx.lineTo(1280, 720);
  ctx.lineTo(100, 720);
  ctx.closePath();
  const gr = ctx.createLinearGradient(0, 80, 0, 720);
  gr.addColorStop(0, '#565e48');
  gr.addColorStop(0.5, '#3e5240');
  gr.addColorStop(1, '#232c28');
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(100, 722);
  ctx.lineTo(1280, railY(1280));
  ctx.lineTo(1280, 720);
  ctx.lineTo(100, 720);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(16,26,20,0.16)';
  ctx.lineWidth = 24;
  for (let k = 1; k < 6; k++) {
    ctx.beginPath();
    ctx.moveTo(90, railY(90) + k * 90);
    ctx.lineTo(1300, railY(1300) + k * 90);
    ctx.stroke();
  }
  ctx.restore();

  // Town at the foot of the incline, windows warm against the dusk.
  const tg = ctx.createRadialGradient(350, 660, 40, 350, 660, 340);
  tg.addColorStop(0, 'rgba(255,170,90,0.1)');
  tg.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = tg;
  ctx.fillRect(0, 480, 700, 240);
  HOUSES.forEach(([x, y, w, h], i) => house(x, y, w, h, t, i));
  poly([[326, 598], [342, 570], [358, 598]], '#121824');
  ctx.fillStyle = '#1b2231';
  ctx.fillRect(326, 598, 32, 118);
  ctx.fillStyle = `rgba(244,232,200,${0.8 + 0.2 * Math.sin(t * 0.9)})`;
  blob(342, 614, 7, 7, 0);
  ctx.strokeStyle = '#121824';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(342, 606);
  ctx.lineTo(342, 614);
  ctx.moveTo(338, 610);
  ctx.lineTo(346, 610);
  ctx.stroke();
  PINES.forEach(([x, y, s2]) => pine(x, y, s2));

  // Valley mist.
  const mist = ctx.createLinearGradient(0, 540, 560, 720);
  mist.addColorStop(0, 'rgba(200,190,210,0)');
  mist.addColorStop(1, 'rgba(200,190,210,0.14)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 540, 560, 180);

  // Track: two rails, four through the passing loop, turnouts at both ends.
  ctx.save();
  ctx.translate(RAIL_X0, RAIL_Y0);
  ctx.rotate(-ANGLE);
  const L = (1150 - RAIL_X0) / COS;
  const zA = (470 - RAIL_X0) / COS;
  const zB = (780 - RAIL_X0) / COS;
  const g = LOOP_OFFSET;
  ctx.fillStyle = '#59635a';
  ctx.fillRect(-4, 2, L + 8, 16);
  ctx.fillRect(zA, -g - 6, zB - zA, 2 * g + 24); // loop bed, wide enough for both tracks
  ctx.fillStyle = 'rgba(24,30,28,0.55)';
  for (let x = 8; x < L; x += 24) ctx.fillRect(x, 3, 4, 15);
  for (let x = zA + 10; x < zB - 6; x += 24) ctx.fillRect(x, -g - 2, 4, 2 * g + 12);
  ctx.fillStyle = '#161b20';
  const railLine = (y, h, x0, x1) => ctx.fillRect(x0, y, x1 - x0, h);
  railLine(-3, 3, 0, zA);
  railLine(4, 2.5, 0, zA);
  railLine(-3, 3, zB, L);
  railLine(4, 2.5, zB, L);
  railLine(-g - 3, 3, zA, zB); // farther loop track, a little higher on the screen
  railLine(-g + 4, 2.5, zA, zB);
  railLine(g - 3, 3, zA, zB); // nearer loop track
  railLine(g + 4, 2.5, zA, zB);
  ctx.strokeStyle = '#161b20';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(zA - 45, -1.5); ctx.lineTo(zA + 45, -g - 1.5);
  ctx.moveTo(zA - 45, 5); ctx.lineTo(zA + 45, -g + 5.5);
  ctx.moveTo(zA - 45, -1.5); ctx.lineTo(zA + 45, g - 1.5);
  ctx.moveTo(zA - 45, 5); ctx.lineTo(zA + 45, g + 5.5);
  ctx.moveTo(zB - 45, -g - 1.5); ctx.lineTo(zB + 45, -1.5);
  ctx.moveTo(zB - 45, -g + 5.5); ctx.lineTo(zB + 45, 5);
  ctx.moveTo(zB - 45, g - 1.5); ctx.lineTo(zB + 45, -1.5);
  ctx.moveTo(zB - 45, g + 5.5); ctx.lineTo(zB + 45, 5);
  ctx.stroke();
  ctx.fillStyle = '#10151b';
  ctx.fillRect(6, -14, 14, 14);
  ctx.fillRect(L - 20, -14, 14, 14);
  ctx.restore();

  // Sheave wheels along the cable line, turning with the cars.
  const travel = (CAR_START_X + (CAR_END_X - CAR_START_X) * p - CAR_START_X) / COS;
  ctx.save();
  ctx.translate(RAIL_X0, RAIL_Y0);
  ctx.rotate(-ANGLE);
  ctx.strokeStyle = 'rgba(24,30,28,0.7)';
  ctx.lineWidth = 3;
  for (let x = 60; x < 1090 / COS; x += 105) {
    ctx.beginPath();
    ctx.moveTo(x, -14);
    ctx.lineTo(x, 14);
    ctx.stroke();
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(travel / 7.5);
    ctx.fillStyle = '#9aa4ad';
    blob(0, 0, 7.5, 7.5, 0);
    ctx.strokeStyle = '#39404a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
    ctx.moveTo(0, -6); ctx.lineTo(0, 6);
    ctx.stroke();
    ctx.restore();
  }
  // Anchor posts and the cable itself, dash-drifting with the travel.
  ctx.fillStyle = '#11161c';
  ctx.fillRect(8, -46, 5, 32);
  ctx.fillRect(L - 13, -46, 5, 32);
  ctx.strokeStyle = '#11161c';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(11, -17);
  ctx.lineTo(L - 11, -17);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214,228,240,0.4)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 24]);
  ctx.lineDashOffset = -travel * 1.1;
  ctx.beginPath();
  ctx.moveTo(11, -17);
  ctx.lineTo(L - 11, -17);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Valley platform canopy and the upper terminus.
  ctx.fillStyle = '#3a3128';
  ctx.fillRect(30, 410, 310, 15);
  ctx.fillStyle = '#241d16';
  ctx.fillRect(30, 425, 220, 26);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2e6cf';
  ctx.font = '600 13px "Mona Sans", sans-serif';
  ctx.fillText('TALSTATION · 604 M', 140, 438);
  ctx.fillStyle = '#453a2e';
  ctx.fillRect(45, 451, 6, 665 - 451);
  ctx.fillRect(320, 451, 6, 560 - 451);
  ctx.fillStyle = '#1e2534';
  ctx.fillRect(1150, 60, 116, 90);
  poly([[1140, 64], [1208, 26], [1276, 64]], '#151b28');
  ctx.fillStyle = `rgba(255,199,132,${(0.74 + 0.22 * Math.sin(t * 2.6)).toFixed(3)})`;
  ctx.fillRect(1162, 66, 20, 24);
  ctx.fillRect(1192, 66, 20, 24);
  ctx.fillRect(1222, 66, 20, 24);
  ctx.fillStyle = '#11151f';
  ctx.fillRect(1196, 116, 26, 34);
  ctx.fillRect(1160, 96, 96, 20);
  ctx.fillStyle = '#f2e6cf';
  ctx.font = '600 12px "Mona Sans", sans-serif';
  ctx.fillText('BERGSTATION', 1208, 106);

  // The two cars: cream climbs, green descends; they cross at the loop mid-way. Through the
  // pass they part along the line by PASS_STAGGER so both stay whole: green takes the farther
  // track and is drawn first, cream takes the nearer track and is drawn whole in front.
  const xa = CAR_START_X + (CAR_END_X - CAR_START_X) * p;
  const xb = CAR_END_X - (CAR_END_X - CAR_START_X) * p;
  const pass = PASS_STAGGER * smooth(0.30, 0.44, p) * (1 - smooth(0.56, 0.70, p));
  car(xb + pass, -1, '#2f5a46', '#e8dfc9', '2', t, 2.1); // farther track, behind
  car(xa - pass, 1, '#e8dfc9', '#2f5a46', '1', t, 0); // nearer track, in front

  // Room-edge vignette.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.setTransform(s * DPR, 0, 0, s * DPR, ((vw - DW * s) / 2) * DPR, ((vh - DH * s) / 2) * DPR);
  const vig = ctx.createRadialGradient(640, 360, 340, 640, 360, 880);
  vig.addColorStop(0, 'rgba(8,10,18,0)');
  vig.addColorStop(1, 'rgba(8,10,18,0.38)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
}

const car1El = document.querySelector('[data-car1]');
const car2El = document.querySelector('[data-car2]');
const contactEl = document.querySelector('[data-contact]');
const shown = { c1: '', c2: '', ct: '' };

function frame(nowMs) {
  const t = nowMs / 1000; // seconds, converted once where the clock is made
  const p = Math.min(1, Math.max(0, state.p));
  scene(p, t);
  const c1 = p < 0.3 ? 'Valley' : p < 0.46 ? 'Approaching' : p < 0.62 ? 'At the loop' : p < 0.85 ? 'Climbing' : 'Summit';
  const c2 = p < 0.3 ? 'Summit' : p < 0.46 ? 'Approaching' : p < 0.62 ? 'At the loop' : p < 0.85 ? 'Descending' : 'Valley';
  const ct = p < 0.1 ? 'Boarding' : p < 0.44 ? 'Running' : p < 0.62 ? 'Passing — now' : p < 0.85 ? 'Running' : 'Arrived';
  if (c1 !== shown.c1) { car1El.textContent = c1; shown.c1 = c1; }
  if (c2 !== shown.c2) { car2El.textContent = c2; shown.c2 = c2; }
  if (ct !== shown.ct) { contactEl.textContent = ct; shown.ct = ct; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
