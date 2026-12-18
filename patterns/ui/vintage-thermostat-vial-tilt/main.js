/**
 * Vintage round thermostat, drawn on canvas. A clock-driven loop: the brass dial turns up
 * from 60, the bimetal coil winds and nudges the glass mercury vial until it tilts, the
 * bead slides to its contacts and the relay clicks in — the register lights HEAT ON at the
 * set point, then the dial returns to rest. Every frame is a pure function of loop time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.6; // seconds in one full cycle
const COLD_END = 2.6; // cold hold ends, the dial starts to turn
const TURN_END = 5.0; // set point reached; the heater relay clicks
const HEAT_END = 8.0; // heat hold ends; the dial returns to rest
const SET_FROM = 60; // dial temperature at rest
const SET_TO = 74; // dial temperature turned up to
const ROOM_COLD = 62; // room temperature at rest
const ROOM_WARM = 71; // room temperature after the heat hold
const TILT_MAX = 14; // degrees the vial tilts at the set point
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const states = [...document.querySelectorAll('.states li')];
const readout = document.querySelector('[data-readout]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const rad = (d) => (d * Math.PI) / 180;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => t * t * (3 - 2 * t);

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let R = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = Math.round(W * 0.315);
  cy = Math.round(H * 0.5);
  R = Math.round(Math.min(H * 0.318, W * 0.19));
}

// Temperature on the dial face to an angle, measured from 12 o'clock, clockwise.
const aOf = (temp) => -120 + (temp - 50) * 6;

function stateAt(t) {
  const backP = t >= HEAT_END ? easeInOut(clamp01((t - HEAT_END) / 0.9)) : 0;
  const turnP =
    t < COLD_END ? 0 : t < TURN_END ? easeOutCubic(clamp01((t - COLD_END) / (TURN_END - COLD_END))) : 1;
  const p = turnP * (1 - backP);
  const heating = t >= TURN_END && t < HEAT_END;
  const slide = heating ? easeOutCubic(clamp01((t - TURN_END) / 0.55)) : 0;
  const bead = heating ? lerp(0.38, 0.94, slide) : lerp(0.14, 0.38, p);
  const room = heating
    ? lerp(ROOM_COLD, ROOM_WARM, clamp01((t - TURN_END) / 2.2))
    : t >= HEAT_END
      ? lerp(ROOM_WARM, ROOM_COLD, backP)
      : ROOM_COLD;
  const key = heating ? 'heat' : t < COLD_END ? 'standby' : 'calling';
  return { set: lerp(SET_FROM, SET_TO, p), tilt: rad(TILT_MAX * p), bead, room, heating, key, p };
}

function render(s, t) {
  // Wall, light and vignette.
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#b7b0a0');
  wall.addColorStop(1, '#948d7a');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  const halo = ctx.createRadialGradient(cx, cy - R * 0.2, R * 0.2, cx, cy, R * 2.2);
  halo.addColorStop(0, 'rgba(255, 250, 236, 0.5)');
  halo.addColorStop(1, 'rgba(255, 250, 236, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(45, 40, 28, 0)');
  vig.addColorStop(1, 'rgba(45, 40, 28, 0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Drop shadow.
  const sx = cx + R * 0.07;
  const sy = cy + R * 0.09;
  const sh = ctx.createRadialGradient(sx, sy, R * 0.4, sx, sy, R * 1.32);
  sh.addColorStop(0, 'rgba(40, 34, 22, 0.34)');
  sh.addColorStop(1, 'rgba(40, 34, 22, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.arc(sx, sy, R * 1.3, 0, TAU);
  ctx.fill();

  // Brass bezel.
  const Ri = R * 0.84;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.arc(cx, cy, Ri, 0, TAU, true);
  const brass = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  brass.addColorStop(0, '#f1dda6');
  brass.addColorStop(0.35, '#d2a961');
  brass.addColorStop(0.7, '#8e6e37');
  brass.addColorStop(1, '#e2c283');
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 54, 26, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 1, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, Ri + 1, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 248, 226, 0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, (R + Ri) / 2, rad(-205), rad(-125));
  ctx.stroke();

  // Porcelain face.
  const face = ctx.createRadialGradient(cx - Ri * 0.3, cy - Ri * 0.35, Ri * 0.1, cx, cy, Ri);
  face.addColorStop(0, '#f9f4e9');
  face.addColorStop(0.75, '#efe8d6');
  face.addColorStop(1, '#d6cdb6');
  ctx.beginPath();
  ctx.arc(cx, cy, Ri, 0, TAU);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 96, 62, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, Ri - 2, 0, TAU);
  ctx.stroke();

  // Dial scale.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let temp = 50; temp <= 90; temp += 5) {
    const a = rad(aOf(temp));
    const major = temp % 10 === 0;
    const r1 = Ri * (major ? 0.94 : 0.92);
    const r2 = Ri * (major ? 0.83 : 0.88);
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
    ctx.lineTo(cx + Math.sin(a) * r2, cy - Math.cos(a) * r2);
    ctx.strokeStyle = major ? '#4a4331' : 'rgba(74, 67, 49, 0.6)';
    ctx.lineWidth = major ? 3 : 1.6;
    ctx.stroke();
    if (major) {
      ctx.font = '500 30px "Lora Var", Georgia, serif';
      ctx.fillStyle = '#463f2d';
      ctx.fillText(String(temp), cx + Math.sin(a) * Ri * 0.64, cy - Math.cos(a) * Ri * 0.64);
    }
  }

  // Mode window.
  const wy = cy + R * 0.52;
  if (s.heating) {
    ctx.fillStyle = 'rgba(255, 176, 66, 0.2)';
    ctx.beginPath();
    ctx.arc(cx, wy, 74, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.roundRect(cx - 64, wy - 19, 128, 38, 19);
  ctx.fillStyle = s.heating ? '#38290f' : '#262019';
  ctx.fill();
  ctx.strokeStyle = s.heating ? 'rgba(255, 186, 92, 0.9)' : 'rgba(15, 12, 8, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = '700 15px "Inter Var", Arial, sans-serif';
  ctx.fillStyle = s.heating ? '#ffd489' : s.key === 'calling' ? '#e2a34e' : '#9a917c';
  ctx.fillText(s.heating ? 'HEAT ON' : s.key === 'calling' ? 'CALLING' : 'STANDBY', cx, wy + 1);

  // Bimetal coil behind the vial pivot, winding as the call for heat builds.
  const pvx = cx + R * 0.17;
  const pvy = cy + R * 0.04;
  ctx.save();
  ctx.translate(pvx - 21, pvy - 2);
  ctx.rotate(s.p * 0.9);
  ctx.beginPath();
  for (let a = 0; a < TAU * 2.2; a += 0.2) {
    const rr = 3 + a * 1.3;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#96632a';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();

  // Glass mercury vial, tilting with the call.
  ctx.save();
  ctx.translate(pvx, pvy);
  ctx.rotate(s.tilt);
  const L = R * 0.62;
  const hw = 9.5;
  ctx.beginPath();
  ctx.roundRect(-6, -hw, L + 12, hw * 2, hw);
  ctx.fillStyle = 'rgba(214, 230, 238, 0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 253, 255, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(1, 0, hw - 2.5, 0, TAU);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fill();
  for (const dy of [-4.5, 4.5]) {
    if (s.heating) {
      ctx.fillStyle = 'rgba(255, 170, 60, 0.35)';
      ctx.beginPath();
      ctx.arc(L - 3, dy, 6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = s.heating ? '#ffb040' : '#c59a4e';
    ctx.beginPath();
    ctx.arc(L - 3, dy, 2.4, 0, TAU);
    ctx.fill();
  }
  const bx = 8 + (L - 22) * s.bead;
  if (s.heating) {
    ctx.fillStyle = 'rgba(255, 158, 48, 0.3)';
    ctx.beginPath();
    ctx.arc(bx, 0, 15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 196, 92, 0.22)';
    ctx.beginPath();
    ctx.arc(bx, 0, 23, 0, TAU);
    ctx.fill();
  }
  const bead = ctx.createRadialGradient(bx - 3, -3.2, 1, bx, 0, 9);
  bead.addColorStop(0, '#ffffff');
  bead.addColorStop(0.55, '#c9d3d9');
  bead.addColorStop(1, '#87939b');
  ctx.beginPath();
  ctx.arc(bx, 0, 8.8, 0, TAU);
  ctx.fillStyle = bead;
  ctx.fill();
  ctx.strokeStyle = 'rgba(46, 56, 64, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.arc(bx - 3, -3.4, 1.7, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Bimetal room-temperature needle with a faint live tremble.
  const na = rad(aOf(s.room) + Math.sin(t * 2.0) * 0.6);
  const tipR = R * 0.52;
  const nx = Math.sin(na);
  const ny = -Math.cos(na);
  ctx.beginPath();
  ctx.moveTo(cx - ny * 5, cy + nx * 5);
  ctx.lineTo(cx + nx * tipR, cy + ny * tipR);
  ctx.lineTo(cx + ny * 1.6, cy - nx * 1.6);
  ctx.closePath();
  ctx.fillStyle = '#b8451a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 30, 8, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Hub and set-point pointer on the brass ring.
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, TAU);
  ctx.fillStyle = '#2e2921';
  ctx.fill();
  ctx.strokeStyle = '#c59a4e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#171310';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy - 4);
  ctx.lineTo(cx + 9, cy + 4);
  ctx.stroke();
  const sa = rad(aOf(s.set));
  const sx1 = cx + Math.sin(sa) * (Ri + 12);
  const sy1 = cy - Math.cos(sa) * (Ri + 12);
  const tx = cx + Math.sin(sa) * Ri * 0.8;
  const ty = cy - Math.cos(sa) * Ri * 0.8;
  const px = Math.cos(sa);
  const py = Math.sin(sa);
  ctx.beginPath();
  ctx.moveTo(sx1 + px * 7, sy1 + py * 7);
  ctx.lineTo(sx1 - px * 7, sy1 - py * 7);
  ctx.lineTo(tx, ty);
  ctx.closePath();
  ctx.fillStyle = '#8a6a35';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Glass reflections over everything.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(cx, cy, Ri * 0.8, rad(-165), rad(-105));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, Ri * 0.62, rad(-150), rad(-118));
  ctx.stroke();
}

let lastKey = '';
let lastRead = '';
function syncDOM(s) {
  if (s.key !== lastKey) {
    lastKey = s.key;
    for (const li of states) li.classList.toggle('on', li.dataset.state === s.key);
  }
  const read = `ROOM ${Math.round(s.room)}° · SET ${Math.round(s.set)}°`;
  if (read !== lastRead) {
    lastRead = read;
    readout.textContent = read;
  }
}

function frame(nowMs) {
  // Latch the loop clock's zero on the first frame after the page fonts are ready, so the
  // readout text and the canvas painting a capture sees are always the same instant.
  if (fontsSettled && clockZero === null) clockZero = nowMs;
  const t = clockZero === null ? 0 : ((nowMs - clockZero) / 1000) % LOOP;
  const s = stateAt(t);
  render(s, t);
  syncDOM(s);
  requestAnimationFrame(frame);
}

let clockZero = null;
let fontsSettled = false;
Promise.all([
  document.fonts.load('500 30px "Lora Var"'),
  document.fonts.load('700 15px "Inter Var"'),
]).then(() => {
  fontsSettled = true;
});
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
