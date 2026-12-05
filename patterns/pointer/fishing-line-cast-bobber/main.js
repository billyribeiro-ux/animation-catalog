/**
 * Press to cast. A rod silhouette at the left throws the line in a low arc to the press
 * point; the bobber splashes down with expanding ripple rings and droplets, then settles
 * into a slow bob. Fish shadows wander under the surface and one curious fish circles the
 * float — every pass twitch the bobber like a nibble before the fish darts off.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WATERLINE = 0.38; // water starts this far down the hero
const CAST_TIME = 0.5; // seconds for the cast arc to reach the press point
const REEL_TIME = 0.34; // seconds to reel the float back before a new cast
const RING_LIFE = 2.4; // seconds a ripple ring lives
const SPLASH_RINGS = 4; // rings spawned per splash
const BOB_PERIOD = 1.7; // seconds per bob once the float has settled
const BOB_AMP = 5; // resting bob amplitude in px
const FISH_COUNT = 3; // fish shadows under the surface
const CIRCLE_RADIUS = 88; // how closely the curious fish patrols the bobber
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
let wl = 0; // waterline in px
const treeHeights = [];

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  wl = H * WATERLINE;
  treeHeights.length = 0;
  let s = 17;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let x = -10; x < W + 40; x += 26 + rand() * 30) treeHeights.push({ x, h: 16 + rand() * 34 });
}
window.addEventListener('resize', resize);
resize();

const rodTip = () => ({ x: W * 0.1, y: H * 0.3 });

// hang -> cast -> float -> (reel -> cast) ...
let mode = 'hang';
let castT = 0;
let castFrom = { x: 0, y: 0 };
let castCtrl = { x: 0, y: 0 };
let castTo = { x: 0, y: 0 };
let floatPos = { x: 0, y: 0 };
let landedAt = -10;
let twitchT = 0;
let ambientRingAt = 0;
const rings = [];
const drops = [];
const fishes = [];

function seedFish() {
  fishes.length = 0;
  for (let i = 0; i < FISH_COUNT; i++) {
    fishes.push({
      x: W * (0.25 + Math.random() * 0.6),
      y: wl + (H - wl) * (0.2 + Math.random() * 0.6),
      heading: Math.random() * Math.PI * 2,
      speed: 24 + Math.random() * 20,
      phase: Math.random() * Math.PI * 2,
      curious: i === 0,
      orbit: Math.random() * Math.PI * 2,
      dartT: 0,
    });
  }
}
seedFish();

function clampToWater(x, y) {
  return {
    x: Math.max(W * 0.14, Math.min(W * 0.95, x)),
    y: Math.max(wl + 40, Math.min(H - 40, y)),
  };
}

function splash(x, y, t) {
  for (let i = 0; i < SPLASH_RINGS; i++) rings.push({ x, y, born: t + i * 0.14, big: i === 0 });
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const v = 130 + Math.random() * 220;
    drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
  }
}

function startCast(to, t) {
  mode = 'cast';
  castT = 0;
  castFrom = rodTip();
  castTo = to;
  const dist = Math.hypot(to.x - castFrom.x, to.y - castFrom.y);
  castCtrl = {
    x: (castFrom.x + to.x) / 2,
    y: Math.min(castFrom.y, to.y) - H * 0.14 - dist * 0.12,
  };
  void t;
}

hero.addEventListener('pointerdown', (event) => {
  const target = clampToWater(event.clientX, event.clientY);
  if (mode === 'float') {
    // Reel in quickly, then cast to the new spot from the rod.
    pendingTarget = target;
    mode = 'reel';
    castT = 0;
  } else if (mode === 'hang') {
    startCast(target, performance.now() / 1000);
  }
});
let pendingTarget = null;

function bezier(u, a, c, b) {
  const v = 1 - u;
  return v * v * a + 2 * v * u * c + u * u * b;
}

function bobberPosition(t) {
  if (mode === 'cast') {
    const u = Math.min(1, castT / CAST_TIME);
    const e = 1 - (1 - u) * (1 - u);
    return { x: bezier(e, castFrom.x, castCtrl.x, castTo.x), y: bezier(e, castFrom.y, castCtrl.y, castTo.y) };
  }
  if (mode === 'reel') {
    const u = Math.min(1, castT / REEL_TIME);
    const tip = rodTip();
    return { x: floatPos.x + (tip.x - floatPos.x) * u, y: floatPos.y + (tip.y - floatPos.y) * u };
  }
  if (mode === 'hang') {
    const tip = rodTip();
    const sway = Math.sin(t * 1.1) * 26;
    return { x: tip.x + sway, y: tip.y + 74 };
  }
  // floating: bob decaying from the splash into the resting rhythm, plus nibble twitches
  const age = t - landedAt;
  const amp = BOB_AMP + 26 * Math.exp(-age * 1.5);
  let y = floatPos.y + Math.sin((t * Math.PI * 2) / BOB_PERIOD) * amp;
  let tilt = 0;
  if (twitchT > 0) {
    y -= Math.sin(twitchT * 46) * 3.6 * twitchT;
    tilt = Math.sin(twitchT * 38) * 0.3 * twitchT;
  }
  return { x: floatPos.x, y, tilt };
}

function update(dt, t) {
  if (mode === 'cast') {
    castT += dt;
    if (castT >= CAST_TIME) {
      mode = 'float';
      floatPos = { x: castTo.x, y: castTo.y };
      landedAt = t;
      ambientRingAt = t + 1.6;
      splash(floatPos.x, floatPos.y, t);
    }
  } else if (mode === 'reel') {
    castT += dt;
    if (castT >= REEL_TIME && pendingTarget) {
      const to = pendingTarget;
      pendingTarget = null;
      startCast(to, t);
    }
  }

  if (twitchT > 0) twitchT = Math.max(0, twitchT - dt * 1.8);
  if (mode === 'float' && t > ambientRingAt) {
    rings.push({ x: floatPos.x, y: floatPos.y, born: t, big: false });
    ambientRingAt = t + 2.8;
  }

  for (let i = rings.length - 1; i >= 0; i--) if (t - rings[i].born > RING_LIFE) rings.splice(i, 1);
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.vy += 1500 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.life -= dt / 0.9;
    if (d.life <= 0 || d.y > H) drops.splice(i, 1);
  }

  const bobber = bobberPosition(t);
  for (const f of fishes) {
    if (f.curious && (mode === 'float' || mode === 'reel')) {
      if (f.dartT > 0) {
        f.dartT -= dt;
        f.x += Math.cos(f.heading) * f.speed * 3 * dt;
        f.y += Math.sin(f.heading) * f.speed * 3 * dt;
      } else {
        f.orbit += dt * 0.85;
        const tx = bobber.x + Math.cos(f.orbit) * CIRCLE_RADIUS;
        const ty = bobber.y + Math.sin(f.orbit) * CIRCLE_RADIUS * 0.4;
        const k = Math.min(1, dt * 0.9);
        f.x += (tx - f.x) * k;
        f.y += (ty - f.y) * k;
        f.heading = f.orbit + Math.PI;
        if (Math.hypot(f.x - bobber.x, f.y - bobber.y) < 34) {
          twitchT = 1;
          rings.push({ x: bobber.x, y: bobber.y, born: t, big: false });
          f.dartT = 1.2;
          f.heading = Math.atan2(f.y - bobber.y, f.x - bobber.x);
        }
      }
    } else {
      f.heading += Math.sin(t * 0.32 + f.phase) * 0.5 * dt;
      f.x += Math.cos(f.heading) * f.speed * dt;
      f.y += Math.sin(f.heading) * f.speed * dt;
      if (f.x < W * 0.16 || f.x > W * 0.96) f.heading = Math.PI - f.heading;
      if (f.y < wl + 30 || f.y > H - 26) f.heading = -f.heading;
      f.x = Math.max(W * 0.1, Math.min(W * 0.98, f.x));
      f.y = Math.max(wl + 22, Math.min(H - 20, f.y));
    }
  }
}

function drawFish(f, t) {
  const wig = Math.sin(t * 5 + f.phase) * 0.12;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.heading + wig);
  ctx.fillStyle = 'rgba(7, 20, 28, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.lineTo(-22, -5 + wig * 14);
  ctx.lineTo(-22, 5 + wig * 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBobber(x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = 'rgba(240, 250, 252, 0.95)';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(0, 0, 9, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f6f2ec';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(0, -17);
  ctx.stroke();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(0, -17, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function render(t) {
  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, wl);
  sky.addColorStop(0, '#22384a');
  sky.addColorStop(0.72, '#5c7691');
  sky.addColorStop(1, '#d9a05b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, wl);

  // Low sun and its halo
  const sunX = W * 0.72;
  const sunY = wl - 6;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.34);
  halo.addColorStop(0, 'rgba(255, 214, 150, 0.75)');
  halo.addColorStop(0.35, 'rgba(255, 190, 120, 0.28)');
  halo.addColorStop(1, 'rgba(255, 190, 120, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, wl);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 14, 0, Math.PI * 2);
  ctx.fill();

  // Pine silhouette on the horizon
  ctx.fillStyle = '#101c26';
  for (const tr of treeHeights) {
    ctx.beginPath();
    ctx.moveTo(tr.x - 13, wl);
    ctx.lineTo(tr.x, wl - tr.h);
    ctx.lineTo(tr.x + 13, wl);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(0, wl - 3, W, 3);

  // Water
  const water = ctx.createLinearGradient(0, wl, 0, H);
  water.addColorStop(0, '#245061');
  water.addColorStop(1, '#0a1d29');
  ctx.fillStyle = water;
  ctx.fillRect(0, wl, W, H - wl);

  // Sun reflection: shimmering dashes falling toward the viewer
  for (let i = 0; i < 22; i++) {
    const y = wl + 10 + i * ((H - wl) / 24);
    const w = 90 * Math.exp(-i * 0.11) * (0.6 + 0.4 * Math.sin(t * 2.1 + i * 1.3));
    if (w < 6) continue;
    ctx.fillStyle = 'rgba(255, 202, 138, 0.12)';
    ctx.fillRect(sunX - w / 2 + Math.sin(t * 1.3 + i) * 7, y, w, 2.5);
  }

  // Drifting shimmer streaks
  ctx.fillStyle = 'rgba(214, 236, 244, 0.05)';
  for (let i = 0; i < 16; i++) {
    const yy = wl + ((i * 97 + t * 9) % (H - wl - 20)) + 10;
    const xx = (i * 173 + t * 12 * (i % 2 === 0 ? 1 : -0.6)) % (W + 140) - 70;
    ctx.fillRect(xx, yy, 60 + (i % 5) * 22, 1.6);
  }

  // Fish under the surface
  for (const f of fishes) drawFish(f, t);

  // Ripple rings, squashed for perspective
  for (const r of rings) {
    const age = (t - r.born) / RING_LIFE;
    if (age < 0) continue;
    const k = Math.min(1, age);
    const e = 1 - (1 - k) * (1 - k);
    const maxR = r.big ? 95 : 36;
    ctx.strokeStyle = `rgba(223, 240, 244, ${(1 - k) * 0.5})`;
    ctx.lineWidth = r.big ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, e * maxR, e * maxR * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Line, rod, bobber
  const tip = rodTip();
  const bobber = bobberPosition(t);
  ctx.strokeStyle = 'rgba(232, 242, 246, 0.75)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  if (mode === 'float') {
    ctx.quadraticCurveTo((tip.x + bobber.x) / 2, (tip.y + bobber.y) / 2 + 30, bobber.x, bobber.y - 6);
  } else {
    ctx.lineTo(bobber.x, bobber.y - 6);
  }
  ctx.stroke();

  // Rod silhouette from the bottom-left corner
  ctx.strokeStyle = '#1b2831';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(W * 0.015, H * 1.02);
  ctx.quadraticCurveTo(W * 0.045, H * 0.62, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#2c3e4a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(W * 0.05, H * 0.68);
  ctx.quadraticCurveTo(W * 0.075, H * 0.46, tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = '#141f28';
  ctx.beginPath();
  ctx.arc(W * 0.055, H * 0.82, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a4e5c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(W * 0.055, H * 0.82, 6.5, 0, Math.PI * 2);
  ctx.stroke();

  // Float shadow, then the float
  ctx.fillStyle = 'rgba(6, 16, 23, 0.4)';
  ctx.beginPath();
  ctx.ellipse(bobber.x, bobber.y + 5, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  drawBobber(bobber.x, bobber.y, bobber.tilt || 0);

  // Splash droplets
  for (const d of drops) {
    ctx.fillStyle = `rgba(226, 244, 250, ${Math.max(0, d.life) * 0.85})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  update(dt, t);
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
