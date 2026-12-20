/**
 * Nessie humps wake. A moody loch at dawn: a press makes three dark humps surface and
 * glide one slow pass across the grey water (the cursor steers the pass while it runs),
 * then all three dive together with a splash and rings that spread wide. Between passes
 * the beast patrols as a shadow under the surface.
 */

// --- Tunables --------------------------------------------------------------------------------
const RISE_T = 0.30;    // seconds to break the surface
const GLIDE_T = 0.85;   // seconds of the slow pass
const GLIDE_RUN = 255;  // length of the pass (scene units)
const DIVE_T = 0.62;    // seconds to go under, front hump first
const SPLASH_AT = 0.16; // dive fraction when the splash bursts
const CROWN_T = 1.05;   // seconds the splash crown stands before it settles
const RING_AT = [0.30, 0.55, 0.85]; // dive fractions when each ring is born
const RING_LIFE = 1.7;  // seconds a ring lives
const RING_MAX = 300;   // final ring radius (scene units)
const WATER_Y = 0.645;  // line the beast swims on, share of the height
const BOB = 4;          // bob of the humps (scene units)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const beastEl = document.querySelector('[data-beast]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const outBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));

let W = 1, H = 1, u = 1, HOR = 0, WATERY = 0;
let skyGrad = null, waterGrad = null, moonSprite = null, shadowSprite = null;
let farRidge = [], nearRidge = [], ripplesFar = [], ripplesNear = [], moonGlints = [];

let phase = 'under', phaseT0 = 0, x0 = 0, dir = -1, diveX = 0, steer = 0;
let rings = [], drops = [], foam = null, crown = null, shadowBlend = null;
let flags = { splash: false, rings: [false, false, false] };
let lastChip = '';

function makeSprite(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  const g = c.getContext('2d');
  draw(g, c.width, c.height);
  return c;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = clamp(Math.min(W / 1280, H / 720), 0.3, 1.25);
  HOR = H * 0.47;
  WATERY = H * WATER_Y;

  skyGrad = ctx.createLinearGradient(0, 0, 0, HOR);
  skyGrad.addColorStop(0, '#262e3a');
  skyGrad.addColorStop(1, '#525d72');
  waterGrad = ctx.createLinearGradient(0, HOR, 0, H);
  waterGrad.addColorStop(0, '#4a566e');
  waterGrad.addColorStop(1, '#131822');

  let s = 9;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  farRidge = [];
  for (let i = 0; i <= 9; i++) farRidge.push([(W * i) / 9, HOR - (14 + rnd() * 26) * u]);
  nearRidge = [];
  for (let i = 0; i <= 7; i++) nearRidge.push([(W * i) / 7, HOR - (4 + rnd() * 14) * u]);

  ripplesFar = [];
  ripplesNear = [];
  for (let y = HOR + 16 * u; y < H - 6; y += (12 + 30 * Math.pow((y - HOR) / (H - HOR), 2)) * u) {
    const row = { y, amp: (y - HOR) / (H - HOR), ph: rnd() * 10 };
    if (y > WATERY + 46 * u) ripplesNear.push(row);
    else ripplesFar.push(row);
  }

  moonSprite = makeSprite(140 * u, 140 * u, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const halo = g.createRadialGradient(cx, cy, 0, cx, cy, w / 2);
    halo.addColorStop(0, 'rgba(217, 223, 234, 0.30)');
    halo.addColorStop(0.45, 'rgba(217, 223, 234, 0.10)');
    halo.addColorStop(1, 'rgba(217, 223, 234, 0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, w, h);
    g.beginPath();
    g.arc(cx, cy, 26 * u, 0, Math.PI * 2);
    g.fillStyle = '#d9dfea';
    g.fill();
  });
  shadowSprite = makeSprite(220 * u, 70 * u, (g, w, h) => {
    g.translate(w / 2, h / 2);
    g.scale(1, h / w);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    grad.addColorStop(0, 'rgba(8, 12, 20, 0.9)');
    grad.addColorStop(1, 'rgba(8, 12, 20, 0)');
    g.fillStyle = grad;
    g.fillRect(-w / 2, -w / 2, w, w);
  });
  // the moon's path on the water: soft broken glints that fade with their
  // distance from the moon — bright and tight just under the horizon, wider
  // and fainter as the water comes toward the viewer. No straight edges.
  moonGlints = [];
  let s2 = 23;
  const rnd2 = () => ((s2 = (s2 * 16807) % 2147483647) / 2147483647);
  const moonX = W * 0.82;
  for (let y = HOR + 8 * u; y < H - 12 * u; y += (10 + (34 * (y - HOR)) / (H - HOR)) * u) {
    const depth = (y - HOR) / (H - HOR);
    const fade = Math.pow(1 - depth, 1.4);
    const n = 1 + Math.round(rnd2() * (2.2 - depth));
    const spread = (24 + 200 * depth) * u;
    for (let k = 0; k < n; k++) {
      const dx = (rnd2() * 2 - 1) * spread;
      const across = 1 - Math.min(1, Math.abs(dx) / (spread + 40 * u));
      moonGlints.push({
        x: moonX + dx,
        y,
        len: (14 + rnd2() * 64) * u * (0.45 + 0.55 * fade),
        a: (0.07 + 0.3 * fade) * (0.35 + 0.65 * across),
        ph: rnd2() * 6.28,
        sp: 0.6 + rnd2() * 1.1,
        lw: (1.4 + 2.4 * (1 - depth)) * u,
      });
    }
  }
}

function headX(now) {
  if (phase === 'rise') return x0;
  if (phase === 'glide') {
    const p = Math.min(1, (now - phaseT0) / (GLIDE_T * 1000));
    return x0 + dir * GLIDE_RUN * u * easeInOut(p) + steer;
  }
  if (phase === 'dive') return diveX;
  return 0;
}

function startDive(now) {
  diveX = headX(now);
  phase = 'dive';
  phaseT0 = now;
  flags = { splash: false, rings: [false, false, false] };
}

window.addEventListener('pointerdown', (e) => {
  const now = performance.now();
  if (phase === 'under') {
    x0 = clamp(e.clientX, W * 0.3, W * 0.66);
    dir = x0 > W * 0.52 ? -1 : 1;
    steer = 0;
    phase = 'rise';
    phaseT0 = now;
    flags = { splash: false, rings: [false, false, false] };
  } else if (phase === 'rise' || phase === 'glide') {
    startDive(now);
  }
});

function update(now, dt) {
  if (phase === 'rise' && now - phaseT0 > RISE_T * 1000) {
    phase = 'glide';
    phaseT0 = now;
  } else if (phase === 'glide') {
    if (ptr.has) {
      const base = x0 + dir * GLIDE_RUN * u * easeInOut(Math.min(1, (now - phaseT0) / (GLIDE_T * 1000)));
      steer += (clamp(ptr.x - base, -140 * u, 140 * u) - steer) * Math.min(1, dt * 2);
    }
    if (now - phaseT0 > GLIDE_T * 1000) startDive(now);
  } else if (phase === 'dive') {
    const p = (now - phaseT0) / (DIVE_T * 1000);
    if (!flags.splash && p >= SPLASH_AT) {
      flags.splash = true;
      crown = { x: diveX, born: now };
      foam = { x: diveX, born: now };
      for (let i = 0; i < 26; i++) {
        drops.push({
          x: diveX + (Math.random() * 2 - 1) * 34 * u,
          y: WATERY - 6 * u,
          vx: (Math.random() * 2 - 1) * 340 * u,
          vy: -(320 + Math.random() * 320) * u,
          r: (2.6 + Math.random() * 2.6) * u,
          born: now,
        });
      }
    }
    for (let i = 0; i < RING_AT.length; i++) {
      if (!flags.rings[i] && p >= RING_AT[i]) {
        flags.rings[i] = true;
        rings.push({ x: diveX, born: now });
      }
    }
    if (p >= 1) {
      phase = 'under';
      shadowBlend = { x: diveX, t0: now };
    }
  }

  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.vy += 1400 * u * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if ((now - d.born) / 1000 > 1.3 || d.y > WATERY + 8 * u) drops.splice(i, 1);
  }
  rings = rings.filter((r) => (now - r.born) / (RING_LIFE * 1000) < 1);
  if (foam && (now - foam.born) / 1600 >= 1) foam = null;
  if (crown && (now - crown.born) / (CROWN_T * 1000) >= 1) crown = null;

  const chip = phase === 'under' ? 'SUBMERGED' : phase === 'dive' ? 'DIVING' : 'SURFACED';
  if (chip !== lastChip) {
    beastEl.textContent = chip;
    lastChip = chip;
  }
}

const ptr = { x: 0, y: 0, has: false };
window.addEventListener('pointermove', (e) => {
  ptr.x = e.clientX;
  ptr.y = e.clientY;
  ptr.has = true;
});

function humpF(i, now) {
  if (phase === 'under') return 0;
  if (phase === 'rise') {
    const p = (now - phaseT0) / (RISE_T * 1000);
    return outBack(clamp((p - i * 0.2) / 0.62, 0, 1));
  }
  if (phase === 'glide') return 1;
  const p = (now - phaseT0) / (DIVE_T * 1000);
  const f = clamp((p - i * 0.14) / 0.52, 0, 1);
  return 1 - f * f * (3 - 2 * f);
}

function drawRipples(rows, tt) {
  ctx.lineCap = 'round';
  for (const r of rows) {
    const alpha = 0.05 + 0.15 * r.amp;
    ctx.strokeStyle = `rgba(165, 182, 205, ${alpha.toFixed(3)})`;
    ctx.lineWidth = (1 + 1.8 * r.amp) * u;
    const n = 2 + Math.round(3 * r.amp);
    const len = (40 + 80 * r.amp) * u;
    for (let k = 0; k < n; k++) {
      const drift = (tt * (6 + 10 * r.amp) + r.ph * (37 + k * 13)) % (W + len);
      const cx = ((k + 0.5) / n) * W + Math.sin(tt * 0.25 + r.ph + k * 1.7) * 30 * u + drift;
      const x = ((cx % (W + len)) + W + len) % (W + len) - len / 2;
      ctx.beginPath();
      ctx.moveTo(x, r.y);
      ctx.lineTo(x + len, r.y);
      ctx.stroke();
    }
  }
}

function draw(now) {
  const tt = now / 1000;
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, HOR + 1);
  ctx.drawImage(moonSprite, W * 0.82 - moonSprite.width / 2, H * 0.11 - moonSprite.height / 2);

  ctx.fillStyle = '#3a4456';
  ctx.beginPath();
  ctx.moveTo(0, HOR);
  for (const p of farRidge) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(W, HOR);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#272f3d';
  ctx.beginPath();
  ctx.moveTo(0, HOR);
  for (const p of nearRidge) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(W, HOR);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(207, 214, 226, 0.10)';
  ctx.fillRect(0, HOR - 16 * u, W, 16 * u);
  ctx.fillStyle = 'rgba(207, 214, 226, 0.06)';
  ctx.fillRect(0, HOR - 8 * u, W, 8 * u);

  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, HOR, W, H - HOR);
  ctx.lineCap = 'round';
  for (const gl of moonGlints) {
    const tw = 0.72 + 0.28 * Math.sin(tt * gl.sp + gl.ph);
    ctx.strokeStyle = `rgba(214, 222, 234, ${(gl.a * tw).toFixed(3)})`;
    ctx.lineWidth = gl.lw;
    ctx.beginPath();
    ctx.moveTo(gl.x - gl.len / 2, gl.y);
    ctx.lineTo(gl.x + gl.len / 2, gl.y);
    ctx.stroke();
  }
  drawRipples(ripplesFar, tt);

  if (phase === 'under') {
    const patrol = W * (0.5 + 0.27 * Math.sin(tt * 0.13));
    let px = patrol;
    if (shadowBlend) {
      const k = Math.min(1, (now - shadowBlend.t0) / 4000);
      px = shadowBlend.x + (patrol - shadowBlend.x) * k;
      if (k >= 1) shadowBlend = null;
    }
    ctx.globalAlpha = 0.38;
    ctx.drawImage(shadowSprite, px - shadowSprite.width / 2, WATERY + 26 * u - shadowSprite.height / 2);
    ctx.globalAlpha = 1;
  }

  // wake: two clean bright V arms spreading astern, and a foam line along the waterline
  const head = headX(now);
  const diveP = phase === 'dive' ? (now - phaseT0) / (DIVE_T * 1000) : 0;
  const wakeFade = phase === 'glide' ? 1 : phase === 'dive' ? Math.max(0, 1 - diveP / 0.3) : 0;
  if (wakeFade > 0) {
    const rearX = head - dir * 470 * u;
    const noseX = head + dir * 195 * u;
    const tailX = rearX - dir * 250 * u;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(199, 213, 231, ${(0.62 * wakeFade).toFixed(3)})`;
    ctx.lineWidth = 3.5 * u;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(rearX, WATERY + s * 3 * u);
      ctx.quadraticCurveTo(rearX - dir * 110 * u, WATERY + s * 16 * u, tailX, WATERY + s * 54 * u);
      ctx.stroke();
    }
    const foamGrad = ctx.createLinearGradient(noseX, 0, tailX, 0);
    foamGrad.addColorStop(0, `rgba(226, 235, 245, ${(0.42 * wakeFade).toFixed(3)})`);
    foamGrad.addColorStop(0.45, `rgba(226, 235, 245, ${(0.3 * wakeFade).toFixed(3)})`);
    foamGrad.addColorStop(1, 'rgba(226, 235, 245, 0)');
    ctx.strokeStyle = foamGrad;
    ctx.lineWidth = 6 * u;
    ctx.beginPath();
    ctx.moveTo(noseX, WATERY + u);
    ctx.lineTo(tailX, WATERY + u);
    ctx.stroke();
  }

  // the beast
  const HMAX = [150, 185, 130], HW = [118, 136, 104];
  const geo = [];
  for (let i = 0; i < 3; i++) {
    const f = humpF(i, now);
    if (f <= 0.01) { geo.push(null); continue; }
    const xi = head - dir * i * 185 * u;
    const cx = phase === 'dive' ? xi + (diveX - xi) * Math.min(1, ((now - phaseT0) / (DIVE_T * 1000)) * 2.5) * 0.3 : xi;
    const bob = Math.sin(tt * 4.2 + i * 1.1) * BOB * u * (phase === 'glide' ? 1 : 0.4);
    geo.push({ cx, f, h: HMAX[i] * u * f, w: HW[i] * u * (0.75 + 0.25 * f), bob });
  }
  ctx.beginPath();
  ctx.moveTo(head + dir * 195 * u, WATERY);
  for (let i = 2; i >= 0; i--) {
    const g = geo[i];
    if (!g) continue;
    const peak = WATERY - g.h - g.bob;
    ctx.lineTo(g.cx + g.w, WATERY);
    ctx.bezierCurveTo(g.cx + g.w, peak, g.cx + g.w * 0.55, peak, g.cx, peak);
    ctx.bezierCurveTo(g.cx - g.w * 0.55, peak, g.cx - g.w, peak, g.cx - g.w, WATERY);
  }
  ctx.lineTo(head - dir * 130 * u, WATERY);
  ctx.closePath();
  ctx.fillStyle = '#10141d';
  ctx.fill();
  for (const g of geo) {
    if (!g || g.f <= 0.25) continue;
    const peak = WATERY - g.h - g.bob;
    ctx.beginPath();
    ctx.moveTo(g.cx - g.w * 0.78, WATERY - g.h * 0.3);
    ctx.quadraticCurveTo(g.cx - g.w * 0.5, peak + g.h * 0.06, g.cx, peak + 2 * u);
    ctx.strokeStyle = `rgba(61, 76, 100, ${(0.75 * g.f).toFixed(3)})`;
    ctx.lineWidth = 3 * u;
    ctx.stroke();
  }

  drawRipples(ripplesNear, tt);

  for (const r of rings) {
    const p = (now - r.born) / (RING_LIFE * 1000);
    const rx = (26 + (RING_MAX - 26) * outCubic(p)) * u;
    const ry = rx * (0.3 - 0.1 * p);
    ctx.beginPath();
    ctx.ellipse(r.x, WATERY + 3 * u, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(216, 226, 238, ${(0.8 * (1 - p)).toFixed(3)})`;
    ctx.lineWidth = 4.5 * u * (1 - 0.45 * p);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r.x, WATERY + 3 * u, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(216, 226, 238, ${(0.32 * (1 - p)).toFixed(3)})`;
    ctx.lineWidth = 2 * u * (1 - 0.4 * p);
    ctx.stroke();
  }
  if (foam) {
    const p = (now - foam.born) / 1600;
    ctx.beginPath();
    ctx.ellipse(foam.x, WATERY + 2 * u, (55 + 130 * p) * u, (55 + 130 * p) * u * 0.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(223, 232, 242, ${(0.3 * (1 - p)).toFixed(3)})`;
    ctx.fill();
  }
  if (crown) {
    const p = (now - crown.born) / (CROWN_T * 1000);
    const rise = p < 0.34 ? outCubic(p / 0.34) : 1 - 0.5 * ((p - 0.34) / 0.66);
    const fade = 1 - clamp((p - 0.5) / 0.5, 0, 1);
    const a = 0.9 * fade;
    ctx.lineCap = 'round';
    for (let k = 0; k < 9; k++) {
      const t = k / 4 - 1;
      const ang = (-90 + t * 44) * (Math.PI / 180);
      const len = (34 + 54 * (1 - t * t)) * u * rise;
      const bx = crown.x + t * 30 * u;
      const ex = bx + Math.cos(ang) * len;
      const ey = WATERY + 4 * u + Math.sin(ang) * len;
      ctx.strokeStyle = `rgba(233, 240, 248, ${a.toFixed(3)})`;
      ctx.lineWidth = (7 - 3.6 * Math.abs(t)) * u;
      ctx.beginPath();
      ctx.moveTo(bx, WATERY + 4 * u);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex, ey, (2.2 + 1.6 * (1 - Math.abs(t))) * u, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(236, 243, 250, ${(a * 0.85).toFixed(3)})`;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(crown.x, WATERY + 3 * u, (46 + 30 * p) * u, (46 + 30 * p) * u * 0.26, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(236, 243, 250, ${(0.75 * fade).toFixed(3)})`;
    ctx.lineWidth = 5 * u;
    ctx.stroke();
  }
  for (const d of drops) {
    const p = Math.min(1, (now - d.born) / 1200);
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(233, 239, 247, ${(1 - p).toFixed(3)})`;
    ctx.fill();
  }
}

window.addEventListener('resize', layout);
layout();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(now, dt);
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
