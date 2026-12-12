/**
 * Trapeze timing catch.
 *
 * A flyer swings on her trapeze over a sawdust ring. Clicking calls the release: she pumps up
 * to the apex, lets go, flies a spread-eagle arc over the spotlight and locks wrists with the
 * catcher in a puff of chalk dust, the pair swinging on together while her empty bar decays.
 * Every position is a pure function of the clock, so the flight reads the same at any frame
 * rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWING_PERIOD = 1.7;  // seconds per full swing of the flyer
const SWING_AMP = 0.8;     // rad, half arc of the swing
const APEX = 0.93;         // rad toward the catcher at the release
const PUMP = 0.42;         // seconds from the call to the apex
const HOLD_APEX = 0.08;    // seconds held at the apex before the let-go
const FLIGHT = 0.66;       // seconds from release to the catch
const CATCH_SWING = 1.5;   // seconds per swing of the paired catch
const CATCH_AMP = 0.62;    // rad of the paired swing at the catch
const DUST_LIFE = 1.5;     // seconds a chalk mote lives
const RELEASE_AT = PUMP + HOLD_APEX;
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const timingEl = document.querySelector('[data-timing]');
const releaseEl = document.querySelector('[data-release]');

const state = {
  clock: 0,
  tCall: -1,
  thCall: 0,
  released: false,
  caught: false,
  lastState: '',
  lastTiming: '',
};

const view = {};
const dust = [];
const MOTES = Array.from({ length: 14 }, (_, i) => i * 2.399 + 0.7);
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SKIN = '#e6c29c';
const COAT = '#efe6d4';
const TRIM = '#d9ccb0';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const u = clamp(Math.min(w / 1280, h / 720), 0.72, 1.3);
  view.w = w;
  view.h = h;
  view.u = u;
  view.fly = { x: w * 0.4, y: h * 0.05 };
  view.flyRope = h * 0.32;
  view.cat = { x: w * 0.78, y: h * 0.05 };
  view.catRope = h * 0.27;
  view.coneX = w * 0.62;
  view.coneW = w * 0.3;
  view.floorY = h * 0.86;
  view.arcLift = 140 * u;
  view.P0 = {
    x: view.fly.x + view.flyRope * Math.sin(APEX),
    y: view.fly.y + view.flyRope * Math.cos(APEX),
  };
  view.P1 = { x: view.cat.x - 8 * u, y: view.cat.y + view.catRope + 5 * u };
  view.bg = ctx.createLinearGradient(0, 0, 0, h);
  view.bg.addColorStop(0, '#0d1526');
  view.bg.addColorStop(1, '#090d18');
  view.coneGrad = ctx.createLinearGradient(0, 40 * u, 0, view.floorY);
  view.coneGrad.addColorStop(0, 'rgba(244,232,204,0.85)');
  view.coneGrad.addColorStop(1, 'rgba(244,232,204,0)');
}

// --- motion (pure functions of the clock) -----------------------------------------------------

function barPoint(pivot, rope, ang) {
  return { x: pivot.x + rope * Math.sin(ang), y: pivot.y + rope * Math.cos(ang) };
}

function flyerAngle(t) {
  if (state.tCall < 0 || t < state.tCall) {
    return SWING_AMP * Math.sin((Math.PI * 2 * t) / SWING_PERIOD);
  }
  const e = t - state.tCall;
  if (e < RELEASE_AT) {
    return state.thCall + (APEX - state.thCall) * easeInOut(clamp(e / PUMP, 0, 1));
  }
  const tau = e - RELEASE_AT;
  return APEX * Math.exp(-tau / 1.5) * Math.cos((tau * Math.PI * 2) / 1.4);
}

function pairAngle(t) {
  if (state.tCall < 0 || t - state.tCall < RELEASE_AT + FLIGHT) {
    return 0.05 * Math.sin((Math.PI * 2 * t) / 2.6);
  }
  const tau = t - state.tCall - RELEASE_AT - FLIGHT;
  return CATCH_AMP * Math.exp(-tau / 1.25) * Math.sin((tau * Math.PI * 2) / CATCH_SWING);
}

function flightPos(u) {
  const a = view.P0;
  const b = view.P1;
  const cx = (a.x + b.x) / 2;
  const cy = Math.min(a.y, b.y) - view.arcLift;
  const iu = 1 - u;
  return {
    x: iu * iu * a.x + 2 * u * iu * cx + u * u * b.x,
    y: iu * iu * a.y + 2 * u * iu * cy + u * u * b.y,
  };
}

function burst(x, y, n, spd) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = spd * (0.35 + Math.random() * 0.65);
    dust.push({
      x0: x,
      y0: y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - spd * 0.3,
      t0: state.clock,
      life: DUST_LIFE * (0.6 + Math.random() * 0.6),
      r: (1.2 + Math.random() * 2.4) * view.u,
    });
  }
}

// --- drawing ----------------------------------------------------------------------------------

function drawFigure(ax, ay, ang, pose, coat, trim, skin) {
  const u = view.u;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const P = (x, y) => [ax + (x * c - y * s) * u, ay + (x * s + y * c) * u];
  const seg = (a, b, w, col) => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineWidth = w * u;
    ctx.lineCap = 'round';
    ctx.strokeStyle = col;
    ctx.stroke();
  };
  const hs = pose.hs;
  const ls = pose.ls;
  const arch = pose.arch;
  const knL = P(-(6 + 16 * ls), 116 - 10 * ls);
  const knR = P(6 + 16 * ls, 116 - 10 * ls);
  const ftL = P(-(8 + 30 * ls), 148 - 42 * ls);
  const ftR = P(8 + 30 * ls, 148 - 42 * ls);
  seg(P(-7 - arch * 6, 86), knL, 7, trim);
  seg(knL, ftL, 6, trim);
  seg(P(7 - arch * 6, 86), knR, 7, trim);
  seg(knR, ftR, 6, trim);
  seg(P(-arch * 5, 34), P(-arch * 9, 88), 13, coat);
  const shL = P(-9, 36);
  const shR = P(9, 36);
  const haL = P(-7 - 26 * hs, -4 - 22 * hs);
  const haR = P(7 + 26 * hs, -4 - 22 * hs);
  seg(shL, haL, 6, skin);
  seg(shR, haR, 6, skin);
  const hd = P(-arch * 7, 24);
  ctx.beginPath();
  ctx.arc(hd[0], hd[1], 10.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  const bun = P(-arch * 9, 13);
  ctx.beginPath();
  ctx.arc(bun[0], bun[1], 5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#2e241d';
  ctx.fill();
}

function trapeze(pivot, rope, ang) {
  const u = view.u;
  const bx = pivot.x + rope * Math.sin(ang);
  const by = pivot.y + rope * Math.cos(ang);
  ctx.strokeStyle = 'rgba(216,205,180,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pivot.x - 5 * u, pivot.y);
  ctx.lineTo(bx - 30 * u, by);
  ctx.moveTo(pivot.x + 5 * u, pivot.y);
  ctx.lineTo(bx + 30 * u, by);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(bx - 32 * u, by - 4 * u, 64 * u, 8 * u, 4 * u);
  ctx.fillStyle = '#b98d5a';
  ctx.fill();
}

function drawRig() {
  const u = view.u;
  ctx.fillStyle = '#1a2233';
  ctx.fillRect(0, 22 * u, view.w, 16 * u);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 20 * u; x < view.w; x += 48 * u) ctx.fillRect(x, 26 * u, 20 * u, 8 * u);
  for (const p of [view.fly, view.cat]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#2c3648';
    ctx.fill();
    ctx.strokeStyle = 'rgba(216,205,180,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawFloor() {
  const u = view.u;
  ctx.fillStyle = '#111a2c';
  ctx.beginPath();
  ctx.ellipse(view.w / 2, view.h * 1.06, view.w * 0.75, view.h * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(202,162,106,0.28)';
  ctx.lineWidth = 10 * u;
  ctx.beginPath();
  ctx.ellipse(view.w / 2, view.h * 1.04, view.w * 0.46, view.h * 0.19, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(202,162,106,0.14)';
  ctx.lineWidth = 26 * u;
  ctx.beginPath();
  ctx.ellipse(view.w / 2, view.h * 1.04, view.w * 0.44, view.h * 0.175, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSpot(t) {
  const flick = 0.94 + 0.06 * Math.sin(t * 11.3) * Math.sin(t * 2.7);
  ctx.globalAlpha = 0.16 * flick;
  ctx.fillStyle = view.coneGrad;
  ctx.beginPath();
  ctx.moveTo(view.coneX - 22 * view.u, 40 * view.u);
  ctx.lineTo(view.coneX + 22 * view.u, 40 * view.u);
  ctx.lineTo(view.coneX + view.coneW, view.floorY);
  ctx.lineTo(view.coneX - view.coneW, view.floorY);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.2 * flick;
  ctx.fillStyle = '#efe4c8';
  ctx.beginPath();
  ctx.ellipse(view.coneX, view.floorY, view.coneW * 0.85, 22 * view.u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawMotes(t) {
  ctx.fillStyle = '#efe4c8';
  for (let i = 0; i < MOTES.length; i++) {
    const ph = MOTES[i];
    const span = view.floorY - 80 * view.u;
    const y = 60 * view.u + ((t * (14 + (i % 5) * 4) * view.u + ph * 40) % span);
    const half = 22 * view.u + (view.coneW - 22 * view.u) * ((y - 40 * view.u) / (view.floorY - 40 * view.u));
    const x = view.coneX + Math.sin(t * 0.5 + ph) * half * 0.8;
    ctx.globalAlpha = 0.08 + 0.08 * Math.sin(t + ph);
    ctx.beginPath();
    ctx.arc(x, y, 1.6 * view.u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDust() {
  ctx.fillStyle = '#eceae2';
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    const tau = state.clock - d.t0;
    if (tau > d.life) {
      dust.splice(i, 1);
      continue;
    }
    const drag = 1 / (1 + 1.8 * tau);
    const x = d.x0 + d.vx * tau * drag;
    const y = d.y0 + d.vy * tau * drag + 90 * tau * tau;
    ctx.globalAlpha = Math.max(0, 1 - tau / d.life) * 0.85;
    ctx.beginPath();
    ctx.arc(x, y, d.r * (1 + tau * 1.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFlyer(t) {
  const e = state.tCall < 0 ? -1 : t - state.tCall;
  if (e >= RELEASE_AT && e < RELEASE_AT + FLIGHT) {
    const u = clamp((e - RELEASE_AT) / FLIGHT, 0, 1);
    const p = flightPos(u);
    const spread = Math.sin(Math.PI * clamp(u * 1.25, 0, 1));
    const reach = smooth(0.7, 0.96, u);
    drawFigure(
      p.x,
      p.y,
      lerp(APEX * 0.85, 0.12, easeInOut(clamp(u * 1.5, 0, 1))),
      { hs: spread * (1 - reach), ls: spread * (1 - reach * 0.55), arch: 0.22 + 0.5 * spread },
      COAT,
      TRIM,
      SKIN
    );
    return;
  }
  if (e >= RELEASE_AT + FLIGHT) {
    const cb = barPoint(view.cat, view.catRope, pairAngle(t));
    drawFigure(cb.x - 12 * view.u, cb.y + 5 * view.u, pairAngle(t), { hs: 0, ls: 0.18, arch: 0.5 }, COAT, TRIM, SKIN);
    return;
  }
  const th = flyerAngle(t);
  const bp = barPoint(view.fly, view.flyRope, th);
  drawFigure(bp.x, bp.y, th * 0.85, { hs: 0, ls: 0, arch: 0.15 }, COAT, TRIM, SKIN);
}

function drawCatcher(t) {
  const a = pairAngle(t);
  const bp = barPoint(view.cat, view.catRope, a);
  drawFigure(bp.x, bp.y, a, { hs: 0, ls: 0.1, arch: 0.1 }, '#8fa3c8', '#71839f', SKIN);
}

function drawLock(t) {
  if (state.tCall < 0 || !state.caught) return;
  const tau = t - state.tCall - RELEASE_AT - FLIGHT;
  if (tau > 0.5) return;
  const cb = barPoint(view.cat, view.catRope, pairAngle(t));
  ctx.globalAlpha = (1 - tau / 0.5) * 0.6;
  ctx.fillStyle = '#fff8e8';
  ctx.beginPath();
  ctx.arc(cb.x, cb.y, (14 + tau * 60) * view.u, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function setChip(t) {
  let s;
  let t2;
  if (state.tCall < 0 || t < state.tCall) {
    s = 'IN SWING';
    t2 = 'waiting for the call';
  } else {
    const e = t - state.tCall;
    if (e < RELEASE_AT) {
      s = 'RISING';
      t2 = `apex in ${(RELEASE_AT - e).toFixed(2)} s`;
    } else if (e < RELEASE_AT + FLIGHT) {
      s = 'AIRBORNE';
      t2 = `catch in ${(RELEASE_AT + FLIGHT - e).toFixed(2)} s`;
    } else {
      s = 'CAUGHT';
      t2 = `wrists locked · ${Math.min(9.9, e - RELEASE_AT - FLIGHT).toFixed(2)} s ago`;
    }
  }
  if (s !== state.lastState) {
    stateEl.textContent = s;
    state.lastState = s;
  }
  const t2s = t2;
  if (t2s !== state.lastTiming) {
    timingEl.textContent = t2s;
    state.lastTiming = t2s;
  }
}

function frame(nowMs) {
  const t = nowMs / 1000; // the one clock: milliseconds in, seconds out
  state.clock = t;
  if (state.tCall >= 0) {
    const e = t - state.tCall;
    if (!state.released && e >= RELEASE_AT) {
      state.released = true;
      burst(view.P0.x, view.P0.y, 12, 130 * view.u);
    }
    if (!state.caught && e >= RELEASE_AT + FLIGHT) {
      state.caught = true;
      burst(view.P1.x, view.P1.y, 42, 200 * view.u);
    }
  }
  ctx.clearRect(0, 0, view.w, view.h);
  ctx.fillStyle = view.bg;
  ctx.fillRect(0, 0, view.w, view.h);
  drawFloor();
  drawSpot(t);
  drawMotes(t);
  drawRig();
  trapeze(view.fly, view.flyRope, flyerAngle(t));
  trapeze(view.cat, view.catRope, pairAngle(t));
  drawCatcher(t);
  drawFlyer(t);
  drawDust();
  drawLock(t);
  setChip(t);
  requestAnimationFrame(frame);
}

releaseEl.addEventListener('click', () => {
  state.thCall = flyerAngle(state.clock);
  state.tCall = state.clock;
  state.released = false;
  state.caught = false;
});
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
