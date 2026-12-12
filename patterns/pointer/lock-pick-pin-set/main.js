/**
 * Lock-pick pin set, drawn as an x-ray cutaway on one canvas. The pick rides the cursor
 * inside the keyway while a service sequence sets the five key pins in order at the shear
 * line — each seat flashes a brass glint, lights a LED and torques the plug a little more.
 * At five the pick withdraws, the plug turns, the shackle pops, and after a hold the lock
 * re-pins itself and runs again. Raking the cursor across the plug too fast drops the
 * last-set pin back.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PIN_BASE = [0.2, 0.42, 0.64, 0.86, 1.08]; // entry seconds when each pin seats
const TURN = [1.25, 1.6]; // plug rotation window
const POP = [1.12, 1.32]; // shackle pop window
const OPEN_TO = 3.2; // hold open until
const RESET_TO = 3.7; // re-pin done by
const CYCLE = 4.4; // total loop
const LIFT = 30; // px a key pin rises to meet the shear line (design units)
const PER_PIN_DEG = 2.2; // plug torque per seated pin
const PER_PIN_SHIFT = 7; // px the plug creeps sideways per seated pin
const RAKE_SPEED = 1100; // px/s of cursor speed that drops the last pin
// The pin-line band, as fractions of the viewport (the plug's pin row)
const pinLineTopF = 0.54 + 30 / 720; // top of the pin row
const pinLineBotF = 0.54 + 95 / 720; // below the pin row
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.getElementById('bench');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const stateEl = document.querySelector('[data-state]');
const warnEl = document.querySelector('[data-warn]');
const leds = [...document.querySelectorAll('.led')];

const rad = (d) => (d * Math.PI) / 180;
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));

let W = 0;
let H = 0;
let u = 1;

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = Math.min(W / 1280, H / 720);
}

let cycleStart = null; // the sequence starts when the pointer first enters
let setTimes = [...PIN_BASE];
let glintAt = [-9, -9, -9, -9, -9];
let lastCount = -1;
let warnedAt = -9;
let dirMemory = []; // recent horizontal directions, so only a true back-and-forth rake drops a pin
let pick = { x: 0, y: 0, tx: 0, ty: 0, has: false };
let lastMoveT = 0;
let lastMoveX = 0;
let lastMoveY = 0;

stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  const t = performance.now() / 1000;
  if (cycleStart === null) cycleStart = t;
  const dt = Math.max(0.008, t - lastMoveT);
  const v = Math.hypot(x - lastMoveX, y - lastMoveY) / dt;
  if (Math.abs(x - lastMoveX) > 2) {
    dirMemory.push(Math.sign(x - lastMoveX));
    if (dirMemory.length > 4) dirMemory.shift();
  }
  lastMoveT = t;
  lastMoveX = x;
  lastMoveY = y;
  pick.tx = x;
  pick.ty = y;
  if (!pick.has) {
    pick.x = x;
    pick.y = y;
    pick.has = true;
  }
  // Raking back and forth across the pin line drops the last-set pin; a one-way sweep is safe.
  const raking = dirMemory.slice(-3);
  const jiggled = raking.includes(1) && raking.includes(-1);
  if (v > RAKE_SPEED && jiggled && y > H * pinLineTopF && y < H * pinLineBotF) {
    const tc = cycleStart === null ? -1 : t - cycleStart;
    const c = setTimes.filter((s) => s <= tc).length;
    if (c >= 1 && c < 5 && tc - setTimes[c - 1] < 0.6) {
      setTimes[c - 1] = tc + 0.6;
      glintAt[c - 1] = -9;
      warnedAt = t;
    }
  }
});

function frame(nowMs) {
  const t = nowMs / 1000;
  let tc = -1;
  if (cycleStart !== null) {
    tc = t - cycleStart;
    if (tc >= CYCLE) {
      cycleStart += CYCLE;
      tc -= CYCLE;
      setTimes = [...PIN_BASE];
    }
  }
  const cx = W * 0.5 + 165; // lock sits right of the copy card
  const cy = H * 0.54;
  const plugTop = cy + 30 * u;
  const plugH = 130 * u;
  const plugBot = plugTop + plugH;
  const plugCy = plugTop + plugH / 2;
  const turnQ = seg(tc, TURN[0], TURN[1]);
  const popQ = seg(tc, POP[0], POP[1]);
  const setCount = setTimes.filter((s) => s <= tc).length;
  const rotDeg = setCount * PER_PIN_DEG;
  const shift = setCount * PER_PIN_SHIFT * u + turnQ * 6 * u;

  // Readouts
  if (setCount !== lastCount) {
    countEl.textContent = String(setCount);
    leds.forEach((led, i) => led.classList.toggle('on', i < setCount));
    lastCount = setCount;
  }
  let stateText = 'the pick follows your cursor';
  if (tc >= 0) {
    if (setCount > 0 && setCount < 5) stateText = `raking \u2014 pin ${setCount + 1} of 5`;
    else if (setCount === 5 && tc < POP[0]) stateText = 'plug turning';
    else if (setCount === 5 && tc < OPEN_TO) stateText = 'shackle released';
    else if (tc >= RESET_TO) stateText = 're-pinning';
  }
  if (stateEl.textContent !== stateText) stateEl.textContent = stateText;
  warnEl.classList.toggle('on', t - warnedAt < 0.9);

  // Pick follows the cursor with a soft lag; it withdraws as the plug turns
  const bandTop = plugBot - 44 * u;
  const bandBot = plugBot + 10 * u;
  const tx = Math.max(cx - 190 * u, Math.min(cx + 190 * u, pick.tx || cx + 60 * u));
  const ty = Math.max(bandTop, Math.min(bandBot, pick.ty || plugBot - 16 * u));
  pick.x += (tx - pick.x) * 0.16;
  pick.y += (ty - pick.y) * 0.16;

  // ---- draw ----
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0e141d';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(140, 180, 220, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < W; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 0; y < H; y += 64) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Shell
  const sx = cx - 290 * u;
  const sy = cy - 160 * u;
  ctx.beginPath();
  ctx.roundRect(sx, sy, 580 * u, 320 * u, 26 * u);
  let g = ctx.createLinearGradient(sx, sy, sx, sy + 320 * u);
  g.addColorStop(0, '#1c2532');
  g.addColorStop(1, '#111a26');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#33414f';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();
  // Cavity above the plug
  ctx.fillStyle = '#0b111a';
  ctx.beginPath();
  ctx.roundRect(sx + 22 * u, sy + 26 * u, 536 * u, 128 * u, 14 * u);
  ctx.fill();
  // Corner screws
  for (const [ox, oy] of [[32, 32], [548, 32], [32, 288], [548, 288]]) {
    const mx = sx + ox * u;
    const my = sy + oy * u;
    ctx.fillStyle = '#28323e';
    ctx.beginPath();
    ctx.arc(mx, my, 10 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#465462';
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - 6 * u, my);
    ctx.lineTo(mx + 6 * u, my);
    ctx.stroke();
  }

  // Driver pins and springs live in the shell, so they never rotate
  for (let i = 0; i < 5; i++) {
    const colX = cx - 168 * u + i * 84 * u;
    const liftQ = seg(tc, setTimes[i], setTimes[i] + 0.12);
    const lift = liftQ * LIFT * u;
    const seatAge = tc - setTimes[i];
    // Full-column flash on the seat
    if (seatAge >= 0 && seatAge < 0.35) {
      ctx.fillStyle = `rgba(255, 220, 140, ${(0.32 * (1 - seatAge / 0.35)).toFixed(3)})`;
      ctx.fillRect(colX - 27 * u, sy + 30 * u, 54 * u, plugBot - sy - 30 * u);
    }
    const driverBottom = plugTop + 32 * u - lift;
    const driverTop = driverBottom - 60 * u;
    // Spring
    const springTop = sy + 34 * u;
    ctx.strokeStyle = '#5a6a7a';
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    let zy = springTop;
    let side = 1;
    ctx.moveTo(colX, zy);
    while (zy < driverTop - 6 * u) {
      zy = Math.min(driverTop - 6 * u, zy + 7 * u);
      ctx.lineTo(colX + side * 9 * u, zy);
      side *= -1;
    }
    ctx.stroke();
    // Driver pin
    ctx.fillStyle = '#8b95a6';
    ctx.beginPath();
    ctx.roundRect(colX - 23 * u, driverTop, 46 * u, 60 * u, 4 * u);
    ctx.fill();
    ctx.strokeStyle = '#a9b4c2';
    ctx.lineWidth = 1 * u;
    ctx.stroke();
  }

  // Plug bore, then the plug — key pins, shear line and keyway all ride with its lean
  ctx.fillStyle = '#0d141d';
  ctx.beginPath();
  ctx.roundRect(cx - 205 * u, plugTop - 14 * u, 410 * u, plugH + 28 * u, 18 * u);
  ctx.fill();
  ctx.save();
  ctx.translate(cx + shift, plugCy);
  ctx.rotate(rad(rotDeg));
  ctx.translate(-cx, -plugCy);
  ctx.beginPath();
  ctx.roundRect(cx - 190 * u, plugTop, 380 * u, plugH, 10 * u);
  g = ctx.createLinearGradient(0, plugTop, 0, plugBot);
  g.addColorStop(0, '#31414f');
  g.addColorStop(1, '#242f3a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#48586a';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  // Shear line, brighter as pins seat
  ctx.strokeStyle = `rgba(140, 230, 170, ${(0.3 + (setCount / 5) * 0.6).toFixed(2)})`;
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(cx - 190 * u, plugTop);
  ctx.lineTo(cx + 190 * u, plugTop);
  ctx.stroke();
  // Key pins with seat marks
  for (let i = 0; i < 5; i++) {
    const colX = cx - 168 * u + i * 84 * u;
    const liftQ = seg(tc, setTimes[i], setTimes[i] + 0.12);
    const lift = liftQ * LIFT * u;
    const keyTop = plugTop + 30 * u - lift;
    ctx.fillStyle = '#d9a75f';
    ctx.beginPath();
    ctx.roundRect(colX - 23 * u, keyTop, 46 * u, 110 * u, 4 * u);
    ctx.fill();
    ctx.strokeStyle = '#f0cd8e';
    ctx.lineWidth = 1 * u;
    ctx.stroke();
    if (liftQ >= 1) {
      // Brass seat tick at the shear line
      ctx.fillStyle = 'rgba(255, 236, 180, 0.95)';
      ctx.fillRect(colX - 22 * u, plugTop - 3 * u, 44 * u, 6 * u);
    }
    // Glint burst on the seat
    if (glintAt[i] > -5) {
      const age = tc - glintAt[i];
      if (age >= 0 && age < 0.4) {
        const a = 1 - age / 0.4;
        ctx.fillStyle = `rgba(255, 236, 180, ${(a * 0.95).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(colX, plugTop, (6 + age * 110) * u * a + 4 * u, 0, Math.PI * 2);
        ctx.fill();
      } else if (age >= 0.4) {
        glintAt[i] = -9;
      }
    }
    if (tc - setTimes[i] >= 0 && tc - setTimes[i] < 0.05 && glintAt[i] !== setTimes[i]) glintAt[i] = setTimes[i];
  }
  // Keyway slides along the plug as it turns
  ctx.fillStyle = '#080d13';
  ctx.beginPath();
  ctx.roundRect(cx - 34 * u + turnQ * 30 * u, plugBot - 24 * u, 68 * u, 18 * u * (1 - turnQ * 0.3), 5 * u);
  ctx.fill();
  // End cap with turning spokes
  const capX = cx + 190 * u;
  ctx.fillStyle = '#1b2530';
  ctx.beginPath();
  ctx.arc(capX, plugCy, 52 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a5a6a';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.save();
  ctx.translate(capX, plugCy);
  ctx.rotate(rad(rotDeg + turnQ * 70));
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(rad(i * 120)) * 38 * u, Math.sin(rad(i * 120)) * 38 * u);
    ctx.strokeStyle = '#7d92a6';
    ctx.lineWidth = 4 * u;
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  // Shackle
  const shY = -popQ * 30 * u;
  ctx.save();
  ctx.translate(cx, cy - 160 * u);
  ctx.rotate(-rad(popQ * 10));
  ctx.strokeStyle = '#9aa7b5';
  ctx.lineWidth = 24 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 155 * u, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#5f6d7c';
  ctx.lineWidth = 8 * u;
  ctx.beginPath();
  ctx.arc(0, 0, 155 * u, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (popQ > 0 && tc < OPEN_TO + 0.4) {
    const age = tc - POP[0];
    ctx.strokeStyle = `rgba(180, 240, 200, ${Math.max(0, 0.7 - age).toFixed(3)})`;
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.arc(cx, cy - 160 * u - shY, (175 + age * 120) * u, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tension wrench
  const wa = rad(115 + setCount * 10 + turnQ * 30);
  const wx = cx - 190 * u;
  const wy = plugBot;
  ctx.strokeStyle = '#c9ced6';
  ctx.lineWidth = 7 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(wx, wy);
  ctx.lineTo(wx + Math.cos(wa) * 150 * u, wy + Math.sin(wa) * 150 * u);
  ctx.stroke();
  ctx.strokeStyle = '#d9743a';
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.moveTo(wx + Math.cos(wa) * 150 * u, wy + Math.sin(wa) * 150 * u);
  ctx.lineTo(wx + Math.cos(wa) * 185 * u, wy + Math.sin(wa) * 185 * u);
  ctx.stroke();

  // Pick — slides out to the right as the plug turns
  const pickOut = turnQ;
  if (pickOut < 1) {
    const hx = W * 0.5 + 340 * u + pickOut * 300 * u; // anchored clear of the readout
    const hy = cy + 175 * u; // keeps the grip clear above the readout
    ctx.strokeStyle = '#d7dee6';
    ctx.lineWidth = 8 * u;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(pick.x + 90 * u + pickOut * 260 * u, pick.y + 44 * u, pick.x + pickOut * 260 * u, pick.y);
    ctx.stroke();
    ctx.strokeStyle = '#d9743a';
    ctx.lineWidth = 12 * u;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + 60 * u, hy + 26 * u);
    ctx.stroke();
    ctx.fillStyle = '#eef3f8';
    ctx.beginPath();
    ctx.arc(pick.x + pickOut * 260 * u, pick.y, 4 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  requestAnimationFrame(frame);
}

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(frame);
