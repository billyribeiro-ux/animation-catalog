/**
 * Garment rail flick chain. A boutique rail browses itself on a clock: a flick runs down
 * the brass bar as a chain reaction, each wooden hanger tilting, sliding and settling as
 * its cloth swatch swings past, and the wave stops on the chosen piece, whose ticket
 * swings down enlarged while a warm pool of light settles behind it. The whole rack is a
 * pure function of the loop time, so it warms up, loops and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HANGERS = 8; // pieces on the rail
const CHOSEN = 6; // index the wave stops on
const WAVE_T0 = 1.5; // seconds into the loop when the flick wave starts
const STAG = 0.14; // seconds between one hanger and the next catching the flick
const FLICK_D = 0.5; // seconds one hanger's tilt-and-settle takes
const PRESENT_AT = 2.72; // when the chosen hanger starts presenting
const PRESENT_D = 0.3; // seconds the presentation takes
const HOLD_END = 5.2; // when the chosen piece is released
const RELEASE_D = 0.45; // seconds the release takes
const LOOP = 5.75; // seconds for the whole browse, hold and release
const RAIL_Y = 216; // y of the brass bar in the 1280x720 design space
const X0 = 128; // first hanger's x
const XGAP = 145; // spacing between hangers
const COLORS = ['#97a08a', '#a8542e', '#e2d6b8', '#33313f', '#6d4458', '#4f7a72', '#c08a3e', '#b0714a'];
const DEG = Math.PI / 180;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const statusText = document.querySelector('[data-status-text]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let S = 1;
let OX = 0;
let OY = 0;

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  S = Math.min(W / 1280, H / 720);
  OX = (W - 1280 * S) / 2;
  OY = (H - 720 * S) / 2;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (u) => {
  const c = clamp01(u);
  return c * c * (3 - 2 * c);
};

// One hanger's tilt: kick up to -34 deg, swing back past 0 to +12, settle with a wobble.
function flickAngle(tau) {
  if (tau <= 0 || tau >= FLICK_D) return 0;
  let a = -34 * ss(tau / 0.1);
  if (tau > 0.1) a += 46 * ss((tau - 0.1) / 0.18);
  if (tau > 0.28) {
    const u = (tau - 0.28) / 0.22;
    a += -12 * ss(u) + 2.2 * Math.sin(Math.PI * u) * (1 - u);
  }
  return a * DEG;
}

// The cloth swatch lags the hanger it hangs on.
function swatchLag(tau) {
  if (tau <= 0 || tau >= 0.5) return 0;
  const u = tau / 0.5;
  return -20 * DEG * Math.sin(Math.PI * u) * (1 - 0.55 * u);
}

// Each hanger slides a little along the bar as the wave passes.
function slideAmt(tau) {
  if (tau <= 0 || tau >= 0.5) return 0;
  return 13 * Math.sin(Math.PI * clamp01(tau / 0.5));
}

// The chosen hanger presents itself: lower, larger, ticket out.
function presentAmount(t) {
  let p = ss((t - PRESENT_AT) / PRESENT_D);
  if (t > HOLD_END) p *= 1 - ss((t - HOLD_END) / RELEASE_D);
  return clamp01(p);
}

const WAVE_END = WAVE_T0 + (HANGERS - 1) * STAG + FLICK_D;
let lastStatus = '';

function updateStatus(t) {
  let text;
  let mode;
  if (t >= WAVE_T0 && t < WAVE_END) {
    const n = Math.min(HANGERS, Math.floor((t - WAVE_T0) / STAG) + 1);
    text = `Flicking — piece ${String(n).padStart(2, '0')} of 08`;
    mode = 'wave';
  } else if (t >= WAVE_END && t < HOLD_END + 0.4) {
    text = 'Selected — No. 07 · Ochre twill · $180';
    mode = 'picked';
  } else {
    text = '8 pieces — the rail browses itself';
    mode = 'idle';
  }
  if (text !== lastStatus) {
    lastStatus = text;
    statusText.textContent = text;
    statusEl.classList.toggle('wave', mode === 'wave');
    statusEl.classList.toggle('picked', mode === 'picked');
  }
}

function drawRail() {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(64, 224, 1152, 4);
  const brass = ctx.createLinearGradient(0, 206, 0, 226);
  brass.addColorStop(0, '#e2c078');
  brass.addColorStop(0.35, '#b28c46');
  brass.addColorStop(1, '#6d5426');
  ctx.fillStyle = brass;
  ctx.fillRect(64, 206, 1152, 20);
  ctx.fillStyle = 'rgba(255, 240, 200, 0.55)';
  ctx.fillRect(64, 210, 1152, 2);
  [64, 1216].forEach((x) => {
    ctx.fillStyle = '#5a4420';
    ctx.fillRect(x - 14, 196, 28, 40);
    ctx.fillStyle = '#b28c46';
    ctx.beginPath();
    ctx.arc(x, RAIL_Y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6d5426';
    ctx.beginPath();
    ctx.arc(x, RAIL_Y, 6, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawHanger(i, t, pChosen) {
  const x = X0 + i * XGAP;
  const tau = t - (WAVE_T0 + i * STAG);
  const a = flickAngle(tau);
  const lag = swatchLag(tau);
  const slide = slideAmt(tau);
  const p = i === CHOSEN ? presentAmount(t) : 0;
  const isChosen = i === CHOSEN;

  ctx.save();
  // Soft wall shadow behind the hanging piece.
  ctx.globalAlpha = 1 - 0.12 * pChosen * (isChosen ? 0 : 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.beginPath();
  ctx.ellipse(x + slide + 10, 310, 36, 120, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x + slide, RAIL_Y);
  ctx.translate(0, 46 * p);
  const sc = 1 + 0.18 * p;
  ctx.scale(sc, sc);
  ctx.rotate(a);

  // Hook over the bar and shank.
  ctx.strokeStyle = '#8a6538';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -4, 11, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(0, 30);
  ctx.stroke();

  // Wooden shoulders and trouser bar.
  ctx.strokeStyle = '#8b5e3c';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.quadraticCurveTo(-26, 36, -50, 78);
  ctx.moveTo(0, 30);
  ctx.quadraticCurveTo(26, 36, 50, 78);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(227, 176, 120, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-2, 32);
  ctx.quadraticCurveTo(-24, 38, -46, 74);
  ctx.moveTo(2, 32);
  ctx.quadraticCurveTo(24, 38, 46, 74);
  ctx.stroke();
  ctx.strokeStyle = '#6f4930';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-50, 78);
  ctx.lineTo(50, 78);
  ctx.stroke();

  // Cloth swatch, lagging the hanger's tilt.
  ctx.save();
  ctx.translate(0, 40);
  ctx.rotate(lag);
  ctx.fillStyle = COLORS[i];
  ctx.beginPath();
  ctx.roundRect(-40, 0, 80, 96, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(-40, 0, 14, 96);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.13)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-36, 62);
  ctx.lineTo(36, 30);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.beginPath();
  ctx.moveTo(-38, 36);
  ctx.lineTo(38, 36);
  ctx.moveTo(-38, 64);
  ctx.lineTo(38, 64);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-13, 3);
  ctx.lineTo(13, 3);
  ctx.lineTo(0, 20);
  ctx.closePath();
  ctx.fill();

  // Small numbered ticket (yield to the big one while presenting).
  ctx.save();
  ctx.globalAlpha *= 1 - p;
  ctx.strokeStyle = '#c9b98d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(36, 88);
  ctx.lineTo(46, 104);
  ctx.stroke();
  ctx.translate(46, 104);
  ctx.rotate(((i % 3) - 1) * 0.05);
  ctx.fillStyle = '#e8dfc9';
  ctx.strokeStyle = 'rgba(90, 70, 30, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-11, 0, 22, 30, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6a5c42';
  ctx.font = '600 10px "ui-monospace", Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(i + 1).padStart(2, '0'), 0, 19);
  ctx.restore();
  ctx.restore();

  // The chosen piece: ticket swings down enlarged.
  if (p > 0.01) {
    ctx.save();
    ctx.globalAlpha = p;
    ctx.strokeStyle = '#c9b98d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.lineTo(0, 150);
    ctx.stroke();
    ctx.fillStyle = '#f2ead6';
    ctx.strokeStyle = 'rgba(80, 60, 25, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-88, 150, 176, 104, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8a7752';
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.letterSpacing = '2px';
    ctx.fillText('NO. 07', 0, 172);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = '#241f18';
    ctx.font = '600 21px Inter, sans-serif';
    ctx.fillText('Ochre twill', 0, 198);
    ctx.strokeStyle = 'rgba(80, 60, 25, 0.25)';
    ctx.beginPath();
    ctx.moveTo(-60, 210);
    ctx.lineTo(60, 210);
    ctx.stroke();
    ctx.fillStyle = '#6a5c42';
    ctx.font = '500 13px Inter, sans-serif';
    ctx.fillText('$180 · cotton 8 oz', 0, 232);
    ctx.restore();
  }
  ctx.restore();
}

function draw(t) {
  const pChosen = presentAmount(t);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#2d2721');
  wall.addColorStop(1, '#1d1914');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);

  ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);

  // Picture rail and baseboard.
  ctx.fillStyle = '#3a322a';
  ctx.fillRect(0, 82, 1280, 4);
  ctx.fillStyle = 'rgba(255, 235, 200, 0.08)';
  ctx.fillRect(0, 82, 1280, 1);
  ctx.fillStyle = '#15110d';
  ctx.fillRect(0, 686, 1280, 6);

  // Warm pool behind the chosen piece.
  if (pChosen > 0.01) {
    const cx = X0 + CHOSEN * XGAP;
    const pool = ctx.createRadialGradient(cx, 400, 30, cx, 400, 250);
    pool.addColorStop(0, `rgba(224, 170, 90, ${(0.15 * pChosen).toFixed(3)})`);
    pool.addColorStop(1, 'rgba(224, 170, 90, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(cx, 400, 250, 0, Math.PI * 2);
    ctx.fill();
  }

  drawRail();

  for (let i = 0; i < HANGERS; i++) {
    if (i === CHOSEN) continue;
    drawHanger(i, t, pChosen);
  }
  drawHanger(CHOSEN, t, pChosen);

  // Vignette.
  const vig = ctx.createRadialGradient(640, 360, 260, 640, 360, 780);
  vig.addColorStop(0, 'rgba(8, 6, 4, 0)');
  vig.addColorStop(1, 'rgba(8, 6, 4, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
}

layout();

// The loop's time zero latches when the fonts are ready, so the gate's captures land on
// the planned stages of the loop.
let t0 = -1;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

function frame(now) {
  const t = t0 < 0 ? 0 : ((now - t0) / 1000) % LOOP;
  updateStatus(t);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
