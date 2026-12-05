/**
 * Mountaintop observatory waking at dusk, drawn as a cutaway dome. The sky deepens and
 * the stars come out; the slit shutter rolls open along its curved rail, the telescope
 * slews from its park position to the target star with a red working lamp lit, settles
 * with a small overshoot, and locks — a green guide laser fades in and the brass plaque
 * types the target designation. A meteor crosses during the hold. The whole night is a
 * pure function of the clock and loops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_S = 10.8; // seconds for the full dusk-to-lock night
const SHUTTER_T = 3.1; // seconds the slit shutter takes to roll open
const SLEW_T = 2; // seconds the telescope takes to swing to target
const LASER_T = 0.8; // seconds the guide laser takes to fade in
const TYPE_T = 1.2; // seconds the plaque takes to type each line
const METEOR_AT = 5.9; // loop second the meteor crosses
const STAR_N = 46; // stars in the sky
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SANS = '"Inter Var", "Inter", sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const halo = makeGlow('#cfe2ff');
const laserGlow = makeGlow('#8affd0');
const lampGlow = makeGlow('#ff7a5c');
const moonGlow = makeGlow('#dfe6ff');

let W = 1;
let H = 1;
const G = {};

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const mix = (a, b, p) => a.map((v, i) => Math.round(v + (b[i] - v) * p));
const rgb = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const rad = (deg) => (deg * Math.PI) / 180;
let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function makeGlow(colour) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  grd.addColorStop(0, colour);
  grd.addColorStop(0.4, `${colour}88`);
  grd.addColorStop(1, `${colour}00`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 96, 96);
  return c;
}

const STARS = Array.from({ length: STAR_N }, (_, i) => ({
  x: rand(),
  y: rand() * 0.6,
  r: 0.8 + rand() * 1.5,
  birth: (i / STAR_N) * 0.8,
  tw: rand() * 6.28,
}));

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  G.C = { x: W * 0.56, y: H * 0.74 };
  G.R = W * 0.19;
  G.shell = H * 0.036;
  G.P = { x: W * 0.545, y: H * 0.615 };
  G.tube = W * 0.1875;
  G.S = { x: W * 0.8, y: H * 0.17 };
  G.floor = H * 0.80;
  G.plaque = { x: W * 0.055, y: H * 0.845, w: W * 0.26, h: H * 0.105 };
  G.targetAngle = Math.atan2(G.P.y - G.S.y, G.S.x - G.P.x);
}

function shutterPos(t) {
  const T = t % LOOP_S;
  if (T < 1.5) return 0;
  if (T < 1.5 + SHUTTER_T) return easeInOut((T - 1.5) / SHUTTER_T);
  if (T < 9.9) return 1;
  return 1 - easeInOut((T - 9.9) / 0.8);
}

function scopeAngle(t) {
  const T = t % LOOP_S;
  const park = 0.1;
  const target = G.targetAngle;
  if (T < 4.6 - SLEW_T) return park;
  if (T < 4.6) return park + (target - park) * easeInOut((T - (4.6 - SLEW_T)) / SLEW_T);
  if (T < 5.2) {
    const k = (T - 4.6) / 0.6;
    return target - 0.05 * (1 - k) * Math.cos(k * 5.5);
  }
  if (T < 9.9) return target;
  return target + (park - target) * easeInOut(clamp((T - 9.9) / 0.7));
}

function laserAlpha(t) {
  const T = t % LOOP_S;
  if (T < 5.2 || T > 9.9) return 0;
  if (T < 5.2 + LASER_T) return easeInOut((T - 5.2) / LASER_T);
  if (T < 9.7) return 1;
  return 1 - easeInOut((T - 9.7) / 0.2);
}

function lockAlpha(t) {
  const T = t % LOOP_S;
  return clamp((T - 4.6) / 0.6);
}

function lampAlpha(t) {
  const T = t % LOOP_S;
  if (T < 2.6 || T > 5.4) return 0;
  if (T < 3) return (T - 2.6) / 0.4;
  if (T < 4.8) return 1;
  return 1 - (T - 4.8) / 0.6;
}

function duskLevel(t) {
  const T = t % LOOP_S;
  if (T < 1.5) return 0.1 + (T / 1.5) * 0.14;
  if (T < 1.5 + SHUTTER_T) return 0.24 + easeInOut((T - 1.5) / SHUTTER_T) * 0.48;
  if (T < 6) return 0.72 + easeInOut((T - 1.5 - SHUTTER_T) / 1.4) * 0.28;
  if (T < 9.7) return 1;
  return 1 - easeInOut((T - 9.7) / (LOOP_S - 9.7)) * 0.9;
}

function drawSky(t, dusk) {
  const top = mix([74, 58, 94], [16, 20, 44], dusk);
  const mid = mix([138, 90, 90], [28, 35, 64], dusk);
  const horizon = mix([217, 142, 95], [53, 64, 94], dusk);
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.9);
  sky.addColorStop(0, rgb(top));
  sky.addColorStop(0.55, rgb(mid));
  sky.addColorStop(0.85, rgb(horizon));
  sky.addColorStop(1, rgb(mix(horizon, [30, 30, 50], 0.4)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const moonA = clamp((dusk - 0.16) * 1.7);
  if (moonA > 0.02) {
    const mx = W * 0.62;
    const my = H * 0.085;
    ctx.globalAlpha = moonA;
    ctx.drawImage(moonGlow, mx - 62, my - 62, 124, 124);
    ctx.fillStyle = '#eef0ff';
    ctx.beginPath();
    ctx.arc(mx, my, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgb(top);
    ctx.beginPath();
    ctx.arc(mx + 6, my - 4, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  STARS.forEach((st) => {
    const a = clamp((dusk - st.birth) / 0.25);
    if (a <= 0.02) return;
    ctx.globalAlpha = a * (0.55 + 0.45 * Math.sin(t * 2.2 + st.tw));
    ctx.fillStyle = '#e8eeff';
    ctx.beginPath();
    ctx.arc(st.x * W, st.y * H, st.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  const T = t % LOOP_S;
  const age = T - METEOR_AT;
  if (age > 0 && age < 0.7) {
    const mx = W * 0.86 - age * 260;
    const my = H * 0.09 + age * 210;
    const a = Math.sin((age / 0.7) * Math.PI);
    ctx.strokeStyle = `rgba(220, 235, 255, ${a * 0.85})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + 52, my - 42);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTargetStar(t, la, dusk) {
  const { x, y } = G.S;
  const vis = clamp((dusk - 0.35) * 3);
  if (vis <= 0.02) return;
  ctx.globalAlpha = vis;
  ctx.drawImage(halo, x - 26, y - 26, 52, 52);
  const pulse = 1 + (la > 0.1 ? Math.sin(t * 3) * 0.25 : 0);
  ctx.fillStyle = '#f4f8ff';
  ctx.beginPath();
  ctx.arc(x, y, 3 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(220, 235, 255, ${0.8 * vis * (la > 0.1 ? 1 : 0.55)})`;
  ctx.lineWidth = 1.4;
  const gl = 13 * pulse;
  ctx.beginPath();
  ctx.moveTo(x - gl, y);
  ctx.lineTo(x + gl, y);
  ctx.moveTo(x, y - gl);
  ctx.lineTo(x, y + gl);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawLandscape(t, dusk) {
  ctx.fillStyle = rgb(mix([46, 36, 66], [30, 26, 50], dusk));
  ctx.beginPath();
  ctx.moveTo(0, H * 0.74);
  ctx.quadraticCurveTo(W * 0.2, H * 0.68, W * 0.42, H * 0.72);
  ctx.quadraticCurveTo(W * 0.62, H * 0.75, W * 0.8, H * 0.7);
  ctx.quadraticCurveTo(W * 0.92, H * 0.68, W, H * 0.72);
  ctx.lineTo(W, H * 0.84);
  ctx.lineTo(0, H * 0.84);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgb(mix([30, 24, 46], [20, 17, 34], dusk));
  ctx.beginPath();
  ctx.moveTo(0, H * 0.79);
  ctx.quadraticCurveTo(W * 0.3, H * 0.75, W * 0.55, H * 0.79);
  ctx.quadraticCurveTo(W * 0.8, H * 0.82, W, H * 0.8);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const px = W * (0.06 + i * 0.14);
    const base = H * 0.8 - i * 3;
    const h = H * (0.05 + (i % 3) * 0.012);
    ctx.fillStyle = rgb(mix([22, 17, 36], [14, 12, 26], dusk));
    ctx.beginPath();
    ctx.moveTo(px - h * 0.32, base);
    ctx.lineTo(px, base - h);
    ctx.lineTo(px + h * 0.32, base);
    ctx.closePath();
    ctx.fill();
  }
}

function slitPath(rOuter, rInner, a0, a1) {
  ctx.beginPath();
  ctx.arc(G.C.x, G.C.y, rOuter, rad(-a1), rad(-a0), false);
  ctx.arc(G.C.x, G.C.y, rInner, rad(-a0), rad(-a1), true);
  ctx.closePath();
}

function drawDome(t, dusk) {
  const C = G.C;
  const R = G.R;
  const sh = G.shell;

  ctx.fillStyle = '#191428';
  ctx.beginPath();
  ctx.arc(C.x, C.y, R - sh * 0.5, 0, Math.PI * 2, false);
  ctx.fill();
  ctx.fillStyle = '#221a36';
  ctx.fillRect(C.x - R + 4, C.y - H * 0.012, R * 2 - 8, H * 0.024);

  // telescope
  const th = scopeAngle(t);
  ctx.save();
  ctx.translate(G.P.x, G.P.y);
  ctx.fillStyle = '#241d33';
  ctx.beginPath();
  ctx.moveTo(-18, G.floor - G.P.y);
  ctx.lineTo(-8, -24);
  ctx.lineTo(8, -24);
  ctx.lineTo(18, G.floor - G.P.y);
  ctx.closePath();
  ctx.fill();
  ctx.rotate(-th);
  ctx.fillStyle = '#3d3458';
  ctx.beginPath();
  ctx.roundRect(-G.tube * 0.34, -15, G.tube, 30, 13);
  ctx.fill();
  ctx.strokeStyle = '#5a4d80';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190, 180, 225, 0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-G.tube * 0.34 + 14, -10);
  ctx.lineTo(G.tube * 0.66 - 14, -10);
  ctx.stroke();
  ctx.fillStyle = '#191327';
  ctx.beginPath();
  ctx.roundRect(-G.tube * 0.34 + 10, -15, 26, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#151020';
  ctx.beginPath();
  ctx.ellipse(G.tube * 0.66, 0, 6, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d4f80';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#241d33';
  ctx.fillRect(-G.tube * 0.34 - 26, -9, 28, 18);
  ctx.restore();
  ctx.fillStyle = '#2c2440';
  ctx.beginPath();
  ctx.arc(G.P.x, G.P.y, 8, 0, Math.PI * 2);
  ctx.fill();

  // red working lamp
  const lamp = lampAlpha(t);
  if (lamp > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(C.x, C.y, R - sh * 0.5, Math.PI, 0);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = `rgba(255, 62, 48, ${0.1 * lamp})`;
    ctx.fillRect(C.x - R, C.y - R, R * 2, R);
    ctx.restore();
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5);
    ctx.drawImage(lampGlow, C.x - R * 0.62 - 16, C.y - R * 0.42 - 16, 32, 32);
    ctx.globalAlpha = 1;
  }

  // slit opening: sky shows through
  ctx.save();
  slitPath(R + sh * 0.5, R - sh * 0.5, 38, 72);
  ctx.clip();
  const top = mix([74, 58, 94], [16, 20, 44], dusk);
  const mid = mix([138, 90, 90], [28, 35, 64], dusk);
  const horizon = mix([217, 142, 95], [53, 64, 94], dusk);
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.9);
  sky.addColorStop(0, rgb(top));
  sky.addColorStop(0.55, rgb(mid));
  sky.addColorStop(0.85, rgb(horizon));
  sky.addColorStop(1, rgb(mix(horizon, [30, 30, 50], 0.4)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  STARS.forEach((st) => {
    const a = clamp((dusk - st.birth) / 0.25);
    if (a <= 0.02) return;
    ctx.globalAlpha = a * (0.55 + 0.45 * Math.sin(t * 2.2 + st.tw));
    ctx.fillStyle = '#e8eeff';
    ctx.beginPath();
    ctx.arc(st.x * W, st.y * H, st.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  const warm = ctx.createLinearGradient(0, C.y - R, 0, C.y - R * 0.1);
  warm.addColorStop(0, 'rgba(255, 175, 95, 0)');
  warm.addColorStop(1, 'rgba(255, 175, 95, 0.26)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // warm light on the slit jambs, spilling from the control room
  ctx.strokeStyle = 'rgba(255, 205, 140, 0.7)';
  ctx.lineWidth = 3;
  [38, 72].forEach((a) => {
    const c = Math.cos(rad(a));
    const s = Math.sin(rad(a));
    ctx.beginPath();
    ctx.moveTo(C.x + c * (R - sh * 0.5), C.y - s * (R - sh * 0.5));
    ctx.lineTo(C.x + c * (R + sh * 0.5), C.y - s * (R + sh * 0.5));
    ctx.stroke();
  });

  // shutter rolls along the slit
  const s = shutterPos(t);
  if (s < 0.995) {
    ctx.save();
    slitPath(R + sh * 0.55, R - sh * 0.55, 37, 73);
    ctx.clip();
    const a0 = 38 + s * 38;
    ctx.beginPath();
    ctx.arc(C.x, C.y, R + sh * 0.55, rad(-a0 - 34), rad(-a0), false);
    ctx.arc(C.x, C.y, R - sh * 0.55, rad(-a0), rad(-a0 - 34), true);
    ctx.closePath();
    ctx.fillStyle = '#4a3f66';
    ctx.fill();
    ctx.strokeStyle = '#6a5b92';
    ctx.lineWidth = 2;
    [-10, 0, 10].forEach((off) => {
      ctx.beginPath();
      ctx.arc(C.x, C.y, R + off, rad(-a0 - 32), rad(-a0 - 2), false);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(230, 200, 150, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(C.x, C.y, R + sh * 0.3, rad(-a0 - 2), rad(-a0 + 2), false);
    ctx.stroke();
    ctx.restore();
  }

  // shell
  ctx.strokeStyle = '#3a3050';
  ctx.lineWidth = sh;
  ctx.beginPath();
  ctx.arc(C.x, C.y, R, rad(-38), rad(288), false);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150, 128, 190, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(C.x, C.y, R - sh * 0.5 + 1, rad(-38), rad(288), false);
  ctx.stroke();

  // moonlit rim along the crown
  ctx.strokeStyle = 'rgba(200, 212, 244, 0.16)';
  ctx.lineWidth = sh;
  ctx.beginPath();
  ctx.arc(C.x, C.y, R, rad(-155), rad(-25), false);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220, 230, 252, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(C.x, C.y, R + sh * 0.42, rad(-145), rad(-40), false);
  ctx.stroke();

  // drum + control room window
  ctx.fillStyle = '#221b33';
  ctx.fillRect(C.x - R + 4, C.y, R * 2 - 8, H * 0.02);
  ctx.strokeStyle = 'rgba(122, 100, 158, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(C.x - R + 4, C.y, R * 2 - 8, H * 0.02);
  const lock = lockAlpha(t);
  const wa = (0.5 + 0.18 * Math.sin(t * 4.4)) * (1 - 0.55 * lock);
  ctx.fillStyle = `rgba(232, 160, 92, ${wa})`;
  ctx.fillRect(C.x + R * 0.52, C.y + H * 0.028, 30, 16);
  ctx.strokeStyle = 'rgba(20, 16, 34, 0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(C.x + R * 0.52, C.y + H * 0.028, 30, 16);
}

function drawLaser(t, la) {
  if (la <= 0.01) return;
  const th = scopeAngle(t);
  const ex = G.P.x + Math.cos(th) * G.tube * 0.66;
  const ey = G.P.y - Math.sin(th) * G.tube * 0.66;
  ctx.drawImage(laserGlow, ex - 20, ey - 20, 40, 40);
  ctx.strokeStyle = `rgba(138, 255, 208, ${la * 0.18})`;
  ctx.lineWidth = 5 + Math.sin(t * 7) * 1.2;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(G.S.x, G.S.y);
  ctx.stroke();
  ctx.strokeStyle = `rgba(216, 255, 233, ${la * 0.85})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawPlaque(t, la) {
  if (la <= 0.02) return;
  const p = G.plaque;
  ctx.globalAlpha = la;
  ctx.fillStyle = '#a98544';
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 8);
  ctx.fill();
  ctx.strokeStyle = '#5d4720';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#5d4720';
  [[p.x + 10, p.y + 10], [p.x + p.w - 10, p.y + p.h - 10]].forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#4a3410';
  ctx.font = `600 ${Math.round(Math.max(10, H * 0.014))}px ${SANS}`;
  ctx.letterSpacing = '3px';
  ctx.fillText('TARGET LOCKED', p.x + p.w * 0.07, p.y + p.h * 0.3);
  ctx.letterSpacing = '0px';
  const T = t % LOOP_S;
  const fs = Math.round(Math.max(12, H * 0.019));
  ctx.font = `500 ${fs}px ${MONO}`;
  ctx.fillStyle = '#2e2410';
  const line1 = 'NGC 891 — THE SILVER SLIVER';
  const n1 = Math.floor(clamp((T - 5.9) / TYPE_T) * line1.length);
  ctx.fillText(line1.slice(0, n1), p.x + p.w * 0.07, p.y + p.h * 0.58);
  if (n1 < line1.length && T > 5.9 && T % 0.9 < 0.55) {
    const wch = ctx.measureText(line1.slice(0, n1)).width;
    ctx.fillRect(p.x + p.w * 0.07 + wch + 3, p.y + p.h * 0.58 - fs * 0.85, fs * 0.55, fs * 1.05);
  }
  const fs2 = Math.round(Math.max(10, H * 0.015));
  ctx.font = `500 ${fs2}px ${MONO}`;
  ctx.fillStyle = '#4a3a20';
  const line2 = 'RA 02h 22.5m · +42° 21′ · EXP 300 s';
  const n2 = Math.floor(clamp((T - 5.9 - TYPE_T - 0.3) / TYPE_T) * line2.length);
  ctx.fillText(line2.slice(0, n2), p.x + p.w * 0.07, p.y + p.h * 0.84);
  ctx.globalAlpha = 1;
}

function render(t) {
  const T = t % LOOP_S;
  const dusk = duskLevel(t);
  const la = laserAlpha(t);
  drawSky(t, dusk);
  drawTargetStar(t, la, dusk);
  drawLandscape(t, dusk);
  drawDome(t, dusk);
  drawLaser(t, la);
  drawPlaque(t, lockAlpha(t));
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
