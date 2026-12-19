/**
 * Intercom buzz door release. A street-door scene: a drawn hand rests on the worn brass
 * button 4 of a steel buzzer panel; pressing it depresses the button, jagged crackle
 * rings out of the speaker grille while the latch LED holds, then the heavy steel door
 * swings open into the stairwell on its extending closer arm and warm light spills onto
 * the floor. Both canvases are pure functions of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HAND_IN_DELAY = 0.15; // seconds after fonts ready when the hand starts arriving
const HAND_IN_DUR = 0.35; // seconds the reach takes
const BUZZ_IN = 0.08; // seconds after the press when the crackle starts
const BUZZ_OUT0 = 0.85; // seconds after the press when the crackle starts fading
const BUZZ_OUT_D = 0.2; // seconds of the crackle's fade
const LATCH_AT = 0.5; // seconds after the press when the latch lets go
const DOOR_D = 0.6; // seconds the door takes to swing open
const DOOR_MAX = (72 * Math.PI) / 180; // how far the door opens, radians
const WITHDRAW0 = 0.15; // when the hand starts leaving the button
const WITHDRAW_D = 0.4; // seconds the hand's exit takes
// ---------------------------------------------------------------------------------------------

const bg = document.querySelector('[data-bg]');
const fg = document.querySelector('[data-fg]');
const bctx = bg.getContext('2d');
const fctx = fg.getContext('2d');
const btn4 = document.querySelector('.bbtn--4');
const led4 = document.querySelector('[data-led]');
const card4 = document.querySelector('[data-card4]');
const statusEl = document.querySelector('[data-status]');
const statusText = document.querySelector('[data-status-text]');
const grilleEl = document.querySelector('[data-grille]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let S = 1;
let OX = 0;
let OY = 0;
let TIP = { x: 162, y: 561 };
let GRILLE = { x: 243, y: 360 };

function toDesign(x, y) {
  return { x: (x - OX) / S, y: (y - OY) / S };
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  [bg, fg].forEach((c) => {
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  });
  S = Math.min(W / 1280, H / 720);
  OX = (W - 1280 * S) / 2;
  OY = (H - 720 * S) / 2;
  const r = btn4.getBoundingClientRect();
  TIP = toDesign(r.left + r.width / 2 + 3, r.top + r.height / 2 + 5);
  const g = grilleEl.getBoundingClientRect();
  GRILLE = toDesign(g.left + g.width / 2, g.top + g.height / 2);
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (u) => {
  const c = clamp01(u);
  return c * c * (3 - 2 * c);
};

// Palm direction: from the fingertip down-left toward the wrist.
const palmDir = { x: -0.42, y: 0.91 };

// The page's own clock latches when the fonts are ready.
let t0 = -1;
document.fonts.ready.then(() => {
  t0 = performance.now();
  layout();
});

// --- State ------------------------------------------------------------------------------------
let clickAt = -1;
let lastStatus = '';

btn4.addEventListener('click', () => {
  const tau = clickAt < 0 ? 99 : (performance.now() - clickAt) / 1000;
  if (clickAt >= 0 && tau < 1.3) return;
  clickAt = performance.now();
  btn4.classList.add('down');
  card4.classList.add('lit');
});

const STATUS = {
  idle: ['Panel idle — press No. 4', 'idle'],
  buzz: ['Buzzer on — latch holding', 'buzz'],
  opening: ['Latch gone — door opening', 'opening'],
  open: ['Door open — come on up', 'open'],
};

function updateStatus(tau) {
  const key =
    clickAt < 0
      ? 'idle'
      : tau < 0
        ? 'idle'
        : tau < LATCH_AT
          ? 'buzz'
          : tau < LATCH_AT + DOOR_D
            ? 'opening'
            : 'open';
  const [text, mode] = STATUS[key];
  if (text !== lastStatus) {
    lastStatus = text;
    statusText.textContent = text;
    statusEl.classList.remove('buzz', 'opening', 'open');
    statusEl.classList.add(mode);
  }
}

// --- Background: wall, floor, door, stairwell -------------------------------------------------
const STREAKS = [];
for (let i = 0; i < 34; i++) STREAKS.push({ d: 12 + ((i * 173) % 640), a: 0.03 + ((i * 7) % 5) * 0.012, lite: i % 2 === 0 });

function drawStairwell() {
  bctx.save();
  bctx.beginPath();
  bctx.rect(512, 41, 666, 621);
  bctx.clip();
  const base = bctx.createLinearGradient(0, 41, 0, 662);
  base.addColorStop(0, '#6e5230');
  base.addColorStop(0.6, '#8a683c');
  base.addColorStop(1, '#93703e');
  bctx.fillStyle = base;
  bctx.fillRect(512, 41, 666, 621);
  // Bulb and its glow.
  const glow = bctx.createRadialGradient(850, 130, 8, 850, 130, 320);
  glow.addColorStop(0, 'rgba(255, 224, 160, 0.9)');
  glow.addColorStop(0.4, 'rgba(255, 205, 130, 0.35)');
  glow.addColorStop(1, 'rgba(255, 205, 130, 0)');
  bctx.fillStyle = glow;
  bctx.fillRect(512, 41, 666, 621);
  bctx.fillStyle = '#ffe9c0';
  bctx.beginPath();
  bctx.arc(850, 130, 9, 0, Math.PI * 2);
  bctx.fill();
  bctx.strokeStyle = '#c9a25e';
  bctx.lineWidth = 2;
  bctx.stroke();
  // Light shaft falling toward the landing.
  bctx.fillStyle = 'rgba(255, 217, 143, 0.12)';
  bctx.beginPath();
  bctx.moveTo(850, 138);
  bctx.lineTo(1178, 520);
  bctx.lineTo(1178, 662);
  bctx.lineTo(740, 662);
  bctx.closePath();
  bctx.fill();
  // Handrail and balusters.
  bctx.strokeStyle = '#4a3822';
  bctx.lineWidth = 9;
  bctx.beginPath();
  bctx.moveTo(735, 470);
  bctx.lineTo(1160, 540);
  bctx.stroke();
  bctx.lineWidth = 4;
  bctx.strokeStyle = 'rgba(74, 56, 34, 0.8)';
  [800, 900, 1000, 1100].forEach((x) => {
    const ry = 470 + ((x - 735) / 425) * 70;
    bctx.beginPath();
    bctx.moveTo(x, ry);
    bctx.lineTo(x, 600);
    bctx.stroke();
  });
  // Landing and stair treads.
  bctx.fillStyle = '#a07c46';
  bctx.fillRect(512, 560, 666, 102);
  bctx.fillStyle = '#55402a';
  bctx.fillRect(512, 560, 666, 10);
  bctx.fillRect(512, 602, 666, 10);
  bctx.fillRect(512, 640, 666, 10);
  // Jamb reveals.
  bctx.fillStyle = 'rgba(40, 34, 20, 0.5)';
  bctx.fillRect(1170, 41, 8, 621);
  bctx.fillRect(512, 41, 666, 6);
  bctx.restore();
}

function drawDoor(theta) {
  const hingeX = 512;
  const fw = 666 * Math.cos(theta);
  if (fw < 4) return;
  // Face
  bctx.fillStyle = '#677077';
  bctx.fillRect(hingeX, 41, fw, 621);
  const shade = (Math.sin(theta) / Math.sin(DOOR_MAX)) * 0.45;
  if (shade > 0.005) {
    bctx.fillStyle = `rgba(15, 18, 22, ${shade.toFixed(3)})`;
    bctx.fillRect(hingeX, 41, fw, 621);
  }
  bctx.save();
  bctx.beginPath();
  bctx.rect(hingeX, 41, fw, 621);
  bctx.clip();
  // Brushed streaks
  STREAKS.forEach((s) => {
    const x = hingeX + s.d * Math.cos(theta);
    if (x < hingeX + fw) {
      bctx.strokeStyle = s.lite ? `rgba(255,255,255,${s.a})` : `rgba(0,0,0,${s.a})`;
      bctx.lineWidth = 1.5;
      bctx.beginPath();
      bctx.moveTo(x, 41);
      bctx.lineTo(x, 662);
      bctx.stroke();
    }
  });
  const px = (d) => hingeX + d * Math.cos(theta);
  // Wired-glass window
  const wx = px(240);
  const ww = Math.max(6, (392 - 240) * Math.cos(theta));
  bctx.fillStyle = '#a7b6ba';
  bctx.fillRect(wx, 96, ww, 190);
  bctx.strokeStyle = 'rgba(40, 50, 54, 0.35)';
  bctx.lineWidth = 1.5;
  for (let k = -12; k < 14; k++) {
    bctx.beginPath();
    bctx.moveTo(wx + ((k * 13) % Math.max(1, ww)), 96);
    bctx.lineTo(wx + ((k * 13) % Math.max(1, ww)) + 26, 286);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(wx + ((k * 13) % Math.max(1, ww)) + 26, 96);
    bctx.lineTo(wx + ((k * 13) % Math.max(1, ww)), 286);
    bctx.stroke();
  }
  bctx.strokeStyle = '#4e565c';
  bctx.lineWidth = 6;
  bctx.strokeRect(wx, 96, ww, 190);
  // Push bar
  const bx = px(190);
  const bw = Math.max(6, (470 - 190) * Math.cos(theta));
  const bar = bctx.createLinearGradient(0, 396, 0, 416);
  bar.addColorStop(0, '#dcdfe2');
  bar.addColorStop(1, '#9aa1a7');
  bctx.fillStyle = bar;
  bctx.fillRect(bx, 396, bw, 20);
  bctx.fillStyle = '#565d63';
  bctx.fillRect(bx + bw * 0.08, 392, 10, 28);
  bctx.fillRect(bx + bw * 0.85, 392, 10, 28);
  // Kick plate
  bctx.fillStyle = '#4b535a';
  bctx.fillRect(px(16), 548, Math.max(6, (650 - 16) * Math.cos(theta)), 100);
  bctx.fillStyle = 'rgba(255,255,255,0.12)';
  bctx.fillRect(px(16), 548, Math.max(6, (650 - 16) * Math.cos(theta)), 3);
  // Hinges on the hinge edge
  bctx.fillStyle = '#383e44';
  [130, 330, 530].forEach((y) => bctx.fillRect(hingeX + 1, y, 11, 36));
  // Flat number plate
  const pw = Math.max(6, 70 * Math.cos(theta));
  bctx.fillStyle = '#ddd3ba';
  bctx.fillRect(px(470), 330, pw, 38);
  if (pw > 34) {
    bctx.fillStyle = '#4a4436';
    bctx.font = '700 17px Inter, sans-serif';
    bctx.textAlign = 'center';
    bctx.fillText('4R', px(470) + pw / 2, 356);
  }
  bctx.restore();
  // Free edge: the door's thickness.
  const ew = 9 * Math.sin(theta) + 2;
  bctx.fillStyle = '#333a40';
  bctx.fillRect(hingeX + fw, 41, ew, 621);
  bctx.fillStyle = 'rgba(255,255,255,0.10)';
  bctx.fillRect(hingeX + fw, 41, Math.min(3, ew), 621);
  // Top and bottom edge lines.
  bctx.fillStyle = 'rgba(20, 24, 28, 0.4)';
  bctx.fillRect(hingeX, 41, fw, 3);
  bctx.fillRect(hingeX, 659, fw, 3);
}

function drawCloser(theta) {
  // Body on the frame head, arm reaching to a bracket on the door's top edge.
  bctx.fillStyle = '#3a4046';
  bctx.beginPath();
  bctx.roundRect(520, 14, 92, 30, 5);
  bctx.fill();
  bctx.fillStyle = '#4a5158';
  bctx.beginPath();
  bctx.arc(596, 29, 8, 0, Math.PI * 2);
  bctx.fill();
  const bx = 512 + 180 * Math.cos(theta);
  const ex = (604 + bx) / 2;
  const ey = 24 + 14 * Math.sin(theta);
  bctx.strokeStyle = '#2e3438';
  bctx.lineWidth = 6;
  bctx.beginPath();
  bctx.moveTo(604, 34);
  bctx.lineTo(ex, ey);
  bctx.lineTo(bx, 46);
  bctx.stroke();
  bctx.fillStyle = '#454c52';
  [604, ex, bx].forEach((x, k) => {
    bctx.beginPath();
    bctx.arc(x, k === 1 ? ey : k === 0 ? 34 : 46, 4.5, 0, Math.PI * 2);
    bctx.fill();
  });
  bctx.fillStyle = '#2e3438';
  bctx.fillRect(bx - 9, 40, 18, 8);
}

function drawBg(theta) {
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wall = bctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#948b7a');
  wall.addColorStop(1, '#847a68');
  bctx.fillStyle = wall;
  bctx.fillRect(0, 0, W, H);
  const floorY = 634 * S + OY;
  bctx.fillStyle = '#57503c';
  bctx.fillRect(0, floorY, W, H - floorY);

  bctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);

  // Wainscot with beads.
  bctx.fillStyle = '#46543f';
  bctx.fillRect(0, 470, 1280, 164);
  bctx.fillStyle = '#39462f';
  bctx.fillRect(0, 462, 1280, 8);
  bctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  bctx.fillRect(0, 462, 1280, 2);
  bctx.strokeStyle = 'rgba(20, 28, 18, 0.25)';
  bctx.lineWidth = 2;
  for (let i = 0; i < 11; i++) {
    bctx.beginPath();
    bctx.moveTo(48 + i * 118, 478);
    bctx.lineTo(48 + i * 118, 634);
    bctx.stroke();
  }
  // Skirting shadow and floor flecks.
  bctx.fillStyle = 'rgba(20, 18, 10, 0.4)';
  bctx.fillRect(0, 634, 1280, 8);
  for (let i = 0; i < 130; i++) {
    const x = (i * 197) % 1280;
    const y = 644 + ((i * 131) % 72);
    bctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    bctx.beginPath();
    bctx.arc(x, y, 1 + (i % 3), 0, Math.PI * 2);
    bctx.fill();
  }

  // Door frame.
  bctx.fillStyle = '#6e675c';
  bctx.fillRect(504, 33, 682, 8);
  bctx.fillRect(504, 662, 682, 8);
  bctx.fillRect(504, 33, 8, 637);
  bctx.fillRect(1178, 33, 8, 637);

  if (theta > 0.001) drawStairwell();
  drawDoor(theta);
  drawCloser(theta);

  // Warm spill on the vestibule floor once the door is open.
  if (theta > 0.02) {
    const k = theta / DOOR_MAX;
    const spill = bctx.createLinearGradient(0, 662, 0, 720);
    spill.addColorStop(0, `rgba(255, 207, 143, ${(0.3 * k).toFixed(3)})`);
    spill.addColorStop(1, 'rgba(255, 207, 143, 0)');
    bctx.fillStyle = spill;
    bctx.beginPath();
    bctx.moveTo(718, 662);
    bctx.lineTo(1178, 662);
    bctx.lineTo(1260, 720);
    bctx.lineTo(660, 720);
    bctx.closePath();
    bctx.fill();
  }
}

// --- Foreground: the hand and the crackle rings -----------------------------------------------
function drawHand(tau, arrive) {
  const ctx = fctx;
  let offX = palmDir.x * 260 * (1 - arrive);
  let offY = palmDir.y * 260 * (1 - arrive);
  if (tau >= 0) {
    const dip = ss(tau / 0.12) * 5;
    offX += 0.42 * dip;
    offY += -0.91 * dip;
    if (tau > WITHDRAW0) {
      const wu = ss((tau - WITHDRAW0) / WITHDRAW_D);
      offX += palmDir.x * 280 * wu;
      offY += palmDir.y * 280 * wu;
    }
  }
  ctx.save();
  ctx.translate(TIP.x + offX, TIP.y + offY);
  ctx.rotate(Math.atan2(palmDir.y, palmDir.x));

  // Index finger.
  ctx.fillStyle = '#d9a37e';
  ctx.beginPath();
  ctx.roundRect(0, -11, 84, 22, 11);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 70, 40, 0.22)';
  ctx.beginPath();
  ctx.roundRect(8, 2, 72, 8, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 80, 45, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(30, -8);
  ctx.lineTo(30, -2);
  ctx.moveTo(35, -8);
  ctx.lineTo(35, -2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(240, 205, 175, 0.85)';
  ctx.beginPath();
  ctx.ellipse(10, -3, 5.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Palm.
  ctx.fillStyle = '#d9a37e';
  ctx.beginPath();
  ctx.roundRect(78, -26, 66, 56, 26);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 70, 40, 0.16)';
  ctx.beginPath();
  ctx.roundRect(84, 8, 54, 18, 9);
  ctx.fill();

  // Curled fingers.
  const curls = [
    [84, 24, -0.12],
    [88, 38, 0],
    [86, 51, 0.1],
  ];
  curls.forEach(([x, y, r]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.fillStyle = '#cf9873';
    ctx.beginPath();
    ctx.roundRect(0, 0, 46, 13, 6.5);
    ctx.fill();
    ctx.restore();
  });

  // Thumb along the near side.
  ctx.save();
  ctx.translate(96, 2);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#dca883';
  ctx.beginPath();
  ctx.roundRect(0, -8, 52, 17, 8.5);
  ctx.fill();
  ctx.restore();

  // Coat cuff.
  ctx.fillStyle = '#33303c';
  ctx.beginPath();
  ctx.roundRect(140, -30, 46, 64, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(140, -30, 6, 64);
  ctx.fillStyle = '#555064';
  ctx.beginPath();
  ctx.arc(152, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrackle(tau, env) {
  const ctx = fctx;
  for (let k = 0; k < 4; k++) {
    const phase = (tau * 1.6 + k * 0.27) % 1;
    const r = 30 + phase * 130;
    const alpha = env * (1 - phase) * (0.72 + 0.28 * Math.sin(tau * 43 + k * 2.1));
    if (alpha <= 0.02) continue;
    ctx.beginPath();
    for (let s = 0; s <= 22; s++) {
      const ang = (s / 22) * Math.PI * 2;
      const rr = r + 5 * Math.sin(6 * ang + tau * 29 + k * 7);
      const x = GRILLE.x + Math.cos(ang) * rr;
      const y = GRILLE.y + Math.sin(ang) * rr;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = `rgba(255, 232, 190, ${(alpha * 0.28).toFixed(3)})`;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 238, 202, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Grille pulse.
  ctx.fillStyle = `rgba(255, 226, 170, ${(env * (0.5 + 0.4 * Math.sin(tau * 53))).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(GRILLE.x, GRILLE.y, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawFg(tau, arrive) {
  fctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);
  fctx.clearRect(-OX / S, -OY / S, W / S + 2, H / S + 2);
  const env =
    tau < 0
      ? 0
      : ss((tau - BUZZ_IN) / 0.12) * (1 - ss((tau - BUZZ_OUT0) / BUZZ_OUT_D));
  if (env > 0.02) drawCrackle(tau, env);
  drawHand(tau, arrive);
}

layout();

function frame(now) {
  const tau = clickAt < 0 ? -1 : (now - clickAt) / 1000;
  const reach = t0 < 0 ? 0 : ss(((now - t0) / 1000 - HAND_IN_DELAY) / HAND_IN_DUR);
  if (clickAt >= 0 && tau > 0.35) btn4.classList.remove('down');
  updateStatus(tau);
  led4.classList.toggle('on', clickAt >= 0 && tau >= 0.05);
  const theta = clickAt < 0 ? 0 : DOOR_MAX * ss((tau - LATCH_AT) / DOOR_D);
  drawBg(theta);
  drawFg(tau, reach);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
