/**
 * Water crane at a tender fill. A cast-iron standpipe stands beside the track; scroll
 * swings its arm from the parked, dripping pose over the tender hatch, runs a column of
 * water while the column gauge climbs, then swings the arm clear as the open hatch gives
 * off overflow steam. Everything reads off scroll progress, so stills are exact.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PIVOT_X = 835;
const PIVOT_Y = 250;
const ARM_LEN = 206;
const HATCH_X = 630;
const HATCH_Y = 424;
const SWING_IN_AT = 0.2; // progress when the arm leaves its parked pose
const SWING_IN_RISE = 0.15;
const POUR_AT = 0.35; // progress the valve opens
const POUR_RUN = 0.37; // progress the pour lasts
const SWING_BACK_AT = 0.75;
const SWING_BACK_RISE = 0.1;
const STEAM_AT = 0.84; // progress the overflow steam starts
const RAIL_Y = 640;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const tenderEl = document.querySelector('[data-tender]');
const spoutEl = document.querySelector('[data-spout]');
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

// Arm parked pointing up beside the column; served, lying over the hatch. The sweep from
// one to the other passes over the top of the column, as a real crane swings.
const PARK = Math.atan2(-204, 25);
const SERVE = Math.atan2(12, -205) - Math.PI * 2;

function state(p) {
  const inSwing = smooth((p - SWING_IN_AT) / SWING_IN_RISE);
  const back = smooth((p - SWING_BACK_AT) / SWING_BACK_RISE);
  const ang = back > 0 ? lerp(SERVE, PARK, back) : lerp(PARK, SERVE, inSwing);
  const fill = clamp01((p - POUR_AT) / POUR_RUN);
  return {
    ang,
    fill,
    pouring: p > POUR_AT && p < SWING_BACK_AT - 0.02,
    lid: smooth((p - 0.22) / 0.1),
    steam: clamp01((p - STEAM_AT) / (1 - STEAM_AT)),
    drip: p < SWING_IN_AT,
    spill: p > POUR_AT,
  };
}

function drawLoco(st) {
  // shadow
  ctx.fillStyle = 'rgba(40, 38, 30, 0.28)';
  ctx.beginPath();
  ctx.ellipse(235, RAIL_Y + 4, 360, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(578, RAIL_Y + 4, 160, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // frame and running board
  ctx.fillStyle = '#14161a';
  ctx.fillRect(60, 528, 340, 6);
  ctx.fillRect(60, 540, 340, 26);
  // boiler
  ctx.fillStyle = '#23262c';
  ctx.beginPath();
  ctx.roundRect(70, 385, 275, 145, 30);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 128, 138, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(90, 396);
  ctx.lineTo(320, 396);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = 1.5;
  for (const bx of [130, 180, 230, 275]) {
    ctx.beginPath();
    ctx.moveTo(bx, 390);
    ctx.lineTo(bx, 526);
    ctx.stroke();
  }
  // smokebox and door
  ctx.fillStyle = '#191b20';
  ctx.beginPath();
  ctx.roundRect(55, 390, 46, 138, 14);
  ctx.fill();
  ctx.strokeStyle = '#3d424b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(78, 458, 15, 0, Math.PI * 2);
  ctx.stroke();
  // chimney and dome
  ctx.fillStyle = '#16181d';
  ctx.beginPath();
  ctx.moveTo(88, 386);
  ctx.lineTo(84, 340);
  ctx.lineTo(112, 340);
  ctx.lineTo(108, 386);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(80, 331, 36, 10);
  ctx.fillStyle = '#2e3238';
  ctx.beginPath();
  ctx.ellipse(175, 390, 20, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  // cab
  ctx.fillStyle = '#1e2126';
  ctx.fillRect(300, 330, 98, 210);
  ctx.fillStyle = '#2e3238';
  ctx.fillRect(294, 322, 110, 12);
  ctx.fillStyle = '#c8d4d6';
  ctx.fillRect(315, 350, 58, 50);
  ctx.strokeStyle = '#3d424b';
  ctx.lineWidth = 4;
  ctx.strokeRect(315, 350, 58, 50);
  // cylinders and handrail
  ctx.fillStyle = '#262a30';
  ctx.fillRect(118, 545, 52, 44);
  ctx.strokeStyle = '#3d424b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(70, 505);
  ctx.lineTo(295, 505);
  ctx.stroke();
  // wheels
  const spoke = (x, y, r, rot) => {
    ctx.fillStyle = '#14161a';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3d424b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r - 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    for (let k = 0; k < 6; k++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r + 4);
      ctx.stroke();
    }
    ctx.restore();
  };
  spoke(100, 622, 18, 0.4);
  spoke(135, 622, 18, 0.4);
  spoke(195, 596, 44, 0.6);
  spoke(295, 596, 44, 0.6);
  const px = 26 * Math.cos(0.6);
  const py = 26 * Math.sin(0.6);
  ctx.strokeStyle = '#6e747e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(195 + px, 596 + py);
  ctx.lineTo(295 + px, 596 + py);
  ctx.stroke();
  // tender
  ctx.fillStyle = '#101216';
  ctx.fillRect(398, 584, 30, 6);
  ctx.fillStyle = '#14161a';
  ctx.fillRect(425, 600, 305, 22);
  ctx.fillStyle = '#1e2126';
  ctx.fillRect(428, 430, 300, 172);
  ctx.strokeStyle = '#3d424b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(430, 434);
  ctx.lineTo(726, 434);
  ctx.stroke();
  ctx.font = '600 26px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d9d2c0';
  ctx.fillText('No 475', 505, 548);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b04327';
  ctx.fillRect(440, 560, 180, 5);
  // tender hatch: collar, opening, coal, lid
  ctx.fillStyle = '#2e3238';
  ctx.fillRect(584, 414, 92, 18);
  ctx.strokeStyle = '#14161a';
  ctx.lineWidth = 2;
  ctx.strokeRect(584, 414, 92, 18);
  ctx.fillStyle = '#101216';
  ctx.fillRect(598, 418, 64, 12);
  if (st.lid > 0.05) {
    ctx.fillStyle = '#262a30';
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.arc(604 + k * 13, 425 - hash(k) * 4, 5, Math.PI, 0);
      ctx.fill();
    }
  }
  ctx.save();
  ctx.translate(672, 422);
  ctx.rotate(1.3 * st.lid);
  ctx.fillStyle = '#262a30';
  ctx.fillRect(-70, -9, 70, 11);
  ctx.strokeStyle = '#14161a';
  ctx.lineWidth = 2;
  ctx.strokeRect(-70, -9, 70, 11);
  ctx.restore();
  for (const wx of [470, 545, 625, 700]) spoke(wx, 614, 26, 0.3);
}

function drawCrane(st) {
  ctx.fillStyle = 'rgba(40, 38, 30, 0.25)';
  ctx.beginPath();
  ctx.ellipse(835, RAIL_Y + 4, 62, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // pedestal
  ctx.fillStyle = '#2c2f36';
  ctx.strokeStyle = '#171a1f';
  ctx.lineWidth = 2;
  ctx.fillRect(795, 575, 80, 65);
  ctx.strokeRect(795, 575, 80, 65);
  ctx.fillRect(805, 545, 60, 32);
  ctx.strokeRect(805, 545, 60, 32);
  ctx.fillStyle = '#171a1f';
  for (const [bx, by] of [[803, 628], [867, 628], [813, 552], [857, 552]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // column and capital
  ctx.fillStyle = '#33373e';
  ctx.beginPath();
  ctx.moveTo(826, 560);
  ctx.lineTo(844, 560);
  ctx.lineTo(840, 255);
  ctx.lineTo(830, 255);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1b1e23';
  ctx.stroke();
  ctx.fillStyle = '#2c2f36';
  ctx.fillRect(818, 244, 34, 12);
  ctx.fillStyle = '#1b1e23';
  ctx.beginPath();
  ctx.arc(PIVOT_X, PIVOT_Y, 8, 0, Math.PI * 2);
  ctx.fill();
  // gauge dial on the column
  ctx.fillStyle = '#f0ead9';
  ctx.beginPath();
  ctx.arc(835, 330, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#23262c';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let k = 0; k <= 10; k++) {
    const a = lerp(2.44, 7.0, k / 10);
    ctx.beginPath();
    ctx.moveTo(835 + Math.cos(a) * 26, 330 + Math.sin(a) * 26);
    ctx.lineTo(835 + Math.cos(a) * 32, 330 + Math.sin(a) * 32);
    ctx.stroke();
  }
  const na = lerp(2.44, 7.0, st.fill);
  ctx.strokeStyle = '#b04327';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(835, 330);
  ctx.lineTo(835 + Math.cos(na) * 28, 330 + Math.sin(na) * 28);
  ctx.stroke();
  ctx.fillStyle = '#23262c';
  ctx.beginPath();
  ctx.arc(835, 330, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // handwheel
  ctx.strokeStyle = '#2c2f36';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(844, 400);
  ctx.lineTo(860, 400);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(868, 400, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(868 - Math.cos(a) * 13, 400 - Math.sin(a) * 13);
    ctx.lineTo(868 + Math.cos(a) * 13, 400 + Math.sin(a) * 13);
    ctx.stroke();
  }
  // the arm, its brace and counterweight
  const tipX = PIVOT_X + ARM_LEN * Math.cos(st.ang);
  const tipY = PIVOT_Y + ARM_LEN * Math.sin(st.ang);
  const midX = (PIVOT_X + tipX) / 2;
  const midY = (PIVOT_Y + tipY) / 2 - 8;
  ctx.strokeStyle = '#3a3e46';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(PIVOT_X, PIVOT_Y);
  ctx.quadraticCurveTo(midX + 6, midY, tipX, tipY);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(835, 300);
  ctx.lineTo(midX + 4, midY + 4);
  ctx.stroke();
  ctx.fillStyle = '#262a30';
  ctx.beginPath();
  ctx.arc(PIVOT_X - Math.cos(st.ang) * 38, PIVOT_Y - Math.sin(st.ang) * 38, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#171a1f';
  ctx.lineWidth = 2;
  ctx.stroke();
  // spout nozzle
  ctx.strokeStyle = '#3a3e46';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX, tipY + 20);
  ctx.stroke();
  ctx.fillStyle = '#3a3e46';
  ctx.fillRect(tipX - 9, tipY + 18, 18, 9);
}

function draw(p) {
  const st = state(p);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = Math.min(W / 1280, H / 720);
  const ox = (W - 1280 * s) / 2;
  const oy = (H - 720 * s) / 2;
  ctx.fillStyle = '#e7e1d0';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);

  const sky = ctx.createLinearGradient(0, 0, 0, 620);
  sky.addColorStop(0, '#ece6d4');
  sky.addColorStop(1, '#f6f0de');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, 1320, 642);
  ctx.fillStyle = '#d6cfba';
  ctx.beginPath();
  ctx.moveTo(-20, 612);
  for (let px = 0; px <= 1280; px += 56) ctx.lineTo(px, 588 + hash(px * 0.9) * 16);
  ctx.lineTo(1300, 612);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b8ad98';
  ctx.fillRect(-20, 612, 1320, 56);
  ctx.fillStyle = '#a89e8a';
  ctx.fillRect(-20, 668, 1320, 54);
  ctx.fillStyle = 'rgba(120, 110, 92, 0.5)';
  for (let k = 0; k < 90; k++) {
    ctx.fillRect(hash(k * 2.1) * 1300 - 10, 616 + hash(k * 4.7) * 48, 3, 3);
  }
  ctx.fillStyle = '#8f8570';
  for (let x = -10; x < 1300; x += 30) ctx.fillRect(x, RAIL_Y + 4, 18, 6);
  ctx.fillStyle = '#4a4640';
  ctx.fillRect(-20, RAIL_Y, 1320, 5);
  ctx.fillStyle = '#6e695f';
  ctx.fillRect(-20, RAIL_Y - 2, 1320, 2);

  drawLoco(st);
  drawCrane(st);

  // the water column, with a held core and darker edges
  if (st.pouring) {
    const wob = Math.sin(p * 40) * 2;
    const mouthY = HATCH_Y - 136;
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#7fa3b5';
    ctx.beginPath();
    ctx.moveTo(HATCH_X - 13, mouthY);
    ctx.quadraticCurveTo(HATCH_X - 16 + wob, (mouthY + HATCH_Y) / 2, HATCH_X - 8, HATCH_Y);
    ctx.lineTo(HATCH_X + 8, HATCH_Y);
    ctx.quadraticCurveTo(HATCH_X + 16 - wob, (mouthY + HATCH_Y) / 2, HATCH_X + 13, mouthY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5c7f90';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#c3dde6';
    ctx.fillRect(HATCH_X - 4, mouthY + 3, 8, HATCH_Y - mouthY - 6);
    ctx.globalAlpha = 1;
    // splash at the rim
    ctx.fillStyle = '#eef4f6';
    for (let k = 0; k < 6; k++) {
      const a = -0.4 - k * 0.45;
      ctx.beginPath();
      ctx.arc(HATCH_X + Math.cos(a) * (14 + (k % 2) * 9), HATCH_Y - 4 - Math.abs(Math.sin(a)) * 12, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(238, 244, 246, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(HATCH_X, HATCH_Y + 2, 16, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // drips from the parked spout
  if (st.drip) {
    for (let j = 0; j < 3; j++) {
      const ph = (((p * 6 + j / 3) % 1) + 1) % 1;
      const y = 74 + ph * 540;
      // the drops fall just clear of the raised spout and its valve wheel, in water's own colour,
      // so they read against the sky instead of hiding on the ironwork
      ctx.strokeStyle = 'rgba(58, 104, 122, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(886, Math.max(78, y - 34));
      ctx.lineTo(886, y - 8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(46, 96, 116, 0.95)';
      ctx.beginPath();
      ctx.arc(886, y, 5.5 + ph * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // spill residue on the ballast
  ctx.fillStyle = 'rgba(80, 90, 100, 0.28)';
  ctx.beginPath();
  ctx.ellipse(886, RAIL_Y + 20, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (st.spill) {
    ctx.fillStyle = 'rgba(80, 90, 100, 0.2)';
    ctx.beginPath();
    ctx.ellipse(HATCH_X, RAIL_Y + 20, 26, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // overflow steam: two-tone puffs with held cores
  if (st.steam > 0.02) {
    for (let j = 0; j < 5; j++) {
      const r = (14 + j * 7) * (0.35 + 0.65 * st.steam);
      const x = HATCH_X + j * 8 - 16;
      const y = 402 - j * 48;
      ctx.fillStyle = `rgba(148, 158, 168, ${(0.62 * st.steam).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x + 6, y + 6, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(251, 250, 245, ${(0.95 * st.steam).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(120, 130, 140, ${(0.4 * st.steam).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (const [jx, ja] of [[598, -0.5], [662, 0.5]]) {
      ctx.fillStyle = `rgba(251, 250, 245, ${(0.85 * st.steam).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(jx, 420, 14, 6, ja, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
  return st;
}

function render(p) {
  const st = draw(p);
  tenderEl.textContent = Math.round(st.fill * 100) + '%';
  spoutEl.textContent =
    p < 0.2 ? 'PARKED' : p < 0.35 ? 'SWINGING' : p < 0.73 ? 'FILLING' : p < 0.85 ? 'SWINGING' : 'CLEAR';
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
