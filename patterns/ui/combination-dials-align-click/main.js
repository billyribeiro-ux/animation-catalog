/**
 * Combination lock. Click the lock: four anodised wheels roll from a scramble to the code,
 * one after another, each landing on its detent with a tick; when the last wheel seats, the
 * indicator goes green, the tick lights and the shackle springs open. Pure canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CODE = [3, 6, 1, 8]; // the combination the wheels roll to
const START = [7, 2, 9, 4]; // scrambled digits shown before the click
const FIRST = 0.08; // seconds before the first wheel rolls
const ROLL_STEP = 0.3; // seconds between one wheel starting and the next
const ROLL_DUR = 0.3; // seconds one wheel takes to roll
const POP_T = [1.34, 1.62]; // seconds: shackle springs open
const DIGIT_STEP = 128; // px between digits on a wheel strip
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tumblersEl = document.querySelector('[data-tumblers]');
const stateEl = document.querySelector('[data-state]');
const hit = document.querySelector('.lock-hit');

const W = 1280;
const H = 720;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let fit = 1;
let ox = 0;
let oy = 0;

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  fit = Math.max(w / W, h / H);
  ox = (w - W * fit) / 2;
  oy = (h - H * fit) / 2;
}
new ResizeObserver(layout).observe(hero);
layout();

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const outCubic = (x) => 1 - (1 - x) ** 3;
const outBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};

const BODY = { x: 130, y: 240, w: 440, h: 350 };
const WIN = { x: 168, y: 330, w: 364, h: 170 };
const WHEEL_X = [176, 264, 352, 440];
const WHEEL_W = 80;
const CY = WIN.y + WIN.h / 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

let t0 = null;
hit.addEventListener('click', () => {
  t0 = performance.now();
});

function wheelValue(i, t) {
  const startAt = FIRST + i * ROLL_STEP;
  if (t < 0) {
    const p = outCubic(clamp01((t + 0.72) / 0.6));
    const back = (START[i] - CODE[i] - 10) % 10;
    return CODE[i] + back * p;
  }
  if (t < startAt) return START[i];
  const p = clamp01((t - startAt) / ROLL_DUR);
  const delta = (CODE[i] - START[i] + 10) % 10;
  return START[i] + delta * outBack(p);
}

function popAmount(t) {
  if (t < POP_T[0]) return t < 0 ? 1 - outCubic(clamp01((t + 0.72) / 0.26)) : 0;
  return outCubic(clamp01((t - POP_T[0]) / (POP_T[1] - POP_T[0])));
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), Math.max(0, Math.min(r, w / 2, h / 2)));
}

// --- the hand that rolls the wheels -----------------------------------------------------------
// A hand seen from the side below the lock. Its thumb presses the front of each wheel on the
// wheel's lower half, below the digits, rides the surface one detent, lifts a few pixels and
// hops to the next wheel, then withdraws clear below the lock as the tick goes green.
const HAND_IN = 0.09; // seconds for the thumb to arrive at the first wheel
const HAND_CONTACT = [
  [0.09, 0.42],
  [0.54, 0.74],
  [0.84, 1.12],
  [1.2, 1.42],
]; // seconds: thumb pressed on wheel 0..3
const HAND_HOPS = [
  [0.42, 0.54],
  [0.74, 0.84],
  [1.12, 1.2],
]; // seconds: lifted off, hopping to the next wheel
const HAND_OUT = [1.42, 1.68]; // seconds: the hand withdraws below the lock
const THUMB_PRESS_Y = 488; // tip resting on the wheel face, below the digits
const THUMB_RIDE_Y = 474; // tip after riding the surface up one detent
const THUMB_LIFT_Y = 506; // tip lifted off between wheels

function thumbState(t) {
  if (t === null || t < 0) return null;
  const outA = HAND_OUT[0];
  const outB = HAND_OUT[1];
  if (t >= outB) return null;
  const cx = (i) => WHEEL_X[i] + WHEEL_W / 2;
  let alpha = 1;
  let dx = 0;
  let dy = 0;
  if (t < HAND_IN) {
    const p = outCubic(clamp01(t / HAND_IN));
    dy = (1 - p) * 72;
    alpha = p;
  } else if (t > outA) {
    const p = clamp01((t - outA) / (outB - outA));
    dy = p * p * 96;
    dx = p * 30;
    alpha = 1 - clamp01((p - 0.3) / 0.7);
  }
  let tipX = cx(0);
  let tipY = THUMB_PRESS_Y;
  let placed = false;
  for (let i = 0; i < 4 && !placed; i++) {
    const [a, b] = HAND_CONTACT[i];
    if (t >= a && t <= b) {
      tipX = cx(i);
      const rollP = clamp01((t - FIRST - i * ROLL_STEP) / ROLL_DUR);
      tipY = THUMB_PRESS_Y - (THUMB_PRESS_Y - THUMB_RIDE_Y) * outCubic(rollP);
      placed = true;
    }
  }
  for (let i = 0; i < 3 && !placed; i++) {
    const [a, b] = HAND_HOPS[i];
    if (t > a && t < b) {
      const p = clamp01((t - a) / (b - a));
      tipX = cx(i) + (cx(i + 1) - cx(i)) * (p * p * (3 - 2 * p));
      tipY = THUMB_RIDE_Y + (THUMB_LIFT_Y - THUMB_RIDE_Y) * Math.sin(p * Math.PI);
      placed = true;
    }
  }
  if (!placed && t > HAND_CONTACT[3][1]) {
    tipX = cx(3);
    tipY = THUMB_RIDE_Y;
  }
  return { x: tipX + dx, y: tipY + dy, a: alpha };
}

function drawHand(t) {
  const s = thumbState(t);
  if (!s || s.a <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = s.a;
  const { x, y } = s;
  const skin = '#d8a086';
  const skinLight = '#eab99e';
  const edge = 'rgba(93, 56, 44, 0.4)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // forearm slipping in from below the lock
  ctx.strokeStyle = edge;
  ctx.lineWidth = 52;
  ctx.beginPath();
  ctx.moveTo(x - 22, 584);
  ctx.lineTo(x + 4, 654);
  ctx.stroke();
  ctx.strokeStyle = skin;
  ctx.lineWidth = 45;
  ctx.beginPath();
  ctx.moveTo(x - 22, 584);
  ctx.lineTo(x + 4, 654);
  ctx.stroke();
  // fist, seen from the side
  ctx.save();
  ctx.translate(x - 30, 540);
  ctx.rotate(-0.1);
  rr(-38, -31, 76, 62, 24);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(93, 56, 44, 0.28)';
  for (const kx of [-16, -1, 14]) {
    ctx.beginPath();
    ctx.moveTo(kx, -13);
    ctx.quadraticCurveTo(kx + 5, -3, kx, 7);
    ctx.stroke();
  }
  ctx.restore();
  // thumb against the wheel's lower half
  ctx.strokeStyle = edge;
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 38);
  ctx.lineTo(x + 3, y + 4);
  ctx.stroke();
  ctx.strokeStyle = skin;
  ctx.lineWidth = 21;
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 38);
  ctx.lineTo(x + 3, y + 4);
  ctx.stroke();
  // nail
  ctx.strokeStyle = skinLight;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 20);
  ctx.lineTo(x + 5, y + 10);
  ctx.stroke();
  ctx.restore();
}

function draw(nowMs) {
  const idle = t0 === null;
  const t = idle ? 0 : (nowMs - t0) / 1000;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cw = canvas.width / DPR;
  const ch = canvas.height / DPR;
  ctx.fillStyle = '#e9ebee';
  ctx.fillRect(0, 0, cw, ch);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(fit, fit);

  const light = ctx.createRadialGradient(390, 280, 60, 390, 280, 640);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
  light.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(-80, -80, W + 160, H + 160);

  // table surface and shadow
  ctx.fillStyle = '#dde0e5';
  ctx.fillRect(0, 556, W, H - 556);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillRect(0, 556, W, 2);
  ctx.fillStyle = 'rgba(30, 34, 40, 0.22)';
  ctx.beginPath();
  ctx.ellipse(350, 602, 250, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // shackle (drawn behind the body, springs open at the end)
  const pop = popAmount(t);
  ctx.save();
  ctx.translate(452, 250);
  ctx.rotate(0.13 * pop);
  ctx.translate(-452, -250);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(252, 246);
  ctx.lineTo(252, 150);
  ctx.quadraticCurveTo(352, 92, 452, 150);
  ctx.lineTo(452, 246);
  ctx.strokeStyle = '#7e848d';
  ctx.lineWidth = 26;
  ctx.stroke();
  const steel = ctx.createLinearGradient(240, 92, 240, 250);
  steel.addColorStop(0, '#d9dce1');
  steel.addColorStop(1, '#a6adb6');
  ctx.strokeStyle = steel;
  ctx.lineWidth = 20;
  ctx.stroke();
  ctx.restore();

  // body: brushed zinc
  rr(BODY.x, BODY.y, BODY.w, BODY.h, 28);
  const zinc = ctx.createLinearGradient(0, BODY.y, 0, BODY.y + BODY.h);
  zinc.addColorStop(0, '#d3d7dd');
  zinc.addColorStop(1, '#b6bbc4');
  ctx.fillStyle = zinc;
  ctx.fill();
  ctx.save();
  rr(BODY.x, BODY.y, BODY.w, BODY.h, 28);
  ctx.clip();
  for (let i = 0; i < 26; i++) {
    const y = BODY.y + 10 + ((i * 53) % (BODY.h - 20));
    ctx.fillStyle = i % 2 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)';
    ctx.fillRect(BODY.x, y, BODY.w, 1.5);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(BODY.x + 6, BODY.y + 2, BODY.w - 12, 2);
  ctx.restore();
  rr(BODY.x, BODY.y, BODY.w, BODY.h, 28);
  ctx.strokeStyle = 'rgba(90, 96, 105, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // corner screws
  ctx.fillStyle = '#9ba1ab';
  for (const [sx, sy] of [[146, 256], [554, 256], [146, 574], [554, 574]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 66, 74, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx - 2.5, sy - 2.5);
    ctx.lineTo(sx + 2.5, sy + 2.5);
    ctx.stroke();
  }

  // brand and indicator
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 12px "Inter Var"';
  ctx.fillStyle = '#6b7078';
  ctx.fillText('ATLAS · No. 4', 154, 272);

  const values = [0, 1, 2, 3].map((i) => wheelValue(i, t));
  // a wheel matches when its value sits on its code digit, compared around the dial
  const matched = values.map((v, i) => {
    const d = Math.abs(((v - CODE[i]) % 10 + 10) % 10);
    return Math.min(d, 10 - d) < 0.08;
  });
  const allMatched = matched.every(Boolean);
  const rolling = values.some((v, i) => Math.abs(v - START[i]) > 0.001 && !matched[i]);
  const ledColor = allMatched ? '#3fae6a' : rolling ? '#d99a2b' : '#973a2e';
  if (allMatched) {
    const halo = ctx.createRadialGradient(472, 286, 2, 472, 286, 16);
    halo.addColorStop(0, 'rgba(63, 174, 106, 0.55)');
    halo.addColorStop(1, 'rgba(63, 174, 106, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(472, 286, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(472, 286, 6, 0, Math.PI * 2);
  ctx.fillStyle = ledColor;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 66, 74, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = '600 12px "Inter Var"';
  ctx.fillStyle = '#565c66';
  ctx.fillText(allMatched ? 'OPEN' : rolling ? 'SETTING' : 'LOCKED', 486, 291);

  // wheel window
  rr(WIN.x, WIN.y, WIN.w, WIN.h, 10);
  ctx.fillStyle = '#212429';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // wheels
  for (let i = 0; i < 4; i++) {
    const v = values[i];
    const wx = WHEEL_X[i];
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx + 1, WIN.y + 2, WHEEL_W - 2, WIN.h - 4);
    ctx.clip();
    ctx.fillStyle = '#cfd4dc';
    ctx.fillRect(wx, WIN.y, WHEEL_W, WIN.h);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(wx, WIN.y, 5, WIN.h);
    ctx.fillRect(wx + WHEEL_W - 5, WIN.y, 5, WIN.h);
    const landAt = FIRST + i * ROLL_STEP + ROLL_DUR;
    let jig = 0;
    if (!idle && t > landAt) jig = 2 * Math.exp(-(t - landAt) * 10) * Math.sin((t - landAt) * 50);
    ctx.translate(jig, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 96px ${MONO}`;
    const base = Math.floor(v);
    for (let d = base - 1; d <= base + 2; d++) {
      const rel = d - v;
      if (Math.abs(rel) > 1.35) continue;
      const digit = ((d % 10) + 10) % 10;
      const y = CY + rel * DIGIT_STEP;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillText(String(digit), wx + WHEEL_W / 2, y + 2);
      ctx.fillStyle = '#262b33';
      ctx.fillText(String(digit), wx + WHEEL_W / 2, y);
    }
    const sheen = ctx.createLinearGradient(0, WIN.y, 0, WIN.y + WIN.h);
    sheen.addColorStop(0, 'rgba(0, 0, 0, 0.4)');
    sheen.addColorStop(0.3, 'rgba(0, 0, 0, 0)');
    sheen.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
    ctx.fillStyle = sheen;
    ctx.fillRect(wx, WIN.y, WHEEL_W, WIN.h);
    ctx.restore();
    // index hairline and pointer
    ctx.fillStyle = 'rgba(179, 73, 47, 0.35)';
    ctx.fillRect(wx + 6, CY - 1, WHEEL_W - 12, 2);
    ctx.fillStyle = '#b3492f';
    ctx.beginPath();
    ctx.moveTo(wx + WHEEL_W / 2 - 5, WIN.y + 4);
    ctx.lineTo(wx + WHEEL_W / 2 + 5, WIN.y + 4);
    ctx.lineTo(wx + WHEEL_W / 2, WIN.y + 12);
    ctx.closePath();
    ctx.fill();
    // detent tick under the window as the wheel lands
    if (!idle && t > landAt) {
      const a = Math.exp(-(t - landAt) * 8);
      ctx.fillStyle = `rgba(255, 214, 120, ${0.9 * a})`;
      ctx.fillRect(wx, WIN.y + WIN.h - 4, WHEEL_W, 3);
    }
  }

  // separators between wheels
  for (const sx of [256, 344, 432]) {
    rr(sx, WIN.y + 6, 8, WIN.h - 12, 2);
    ctx.fillStyle = '#9ba1ab';
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(sx, WIN.y + 6, 1.5, WIN.h - 12);
    ctx.fillRect(sx + 6.5, WIN.y + 6, 1.5, WIN.h - 12);
  }

  // unlock tick
  ctx.beginPath();
  ctx.arc(516, 538, 18, 0, Math.PI * 2);
  if (allMatched) {
    const halo = ctx.createRadialGradient(516, 538, 6, 516, 538, 34);
    halo.addColorStop(0, 'rgba(63, 174, 106, 0.5)');
    halo.addColorStop(1, 'rgba(63, 174, 106, 0)');
    ctx.fillStyle = halo;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(516, 538, 18, 0, Math.PI * 2);
  ctx.fillStyle = allMatched ? '#3fae6a' : 'rgba(233, 235, 238, 0.9)';
  ctx.fill();
  ctx.strokeStyle = allMatched ? '#2c8a53' : 'rgba(70, 76, 84, 0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = allMatched ? '#ffffff' : 'rgba(70, 76, 84, 0.55)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(507, 538);
  ctx.lineTo(513, 545);
  ctx.lineTo(526, 529);
  ctx.stroke();

  // empty shackle hole once the leg lifts
  if (pop > 0.05) {
    ctx.fillStyle = '#33373d';
    ctx.beginPath();
    ctx.ellipse(252, 246, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // the hand rolls the wheels
  drawHand(idle ? null : t);

  const vig = ctx.createRadialGradient(W / 2, H / 2, 320, W / 2, H / 2, 780);
  vig.addColorStop(0, 'rgba(40, 44, 52, 0)');
  vig.addColorStop(1, 'rgba(40, 44, 52, 0.12)');
  ctx.fillStyle = vig;
  ctx.fillRect(-80, -80, W + 160, H + 160);

  ctx.restore();

  // readouts follow the drawing
  const n = matched.filter(Boolean).length;
  const tumblers = `${n}/4`;
  let state;
  if (idle) state = 'Locked';
  else if (t < 0) state = 'Setting';
  else state = allMatched ? 'Open' : 'Setting';
  if (tumblersEl.textContent !== tumblers) tumblersEl.textContent = tumblers;
  if (stateEl.textContent !== state) stateEl.textContent = state;
}

Promise.all([document.fonts.load('600 12px "Inter Var"')]).then(() => {
  draw(performance.now());
  requestAnimationFrame(function frame(now) {
    draw(now);
    requestAnimationFrame(frame);
  });
});
