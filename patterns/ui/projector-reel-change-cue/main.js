/**
 * Projection-booth reel change cue. Every frame is a pure function of the loop clock: film
 * winds from the supply reel onto the take-up, a cue dot flicks the top-right corner of the
 * picture, and at the second cue the douser cuts the lamp. During the blackout the two reels
 * trade spindles on offset arcs, and the picture returns on a fresh reel. The reel fills are
 * continuous across the loop wrap, so the restart never pops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.0; // seconds for a full reel cycle
const CUE1_AT = 2.0; // first cue dot appears in the corner of the picture
const CUE2_AT = 3.4; // second cue dot: change now
const CUT_AT = 3.9; // douser cuts the lamp, screen blacks out
const SWAP_AT = 4.35; // the reels leave their spindles
const SWAP_END = 5.25; // the reels seat on the opposite spindles
const RETURN_AT = 5.5; // lamp opens, picture returns
// ---------------------------------------------------------------------------------------------

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, p) => a + (b - a) * p;
const easeInQuad = (x) => x * x;
const easeOutQuad = (x) => 1 - (1 - x) * (1 - x);
const smooth = (x) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const pctEl = document.querySelector('[data-pct]');

const SPINDLE_A = [512, 530]; // supply side
const SPINDLE_B = [648, 540]; // take-up side

// Reel fills; continuous at t = 0 and t = LOOP so the wrap is invisible.
function fills(t) {
  if (t < CUT_AT) {
    return [
      lerp(0.88, 0.1, easeInQuad(t / CUT_AT)),
      lerp(0.15, 0.9, easeOutQuad(t / SWAP_AT)),
    ];
  }
  if (t < RETURN_AT) return [0.1, 0.9];
  const p = (t - RETURN_AT) / (LOOP - RETURN_AT);
  return [lerp(0.9, 0.88, p), lerp(0.1, 0.15, p)];
}

// Reel positions; during the swap the two reels trade spindles on offset arcs.
function reelPos(t) {
  if (t >= SWAP_AT && t < SWAP_END) {
    const p = smooth((t - SWAP_AT) / (SWAP_END - SWAP_AT));
    const lift = Math.sin(p * Math.PI) * 80;
    return {
      supply: [lerp(SPINDLE_A[0], SPINDLE_B[0], p), lerp(SPINDLE_A[1], SPINDLE_B[1], p) - lift],
      takeup: [lerp(SPINDLE_B[0], SPINDLE_A[0], p), lerp(SPINDLE_B[1], SPINDLE_A[1], p) + lift],
    };
  }
  return { supply: SPINDLE_A.slice(), takeup: SPINDLE_B.slice() };
}

function statusFor(t) {
  if (t < CUE1_AT) return 'REEL 1 · RUNNING';
  if (t < CUE2_AT) return 'CUE ONE · THREAD REEL 2';
  if (t < CUT_AT) return 'CUE TWO · CHANGE OVER';
  if (t < SWAP_AT) return 'BLACKOUT · REELS PAUSED';
  if (t < RETURN_AT) return 'BLACKOUT · SWAPPING REELS';
  return 'REEL 2 · RUNNING';
}

let width = 2;
let height = 2;
let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;
let lastStatus = '';
let lastPct = '';

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  scale = Math.min(width / 1280, height / 720);
  ox = (width - 1280 * scale) / 2;
  oy = (height - 720 * scale) / 2;
}

function drawReel(x, y, r, fill01, spin) {
  const rad = Math.max(8, r);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#514536';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(spin);
  ctx.strokeStyle = '#372d21';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rad * 0.2, Math.sin(a) * rad * 0.2);
    ctx.lineTo(Math.cos(a) * rad * 0.96, Math.sin(a) * rad * 0.96);
    ctx.stroke();
  }
  ctx.rotate(-spin);
  const film = rad * (0.26 + 0.66 * clamp01(fill01));
  ctx.fillStyle = '#3e3222';
  ctx.beginPath();
  ctx.arc(0, 0, film, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(224, 203, 160, 0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, film - 1.5, -1.4, 0.7);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(24, 18, 12, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, film * 0.62, 2.2, 4.6);
  ctx.stroke();
  ctx.fillStyle = '#3e3527';
  ctx.beginPath();
  ctx.arc(0, 0, rad * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#57503c';
  ctx.beginPath();
  ctx.arc(0, 0, rad * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPicture(t) {
  // Screen interior, already clipped: a small coastal scene that pans while the reel runs.
  const px = 742;
  const py = 124;
  const pw = 476;
  const ph = 332;
  let sky = null;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();
  const flicker = 0.95 + 0.05 * Math.sin(t * 31);
  ctx.globalAlpha = flicker;
  sky = ctx.createLinearGradient(0, py, 0, py + 194);
  sky.addColorStop(0, '#ffd9a2');
  sky.addColorStop(1, '#ff9e5e');
  ctx.fillStyle = sky;
  ctx.fillRect(px, py, pw, 194);
  const sea = ctx.createLinearGradient(0, py + 194, 0, py + ph);
  sea.addColorStop(0, '#2f6f8e');
  sea.addColorStop(1, '#24536e');
  ctx.fillStyle = sea;
  ctx.fillRect(px, py + 194, pw, ph - 194);
  ctx.fillStyle = '#fff2cd';
  ctx.beginPath();
  ctx.arc(1005, 185, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 244, 220, 0.85)';
  for (let i = 0; i < 3; i++) {
    const cx = px + ((t * 14 + i * 210) % (pw + 120)) - 60;
    ctx.beginPath();
    ctx.roundRect(cx, py + 36 + i * 26, 92, 18, 9);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const wy = py + 206 + i * 12;
    const wob = Math.sin(t * 1.7 + i * 2.1) * 14;
    ctx.beginPath();
    ctx.moveTo(px + 30 + wob, wy);
    ctx.lineTo(px + pw * 0.55 + wob, wy);
    ctx.stroke();
  }
  const bx = px + 16 + ((t * 26) % 380);
  const by = py + 218 + Math.sin(t * 2) * 3;
  ctx.fillStyle = '#1d2733';
  ctx.beginPath();
  ctx.moveTo(bx - 18, by);
  ctx.lineTo(bx + 18, by);
  ctx.lineTo(bx + 12, by + 9);
  ctx.lineTo(bx - 13, by + 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4efe2';
  ctx.beginPath();
  ctx.moveTo(bx + 1, by - 28);
  ctx.lineTo(bx + 15, by - 2);
  ctx.lineTo(bx - 6, by - 2);
  ctx.closePath();
  ctx.fill();
  // Cue dots in the top-right corner of the picture.
  if (t >= CUE1_AT && t < CUT_AT) {
    const pulse = 0.78 + 0.22 * Math.sin((t - CUE1_AT) * 9);
    const cr = t >= CUE2_AT ? 12 : 11;
    ctx.globalAlpha = pulse * flicker;
    ctx.fillStyle = '#ffb54d';
    ctx.beginPath();
    ctx.arc(1192, 142, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 181, 77, 0.55)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(1192, 142, cr + 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function render(t) {
  const on = t < CUT_AT;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#221b14';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Booth wall: paint panels and a baseboard.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.lineWidth = 2;
  for (let x = 48; x < 1280; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 720);
    ctx.stroke();
  }
  ctx.fillStyle = '#15100a';
  ctx.fillRect(0, 686, 1280, 34);
  ctx.fillStyle = '#2e251b';
  ctx.fillRect(0, 682, 1280, 4);

  // Wall glow around the screen while the lamp burns.
  if (on) {
    const glow = ctx.createRadialGradient(980, 290, 60, 980, 290, 480);
    glow.addColorStop(0, 'rgba(255, 200, 130, 0.07)');
    glow.addColorStop(1, 'rgba(255, 200, 130, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(560, 0, 720, 720);
  }

  // Light beam from the lens to the screen face.
  if (on) {
    ctx.fillStyle = 'rgba(255, 196, 116, 0.14)';
    ctx.beginPath();
    ctx.moveTo(706, 600);
    ctx.lineTo(732, 128);
    ctx.lineTo(732, 462);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 196, 116, 0.21)';
    ctx.beginPath();
    ctx.moveTo(706, 600);
    ctx.lineTo(732, 210);
    ctx.lineTo(732, 420);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 226, 170, 0.35)';
    for (let i = 0; i < 5; i++) {
      const p = (t * 0.05 + i * 0.2) % 1;
      ctx.beginPath();
      ctx.arc(lerp(708, 730, p) + Math.sin(t + i) * 5, lerp(596, 320, p), 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Screen: bright picture, or the blackout card during the change.
  ctx.fillStyle = '#efe9dc';
  ctx.fillRect(728, 110, 504, 360);
  ctx.strokeStyle = '#d9d2c2';
  ctx.lineWidth = 2;
  ctx.strokeRect(728, 110, 504, 360);
  if (on) {
    drawPicture(t);
  } else {
    ctx.fillStyle = '#0c0d11';
    ctx.fillRect(742, 124, 476, 332);
    const sheen = ctx.createLinearGradient(742, 0, 1218, 0);
    sheen.addColorStop(0, 'rgba(126, 146, 178, 0.07)');
    sheen.addColorStop(1, 'rgba(126, 146, 178, 0.02)');
    ctx.fillStyle = sheen;
    ctx.fillRect(742, 124, 476, 332);
    ctx.fillStyle = '#161821';
    ctx.strokeStyle = '#38404e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(846, 263, 260, 74, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#a9b0bf';
    ctx.font = '600 24px "Inter Var", sans-serif';
    ctx.fillText('REEL 2 · CHANGE', 976, 292);
    ctx.fillStyle = '#5f6978';
    ctx.font = '400 12px "Inter Var", sans-serif';
    ctx.fillText('LAMP CUT FOR THE SWAP', 976, 320);
  }

  // Projector: pedestal, body, lens barrel, douser and changeover lamp.
  ctx.fillStyle = '#1b140d';
  ctx.fillRect(452, 668, 236, 32);
  ctx.fillStyle = '#241c13';
  ctx.fillRect(486, 652, 168, 16);
  ctx.fillStyle = '#2c241a';
  ctx.strokeStyle = '#4a3d2e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(470, 556, 200, 100, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#241d14';
  for (let i = 0; i < 3; i++) ctx.fillRect(500, 596 + i * 16, 140, 6);
  ctx.fillStyle = '#392f23';
  ctx.fillRect(662, 580, 46, 42);
  ctx.strokeStyle = '#191510';
  ctx.lineWidth = 5;
  const douserDown = !on;
  const dA = douserDown ? -0.35 : 2.0;
  ctx.save();
  ctx.translate(700, 601);
  ctx.rotate(dA);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(30, 0);
  ctx.stroke();
  ctx.fillStyle = '#191510';
  ctx.fillRect(30, -16, 10, 32);
  ctx.restore();
  ctx.fillStyle = on ? '#ffe2a1' : '#5a4c34';
  ctx.beginPath();
  ctx.arc(704, 601, 9, 0, Math.PI * 2);
  ctx.fill();
  if (on) {
    ctx.fillStyle = 'rgba(255, 226, 161, 0.25)';
    ctx.beginPath();
    ctx.arc(704, 601, 20, 0, Math.PI * 2);
    ctx.fill();
  }
  const lampLit = t >= CUT_AT && t < RETURN_AT;
  if (lampLit) {
    ctx.fillStyle = 'rgba(255, 207, 106, 0.4)';
    ctx.beginPath();
    ctx.arc(612, 548, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = lampLit ? '#ffd98a' : '#40331f';
  ctx.beginPath();
  ctx.arc(612, 548, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f0b07';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(600, 656);
  ctx.quadraticCurveTo(620, 690, 648, 700);
  ctx.stroke();

  // Film path from the supply reel, through the gate, up to the take-up reel.
  ctx.strokeStyle = 'rgba(201, 180, 138, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(540, 600);
  ctx.lineTo(668, 606);
  ctx.moveTo(690, 606);
  ctx.lineTo(652, 478);
  ctx.stroke();
  ctx.fillStyle = '#463a29';
  ctx.fillRect(666, 592, 26, 26);

  // Reels: supply thins, take-up grows; they trade spindles during the blackout.
  const [fSupply, fTakeup] = fills(t);
  const pos = reelPos(t);
  const swapping = t >= SWAP_AT && t < SWAP_END;
  const supplyFill = swapping ? fTakeup : fSupply;
  const takeupFill = swapping ? fSupply : fTakeup;
  drawReel(pos.supply[0], pos.supply[1], 34 + supplyFill * 54, supplyFill, t * 1.1);
  drawReel(pos.takeup[0], pos.takeup[1], 30 + takeupFill * 34, takeupFill, t * 1.9);

  // Corner vignette.
  const vig = ctx.createRadialGradient(640, 360, 320, 640, 360, 780);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.restore();

  // Readouts follow the drawing: status from the stage, percentage from the drawn fill.
  const status = statusFor(t);
  if (status !== lastStatus) {
    statusEl.textContent = status;
    lastStatus = status;
  }
  const pct = `SUPPLY ${Math.round((swapping ? fTakeup : fSupply) * 100)}%`;
  if (pct !== lastPct) {
    pctEl.textContent = pct;
    lastPct = pct;
  }
}

let t0 = null;
function tick(time) {
  render((time - t0) % LOOP);
}

layout();
render(0);
window.addEventListener('resize', () => {
  layout();
});

Promise.all([
  document.fonts.load('600 24px "Inter Var"'),
  document.fonts.load('400 12px "Inter Var"'),
])
  .catch(() => {})
  .then(() => {
    if (t0 !== null) return;
    t0 = gsap.ticker.time;
    render(0);
    gsap.ticker.add(tick);
  });
