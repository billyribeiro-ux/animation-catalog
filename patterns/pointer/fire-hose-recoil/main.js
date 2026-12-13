/**
 * Fire hose recoil. The cursor grips a charged hose aimed at a burning facade: a click opens
 * a white jet that kicks and whips with pressure recoil, splashes over the sill, and steams
 * the burning wall black where it lands. Embers rise from the fire and die into steam inside
 * the drenched zone. Pure canvas 2D, no libraries.
 */

// --- Tunables --------------------------------------------------------------------------------
const FLOW_TIME = 2.8;    // seconds the valve stays open after a click
const RECOIL_AMP = 30;    // px the nozzle kicks at the height of the pressure
const RECOIL_TAU = 0.32;  // decay of the recoil once it has peaked
const KICK_RISE = 0.5;    // seconds for the pressure to swing the nozzle back
const KICK_PEAK = 0.55;   // seconds after the click the recoil peaks
const WHIP_HZ = 3.1;      // early whip frequency of the jet
const WHIP_FLOOR = 5;     // px of steady pressure sway once the kick settles
const DRENCH_TIME = 1.7;  // seconds of flow to black the wall
const AIM_X = 0.765;      // where the jet lands, share of frame width
const AIM_Y = 0.44;       // where the jet lands, share of frame height
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipPsi = document.querySelector('[data-psi]');
const chipJet = document.querySelector('[data-jet]');
const chipSoak = document.querySelector('[data-soak]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let ground = 0;
let facade = { x: 0, y: 0, w: 0, h: 0 };
let windows = [];
let stars = [];

let tNow = 0;
let openT = -1;
let flowing = false;
let tf = 0;
let drench = 0;
const embers = [];
const drops = [];
const splash = [];
const steam = [];
let emberAcc = 0;
let steamAcc = 0;

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(1.35, Math.max(0.7, Math.min(w / 1280, h / 720)));
  ground = h * 0.86;
  facade = { x: w * 0.56, y: h * 0.16, w: w * 0.44, h: ground - h * 0.16 };

  windows = [];
  const burning = ['1,1', '0,2', '2,0'];
  const mx = 46 * u;
  const my = 44 * u;
  const gx = 36 * u;
  const gy = 36 * u;
  const ww = (facade.w - mx * 2 - gx * 2) / 3;
  const wh = 88 * u;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      windows.push({
        x: facade.x + mx + c * (ww + gx),
        y: facade.y + my + r * (wh + gy),
        w: ww,
        h: wh,
        fire: burning.indexOf(c + ',' + r) >= 0,
        ph: (c * 2.1 + r * 1.3) % 6.28,
        douse: 0,
      });
    }
  }

  stars = [];
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 26; i++) {
    stars.push([rnd() * w * 0.5, rnd() * h * 0.3, 0.5 + rnd() * 1.3, rnd()]);
  }
}
new ResizeObserver(layout).observe(hero);
layout();

hero.addEventListener('pointerdown', () => {
  openT = tNow;
});

function aimPoint() {
  return { x: w * AIM_X, y: h * AIM_Y };
}

function step(dt) {
  flowing = openT >= 0 && tNow - openT <= FLOW_TIME;
  tf = flowing ? tNow - openT : 0;
  if (flowing) drench = Math.min(1, drench + dt / DRENCH_TIME);

  const aim = aimPoint();
  const patchR = (70 + 150 * drench) * u;

  // embers off the burning sills; they die into steam once the jet has wet the wall
  emberAcc += dt * 7;
  while (emberAcc > 1 && embers.length < 40) {
    emberAcc -= 1;
    const burning = windows.filter((win) => win.fire);
    const win = burning[Math.floor(Math.random() * burning.length)];
    if (!win) break;
    embers.push({
      x: win.x + Math.random() * win.w,
      y: win.y + win.h,
      vx: (Math.random() - 0.3) * 18 * u,
      vy: (-34 - Math.random() * 50) * u,
      age: 0,
      life: 2.2 + Math.random() * 1.2,
      r: (1.5 + Math.random() * 1.6) * u,
      ph: Math.random() * 6.28,
    });
  }
  for (let i = embers.length - 1; i >= 0; i--) {
    const p = embers[i];
    p.age += dt;
    const inPatch = drench > 0.02 && Math.hypot(p.x - aim.x, p.y - aim.y) < patchR;
    if (p.age > p.life || (inPatch && Math.random() < 0.3)) {
      if (inPatch && steam.length < 80) {
        steam.push({
          x: p.x,
          y: p.y,
          vx: (Math.random() - 0.5) * 12 * u,
          vy: (-40 - Math.random() * 30) * u,
          age: 0,
          life: 1.4 + Math.random() * 0.6,
          r: (8 + Math.random() * 8) * u,
        });
      }
      embers.splice(i, 1);
      continue;
    }
    p.x += (p.vx + Math.sin(tNow * 2 + p.ph) * 10 * u) * dt;
    p.y += p.vy * dt;
  }

  // how doused each window is, from the growing black patch
  for (const win of windows) {
    const cx = win.x + win.w / 2;
    const cy = win.y + win.h / 2;
    const dist = Math.hypot(cx - aim.x, cy - aim.y);
    win.douse = Math.max(0, Math.min(1, drench * 1.6 - Math.max(0, dist - patchR) / 160));
  }

  // jet droplets and impact splash while flowing
  if (flowing) {
    const grip = gripPoint();
    const dir = aimDir(grip);
    const tip = { x: grip.x + dir.x * 38 * u, y: grip.y + dir.y * 38 * u };
    const cp = jetControl(tip, aim);
    for (let i = 0; i < 3 && drops.length < 140; i++) {
      const s = 0.15 + Math.random() * 0.8;
      const pos = quadAt(tip, cp, aim, s);
      const tan = quadTan(tip, cp, aim, s);
      const tl = Math.hypot(tan.x, tan.y) || 1;
      drops.push({
        x: pos.x,
        y: pos.y,
        vx: (tan.x / tl) * 220 + (Math.random() - 0.5) * 120,
        vy: (tan.y / tl) * 220 + (Math.random() - 0.5) * 90,
        age: 0,
        life: 0.4 + Math.random() * 0.25,
        r: (1.4 + Math.random() * 1.8) * u,
      });
    }
    for (let i = 0; i < 4 && splash.length < 110; i++) {
      splash.push({
        x: aim.x + (Math.random() - 0.5) * 30 * u,
        y: aim.y + (Math.random() - 0.5) * 12 * u,
        vx: (Math.random() - 0.5) * 280 * u,
        vy: (-90 - Math.random() * 280) * u,
        age: 0,
        life: 0.45 + Math.random() * 0.3,
        r: (1.4 + Math.random() * 2.4) * u,
      });
    }
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const p = drops[i];
    p.age += dt;
    if (p.age > p.life) {
      drops.splice(i, 1);
      continue;
    }
    p.vy += 620 * u * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = splash.length - 1; i >= 0; i--) {
    const p = splash[i];
    p.age += dt;
    if (p.age > p.life) {
      splash.splice(i, 1);
      continue;
    }
    p.vy += 700 * u * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  // steam off the wet wall (nothing steams before the jet has wet it)
  steamAcc += dt * (flowing ? 26 : 10) * drench;
  while (steamAcc > 1 && steam.length < 80) {
    steamAcc -= 1;
    steam.push({
      x: aim.x + (Math.random() - 0.5) * 90 * u,
      y: aim.y + (Math.random() - 0.5) * 24 * u,
      vx: (Math.random() - 0.5) * 14 * u,
      vy: (-36 - Math.random() * 44) * u,
      age: 0,
      life: 1.4 + Math.random() * 0.8,
      r: (10 + Math.random() * 10) * u,
    });
  }
  for (let i = steam.length - 1; i >= 0; i--) {
    const p = steam[i];
    p.age += dt;
    if (p.age > p.life) {
      steam.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  chipPsi.textContent = (flowing ? Math.round(112 + Math.sin(tNow * 9) * 6) : 0) + ' psi';
  chipJet.textContent = flowing ? 'FLOWING' : steam.length > 6 ? 'STEAMING' : 'STANDBY';
  chipSoak.textContent = Math.round(drench * 100) + '%';
}

// recoil envelope: pressure builds fast, peaks just after the jet opens, then the
// firefighter absorbs it and the line settles into its steady sway
function kickEnv() {
  if (!flowing) return 0;
  const x = Math.min(1, tf / KICK_RISE);
  const rise = x * x * (3 - 2 * x);
  return rise * Math.exp(-Math.max(0, tf - KICK_PEAK) / RECOIL_TAU);
}

function kickPx() {
  return RECOIL_AMP * u * kickEnv();
}

function gripPoint() {
  const press = flowing ? Math.min(1, tf * 4) : 0;
  const kick = kickPx();
  return { x: w * 0.4 - kick - (2 + 3 * press) * u, y: h * 0.5 - kick * 0.35 };
}

function aimDir(from) {
  const aim = aimPoint();
  const dx = aim.x - from.x;
  const dy = aim.y - from.y;
  const dl = Math.hypot(dx, dy) || 1;
  return { x: dx / dl, y: dy / dl };
}

function jetControl(tip, aim) {
  const mx = (tip.x + aim.x) / 2;
  const my = (tip.y + aim.y) / 2;
  const ax = aim.x - tip.x;
  const ay = aim.y - tip.y;
  const al = Math.hypot(ax, ay) || 1;
  const nx = -ay / al;
  const ny = ax / al;
  const whip = flowing
    ? RECOIL_AMP * 2.4 * u * Math.exp(-tf * 1.35) * Math.cos(6.283 * WHIP_HZ * tf) -
      kickPx() * 0.55 +
      WHIP_FLOOR * u * Math.sin(6.283 * 0.9 * tf + 1.2)
    : 0;
  return { x: mx + nx * whip, y: my + ny * whip + 22 * u };
}

function quadAt(p0, cp, p1, s) {
  const o = 1 - s;
  return {
    x: o * o * p0.x + 2 * o * s * cp.x + s * s * p1.x,
    y: o * o * p0.y + 2 * o * s * cp.y + s * s * p1.y,
  };
}

function quadTan(p0, cp, p1, s) {
  const o = 1 - s;
  return {
    x: 2 * o * (cp.x - p0.x) + 2 * s * (p1.x - cp.x),
    y: 2 * o * (cp.y - p0.y) + 2 * s * (p1.y - cp.y),
  };
}

function drawScene(t) {
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, '#0a0c12');
  sky.addColorStop(1, '#15121a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, ground + 1);

  ctx.fillStyle = '#cfd6e4';
  for (const s of stars) {
    ctx.globalAlpha = 0.22 + 0.2 * Math.sin(t * 1.7 + s[3] * 9);
    ctx.beginPath();
    ctx.arc(s[0], s[1], s[2], 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const aim = aimPoint();

  // fire glow washing the sky and the street
  const glow = ctx.createRadialGradient(w * 0.78, h * 0.42, 0, w * 0.78, h * 0.42, w * 0.42);
  glow.addColorStop(0, 'rgba(255, 122, 40, 0.14)');
  glow.addColorStop(1, 'rgba(255, 122, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // facade
  ctx.fillStyle = '#241a1f';
  ctx.fillRect(facade.x, facade.y, facade.w, facade.h);
  const shade = ctx.createLinearGradient(0, facade.y, 0, facade.y + facade.h);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
  ctx.fillStyle = shade;
  ctx.fillRect(facade.x, facade.y, facade.w, facade.h);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 1;
  for (let y = facade.y + 14 * u; y < facade.y + facade.h; y += 15 * u) {
    ctx.beginPath();
    ctx.moveTo(facade.x, y);
    ctx.lineTo(facade.x + facade.w, y);
    ctx.stroke();
  }
  // parapet
  ctx.fillStyle = '#2e2126';
  ctx.fillRect(facade.x - 8 * u, facade.y - 10 * u, facade.w + 16 * u, 12 * u);

  // windows
  for (const win of windows) {
    ctx.fillStyle = '#3a2b2b';
    ctx.fillRect(win.x - 4 * u, win.y - 6 * u, win.w + 8 * u, 7 * u);
    ctx.fillStyle = '#0d0a0e';
    ctx.fillRect(win.x, win.y, win.w, win.h);
    if (win.fire) {
      const f = Math.max(0, 0.7 + 0.3 * Math.sin(t * 5.3 + win.ph) + 0.08 * Math.sin(t * 13 + win.ph * 2));
      const intensity = f * (1 - win.douse);
      if (intensity > 0.02) {
        const g = ctx.createRadialGradient(
          win.x + win.w / 2, win.y + win.h * 0.62, 4,
          win.x + win.w / 2, win.y + win.h * 0.62, win.w * 0.62
        );
        g.addColorStop(0, 'rgba(255, 210, 122, ' + (0.95 * intensity).toFixed(3) + ')');
        g.addColorStop(0.5, 'rgba(255, 106, 30, ' + (0.7 * intensity).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(122, 30, 8, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(win.x, win.y, win.w, win.h);
        // glow spilling under the sill
        ctx.fillStyle = 'rgba(255, 130, 45, ' + (0.16 * intensity).toFixed(3) + ')';
        ctx.fillRect(win.x - 6 * u, win.y + win.h, win.w + 12 * u, 26 * u);
      }
      // blackened glass where the jet has done its work
      if (win.douse > 0.01) {
        ctx.fillStyle = 'rgba(6, 5, 7, ' + (0.85 * win.douse).toFixed(3) + ')';
        ctx.fillRect(win.x, win.y, win.w, win.h);
      }
    }
  }

  // the drenched, steaming black patch on the wall
  if (drench > 0.01) {
    const patchR = (70 + 150 * drench) * u;
    ctx.save();
    ctx.beginPath();
    ctx.rect(facade.x, facade.y, facade.w, facade.h);
    ctx.clip();
    const patch = ctx.createRadialGradient(aim.x, aim.y, 4, aim.x, aim.y, patchR);
    patch.addColorStop(0, 'rgba(8, 6, 8, ' + (0.88 * drench).toFixed(3) + ')');
    patch.addColorStop(1, 'rgba(8, 6, 8, 0)');
    ctx.fillStyle = patch;
    ctx.fillRect(aim.x - patchR, aim.y - patchR, patchR * 2, patchR * 2);
    ctx.strokeStyle = 'rgba(10, 8, 10, ' + (0.4 * drench).toFixed(3) + ')';
    ctx.lineWidth = 5 * u;
    for (let i = 0; i < 5; i++) {
      const sx = aim.x + (i - 2) * 16 * u;
      ctx.beginPath();
      ctx.moveTo(sx, aim.y + patchR * 0.4);
      ctx.lineTo(sx + (i % 2 ? 6 : -4) * u, aim.y + patchR * 0.4 + (60 + i * 22) * u * drench);
      ctx.stroke();
    }
    ctx.restore();
  }

  // street with warm reflections
  ctx.fillStyle = '#111318';
  ctx.fillRect(0, ground, w, h - ground);
  for (const win of windows) {
    if (!win.fire) continue;
    const f = Math.max(0, 0.7 + 0.3 * Math.sin(t * 5.3 + win.ph)) * (1 - win.douse);
    if (f < 0.05) continue;
    const ref = ctx.createLinearGradient(0, ground, 0, h);
    ref.addColorStop(0, 'rgba(255, 130, 45, ' + (0.14 * f).toFixed(3) + ')');
    ref.addColorStop(1, 'rgba(255, 130, 45, 0)');
    ctx.fillStyle = ref;
    ctx.fillRect(win.x, ground, win.w, h - ground);
  }
  if (drench > 0.05) {
    ctx.fillStyle = 'rgba(6, 10, 14, ' + (0.5 * drench).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(aim.x, ground + 14 * u, 110 * u * drench, 10 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // drifting smoke haze over the parapet
  ctx.fillStyle = 'rgba(30, 24, 28, 0.4)';
  for (let i = 0; i < 3; i++) {
    const hx = facade.x + facade.w * (0.2 + i * 0.3) + Math.sin(t * 0.5 + i * 2) * 24 * u;
    ctx.beginPath();
    ctx.ellipse(hx, facade.y - 18 * u + i * 6 * u, (60 + i * 26) * u, (16 + i * 6) * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFigureAndHose(t) {
  const press = flowing ? Math.min(1, tf * 4) : 0;
  const grip = gripPoint();
  const kick = kickPx();
  const lean = -0.055 * kickEnv();
  const fx = w * 0.2 - kick * 0.25;

  // hose from the bottom of the frame to the nozzle rear
  const ax = grip.x;
  const ay = grip.y;
  const p0 = { x: w * 0.47, y: h + 30 };
  const p2 = { x: ax - 6, y: ay + 8 };
  const bulge = (flowing ? (14 + 10 * Math.sin(t * 8)) * press : 4) * u + kick * 1.1;
  const mx = (p0.x + p2.x) / 2;
  const my = (p0.y + p2.y) / 2 + 40 * u;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#5e211c';
  ctx.lineWidth = 13 * u;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(mx + bulge, my, p2.x, p2.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(216, 96, 74, 0.35)';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(mx + bulge, my, p2.x, p2.y);
  ctx.stroke();
  ctx.fillStyle = '#8a6a34';
  for (const s of [0.35, 0.7]) {
    const q = quadAt(p0, { x: mx + bulge, y: my }, p2, s);
    ctx.beginPath();
    ctx.arc(q.x, q.y, 8 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // firefighter silhouette, lit from the fire side, braced against the recoil
  ctx.save();
  ctx.translate(fx, ground);
  ctx.rotate(lean);
  const coat = '#141a24';
  ctx.fillStyle = '#0d1016';
  ctx.fillRect(-30 * u, -26 * u, 24 * u, 26 * u);
  ctx.fillRect(4 * u, -26 * u, 26 * u, 26 * u);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-28 * u, -26 * u);
  ctx.lineTo(-24 * u, -120 * u);
  ctx.lineTo(22 * u, -120 * u);
  ctx.lineTo(30 * u, -26 * u);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-30 * u, -300 * u, 62 * u, 185 * u, 18 * u);
  ctx.fill();
  ctx.fillStyle = '#d9d4c8';
  ctx.beginPath();
  ctx.arc(2 * u, -318 * u, 30 * u, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(2 * u, -306 * u, 44 * u, 7 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // rim light from the burning wall
  ctx.strokeStyle = 'rgba(255, 150, 66, 0.55)';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(32 * u, -295 * u);
  ctx.lineTo(30 * u, -125 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(2 * u, -318 * u, 30 * u, -0.5, 0.6);
  ctx.stroke();
  // arms out to the grip (un-rotated back into the leaning body's frame)
  const wx = grip.x - fx;
  const wy = grip.y - ground;
  const cl = Math.cos(-lean);
  const sl = Math.sin(-lean);
  const gx = wx * cl - wy * sl;
  const gy = wx * sl + wy * cl;
  ctx.strokeStyle = coat;
  ctx.lineWidth = 11 * u;
  ctx.beginPath();
  ctx.moveTo(24 * u, -286 * u);
  ctx.quadraticCurveTo((24 + gx) / 2 * u, (-286 + gy) / 2 * u + 18 * u, gx - 8 * u, gy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(10 * u, -278 * u);
  ctx.quadraticCurveTo((10 + gx) / 2 * u, (-278 + gy) / 2 * u + 22 * u, gx - 4 * u, gy + 8 * u);
  ctx.stroke();
  ctx.fillStyle = '#0d1016';
  ctx.beginPath();
  ctx.arc(gx - 8 * u, gy, 7 * u, 0, Math.PI * 2);
  ctx.arc(gx - 4 * u, gy + 8 * u, 7 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // brass nozzle aimed at the burn point
  const dir = aimDir(grip);
  const ang = Math.atan2(dir.y, dir.x);
  ctx.save();
  ctx.translate(grip.x, grip.y);
  ctx.rotate(ang);
  ctx.fillStyle = '#8a6a34';
  ctx.beginPath();
  ctx.moveTo(0, -9 * u);
  ctx.lineTo(38 * u, -5 * u);
  ctx.lineTo(38 * u, 5 * u);
  ctx.lineTo(0, 9 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5e211c';
  ctx.fillRect(8 * u, -9 * u, 4 * u, 18 * u);
  ctx.fillStyle = '#d8d3c6';
  ctx.fillRect(33 * u, -5.5 * u, 4 * u, 11 * u);
  ctx.fillStyle = '#5e211c';
  ctx.fillRect(6 * u, -16 * u, 14 * u, 4 * u);
  ctx.restore();
}

function drawJet() {
  if (!flowing) return;
  const grip = gripPoint();
  const dir = aimDir(grip);
  const tip = { x: grip.x + dir.x * 38 * u, y: grip.y + dir.y * 38 * u };
  const aim = aimPoint();
  const cp = jetControl(tip, aim);
  ctx.lineCap = 'round';
  const passes = [
    [26 * u, 'rgba(214, 236, 255, 0.10)'],
    [14 * u, 'rgba(224, 242, 255, 0.28)'],
    [6.5 * u, 'rgba(240, 250, 255, 0.85)'],
    [2.5 * u, '#ffffff'],
  ];
  for (const pass of passes) {
    ctx.strokeStyle = pass[1];
    ctx.lineWidth = pass[0];
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(cp.x, cp.y, aim.x, aim.y);
    ctx.stroke();
  }
  // impact bloom
  ctx.fillStyle = 'rgba(235, 248, 255, 0.5)';
  ctx.beginPath();
  ctx.ellipse(aim.x, aim.y, 34 * u, 20 * u, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles() {
  ctx.fillStyle = '#ffb45e';
  for (const p of embers) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life) * 0.9;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#eef8ff';
  for (const p of drops) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of splash) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life) * 0.85;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of steam) {
    const fade = Math.sin(Math.PI * Math.min(1, p.age / p.life));
    ctx.globalAlpha = fade * 0.3;
    ctx.fillStyle = 'rgb(208, 214, 224)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + p.age * 26 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function draw(t) {
  drawScene(t);
  drawFigureAndHose(t);
  drawJet();
  drawParticles();
}

let prev = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - prev) / 1000));
  prev = nowMs;
  tNow = nowMs / 1000;
  step(dt);
  draw(tNow);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
