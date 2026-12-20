/**
 * Sump cistern pump cycle. Every value on the page is a pure function of the page clock:
 * rain, water level, float position, switch hysteresis, pump state and the cycle counter
 * are all derived from the same level, so the loop warm-starts, repeats seamlessly and
 * never disagrees with its own readouts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8.4;          // seconds for one fill -> pump -> drain cycle
const START_LEVEL = 0.10;  // leftover water when the cycle begins
const RAIN_AT = 0.35;      // second the rain starts
const FILL_RATE = 0.30;    // pit levels per second while rain fills
const TIP_LEVEL = 0.80;    // level where the float tips the switch (pump starts)
const REST_LEVEL = 0.14;   // level where the float falls quiet (pump stops)
const DRAIN_SLOW = 0.16;   // levels per second just after the pump kicks in
const DRAIN_FAST = 0.36;   // levels per second once the pump is in its stride
const DRAIN_KNEE = 0.6;    // seconds the gentle start lasts
const SEEP_RATE = 0.03;    // levels per second the puddle seeps away at rest
const CYCLE_BASE = 11;     // cycles already logged before this session
// ---------------------------------------------------------------------------------------------

const TIP_TIME = RAIN_AT + (TIP_LEVEL - START_LEVEL) / FILL_RATE;
const PUMP_OFF_TIME =
  TIP_TIME + DRAIN_KNEE + (TIP_LEVEL - REST_LEVEL - DRAIN_SLOW * DRAIN_KNEE) / DRAIN_FAST;
const RAIN_UNTIL = PUMP_OFF_TIME + 0.35;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function levelAt(c) {
  if (c < RAIN_AT) return START_LEVEL;
  if (c < TIP_TIME) return START_LEVEL + (c - RAIN_AT) * FILL_RATE;
  const d = c - TIP_TIME;
  if (d <= DRAIN_KNEE) return TIP_LEVEL - DRAIN_SLOW * d;
  const l = TIP_LEVEL - DRAIN_SLOW * DRAIN_KNEE - DRAIN_FAST * (d - DRAIN_KNEE);
  if (l > REST_LEVEL) return l;
  return Math.max(START_LEVEL, REST_LEVEL - (c - PUMP_OFF_TIME) * SEEP_RATE);
}

const scene = document.querySelector('[data-scene]');
const ctx = scene.getContext('2d');
const levelEl = document.querySelector('[data-level]');
const fillEl = document.querySelector('[data-fill]');
const pumpChip = document.querySelector('[data-pump]');
const pumpState = pumpChip.querySelector('b');
const cycleEl = document.querySelector('[data-cycle]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function layout() {
  const box = scene.getBoundingClientRect();
  W = Math.max(320, Math.round(box.width));
  H = Math.max(240, Math.round(box.height));
  scene.width = Math.round(W * DPR);
  scene.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(layout).observe(scene);
layout();

let t0 = null;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

function render(nowMs) {
  const c = t0 ? clamp((nowMs - t0) / 1000, 0, LOOP) : 0;
  const level = levelAt(c);
  const pump = c >= TIP_TIME && c < PUMP_OFF_TIME;
  const rain = c >= RAIN_AT && c <= RAIN_UNTIL;
  const cycles = CYCLE_BASE + (c >= TIP_TIME ? 1 : 0);

  // readouts, all from the one level value
  const pct = String(Math.round(level * 100));
  if (levelEl.textContent !== pct) levelEl.textContent = pct;
  fillEl.style.transform = `scaleX(${level.toFixed(3)})`;
  const stateWord = pump ? 'Pumping' : 'Standby';
  if (pumpState.textContent !== stateWord) pumpState.textContent = stateWord;
  pumpChip.classList.toggle('on', pump);
  const cycleWord = String(cycles);
  if (cycleEl.textContent !== cycleWord) cycleEl.textContent = cycleWord;

  // geometry
  const u = clamp(Math.min(W / 1280, H / 720), 0.55, 1.35);
  const compact = W < 700 || H < 420;
  const cx = compact ? W * 0.5 : W * 0.66;
  const pitW = Math.min(compact ? W * 0.68 : W * 0.3, 440 * u);
  const pitH = Math.min(compact ? H * 0.4 : H * 0.55, 440 * u);
  const rimY = compact ? H * 0.5 : H * 0.32;
  const floorY = rimY + pitH;
  const pitL = cx - pitW / 2;
  const pitR = cx + pitW / 2;
  const wall = 12 * u;
  const inL = pitL + wall;
  const inR = pitR - wall;
  const inT = rimY + 14;
  const inB = floorY;
  const surfaceY = inB - 10 - level * (inB - inT - 24);
  const rodX = inL + 26 * u;
  const drainX = Math.max(W - 96 * u, pitR + 60 * u);

  const shAmp = pump
    ? 2.1 * clamp((c - TIP_TIME) / 0.12, 0, 1) * clamp((PUMP_OFF_TIME - c) / 0.18, 0, 1)
    : 0;
  const shX = Math.sin(c * 55) * shAmp;
  const shY = Math.sin(c * 47 + 1.3) * shAmp * 0.5;

  ctx.fillStyle = '#e8e6df';
  ctx.fillRect(0, 0, W, H);

  // soil around the pit
  ctx.fillStyle = '#d8d3c5';
  ctx.fillRect(0, inT, W, H - inT);
  ctx.strokeStyle = 'rgba(140, 132, 110, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -((H - inT) % 16); x < W; x += 16) {
    ctx.moveTo(x, inT);
    ctx.lineTo(x + (H - inT), H);
  }
  ctx.stroke();

  // floor slab, split around the pit opening
  ctx.fillStyle = '#c9c2af';
  ctx.fillRect(0, rimY, pitL, 14);
  ctx.fillRect(pitR, rimY, W - pitR, 14);
  ctx.fillStyle = 'rgba(90, 84, 66, 0.5)';
  ctx.fillRect(0, rimY, pitL, 2);
  ctx.fillRect(pitR, rimY, W - pitR, 2);
  ctx.strokeStyle = 'rgba(90, 84, 66, 0.25)';
  ctx.beginPath();
  for (let x = 60; x < W; x += 130) {
    if (x > pitL - 20 && x < pitR + 20) continue;
    ctx.moveTo(x, rimY + 4);
    ctx.lineTo(x, rimY + 12);
  }
  ctx.stroke();

  // floor drain cut into the slab
  ctx.fillStyle = '#2c332f';
  ctx.fillRect(drainX - 24 * u, rimY + 2, 48 * u, 11);
  ctx.strokeStyle = '#8d968f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const gx = drainX - 18 * u + i * 12 * u;
    ctx.moveTo(gx, rimY + 4);
    ctx.lineTo(gx, rimY + 11);
  }
  ctx.stroke();

  // downspout above the pit
  const spoutX = cx - pitW * 0.16;
  ctx.fillStyle = '#98a09b';
  ctx.fillRect(spoutX - 7 * u, 0, 14 * u, Math.max(4, rimY - 118 * u));
  ctx.fillRect(spoutX - 9 * u, rimY - 118 * u, 18 * u, 12 * u);
  ctx.fillStyle = 'rgba(60, 66, 62, 0.5)';
  ctx.fillRect(spoutX - 9 * u, rimY - 107 * u, 18 * u, 1.5);

  // the shaking cistern assembly
  ctx.save();
  ctx.translate(shX, shY);

  // pit interior and walls
  ctx.fillStyle = '#262f35';
  ctx.fillRect(inL, inT, inR - inL, inB - inT);
  ctx.fillStyle = '#b6ae9c';
  ctx.fillRect(pitL, rimY, wall, floorY - rimY);
  ctx.fillRect(inR, rimY, wall, floorY - rimY);
  ctx.strokeStyle = 'rgba(70, 64, 50, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = rimY + 20; y < floorY; y += 22) {
    ctx.moveTo(pitL + 2, y);
    ctx.lineTo(pitL + wall - 2, y - 6);
    ctx.moveTo(inR + 2, y);
    ctx.lineTo(pitR - 2, y - 6);
  }
  ctx.stroke();

  // water
  ctx.save();
  ctx.beginPath();
  ctx.rect(inL, inT, inR - inL, inB - inT);
  ctx.clip();
  const wgrad = ctx.createLinearGradient(0, surfaceY, 0, inB);
  wgrad.addColorStop(0, '#48799b');
  wgrad.addColorStop(1, '#2b4f6b');
  ctx.fillStyle = wgrad;
  ctx.fillRect(inL, surfaceY, inR - inL, inB - surfaceY);
  ctx.strokeStyle = 'rgba(170, 205, 228, 0.95)';
  ctx.lineWidth = 2.2 * u;
  ctx.beginPath();
  for (let x = inL; x <= inR; x += 7) {
    const y = surfaceY + Math.sin(x * 0.045 + c * 3.4) * (pump ? 2.8 : 1.3);
    if (x === inL) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  if (pump) {
    ctx.strokeStyle = 'rgba(200, 226, 242, 0.5)';
    ctx.lineWidth = 1.6 * u;
    for (let i = 0; i < 3; i++) {
      const a = (c * 5 + i * 2.1) % (Math.PI * 2);
      ctx.beginPath();
      ctx.arc(cx, floorY - 54 * u, (12 + i * 7) * u, a, a + 1.1);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(210, 233, 246, 0.75)';
    const span = Math.max(40, floorY - surfaceY + 60);
    for (let i = 0; i < 5; i++) {
      const bY = floorY - 14 - ((c * 52 + i * 37) % span);
      const bX = cx - 20 * u + ((i * 53) % 40) * u;
      if (bY > surfaceY + 8) {
        ctx.beginPath();
        ctx.arc(bX, bY, (1.6 + (i % 3)) * u, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // pump block
  const pW2 = 62 * u;
  const pH2 = 44 * u;
  const pX = cx + (pump ? Math.sin(c * 80) * 0.9 : 0);
  const pB = floorY - 4;
  ctx.fillStyle = '#1e262b';
  ctx.beginPath();
  ctx.roundRect(pX - pW2 / 2, pB - pH2, pW2, pH2, 5 * u);
  ctx.fill();
  ctx.fillStyle = '#2e3a41';
  ctx.fillRect(pX - pW2 / 2 + 6 * u, pB - pH2 + 8 * u, pW2 - 12 * u, 10 * u);
  ctx.strokeStyle = '#141a1e';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const gx = pX - pW2 / 2 + 10 * u + (i * (pW2 - 20 * u)) / 4;
    ctx.moveTo(gx, pB - pH2 + 8 * u);
    ctx.lineTo(gx, pB - pH2 + 18 * u);
  }
  ctx.stroke();
  ctx.strokeStyle = '#39444c';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.arc(pX, pB - pH2, 10 * u, Math.PI, Math.PI * 2);
  ctx.stroke();
  if (pump) {
    const ramp = clamp((c - TIP_TIME) / 0.12, 0, 1);
    ctx.strokeStyle = 'rgba(200, 226, 242, 0.65)';
    ctx.lineWidth = 1.6 * u;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = ramp * (0.9 - i * 0.22);
      ctx.beginPath();
      ctx.arc(pX, pB - pH2 - 2 * u - i * 7 * u, (16 + i * 8) * u, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // discharge pipe and the threads pouring into the drain
  const riserTop = rimY - 96 * u;
  ctx.strokeStyle = '#4a4f55';
  ctx.lineWidth = 9 * u;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pX + 16 * u, pB - pH2 + 4);
  ctx.lineTo(pX + 16 * u, riserTop);
  ctx.lineTo(drainX, riserTop);
  ctx.lineTo(drainX, rimY - 80 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(pX + 14 * u, pB - pH2 + 4);
  ctx.lineTo(pX + 14 * u, riserTop);
  ctx.lineTo(drainX - 2 * u, riserTop);
  ctx.lineTo(drainX - 2 * u, rimY - 80 * u);
  ctx.stroke();
  if (pump) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const tx = drainX - 7 * u + i * 7 * u;
      const sway = Math.sin(c * 9 + i * 2.2) * 2;
      ctx.strokeStyle = 'rgba(88, 138, 172, 0.95)';
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.moveTo(tx + sway * 0.4, rimY - 78 * u);
      ctx.lineTo(tx + sway, rimY - 3);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(214, 236, 248, 0.8)';
      ctx.lineWidth = 1.2 * u;
      ctx.beginPath();
      ctx.moveTo(tx + sway * 0.4, rimY - 78 * u);
      ctx.lineTo(tx + sway, rimY - 3);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(160, 200, 224, 0.7)';
    ctx.lineWidth = 1.6 * u;
    for (let i = 0; i < 4; i++) {
      const sxp = drainX - 20 * u + ((c * 90 + i * 47) % (40 * u));
      const syp = rimY - 6 - ((c * 120 + i * 61) % 14);
      ctx.beginPath();
      ctx.moveTo(sxp, syp);
      ctx.lineTo(sxp - 3, syp - 5);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // guide rod and float
  ctx.strokeStyle = '#5a646e';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(rodX, rimY - 2);
  ctx.lineTo(rodX, rimY + (floorY - rimY) * 0.8);
  ctx.stroke();
  const fY = surfaceY + 6;
  ctx.fillStyle = '#e0862f';
  ctx.strokeStyle = '#a85c12';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.roundRect(rodX - 24 * u, fY - 13 * u, 48 * u, 26 * u, 13 * u);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8a4a0e';
  ctx.fillRect(rodX - 3.5 * u, fY - 12 * u, 7 * u, 24 * u);

  // wire from the switch head down to the pump
  ctx.strokeStyle = '#3a4148';
  ctx.lineWidth = 2.2 * u;
  ctx.beginPath();
  ctx.moveTo(rodX - 10 * u, rimY);
  ctx.bezierCurveTo(
    rodX - 60 * u,
    rimY + 40 * u,
    inL + 30 * u,
    floorY - 70 * u,
    pX - pW2 / 2 + 6 * u,
    pB - pH2 + 10
  );
  ctx.stroke();

  // switch head with its bistable toggle lever
  ctx.fillStyle = '#39424a';
  ctx.beginPath();
  ctx.roundRect(rodX - 17 * u, rimY - 30, 34 * u, 30, 4 * u);
  ctx.fill();
  ctx.strokeStyle = '#20272c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = pump ? '#ffb14d' : '#5d6a72';
  ctx.beginPath();
  ctx.arc(rodX - 8 * u, rimY - 21, 3.2 * u, 0, Math.PI * 2);
  ctx.fill();
  const baseA = pump ? -68 : 24;
  const dtF = pump ? c - TIP_TIME : Math.max(0, c - PUMP_OFF_TIME);
  const wob = dtF > 0 && dtF < 0.6 ? 9 * Math.sin(dtF * 34) * Math.exp(-dtF * 7) : 0;
  const aA = ((baseA + wob) * Math.PI) / 180;
  const pvX = rodX + 17 * u;
  const pvY = rimY - 24;
  const eX = pvX + Math.cos(aA) * 26 * u;
  const eY = pvY + Math.sin(aA) * 26 * u;
  ctx.strokeStyle = '#2f373d';
  ctx.lineWidth = 4.5 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pvX, pvY);
  ctx.lineTo(eX, eY);
  ctx.stroke();
  ctx.fillStyle = pump ? '#d97b1f' : '#5d6a72';
  ctx.beginPath();
  ctx.arc(eX, eY, 4.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20272c';
  ctx.beginPath();
  ctx.arc(pvX, pvY, 3 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'butt';

  ctx.restore();

  // rain streaks falling from the spout mouth onto the water
  if (rain) {
    const topY = rimY - 102 * u;
    const fall = Math.max(50, surfaceY - topY);
    ctx.strokeStyle = 'rgba(78, 118, 150, 0.8)';
    ctx.lineWidth = 2.2 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const x = spoutX - 52 * u + i * 13 * u;
      const y = topY + ((c * 300 + i * 97) % fall);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 26 * u);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
