/**
 * Garage turntable, plan view. Scroll scrubs one bay cycle: the roadster rolls onto the
 * plates, the disc swings a tight half-turn beneath it, the lane door rolls up and the
 * car noses out with its lamps lit. Every mark on the page is a pure function of scroll
 * progress, so the gate's stops settle exactly on the choreography.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520; // scroll track height, in viewport heights
const DW = 1280, DH = 720; // design space the scene is drawn in
const DISC_X = 760, DISC_Y = 400, DISC_R = 230; // turntable centre and radius
const PIT_R = 258; // pit edge, carries the hazard ring
const CAR_LEN = 244, CAR_WID = 104;
const ROLL_IN = [0.0, 0.12]; // creep from the threshold to the disc centre
const SWING = [0.12, 0.78]; // the half-turn
const DOOR_SPAN = [0.78, 0.9]; // lane door rolls up
const ROLL_OUT = [0.86, 1.0]; // nose-out along the lane
const ROLL_OUT_DIST = 185; // how far the car travels off the plates
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a || 1e-6), 0, 1);
const smooth = (t) => t * t * (3 - 2 * t);

const stage = document.querySelector('.stage');
const canvas = document.querySelector('.stage canvas');
const ctx = canvas.getContext('2d');
const track = document.querySelector('.track');
const angleEl = document.querySelector('[data-angle]');
const doorEl = document.querySelector('[data-door]');
const laneEl = document.querySelector('[data-lane]');
const cycleEl = document.querySelector('[data-cycle]');
const fillEl = document.querySelector('[data-fill]');

let W = 2, H = 2, U = 1, OX = 0, OY = 0, vignette = null;

function makeGlow(r, g, b) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g2 = c.getContext('2d');
  const gr = g2.createRadialGradient(48, 48, 3, 48, 48, 46);
  gr.addColorStop(0, 'rgba(' + r + ', ' + g + ', ' + b + ', 0.9)');
  gr.addColorStop(1, 'rgba(' + r + ', ' + g + ', ' + b + ', 0)');
  g2.fillStyle = gr;
  g2.fillRect(0, 0, 96, 96);
  return c;
}
const glowWarm = makeGlow(255, 216, 140);
const glowRed = makeGlow(255, 84, 52);
const glowGreen = makeGlow(120, 220, 130);

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  U = Math.min(W / DW, H / DH);
  OX = (W - DW * U) / 2;
  OY = (H - DH * U) / 2;
  vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.44, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  vignette.addColorStop(0, 'rgba(30, 26, 18, 0)');
  vignette.addColorStop(1, 'rgba(30, 26, 18, 0.3)');
}

const circle = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); };
const rrect = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };

function drawCar(cx, cy, heading, lamps) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(heading);
  ctx.fillStyle = 'rgba(44, 37, 26, 0.22)';
  rrect(-CAR_LEN / 2 + 7, -CAR_WID / 2 + 9, CAR_LEN, CAR_WID, 30);
  ctx.fill();
  ctx.fillStyle = '#1d1c1a';
  [[-80, -58], [-80, 42], [68, -58], [68, 42]].forEach(([x, y]) => { rrect(x, y, 42, 16, 7); ctx.fill(); });
  ctx.fillStyle = '#b23a2e';
  rrect(-CAR_LEN / 2, -CAR_WID / 2, CAR_LEN, CAR_WID, 30);
  ctx.fill();
  ctx.strokeStyle = '#7c231c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 216, 170, 0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(92, 0, 42, -0.85, 0.85);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(74, 12, 8, 0.4)';
  ctx.lineWidth = 2;
  line(34, -38, 108, -26);
  line(34, 38, 108, 26);
  ctx.fillStyle = '#242b32';
  ctx.beginPath();
  ctx.moveTo(10, -47);
  ctx.lineTo(28, -35);
  ctx.lineTo(28, 35);
  ctx.lineTo(10, 47);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eadfc4';
  rrect(-62, -36, 92, 72, 14);
  ctx.fill();
  ctx.fillStyle = '#cdb890';
  rrect(-52, -26, 20, 18, 5);
  ctx.fill();
  rrect(-52, 8, 20, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#8e2a21';
  rrect(30, -59, 12, 8, 3);
  ctx.fill();
  rrect(30, 51, 12, 8, 3);
  ctx.fill();
  if (lamps) {
    ctx.fillStyle = 'rgba(255, 216, 140, 0.16)';
    ctx.beginPath();
    ctx.ellipse(236, 0, 112, 46, 0, 0, TAU);
    ctx.fill();
  }
  circle(114, -38, 6.5);
  ctx.fillStyle = lamps ? '#ffe9b8' : '#e7d3a4';
  ctx.fill();
  circle(114, 38, 6.5);
  ctx.fill();
  if (lamps) {
    ctx.globalAlpha = 0.55;
    ctx.drawImage(glowWarm, 84, -68, 60, 60);
    ctx.drawImage(glowWarm, 84, 8, 60, 60);
    ctx.globalAlpha = 1;
  }
  circle(-117, -36, 7);
  ctx.fillStyle = '#d8362a';
  ctx.fill();
  circle(-117, 36, 7);
  ctx.fill();
  if (lamps) {
    ctx.globalAlpha = 0.6;
    ctx.drawImage(glowRed, -149, -68, 64, 64);
    ctx.drawImage(glowRed, -149, 4, 64, 64);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function draw(p) {
  const rollIn = smooth(seg(p, ROLL_IN[0], ROLL_IN[1]));
  const swingF = smooth(seg(p, SWING[0], SWING[1]));
  const doorF = smooth(seg(p, DOOR_SPAN[0], DOOR_SPAN[1]));
  const rollOut = smooth(seg(p, ROLL_OUT[0], ROLL_OUT[1]));
  const ang = (180 * swingF * Math.PI) / 180;
  const heading = Math.PI + ang; // starts facing west, ends facing east
  const carX = DISC_X + 170 * (1 - rollIn) + ROLL_OUT_DIST * rollOut;
  const lamps = rollOut > 0.04;

  ctx.fillStyle = '#ccc4b2';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(124, 114, 94, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const sx = Math.max(40, 186 * U);
  const sy = Math.max(36, 150 * U);
  for (let x = ((OX % sx) + sx) % sx; x < W; x += sx) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = ((OY % sy) + sy) % sy; y < H; y += sy) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();

  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(U, U);

  // oil stains
  [[560, 610, 64], [1108, 226, 46], [352, 652, 40]].forEach(([x, y, r]) => {
    ctx.fillStyle = 'rgba(56, 48, 36, 0.1)';
    circle(x, y, r);
    ctx.fill();
    circle(x + r * 0.5, y + 8, r * 0.55);
    ctx.fill();
  });

  // lane paint
  ctx.strokeStyle = 'rgba(193, 140, 38, 0.85)';
  ctx.lineWidth = 4;
  line(992, 336, 1246, 336);
  line(992, 464, 1246, 464);
  ctx.fillStyle = 'rgba(193, 140, 38, 0.45)';
  for (let i = 0; i < 6; i++) { rrect(1004 + i * 40, 397, 24, 6, 3); ctx.fill(); }

  // floor lettering
  ctx.font = '600 34px "Inter Var", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(74, 63, 45, 0.38)';
  ctx.fillText('BAY 02', 1078, 636);

  // pit and hazard ring
  ctx.fillStyle = '#383329';
  circle(DISC_X, DISC_Y, PIT_R);
  ctx.fill();
  for (let i = 0; i < 40; i++) {
    const a0 = (i / 40) * TAU;
    const a1 = ((i + 0.55) / 40) * TAU;
    ctx.beginPath();
    ctx.arc(DISC_X, DISC_Y, 258, a0, a1);
    ctx.arc(DISC_X, DISC_Y, 238, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? 'rgba(217, 161, 43, 0.85)' : 'rgba(62, 55, 42, 0.9)';
    ctx.fill();
  }

  // rotating disc (rides with the car)
  ctx.save();
  ctx.translate(DISC_X, DISC_Y);
  ctx.rotate(heading);
  circle(0, 0, DISC_R);
  ctx.fillStyle = '#a9adb0';
  ctx.fill();
  ctx.strokeStyle = 'rgba(88, 92, 98, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    line(Math.cos(a) * 46, Math.sin(a) * 46, Math.cos(a) * (DISC_R - 6), Math.sin(a) * (DISC_R - 6));
  }
  ctx.strokeStyle = 'rgba(96, 100, 106, 0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    line(Math.cos(a) * 42, Math.sin(a) * 42, Math.cos(a) * (DISC_R - 4), Math.sin(a) * (DISC_R - 4));
  }
  circle(0, 0, 146);
  ctx.stroke();
  circle(0, 0, 36);
  ctx.fillStyle = '#96999e';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5d6167';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    circle(Math.cos(a) * 22, Math.sin(a) * 22, 4.5);
    ctx.fill();
  }
  ctx.strokeStyle = '#f2ede0';
  ctx.lineWidth = 4;
  line(44, 0, DISC_R - 10, 0);
  ctx.fillStyle = '#f2ede0';
  ctx.beginPath();
  ctx.moveTo(DISC_R - 4, 0);
  ctx.lineTo(DISC_R - 18, -8);
  ctx.lineTo(DISC_R - 18, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // heading ticks and degree labels (floor decals)
  ctx.font = '500 13px "Inter Var", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [['000', 0], ['090', Math.PI / 2], ['180', Math.PI], ['270', -Math.PI / 2]].forEach(([t, a]) => {
    const x = DISC_X + Math.cos(a) * 190;
    const y = DISC_Y + Math.sin(a) * 190;
    ctx.fillStyle = 'rgba(58, 50, 38, 0.6)';
    ctx.fillText(t, x, y);
    ctx.strokeStyle = 'rgba(58, 50, 38, 0.5)';
    ctx.lineWidth = 2.5;
    line(DISC_X + Math.cos(a) * 202, DISC_Y + Math.sin(a) * 202, DISC_X + Math.cos(a) * 216, DISC_Y + Math.sin(a) * 216);
  });

  // swing streaks
  if (swingF > 0.02 && swingF < 0.98) {
    ctx.strokeStyle = 'rgba(244, 239, 226, 0.3)';
    ctx.lineWidth = 2.5;
    [134, 146, 158].forEach((r, i) => {
      ctx.beginPath();
      ctx.arc(DISC_X, DISC_Y, r, heading - 0.62 - i * 0.12, heading - 0.14 - i * 0.05);
      ctx.stroke();
    });
  }

  drawCar(carX, DISC_Y, heading, lamps);

  // nose-out streaks
  if (rollOut > 0.03 && rollOut < 0.97) {
    ctx.strokeStyle = 'rgba(70, 60, 46, 0.35)';
    ctx.lineWidth = 3;
    const tx = carX - 130;
    [382, 400, 418].forEach((y, i) => line(tx - 66 - i * 10, y, tx - 12, y));
  }

  // wall, lane door, status lamp
  ctx.fillStyle = '#6a6252';
  ctx.fillRect(1246, -20, 444, DH + 40);
  ctx.fillStyle = 'rgba(40, 34, 24, 0.55)';
  ctx.fillRect(1246, -20, 5, DH + 40);
  ctx.fillStyle = '#99917f';
  ctx.fillRect(1251, 338, 64, 124);
  ctx.fillStyle = 'rgba(40, 34, 24, 0.4)';
  ctx.fillRect(1251, 314, 64, 20); // the coil housing the curtain rolls into
  // the curtain rolls up into its housing: the panel shortens from the bottom as the door opens
  const lh = Math.max(9, 128 * (1 - doorF));
  ctx.fillStyle = '#d8d2c2';
  ctx.fillRect(1249, 338, 37, lh);
  ctx.strokeStyle = 'rgba(122, 113, 92, 0.9)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 5; i++) {
    const sy = 338 + (lh * i) / 6;
    if (sy < 338 + lh - 3) line(1249, sy, 1286, sy);
  }
  const open = doorF > 0.5;
  circle(1266, 302, 7);
  ctx.fillStyle = open ? '#57b968' : '#cf4a32';
  ctx.fill();
  if (open) {
    ctx.globalAlpha = 0.65;
    ctx.drawImage(glowGreen, 1240, 276, 52, 52);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

function frame() {
  const max = Math.max(1, track.offsetHeight - window.innerHeight);
  const p = clamp(window.scrollY / max, 0, 1);
  draw(p);
  const swingF = smooth(seg(p, SWING[0], SWING[1]));
  const doorF = smooth(seg(p, DOOR_SPAN[0], DOOR_SPAN[1]));
  const rollOut = smooth(seg(p, ROLL_OUT[0], ROLL_OUT[1]));
  angleEl.textContent = String(Math.round(180 * swingF)).padStart(3, '0') + '\u00B0';
  doorEl.textContent = doorF > 0.5 ? 'OPEN' : 'SHUT';
  laneEl.textContent = rollOut > 0.5 ? 'CLEAR' : 'HOLD';
  cycleEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fillEl.style.transform = 'scaleX(' + p + ')';
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(stage);
requestAnimationFrame(frame);
