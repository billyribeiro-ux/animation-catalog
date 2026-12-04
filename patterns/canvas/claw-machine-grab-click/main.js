/**
 * Coin-operated claw machine.
 *
 * In idle the trolley glides along the top rail with the claw swaying beneath it. A click
 * starts a full try: the claw drops onto the nearest plush, grips it (or slips, 22% of the
 * time), lifts, carries the prize across to the chute and lets it fall into the tray —
 * then the idle loop resumes and the pit quietly restocks. A small state machine keyed on
 * wall-clock times drives every phase.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWAY_PERIOD = 3.4; // seconds of the idle sweep across the rail
const SWAY_SHARE = 0.36; // sweep width, share of the playfield width
const DROP_TIME = 0.85;
const GRAB_TIME = 0.3;
const RISE_TIME = 0.8;
const TRAVEL_TIME = 0.7;
const RELEASE_TIME = 0.55;
const SETTLE_TIME = 0.35;
const SLIP_CHANCE = 0.22; // share of tries where the prize escapes
const RESTOCK_AT = 8; // refill the pit when fewer prizes than this remain
const PRIZE_COUNT = 12;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const wonOut = document.querySelector('[data-won]');
const phaseOut = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let W = 1, H = 1, u = 1;
let cab = { x: 0, y: 0, w: 0, h: 0 };
let win = { x: 0, y: 0, w: 0, h: 0 };
let pit = { x: 0, y: 0, w: 0, h: 0 };
let chuteW = 0, railY = 0, idleCable = 0, tray = { x: 0, y: 0, w: 0, h: 0 };
let chuteDropX = 0, clawMinX = 0, clawMaxX = 0;

const prizes = [];
const drawOrder = [];
let won = 0;
let trayPrize = null;
let fall = null;
let shakePrize = null;
let shakeT0 = -9;
let btnT0 = -9;

let phase = 'idle';
let t0 = 0;
let target = null;
let attached = null;
let slip = false;
let startX = 0;
let travelFrom = 0;
let grabY = 0;
let liftFrom = 0;
let clawX = 0;
let clawY = 0;
let clawOpen = 1;
let sway = 0;

const smooth = (q) => q * q * (3 - 2 * q);
const outBack = (x) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const px = (p) => pit.x + p.uu * pit.w;
const py = (p) => pit.y + p.vv * pit.h;
const pr = (p) => pit.h * 0.26 * p.rj;

function buildPrizes() {
  prizes.length = 0;
  let seed = 23;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < PRIZE_COUNT; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    prizes.push({
      uu: Math.min(0.94, Math.max(0.06, (col + 0.5) / 4 + (rnd() - 0.5) * 0.22)),
      vv: Math.min(0.86, Math.max(0.12, (row + 0.5) / 3 + (rnd() - 0.5) * 0.16)),
      rj: 0.85 + rnd() * 0.3,
      hue: Math.round(rnd() * 360),
      ears: rnd() < 0.4 ? 1 : 0,
      born: -1,
      grabbed: false,
    });
  }
  drawOrder.length = 0;
  for (let i = 0; i < prizes.length; i++) drawOrder.push(i);
  drawOrder.sort((a, b) => prizes[a].vv - prizes[b].vv);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  cab.w = Math.min(W * 0.58, 700 * u);
  cab.h = Math.min(H * 0.86, cab.w * 1.2);
  cab.x = W * 0.63 - cab.w / 2;
  cab.y = (H - cab.h) * 0.52;
  win.x = cab.x + cab.w * 0.1;
  win.y = cab.y + cab.h * 0.135;
  win.w = cab.w * 0.8;
  win.h = cab.h * 0.6;
  chuteW = win.w * 0.2;
  pit.x = win.x + chuteW;
  pit.y = win.y + win.h * 0.62;
  pit.w = win.w - chuteW;
  pit.h = win.h * 0.38;
  railY = win.y + win.h * 0.1;
  idleCable = win.h * 0.1;
  tray.w = 68 * u;
  tray.h = 40 * u;
  tray.x = win.x + chuteW / 2 - tray.w / 2;
  tray.y = win.y + win.h - tray.h - 12 * u;
  chuteDropX = win.x + chuteW / 2;
  clawMinX = pit.x + win.w * 0.04;
  clawMaxX = win.x + win.w - win.w * 0.05;
  if (prizes.length === 0) buildPrizes();
}

function pickTarget() {
  let best = null;
  let bestScore = Infinity;
  for (let i = 0; i < prizes.length; i++) {
    const p = prizes[i];
    if (p.grabbed) continue;
    const score = Math.abs(px(p) - clawX) + Math.abs(py(p) - (pit.y + pit.h / 2)) * 0.4;
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function restock(t) {
  if (prizes.filter((p) => !p.grabbed).length >= RESTOCK_AT) return;
  let seed = (Math.floor(t * 1000) % 2147483087) + 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const add = 3;
  for (let i = 0; i < add; i++) {
    prizes.push({
      uu: 0.12 + rnd() * 0.76,
      vv: 0.14 + rnd() * 0.66,
      rj: 0.85 + rnd() * 0.3,
      hue: Math.round(rnd() * 360),
      ears: rnd() < 0.4 ? 1 : 0,
      born: t + i * 0.12,
      grabbed: false,
    });
    drawOrder.push(prizes.length - 1);
  }
  drawOrder.sort((a, b) => {
    const pa = prizes[a] || { vv: 1 };
    const pb = prizes[b] || { vv: 1 };
    return pa.vv - pb.vv;
  });
}

function update(t) {
  const e = t - t0;
  sway = Math.sin(t * 1.7) * 0.1;
  if (phase === 'idle') {
    const sweep = (clawMaxX - clawMinX) * SWAY_SHARE;
    clawX = (clawMinX + clawMaxX) / 2 + Math.sin((t * TAU) / SWAY_PERIOD) * sweep;
    clawY = railY + idleCable;
    clawOpen = 1;
    if (phaseOut) phaseOut.textContent = 'idle';
  } else if (phase === 'drop') {
    const q = Math.min(1, e / DROP_TIME);
    const eq = smooth(q);
    const endY = py(target) - pr(target) * 0.45;
    clawY = railY + idleCable + eq * (endY - (railY + idleCable));
    clawX = startX + (px(target) - startX) * Math.min(1, q * 1.5);
    clawOpen = 1 - 0.25 * eq;
    sway = Math.sin(t * 6) * 0.04 * (1 - q);
    if (q >= 1) {
      grabY = clawY;
      phase = 'grab';
      t0 = t;
    }
    if (phaseOut) phaseOut.textContent = 'dropping';
  } else if (phase === 'grab') {
    const q = Math.min(1, e / GRAB_TIME);
    clawY = grabY;
    clawOpen = 1 - 0.9 * (1 - (1 - q) * (1 - q));
    if (q >= 1) {
      if (!slip) {
        attached = target;
      } else {
        shakePrize = target;
        shakeT0 = t;
      }
      phase = 'rise';
      t0 = t;
    }
    if (phaseOut) phaseOut.textContent = slip ? 'grabbing…' : 'grabbed';
  } else if (phase === 'rise') {
    const q = Math.min(1, e / RISE_TIME);
    const eq = smooth(q);
    liftFrom = clawY;
    clawY = grabY + eq * (railY + idleCable + 4 * u - grabY);
    clawOpen = 0.1 + 0.05 * eq;
    if (q >= 1) {
      phase = 'travel';
      t0 = t;
      travelFrom = clawX;
    }
    if (phaseOut) phaseOut.textContent = attached ? 'lifting' : 'lifting (slipped)';
  } else if (phase === 'travel') {
    const q = Math.min(1, e / TRAVEL_TIME);
    clawX = travelFrom + (chuteDropX - travelFrom) * smooth(q);
    clawY = railY + idleCable + 4 * u;
    if (q >= 1) {
      phase = 'release';
      t0 = t;
      if (attached) {
        fall = {
          hue: attached.hue,
          ears: attached.ears,
          rj: attached.rj,
          x0: clawX,
          y0: clawY + 30 * u,
          t0: t,
        };
      }
    }
    if (phaseOut) phaseOut.textContent = 'carrying';
  } else if (phase === 'release') {
    const q = Math.min(1, e / RELEASE_TIME);
    clawOpen = 0.1 + 0.9 * Math.min(1, q * 2.2);
    if (q >= 1) {
      if (attached) {
        attached.grabbed = true;
        won++;
        if (wonOut) wonOut.textContent = String(won).padStart(2, '0');
        trayPrize = { hue: attached.hue, ears: attached.ears, rj: attached.rj, t0: t };
        restock(t);
      }
      attached = null;
      fall = null;
      target = null;
      phase = 'settle';
      t0 = t;
    }
    if (phaseOut) phaseOut.textContent = 'releasing';
  } else if (phase === 'settle') {
    clawY = railY + idleCable + 4 * u;
    if (e >= SETTLE_TIME) {
      phase = 'idle';
      t0 = t;
    }
    if (phaseOut) phaseOut.textContent = 'resetting';
  }
}

function drawPrize(hue, ears, x, y, r, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const body = 'hsl(' + hue + ' 58% 62%)';
  const dark = 'hsl(' + hue + ' 55% 38%)';
  const belly = 'hsl(' + hue + ' 48% 76%)';
  ctx.fillStyle = body;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  if (ears === 0) {
    for (let s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      ctx.arc(s * r * 0.62, -r * 0.62, r * 0.4, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = belly;
      ctx.beginPath();
      ctx.arc(s * r * 0.62, -r * 0.62, r * 0.18, 0, TAU);
      ctx.fill();
      ctx.fillStyle = body;
    }
  } else {
    for (let s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      ctx.ellipse(s * r * 0.45, -r * 0.88, r * 0.22, r * 0.52, s * 0.18, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.38, r * 0.52, r * 0.4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1c1720';
  ctx.beginPath();
  ctx.arc(-r * 0.28, -r * 0.12, r * 0.1, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(r * 0.28, -r * 0.12, r * 0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'hsl(' + hue + ' 45% 82%)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.16, r * 0.3, r * 0.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#b25574';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.08, r * 0.13, r * 0.09, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 23, 32, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, r * 0.16, r * 0.14, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.restore();
}

function drawClawHead(x, y, open, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = '#8b96b4';
  ctx.beginPath();
  ctx.arc(0, 0, 7 * u, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#98a3c4';
  ctx.lineWidth = 5 * u;
  ctx.lineCap = 'round';
  for (let f = -1; f <= 1; f++) {
    const tipX = f * (4 + open * 13) * u;
    const tipY = 27 * u;
    ctx.beginPath();
    ctx.moveTo(0, 3 * u);
    ctx.quadraticCurveTo(f * 13 * u, 11 * u, tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#6a7694';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 2.2 * u, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function render(t) {
  update(t);

  // room
  ctx.fillStyle = '#141221';
  ctx.fillRect(0, 0, W, H);
  const room = ctx.createRadialGradient(cab.x + cab.w / 2, cab.y + cab.h * 0.4, 0, cab.x + cab.w / 2, cab.y + cab.h * 0.4, Math.max(W, H) * 0.7);
  room.addColorStop(0, 'rgba(255, 95, 143, 0.07)');
  room.addColorStop(1, 'rgba(255, 95, 143, 0)');
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0d0b15';
  ctx.fillRect(0, H * 0.9, W, H * 0.1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(cab.x + cab.w / 2, cab.y + cab.h + 6, cab.w * 0.55, 12 * u, 0, 0, TAU);
  ctx.fill();

  // cabinet body
  ctx.fillStyle = '#1c2238';
  ctx.beginPath();
  ctx.roundRect(cab.x, cab.y, cab.w, cab.h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // window interior
  ctx.fillStyle = '#141a2b';
  ctx.beginPath();
  ctx.roundRect(win.x, win.y, win.w, win.h, 10);
  ctx.fill();

  // chute column + tray
  ctx.fillStyle = '#0e1220';
  ctx.beginPath();
  ctx.roundRect(win.x + 3, win.y + 3, chuteW - 6, win.h - 6, 8);
  ctx.fill();
  ctx.fillStyle = '#1a2136';
  ctx.beginPath();
  ctx.roundRect(tray.x, tray.y, tray.w, tray.h, 6 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (trayPrize) {
    const sc = outBack(Math.min(1, (t - trayPrize.t0) / 0.5));
    drawPrize(trayPrize.hue, trayPrize.ears, tray.x + tray.w / 2, tray.y + tray.h * 0.52, pr({ rj: trayPrize.rj }) * 0.62, sc);
  }

  // pit
  ctx.fillStyle = '#10151f';
  ctx.fillRect(pit.x, pit.y, pit.w, pit.h + 8 * u);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fillRect(pit.x, pit.y, pit.w, 3);

  // prizes
  for (let k = 0; k < drawOrder.length; k++) {
    const p = prizes[drawOrder[k]];
    if (!p || p.grabbed) continue;
    let ox = 0;
    if (p === shakePrize) {
      const age = t - shakeT0;
      if (age < 0.6) ox = Math.sin(age * 40) * 4 * u * Math.exp(-age * 3);
      else shakePrize = null;
    }
    const grow = p.born < 0 ? 1 : outBack(Math.min(1, (t - p.born) / 0.4));
    drawPrize(p.hue, p.ears, px(p) + ox, py(p), pr(p), Math.max(0.01, grow));
  }

  // falling prize
  if (fall) {
    const q = Math.min(1, (t - fall.t0) / RELEASE_TIME);
    const endY = tray.y + tray.h * 0.52;
    const fx = fall.x0 + (chuteDropX - fall.x0) * Math.min(1, q * 2);
    const fy = fall.y0 + (endY - fall.y0) * q * q;
    drawPrize(fall.hue, fall.ears, fx, fy, pr({ rj: fall.rj }) * 0.9, 1);
  }

  // rail + trolley
  ctx.fillStyle = '#2a3350';
  ctx.beginPath();
  ctx.roundRect(win.x + chuteW + 6, railY - 5 * u, win.w - chuteW - 12, 10 * u, 5 * u);
  ctx.fill();
  ctx.fillStyle = '#39445f';
  ctx.beginPath();
  ctx.roundRect(clawX - 13 * u, railY - 9 * u, 26 * u, 16 * u, 4 * u);
  ctx.fill();
  ctx.fillStyle = '#1f2537';
  ctx.beginPath();
  ctx.arc(clawX - 7 * u, railY + 7 * u, 3 * u, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(clawX + 7 * u, railY + 7 * u, 3 * u, 0, TAU);
  ctx.fill();

  // cable
  ctx.strokeStyle = '#6a7694';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(clawX, railY + 6 * u);
  ctx.lineTo(clawX, clawY);
  ctx.stroke();

  // prize carried by the claw (drawn under the fingers)
  if (attached) {
    drawPrize(attached.hue, attached.ears, clawX + Math.sin(t * 2.5) * 3 * u, clawY + 30 * u + pr(attached) * 0.55, pr(attached) * 0.92, 1);
  }

  drawClawHead(clawX, clawY, clawOpen, sway);

  // marquee
  const mqW = cab.w * 0.72;
  const mqH = 52 * u;
  const mqX = cab.x + (cab.w - mqW) / 2;
  const mqY = cab.y + 16 * u;
  ctx.fillStyle = '#2a1830';
  ctx.beginPath();
  ctx.roundRect(mqX, mqY, mqW, mqH, 12 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 95, 143, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = 'rgba(255, 95, 143, 0.9)';
  ctx.shadowBlur = 16 * u;
  ctx.fillStyle = '#ff5f8f';
  ctx.font = '800 ' + Math.round(30 * u) + 'px "Mona Sans Var"';
  ctx.textAlign = 'center';
  ctx.fillText('CLAW & WIN', mqX + mqW / 2, mqY + mqH * 0.68);
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 217, 229, 0.85)';
  ctx.font = '800 ' + Math.round(30 * u) + 'px "Mona Sans Var"';
  ctx.textAlign = 'center';
  ctx.fillText('CLAW & WIN', mqX + mqW / 2, mqY + mqH * 0.68);
  ctx.textAlign = 'left';

  // glass sheen
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(win.x, win.y, win.w, win.h, 10);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.moveTo(win.x + win.w * 0.3, win.y);
  ctx.lineTo(win.x + win.w * 0.5, win.y);
  ctx.lineTo(win.x + win.w * 0.16, win.y + win.h);
  ctx.lineTo(win.x - win.w * 0.04, win.y + win.h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // control panel
  const panelY = win.y + win.h + 12 * u;
  const panelH = 44 * u;
  ctx.fillStyle = '#161b2e';
  ctx.beginPath();
  ctx.roundRect(cab.x + cab.w * 0.08, panelY, cab.w * 0.84, panelH, 10 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const jx = cab.x + cab.w * 0.08 + 56 * u;
  const jy = panelY + panelH * 0.62;
  ctx.fillStyle = '#0e1220';
  ctx.beginPath();
  ctx.ellipse(jx, jy, 16 * u, 6 * u, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#4a5470';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(jx, jy);
  ctx.lineTo(jx + Math.sin(t * 2.2) * 3 * u, jy - 18 * u);
  ctx.stroke();
  ctx.fillStyle = '#e04848';
  ctx.beginPath();
  ctx.arc(jx + Math.sin(t * 2.2) * 3 * u, jy - 18 * u, 8 * u, 0, TAU);
  ctx.fill();
  const bx = cab.x + cab.w * 0.08 + cab.w * 0.84 - 52 * u;
  const by = panelY + panelH * 0.58;
  const pressed = t - btnT0 < 0.3;
  ctx.fillStyle = pressed ? '#c23a3a' : '#e04848';
  ctx.beginPath();
  ctx.arc(bx, by + (pressed ? 2 * u : 0), 11 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(bx - 3 * u, by - 4 * u + (pressed ? 2 * u : 0), 3 * u, 0, TAU);
  ctx.fill();
  // coin plate
  const cpW = 92 * u;
  ctx.fillStyle = '#0e1220';
  ctx.beginPath();
  ctx.roundRect(cab.x + cab.w * 0.08 + cab.w * 0.84 / 2 - cpW / 2, panelY + panelH / 2 - 8 * u, cpW, 16 * u, 4 * u);
  ctx.fill();
  ctx.fillStyle = (t % 1.6 < 0.8) ? 'rgba(255, 217, 229, 0.9)' : 'rgba(255, 217, 229, 0.25)';
  ctx.font = '500 ' + Math.round(8.5 * u) + 'px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('INSERT COIN', cab.x + cab.w * 0.08 + cab.w * 0.84 / 2, panelY + panelH / 2 + 3 * u);
  ctx.textAlign = 'left';
}

window.addEventListener('pointerdown', () => {
  if (phase !== 'idle' || prizes.length === 0) return;
  target = pickTarget();
  if (!target) return;
  slip = Math.random() < SLIP_CHANCE;
  startX = clawX;
  btnT0 = performance.now() / 1000;
  phase = 'drop';
  t0 = btnT0;
});

let last = -1;

function frame(nowMs) {
  const t = nowMs / 1000;
  if (last < 0) last = t;
  last = t;
  render(t);
  requestAnimationFrame(frame);
}

function start() {
  layout();
  render(0.001);
  requestAnimationFrame(frame);
}

Promise.race([
  Promise.all([
    document.fonts.load('800 30px "Mona Sans Var"'),
    document.fonts.load('500 12px "Mona Sans Var"'),
  ]).catch(() => {}),
  new Promise((res) => setTimeout(res, 750)),
]).then(start);

window.addEventListener('resize', layout);
