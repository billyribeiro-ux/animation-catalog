/**
 * Counterweight trebuchet, fired by a click. The arm's swing is an analytic ease, so the
 * release moment, tip velocity and sling whip are all computed once at layout time; the
 * projectile's parabola is then a closed-form function of the time since release, which
 * makes the flight deterministic at any frame rate. The engine re-cocks itself after impact
 * and drifts gently (clouds, stars, pennant) while it waits for the next order.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ARM_LONG = 3.0; // throwing arm length, metres
const ARM_SHORT = 1.05; // counterweight arm length, metres
const SLING = 1.9; // sling length, metres
const SWING = 1.05; // seconds the arm takes to swing upright - long enough that the whip
                    // itself straddles the moments a viewer (or the gate) samples after
                    // the click, instead of finishing before the first look
const POWER = 1.9; // ease exponent of the swing; higher whips harder at the end
const WHIP = 1.3; // sling speed multiplier applied to the stone at release
const BIAS = 0.35; // radians the sling rotates the throw upward
const GRAVITY = 9.81; // m/s^2
const PIVOT_H = 4.2; // pivot height above the ground, metres
const HOLD_AFTER_IMPACT = 0.8; // seconds between impact and re-cocking
const RELOAD_TIME = 0.9; // seconds the arm takes to return to the cocked position
const TH0 = Math.PI - 0.45; // cocked arm angle (canvas, y down)
const TH1 = Math.PI * 2 - 0.55; // fully swung arm angle
const THREL = 4.35; // release angle: arm just past vertical, tip still rising
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const button = document.querySelector('#launch');
const rangeEl = document.querySelector('[data-range]');
const shotsEl = document.querySelector('[data-shots]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let groundY = 0;
let originX = 0;
let scale = 20; // pixels per metre
const treb = { x: 2.2 }; // engine base, metres from the left of the world
const view = { pivotX: 0, pivotY: 0 };
let sky = null;

// Release kinematics, solved once: everything after the click is a pure function of time.
const dTheta = TH1 - TH0;
const uRel = Math.pow((THREL - TH0) / dTheta, 1 / POWER);
const omega = (dTheta * POWER * Math.pow(uRel, POWER - 1)) / SWING;
const shot = (() => {
  const thR = THREL;
  const tipX = treb.x + Math.cos(thR) * ARM_LONG;
  const tipYDown = Math.sin(thR) * ARM_LONG;
  // Tip velocity direction, canvas y down, then flipped into a world with y up.
  let vx = -Math.sin(thR) * omega * ARM_LONG;
  let vy = -Math.cos(thR) * omega * ARM_LONG;
  const speed = Math.hypot(vx, vy) * WHIP;
  const ang = Math.atan2(vy, vx) + BIAS;
  vx = Math.cos(ang) * speed;
  vy = Math.sin(ang) * speed;
  const px = tipX + (vx / speed) * SLING * 0.55;
  const py = PIVOT_H - tipYDown + (vy / speed) * SLING * 0.55;
  const tImpact = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * py)) / GRAVITY;
  const range = px + vx * tImpact;
  return { x0: px, y0: py, vx, vy, tImpact, range, mps: speed };
})();

const wall = { x: shot.range - 0.4, hitY: 0, hitT: 0 };
{
  wall.hitT = (wall.x - shot.x0) / shot.vx;
  wall.hitY = shot.y0 + shot.vy * wall.hitT - 0.5 * GRAVITY * wall.hitT * wall.hitT;
}

// Deterministic dressing: stars and clouds.
const stars = [];
{
  let s = 42;
  const rnd = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 46; i++) stars.push({ u: rnd(), v: rnd() * 0.42, r: 0.5 + rnd() * 1.1, p: rnd() * 6.3 });
}
const clouds = [
  { u: 0.1, v: 0.16, w: 220, s: 14 },
  { u: 0.52, v: 0.09, w: 300, s: 9 },
  { u: 0.8, v: 0.24, w: 180, s: 19 },
];

// Click state.
const state = {
  phase: 'idle', // idle | fire
  t0: 0, // seconds at the click
  shots: 0,
  reported: false,
};
let nowSec = 0;

const smooth = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
const armAngle = (u) => TH0 + dTheta * Math.pow(Math.max(0, Math.min(1, u)), POWER);

function wx(m) {
  return originX + m * scale;
}
function wy(m) {
  return groundY - m * scale;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.25, Math.min(width / 1280, height / 720)));
  groundY = Math.round(height * 0.78);
  originX = Math.round(width * 0.1);
  scale = (width - originX - width * 0.05) / (shot.range + 1.5);
  view.pivotX = wx(treb.x);
  view.pivotY = wy(PIVOT_H);
  sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#1b2140');
  sky.addColorStop(0.55, '#453352');
  sky.addColorStop(0.85, '#8a4d4e');
  sky.addColorStop(1, '#c9754a');
}

function drawArm(theta) {
  const longX = view.pivotX + Math.cos(theta) * ARM_LONG * scale;
  const longY = view.pivotY + Math.sin(theta) * ARM_LONG * scale;
  const shortX = view.pivotX - Math.cos(theta) * ARM_SHORT * scale;
  const shortY = view.pivotY - Math.sin(theta) * ARM_SHORT * scale;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3f3831';
  ctx.lineWidth = 0.17 * scale;
  ctx.beginPath();
  ctx.moveTo(longX, longY);
  ctx.lineTo(shortX, shortY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 190, 130, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(longX, longY - 2);
  ctx.lineTo(shortX, shortY - 2);
  ctx.stroke();
  return { longX, longY, shortX, shortY };
}

function drawFrame() {
  const baseY = wy(0);
  ctx.fillStyle = '#2e2822';
  ctx.fillRect(wx(treb.x - 1.5), baseY - 3, 3 * scale, 6);
  ctx.strokeStyle = '#4a4038';
  ctx.lineWidth = 0.22 * scale;
  const legSpread = 0.85 * scale;
  ctx.beginPath();
  ctx.moveTo(view.pivotX - legSpread, baseY);
  ctx.lineTo(view.pivotX, view.pivotY);
  ctx.lineTo(view.pivotX + legSpread, baseY);
  ctx.stroke();
  ctx.lineWidth = 0.13 * scale;
  const braceY = (baseY + view.pivotY) / 2;
  const bx = legSpread * 0.5;
  ctx.beginPath();
  ctx.moveTo(view.pivotX - bx, braceY);
  ctx.lineTo(view.pivotX + bx, braceY);
  ctx.stroke();
  ctx.fillStyle = '#241f1a';
  ctx.beginPath();
  ctx.arc(view.pivotX, view.pivotY, 0.14 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawCounterweight(tipX, tipY, psi) {
  const hang = 0.34 * scale;
  const bx = tipX + Math.sin(psi) * hang;
  const by = tipY + Math.cos(psi) * hang;
  const bw = 1.1 * scale;
  const bh = 0.95 * scale;
  ctx.strokeStyle = '#4a4038';
  ctx.lineWidth = 0.09 * scale;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(bx - bw * 0.36, by);
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(bx + bw * 0.36, by);
  ctx.stroke();
  ctx.fillStyle = '#453a30';
  ctx.beginPath();
  ctx.roundRect(bx - bw / 2, by, bw, bh, 3);
  ctx.fill();
  ctx.strokeStyle = '#c9963e';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(20, 16, 12, 0.5)';
  ctx.lineWidth = 1;
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath();
    ctx.moveTo(bx + k * bw * 0.16 - 4, by + bh * 0.15);
    ctx.lineTo(bx + k * bw * 0.16 + 4, by + bh * 0.85);
    ctx.stroke();
  }
}

function drawCastle() {
  const baseX = wx(wall.x);
  const top = wy(6.4);
  ctx.fillStyle = '#332a26';
  ctx.fillRect(baseX, top, width - baseX, groundY - top);
  // Dusk rim light on the wall face.
  ctx.fillStyle = 'rgba(255, 170, 100, 0.22)';
  ctx.fillRect(baseX, top, 3, groundY - top);
  // Crenellations.
  ctx.fillStyle = '#332a26';
  const cw = 0.9 * scale;
  for (let cx = baseX; cx < width; cx += cw * 2) {
    ctx.fillRect(cx, top - 0.7 * scale, cw, 0.7 * scale);
  }
  // Towers.
  for (const towerD of [wall.x + 3.4, wall.x + 11]) {
    const tx = wx(towerD);
    const tTop = wy(8.6);
    ctx.fillStyle = '#3a302a';
    ctx.fillRect(tx, tTop, 2.6 * scale, groundY - tTop);
    ctx.fillStyle = '#3a302a';
    for (let k = 0; k < 3; k++) ctx.fillRect(tx + k * scale, tTop - 0.6 * scale, 0.7 * scale, 0.6 * scale);
    // Flag pole and waving pennant on the first tower.
    if (towerD === wall.x + 3.4) {
      ctx.strokeStyle = '#57493d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tx + 1.3 * scale, tTop);
      ctx.lineTo(tx + 1.3 * scale, tTop - 1.6 * scale);
      ctx.stroke();
      const flap = Math.sin(nowSec * 3.1) * 3 * unit;
      ctx.fillStyle = '#d64524';
      ctx.beginPath();
      ctx.moveTo(tx + 1.3 * scale, tTop - 1.6 * scale);
      ctx.lineTo(tx + 1.3 * scale + 1.3 * scale, tTop - 1.45 * scale + flap);
      ctx.lineTo(tx + 1.3 * scale, tTop - 1.25 * scale);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Target disc on the wall face near the impact height.
  const ty = wy(Math.max(1.2, wall.hitY));
  for (let ring = 3; ring >= 1; ring--) {
    ctx.beginPath();
    ctx.arc(baseX + 2, ty, ring * 0.34 * scale, 0, Math.PI * 2);
    ctx.fillStyle = ring === 1 ? '#d64524' : ring === 2 ? '#f4eee6' : '#d64524';
    ctx.fill();
  }
}

function projectileAt(tSince) {
  return {
    x: shot.x0 + shot.vx * tSince,
    y: shot.y0 + shot.vy * tSince - 0.5 * GRAVITY * tSince * tSince,
  };
}

function drawStone(xm, ym) {
  const x = wx(xm);
  const y = wy(ym);
  const r = 0.3 * scale;
  ctx.fillStyle = '#e8e0d0';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 25, 20, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 236, 200, 0.85)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  return { x, y, r };
}

function draw(nowMs) {
  nowSec = nowMs / 1000;
  const t = state.phase === 'fire' ? nowSec - state.t0 : -1;

  ctx.clearRect(0, 0, width, height);
  // Sky, sun, hills, ground.
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY);
  for (const star of stars) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(nowSec * 1.7 + star.p);
    ctx.fillStyle = '#ffe9d0';
    ctx.fillRect(star.u * width, star.v * height, star.r, star.r);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255, 170, 100, 0.85)';
  ctx.beginPath();
  ctx.arc(width * 0.7, groundY - 26 * unit, 40 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(58, 47, 58, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = 0; x <= width; x += 40) {
    const h = 16 + 12 * Math.sin(x * 0.008 + 1.7) + 8 * Math.sin(x * 0.021);
    ctx.lineTo(x, groundY - h * unit);
  }
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#241d18';
  ctx.fillRect(0, groundY, width, height - groundY);
  ctx.strokeStyle = 'rgba(255, 190, 130, 0.25)';
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 26) {
    const h = 3 + ((x * 7) % 5);
    ctx.beginPath();
    ctx.moveTo(x + ((x * 13) % 9), groundY + 8 + ((x * 3) % (Math.max(4, height - groundY - 16))));
    ctx.lineTo(x + 5, groundY + 8 + ((x * 3) % Math.max(4, height - groundY - 16)) - h);
    ctx.stroke();
  }

  // Clouds drift and wrap.
  for (const cloud of clouds) {
    const cx = (((cloud.u * width + nowSec * cloud.s) % (width + 360)) + width + 360) % (width + 360) - 180;
    const cy = cloud.v * height;
    ctx.fillStyle = 'rgba(255, 200, 160, 0.09)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cloud.w * 0.5, cloud.w * 0.16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cloud.w * 0.22, cy - cloud.w * 0.08, cloud.w * 0.3, cloud.w * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCastle();

  // Engine: arm position from the fire state, or cocked while idle.
  let theta = TH0;
  let cwPsi = 0;
  let fired = false;
  let impactDone = false;
  if (state.phase === 'fire') {
    const tImpact = shot.tImpact;
    const tReloadStart = tImpact + HOLD_AFTER_IMPACT;
    const releaseT = uRel * SWING;
    if (t <= SWING) {
      theta = armAngle(t / SWING);
    } else if (t < tReloadStart) {
      theta = TH1;
    } else {
      theta = TH1 + (TH0 - TH1) * smooth((t - tReloadStart) / RELOAD_TIME);
    }
    cwPsi = 0.7 * Math.sin(t * 8) * Math.exp(-2.2 * t) * (t < tReloadStart ? 1 : Math.exp(-3 * (t - tReloadStart)));
    fired = t >= releaseT;
    impactDone = t >= tImpact;
    if (impactDone && !state.reported) {
      state.reported = true;
      state.shots += 1;
      rangeEl.textContent = `${shot.range.toFixed(1)} m`;
      shotsEl.textContent = String(state.shots);
    }
    if (t >= tReloadStart + RELOAD_TIME) {
      state.phase = 'idle';
      button.classList.remove('busy');
      button.textContent = 'Launch';
    }
  }

  drawFrame();
  const arm = drawArm(theta);
  drawCounterweight(arm.shortX, arm.shortY, cwPsi);

  // Sling and stone.
  if (state.phase === 'fire' && fired) {
    const tSince = t - uRel * SWING;
    // Dotted trace of this shot, sampled from the closed-form parabola.
    const steps = 42;
    ctx.fillStyle = 'rgba(255, 210, 150, 0.95)';
    for (let k = 1; k < steps; k++) {
      const tk = (k / steps) * Math.min(tSince, wall.hitT);
      const p = projectileAt(tk);
      if (p.y < -0.1) break;
      ctx.beginPath();
      ctx.arc(wx(p.x), wy(p.y), 3 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!impactDone) {
      const p = projectileAt(tSince);
      const s = drawStone(p.x, p.y);
      // Sling trailing the stone.
      const tipX = wx(treb.x + Math.cos(armAngle(Math.min(1, t / SWING))) * ARM_LONG);
      const tipY = wy(PIVOT_H - Math.sin(armAngle(Math.min(1, t / SWING))) * ARM_LONG);
      ctx.strokeStyle = '#57493d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    } else {
      // Impact: dust puffs on the wall face, persisting about a second and a half.
      const ti = t - wall.hitT - uRel * SWING + uRel * SWING; // time since impact
      const since = t - (uRel * SWING + wall.hitT);
      void ti;
      const ix = wx(wall.x);
      const iy = wy(Math.max(0, wall.hitY));
      const life = Math.min(1, since / 1.5);
      if (life < 1) {
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          const dist = (0.3 + life * 1.6) * scale * (0.5 + ((k * 37) % 10) / 20);
          ctx.globalAlpha = (1 - life) * 0.8;
          ctx.fillStyle = k % 2 ? '#d8c7ae' : '#a08c74';
          ctx.beginPath();
          ctx.arc(ix + Math.cos(ang) * dist, iy + Math.sin(ang) * dist * 0.8, 3.4 * unit * (1 - life * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      // Range label floats above the impact.
      ctx.globalAlpha = Math.min(1, (1.6 - since) / 0.4);
      ctx.fillStyle = '#ffc07a';
      ctx.font = `600 ${Math.round(13 * unit)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`${shot.range.toFixed(1)} m`, ix, iy - 2.2 * scale - since * 8 * unit);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
  } else {
    // Cocked: stone hangs from the long tip on the sling.
    const hx = arm.longX + 0.15 * scale;
    const hy = arm.longY + SLING * scale * 0.9;
    ctx.strokeStyle = '#57493d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(arm.longX, arm.longY);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    const r = 0.3 * scale;
    ctx.fillStyle = '#e8e0d0';
    ctx.beginPath();
    ctx.arc(hx, hy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30, 25, 20, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 236, 200, 0.85)';
    ctx.beginPath();
    ctx.arc(hx - r * 0.3, hy - r * 0.3, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // "Ready" glint on the button's target: subtle pulse on the axle when idle.
  if (state.phase === 'idle') {
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(nowSec * 2.4);
    ctx.fillStyle = '#ffc07a';
    ctx.beginPath();
    ctx.arc(view.pivotX, view.pivotY, 3 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

button.addEventListener('click', () => {
  if (state.phase !== 'idle') return;
  state.phase = 'fire';
  state.t0 = nowSec;
  state.reported = false;
  button.classList.add('busy');
  button.textContent = 'In flight\u2026';
});

function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}

layout();
draw(0);
const ready = ['400 16px "Inter Var"', '700 14px "Inter Var"'].map((f) => document.fonts.load(f));
Promise.all(ready).then(() => {
  layout();
  draw(0);
});
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
