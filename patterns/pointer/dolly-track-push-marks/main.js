/**
 * Pointer-driven grip dolly on a steel track. The pointer's horizontal position is the mark
 * the dolly must hit: the cart cruises the travel at a grip's pace and a slightly
 * underdamped spring brakes it into the mark, the wheels take up the travel, the camera's
 * viewfinder wobbles with speed while the shot inside it parallaxes, and when the dolly
 * eases to a stop a tape mark catches on the studio floor beside the track.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPRING_K = 6.5; // pull toward the pointer's mark
const SPRING_C = 2; // damping; a little underdamped so the stop eases
const MAX_V = 300; // top roll speed of the dolly in px/s along the travel
const BRAKE_A = 1800; // braking deceleration into the mark, px/s squared
const WHEEL_R = 34; // wheel radius at the rig's design scale
const WOBBLE = 1.0; // viewfinder shake at full speed, 0 to 1
const SETTLE_V = 90; // px/s under which the dolly reads as stopped
const MARK_DELAY = 0.08; // seconds of stillness before a tape mark catches
const TRACK_PAD_RAIL = 0.02; // rail drawing inset, fraction of width
const RANGE_MIN = 0.12; // dolly position for a pointer at the left edge
const RANGE_W = 0.64; // width of the dolly's travel across the pointer
const SPEED_SCALE = 210; // px/s that reads as one metre per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const speedOut = document.querySelector('[data-speed]');
const marksOut = document.querySelector('[data-marks]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let w = 1;
let h = 1;
let u = 1;
let trackY = 0;
let trackL = 0;
let trackSpan = 1;
let wallGrad = null;
let floorGrad = null;
let keyLight = null;
let sheenA = null;
let sheenB = null;

let pos = 0.76; // dolly position on the travel, 0..1
let vel = 0; // normalized units per second
let rot = 0; // wheel angle
let totalDist = 0; // px travelled, drives the timecode
let tcSecs = 0; // viewfinder timecode, advances only while rolling
let pointer = null;
const marks = [{ p: 0.76, born: 0.45 }];
let lastFast = -9;
let lastMarkT = 0;

function layout() {
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // The rig is drawn 1.6x its old size, so it fills the page under the copy block: the
  // design frame the scale is cut from is 800x450 (1280x720 / 1.6), and the clamp bounds
  // scale with it, so every viewport gets exactly 1.6x the height it used to draw.
  u = Math.max(1.2, Math.min(2.16, Math.min(w / 800, h / 450)));
  trackY = h * 0.907;
  trackL = w * TRACK_PAD_RAIL;
  trackSpan = w * (1 - TRACK_PAD_RAIL * 2);

  wallGrad = ctx.createLinearGradient(0, 0, 0, h * 0.66);
  wallGrad.addColorStop(0, '#090c10');
  wallGrad.addColorStop(1, '#141920');
  floorGrad = ctx.createLinearGradient(0, h * 0.655, 0, h);
  floorGrad.addColorStop(0, '#1a1e25');
  floorGrad.addColorStop(1, '#0d1014');
  keyLight = ctx.createRadialGradient(w * 0.24, h * 0.08, 0, w * 0.24, h * 0.08, h * 0.95);
  keyLight.addColorStop(0, 'rgba(255, 208, 160, 0.07)');
  keyLight.addColorStop(1, 'rgba(255, 208, 160, 0)');
  sheenA = ctx.createRadialGradient(w * 0.3, h * 0.8, 0, w * 0.3, h * 0.8, w * 0.42);
  sheenA.addColorStop(0, 'rgba(150, 180, 210, 0.06)');
  sheenA.addColorStop(1, 'rgba(150, 180, 210, 0)');
  sheenB = ctx.createRadialGradient(w * 0.78, h * 0.86, 0, w * 0.78, h * 0.86, w * 0.38);
  sheenB.addColorStop(0, 'rgba(232, 140, 70, 0.05)');
  sheenB.addColorStop(1, 'rgba(232, 140, 70, 0)');
}

function drawWheel(x, y, near, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, WHEEL_R * u, 0, Math.PI * 2);
  ctx.fillStyle = near ? '#272e38' : '#1a1f26';
  ctx.fill();
  ctx.strokeStyle = near ? '#4d5765' : '#2e3540';
  ctx.lineWidth = 3.5 * u;
  ctx.stroke();
  ctx.fillStyle = near ? '#141920' : '#10141a';
  ctx.beginPath();
  ctx.arc(0, 0, 9 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(angle);
  ctx.strokeStyle = near ? 'rgba(150, 162, 178, 0.8)' : 'rgba(110, 120, 135, 0.45)';
  ctx.lineWidth = 3 * u;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(WHEEL_R * u - 5 * u, 0);
    ctx.stroke();
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();
}

let rollSign = 0; // sign of the last roll, so the monitor leans against it

function drawScreen(dx, cartTop, t, speedPx) {
  const sw = 180 * u;
  const sh = 100 * u;
  const sx = dx - 200 * u;
  const sy = cartTop - sh + 4 * u;

  // Speed wobbles the frame until the wheels settle: the whole monitor leans against the roll and
  // shivers on its foot, and the picture jitters inside it.
  const shake = Math.min(1, speedPx / MAX_V) * WOBBLE;
  const lean = -rollSign * (0.045 * shake + Math.sin(t * 43) * 0.008 * shake);
  ctx.save();
  ctx.translate(sx + sw / 2, sy + sh);
  ctx.rotate(lean);
  ctx.translate(-(sx + sw / 2), -(sy + sh));

  // legs on the cart deck
  ctx.fillStyle = '#161b22';
  ctx.fillRect(sx + 16 * u, sy + sh, 10 * u, cartTop - sy - sh + 2);
  ctx.fillRect(sx + sw - 26 * u, sy + sh, 10 * u, cartTop - sy - sh + 2);

  ctx.beginPath();
  ctx.roundRect(sx - 6 * u, sy - 6 * u, sw + 12 * u, sh + 12 * u, 7 * u);
  ctx.fillStyle = '#10141a';
  ctx.fill();
  ctx.strokeStyle = '#2c3440';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.rect(sx, sy, sw, sh);
  ctx.clip();
  // Speed wobbles the frame until the wheels settle.
  const amp = Math.min(1, speedPx / MAX_V) * WOBBLE;
  ctx.translate(Math.sin(t * 43) * 4.5 * u * amp, Math.cos(t * 57) * 3.5 * u * amp);
  const g = ctx.createLinearGradient(0, sy, 0, sy + sh);
  g.addColorStop(0, '#132732');
  g.addColorStop(0.55, '#0d1a22');
  g.addColorStop(1, '#0a141a');
  ctx.fillStyle = g;
  ctx.fillRect(sx - 10, sy - 10, sw + 20, sh + 20);
  // The shot inside the viewfinder: three depths, three parallax rates.
  ctx.fillStyle = 'rgba(255, 196, 130, 0.75)';
  ctx.beginPath();
  ctx.arc(sx + sw * 0.72 - pos * 10 * u, sy + sh * 0.34, 9 * u, 0, Math.PI * 2);
  ctx.fill();
  const rx = -pos * 34 * u;
  ctx.fillStyle = '#12242e';
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy + sh * 0.62);
  ctx.lineTo(sx + 34 * u + rx, sy + sh * 0.44);
  ctx.lineTo(sx + 86 * u + rx, sy + sh * 0.56);
  ctx.lineTo(sx + 140 * u + rx, sy + sh * 0.4);
  ctx.lineTo(sx + sw + 10, sy + sh * 0.58);
  ctx.lineTo(sx + sw + 10, sy + sh + 10);
  ctx.lineTo(sx - 10, sy + sh + 10);
  ctx.closePath();
  ctx.fill();
  const px = sx + sw * 0.5 + 46 * u - pos * 95 * u;
  ctx.fillStyle = '#d99a54';
  ctx.fillRect(px - 4 * u, sy + sh * 0.46, 8 * u, sh * 0.44);
  ctx.beginPath();
  ctx.arc(px, sy + sh * 0.46, 5.5 * u, 0, Math.PI * 2);
  ctx.fill();
  const fx2 = sx + sw * 0.5 + 92 * u - pos * 175 * u;
  ctx.fillStyle = '#061015';
  ctx.fillRect(fx2 - 8 * u, sy + sh * 0.55, 16 * u, sh * 0.55);
  ctx.restore();

  // REC + timecode read off the travel: they tick while the wheels roll.
  ctx.fillStyle = 'rgba(8, 14, 18, 0.72)';
  ctx.fillRect(sx + 4 * u, sy + sh - 21 * u, sw - 8 * u, 17 * u);
  ctx.fillStyle = '#e4453a';
  ctx.beginPath();
  ctx.arc(sx + 14 * u, sy + sh - 12.5 * u, 3.4 * u, 0, Math.PI * 2);
  ctx.fill();
  const pad2 = (n) => String(n).padStart(2, '0');
  ctx.fillStyle = '#9fb8c2';
  ctx.font = `600 ${Math.round(10.5 * u)}px 'Inter Var', sans-serif`;
  ctx.fillText(
    `TC ${pad2(Math.floor(tcSecs / 60))}:${pad2(Math.floor(tcSecs % 60))}:${pad2(Math.floor((tcSecs % 1) * 24))}`,
    sx + 24 * u,
    sy + sh - 8 * u
  );
  ctx.restore();
}

function draw(t, speedPx) {
  const horizon = h * 0.655;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, horizon);
  ctx.fillStyle = keyLight;
  ctx.fillRect(0, 0, w, horizon);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = sheenA;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = sheenB;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = '#1f242c';
  ctx.fillRect(0, horizon - 1, w, 2);

  // Track: back rail, ties, front rail with a lit top edge.
  ctx.strokeStyle = '#242a33';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(0, trackY - 16 * u);
  ctx.lineTo(w, trackY - 16 * u);
  ctx.stroke();
  let tie = 0;
  for (let x = -20; x < w + 40; x += 46 * u) {
    ctx.fillStyle = tie % 2 ? '#232830' : '#1d222a';
    ctx.fillRect(x, trackY + 8 * u, 26 * u, 11 * u);
    tie++;
  }
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(0, trackY - 4 * u, w, 9 * u);
  ctx.fillStyle = '#939eac';
  ctx.fillRect(0, trackY - 4 * u, w, 2.5 * u);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(0, trackY + 5 * u, w, 3 * u);

  // Tape marks that caught on the eased stops.
  for (const m of marks) {
    const age = t - m.born;
    if (age < 0) continue;
    const pop = age < 0.5 ? 1 + 0.45 * Math.sin(Math.min(1, age / 0.5) * Math.PI) : 1;
    const x = trackL + m.p * trackSpan;
    ctx.globalAlpha = Math.min(1, age / 0.06);
    ctx.fillStyle = '#38d3bd';
    ctx.fillRect(x - 2 * u, trackY + 9 * u, 4 * u, 15 * u * pop);
    ctx.fillRect(x - 12 * u * pop, trackY + 21 * u, 24 * u * pop, 4.5 * u);
    ctx.globalAlpha = 1;
  }

  const dx = trackL + pos * trackSpan;
  const wy = trackY - WHEEL_R * u;
  const cartTop = wy - 70 * u;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(dx, trackY + 7 * u, 172 * u, 10 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  drawWheel(dx - 118 * u, wy - 8 * u, false, rot + Math.PI / 3);
  drawWheel(dx + 102 * u, wy - 8 * u, false, rot + Math.PI / 3);

  drawScreen(dx, cartTop, t, speedPx);

  // Pedestal
  ctx.fillStyle = '#232a33';
  ctx.fillRect(dx + 45 * u, cartTop - 48 * u, 24 * u, 48 * u);
  ctx.fillStyle = '#39414d';
  ctx.fillRect(dx + 45 * u, cartTop - 48 * u, 24 * u, 3 * u);

  // Camera body
  const camTop = cartTop - 48 * u - 76 * u;
  ctx.beginPath();
  ctx.roundRect(dx - 20 * u, camTop, 160 * u, 76 * u, 9 * u);
  ctx.fillStyle = '#1c222a';
  ctx.fill();
  ctx.strokeStyle = '#39414d';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#2a323d';
  ctx.beginPath();
  ctx.arc(dx + 14 * u, camTop + 26 * u, 16 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(dx + 58 * u, camTop + 26 * u, 16 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141920';
  ctx.beginPath();
  ctx.arc(dx + 14 * u, camTop + 26 * u, 6.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(dx + 58 * u, camTop + 26 * u, 6.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#12171d';
  ctx.beginPath();
  ctx.roundRect(dx + 140 * u, camTop + 20 * u, 52 * u, 36 * u, 5 * u);
  ctx.fill();
  ctx.fillStyle = '#4d8ea8';
  ctx.beginPath();
  ctx.ellipse(dx + 187 * u, camTop + 38 * u, 5.5 * u, 12.5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.ellipse(dx + 184 * u, camTop + 32 * u, 1.8 * u, 4 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  const moving = speedPx > SETTLE_V;
  ctx.fillStyle = moving
    ? `rgba(255, 66, 54, ${0.45 + 0.55 * Math.abs(Math.sin(t * 9))})`
    : 'rgba(255, 66, 54, 0.9)';
  ctx.beginPath();
  ctx.arc(dx - 6 * u, camTop + 14 * u, 5 * u, 0, Math.PI * 2);
  ctx.fill();

  // Cart body
  ctx.beginPath();
  ctx.roundRect(dx - 150 * u, cartTop, 300 * u, 54 * u, 8 * u);
  ctx.fillStyle = '#2b323c';
  ctx.fill();
  ctx.strokeStyle = '#454e5b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#e8792f';
  ctx.fillRect(dx - 144 * u, cartTop + 6 * u, 288 * u, 6 * u);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(dx - 144 * u, cartTop + 38 * u, 288 * u, 2.5 * u);

  drawWheel(dx - 110 * u, wy, true, rot);
  drawWheel(dx + 110 * u, wy, true, rot);
}

let lastSpeedTxt = '';
let lastMarksTxt = '';
function updateReadouts(speedPx) {
  // Under SETTLE_V the dolly reads as stopped, so the chip reads 0.0 while it settles.
  const shown = speedPx < SETTLE_V ? 0 : speedPx;
  const s = `${(shown / SPEED_SCALE).toFixed(1)} m/s`;
  if (s !== lastSpeedTxt) {
    speedOut.textContent = s;
    lastSpeedTxt = s;
  }
  const m = String(marks.length).padStart(2, '0');
  if (m !== lastMarksTxt) {
    marksOut.textContent = m;
    lastMarksTxt = m;
  }
}

let last = 0;
function frame(now) {
  if (!last) last = now;
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;

  let target = 0.76;
  if (pointer) {
    target = RANGE_MIN + Math.max(0, Math.min(1, pointer.x / w)) * RANGE_W;
  }
  const acc = SPRING_K * (target - pos) - SPRING_C * vel;
  vel += acc * dt;
  // A grip's pace: the cart cruises the long travels and the spring brakes it into the
  // mark, decelerating on the curve sqrt(2 * BRAKE_A * gap) so every stop eases the same.
  const allow = Math.min(MAX_V, Math.sqrt(2 * BRAKE_A * Math.abs(target - pos) * trackSpan)) / trackSpan;
  if (vel > allow) vel = allow;
  else if (vel < -allow) vel = -allow;
  const step = vel * dt;
  pos += step;
  const speedPx = Math.abs(vel) * trackSpan;
  if (speedPx > SETTLE_V) rollSign = Math.sign(vel);
  totalDist += Math.abs(step) * trackSpan;
  rot += (step * trackSpan) / (WHEEL_R * u);
  if (speedPx > SETTLE_V) tcSecs += dt;

  // A tape mark catches once the dolly has eased to a stop.
  if (speedPx > SETTLE_V) {
    lastFast = t;
  } else if (t - lastFast > MARK_DELAY && t - lastMarkT > 0.3 && t > 1) {
    lastMarkT = t;
    if (!marks.some((m) => Math.abs(m.p - pos) < 0.02)) {
      marks.push({ p: pos, born: t });
      if (marks.length > 9) marks.shift();
    }
  }

  draw(t, speedPx);
  updateReadouts(speedPx);
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (e) => {
  pointer = { x: e.clientX, y: e.clientY };
});
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
