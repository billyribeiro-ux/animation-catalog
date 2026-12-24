import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.65,
  carryRadiusRatio: 0.255,
  carryCenterXRatio: 0.675,
  carryCenterYRatio: 0.5,
  dprCap: 1.5,
  spliceFeather: 2,
};

const canvas = document.getElementById('carry-canvas');
const ctx = canvas.getContext('2d');
const sceneB = document.getElementById('scene-b');
const copyA = document.getElementById('copy-a');
const copyMid = document.getElementById('copy-mid');
const copyB = document.getElementById('copy-b');
const hudDot = document.getElementById('hud-dot');
const hudReel = document.getElementById('hud-reel');
const hudTc = document.getElementById('hud-tc');
const footLabel = document.getElementById('foot-label');
const footRight = document.getElementById('foot-right');
const progressFill = document.getElementById('progress-fill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = { progress: 0 };
let viewW = 1280;
let viewH = 720;
let dpr = 1;

// Deterministic PRNG for stars, grain, stick marks, craters
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rngStars = mulberry32(19690720);
const STARS = Array.from({ length: 120 }, () => ({
  x: rngStars(),
  y: rngStars() * 0.72,
  r: 0.5 + rngStars() * 1.4,
  a: 0.25 + rngStars() * 0.7,
  twinkle: rngStars() * Math.PI * 2,
}));

const rngMarks = mulberry32(440912);
const STICK_MARKS = Array.from({ length: 46 }, () => {
  const ang = rngMarks() * Math.PI * 2;
  const dist = Math.sqrt(rngMarks()) * 0.36;
  return {
    x: Math.cos(ang) * dist,
    y: Math.sin(ang) * dist,
    len: 0.012 + rngMarks() * 0.025,
    a: rngMarks() * Math.PI,
    alpha: 0.08 + rngMarks() * 0.14,
  };
});

// Hand-composed lunar maria & craters in normalized [-1, 1] disc coordinates
const MARIA = [
  { x: -0.28, y: -0.22, rx: 0.34, ry: 0.26, rot: -0.35, a: 0.28 },
  { x: 0.16, y: -0.28, rx: 0.26, ry: 0.21, rot: 0.2, a: 0.24 },
  { x: -0.14, y: 0.08, rx: 0.28, ry: 0.2, rot: 0.45, a: 0.2 },
  { x: 0.3, y: 0.04, rx: 0.22, ry: 0.28, rot: -0.2, a: 0.25 },
  { x: -0.36, y: 0.24, rx: 0.19, ry: 0.15, rot: 0.15, a: 0.17 },
  { x: 0.04, y: -0.06, rx: 0.16, ry: 0.14, rot: -0.5, a: 0.16 },
];

const CRATERS = [
  { x: -0.18, y: 0.42, r: 0.11, depth: 0.34 },
  { x: -0.44, y: -0.06, r: 0.09, depth: 0.28 },
  { x: 0.26, y: 0.36, r: 0.13, depth: 0.32 },
  { x: 0.42, y: -0.22, r: 0.08, depth: 0.26 },
  { x: -0.04, y: -0.44, r: 0.07, depth: 0.24 },
  { x: 0.12, y: 0.12, r: 0.06, depth: 0.25 },
  { x: -0.32, y: -0.42, r: 0.065, depth: 0.24 },
  { x: 0.02, y: 0.28, r: 0.055, depth: 0.22 },
  { x: 0.48, y: 0.14, r: 0.06, depth: 0.23 },
  { x: -0.56, y: 0.22, r: 0.05, depth: 0.2 },
  { x: 0.22, y: -0.52, r: 0.055, depth: 0.21 },
  { x: -0.22, y: -0.12, r: 0.048, depth: 0.2 },
  { x: 0.56, y: -0.06, r: 0.042, depth: 0.19 },
  { x: -0.08, y: 0.62, r: 0.062, depth: 0.22 },
];

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function resize() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.dprCap);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(state.progress);
}

function drawStageBackdrop(cx, cy, r, p) {
  // Warm tungsten spotlight cone & stage risers (Scene A)
  const beam = ctx.createRadialGradient(cx, -viewH * 0.12, r * 0.2, cx, cy, Math.max(viewW, viewH) * 0.62);
  beam.addColorStop(0, `rgba(255, 206, 138, ${0.26 * (1 - p * 0.6)})`);
  beam.addColorStop(0.45, `rgba(232, 162, 84, ${0.09 * (1 - p * 0.5)})`);
  beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, 0);
  ctx.lineTo(cx + r * 0.72, 0);
  ctx.lineTo(cx + r * 2.15, viewH);
  ctx.lineTo(cx - r * 2.15, viewH);
  ctx.closePath();
  ctx.fill();

  // Subtle wooden stage floor slats & brass stand stem beneath drum
  const floorY = cy + r * 1.18;
  ctx.fillStyle = 'rgba(28, 16, 11, 0.78)';
  ctx.fillRect(0, floorY, viewW, viewH - floorY);

  const standGrad = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0);
  standGrad.addColorStop(0, '#3a342e');
  standGrad.addColorStop(0.45, '#d8d0c3');
  standGrad.addColorStop(0.75, '#8c8070');
  standGrad.addColorStop(1, '#2a241f');
  ctx.fillStyle = standGrad;
  ctx.fillRect(cx - 7, cy + r * 0.94, 14, viewH - (cy + r * 0.94));

  // Stand tripod collar
  ctx.fillStyle = '#2b241f';
  ctx.fillRect(cx - 18, cy + r * 1.06, 36, 10);
  ctx.strokeStyle = 'rgba(226, 210, 185, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy + r * 1.12);
  ctx.lineTo(cx - r * 0.62, viewH + 20);
  ctx.moveTo(cx + 14, cy + r * 1.12);
  ctx.lineTo(cx + r * 0.62, viewH + 20);
  ctx.stroke();

  // Subtle warm acoustic baffle arcs in upper right
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 162, 84, 0.14)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * (1.28 + i * 0.28), -Math.PI * 0.78, Math.PI * 0.16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawNightBackdrop(cx, cy, r, p) {
  // Subtle starfield on the night side (keep clear of intense left text contrast)
  for (const s of STARS) {
    const sx = s.x * viewW;
    const sy = s.y * viewH;
    const dx = sx - cx;
    const dy = sy - cy;
    if (dx * dx + dy * dy < (r * 1.08) * (r * 1.08)) continue;
    const alpha = s.a * (0.72 + 0.28 * Math.sin(s.twinkle + p * 5));
    ctx.fillStyle = `rgba(220, 232, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint atmospheric moon halo
  const halo = ctx.createRadialGradient(cx, cy, r * 0.92, cx, cy, r * 2.1);
  halo.addColorStop(0, 'rgba(182, 210, 255, 0.28)');
  halo.addColorStop(0.32, 'rgba(104, 146, 214, 0.12)');
  halo.addColorStop(1, 'rgba(8, 12, 24, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Layered alpine silhouette ridge
  const baseY = viewH * 0.81;
  ctx.fillStyle = '#0c1322';
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  ctx.lineTo(0, baseY - 12);
  ctx.lineTo(viewW * 0.16, baseY - 34);
  ctx.lineTo(viewW * 0.31, baseY - 10);
  ctx.lineTo(viewW * 0.48, baseY - 46);
  ctx.lineTo(viewW * 0.61, baseY - 18);
  ctx.lineTo(viewW * 0.72, baseY - 58);
  ctx.lineTo(viewW * 0.84, baseY - 22);
  ctx.lineTo(viewW * 0.94, baseY - 50);
  ctx.lineTo(viewW, baseY - 28);
  ctx.lineTo(viewW, viewH);
  ctx.closePath();
  ctx.fill();

  // Closer dark ridge & water horizon
  const waterY = viewH * 0.865;
  ctx.fillStyle = '#070c17';
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  ctx.lineTo(viewW * 0.2, waterY - 18);
  ctx.lineTo(viewW * 0.42, waterY - 6);
  ctx.lineTo(viewW * 0.66, waterY - 24);
  ctx.lineTo(viewW * 0.86, waterY - 10);
  ctx.lineTo(viewW, waterY - 16);
  ctx.lineTo(viewW, viewH);
  ctx.lineTo(0, viewH);
  ctx.closePath();
  ctx.fill();

  // Moon shimmer reflection bars on calm water below the moon
  const waterGrad = ctx.createLinearGradient(0, waterY, 0, viewH);
  waterGrad.addColorStop(0, '#0a1222');
  waterGrad.addColorStop(1, '#04070e');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterY, viewW, viewH - waterY);

  ctx.save();
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const ry = waterY + 6 + t * (viewH - waterY - 14);
    const rw = r * (0.28 + t * 0.62) * (0.8 + 0.2 * Math.sin(i * 2.1 + p * 6));
    ctx.fillStyle = `rgba(186, 212, 255, ${(0.22 * (1 - t * 0.65)).toFixed(3)})`;
    ctx.fillRect(cx - rw * 0.5, ry, rw, 1.8 + t * 1.4);
  }
  ctx.restore();
}

function drawSnareDrumhead(cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer drop shadow behind shell
  const shadow = ctx.createRadialGradient(8, 18, r * 0.85, 10, 22, r * 1.28);
  shadow.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(8, 18, r * 1.28, 0, Math.PI * 2);
  ctx.fill();

  // 10 tension lugs around the outer chrome hoop
  const lugCount = 10;
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.rotate(a);
    // Lug block
    const lugGrad = ctx.createLinearGradient(-11, -r * 1.12, 11, -r * 1.12);
    lugGrad.addColorStop(0, '#5a5045');
    lugGrad.addColorStop(0.42, '#f2ede4');
    lugGrad.addColorStop(0.65, '#9d8f7d');
    lugGrad.addColorStop(1, '#3d362f');
    ctx.fillStyle = lugGrad;
    ctx.beginPath();
    ctx.roundRect(-9, -r * 1.105, 18, r * 0.085, 4);
    ctx.fill();
    // Tension rod cap
    ctx.fillStyle = '#e7dfd2';
    ctx.beginPath();
    ctx.arc(0, -r * 1.09, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#403830';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Outer chrome rim / hoop
  const rimGrad = ctx.createLinearGradient(-r, -r, r, r);
  rimGrad.addColorStop(0, '#f4efe6');
  rimGrad.addColorStop(0.22, '#9a8e7c');
  rimGrad.addColorStop(0.48, '#fffaf0');
  rimGrad.addColorStop(0.75, '#685e52');
  rimGrad.addColorStop(1, '#d6ccb9');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.035, 0, Math.PI * 2);
  ctx.fill();

  // Inner dark lip shadow
  ctx.fillStyle = '#2d241c';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.968, 0, Math.PI * 2);
  ctx.fill();

  // Warm coated calfskin drumhead
  const headGrad = ctx.createRadialGradient(-r * 0.24, -r * 0.28, r * 0.08, 0, 0, r * 0.96);
  headGrad.addColorStop(0, '#fbf3e1');
  headGrad.addColorStop(0.55, '#ead8b8');
  headGrad.addColorStop(0.86, '#cfb58d');
  headGrad.addColorStop(1, '#a98c63');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.955, 0, Math.PI * 2);
  ctx.fill();

  // Center brushed wear patina
  const wear = ctx.createRadialGradient(0, 0, r * 0.04, 0, 0, r * 0.42);
  wear.addColorStop(0, 'rgba(130, 108, 82, 0.24)');
  wear.addColorStop(0.6, 'rgba(130, 108, 82, 0.09)');
  wear.addColorStop(1, 'rgba(130, 108, 82, 0)');
  ctx.fillStyle = wear;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
  ctx.fill();

  // Subtle concentric snare wire hint & coated ring
  ctx.strokeStyle = 'rgba(110, 88, 62, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.87, 0, Math.PI * 2);
  ctx.stroke();

  // Drumstick strike scuffs
  for (const m of STICK_MARKS) {
    ctx.save();
    ctx.translate(m.x * r, m.y * r);
    ctx.rotate(m.a);
    ctx.fillStyle = `rgba(92, 74, 54, ${m.alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, m.len * r, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Printed vintage maker stamp at top of drumhead
  ctx.fillStyle = 'rgba(48, 36, 26, 0.72)';
  ctx.textAlign = 'center';
  ctx.font = '700 10px "Inter Var", sans-serif';
  ctx.fillText('LUDWIG · WEATHER MASTER', 0, -r * 0.68);
  ctx.font = '500 8px "Inter Var", sans-serif';
  ctx.fillStyle = 'rgba(72, 54, 38, 0.58)';
  ctx.fillText('COATED HEAVY · 14"', 0, -r * 0.58);

  // Inner rim bevel highlight
  ctx.strokeStyle = 'rgba(255, 250, 236, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.955, Math.PI * 0.85, Math.PI * 1.68);
  ctx.stroke();

  // Two resting hickory drumsticks angled cleanly inside the lower-right side
  drawDrumstick(-r * 0.12, r * 0.18, r * 1.18, -0.38);
  drawDrumstick(r * 0.08, r * 0.06, r * 1.14, 0.48);

  ctx.restore();
}

function drawDrumstick(tipX, tipY, length, angle) {
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(angle);

  // Soft cast shadow on drumhead
  ctx.fillStyle = 'rgba(48, 32, 18, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(length, 14);
  ctx.lineTo(length, 3);
  ctx.lineTo(0, 1);
  ctx.closePath();
  ctx.fill();

  const stickGrad = ctx.createLinearGradient(0, -6, 0, 6);
  stickGrad.addColorStop(0, '#f0d4a4');
  stickGrad.addColorStop(0.5, '#c89b62');
  stickGrad.addColorStop(1, '#7a542d');
  ctx.fillStyle = stickGrad;
  ctx.beginPath();
  ctx.moveTo(6, -3);
  ctx.lineTo(length, -6.5);
  ctx.arc(length, 0, 6.5, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(6, 3);
  ctx.closePath();
  ctx.fill();

  // Acorn tip
  ctx.fillStyle = '#e7c58c';
  ctx.beginPath();
  ctx.ellipse(3, 0, 7.5, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMoon(cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft luminous corona tightly wrapping lunar limb
  const glow = ctx.createRadialGradient(0, 0, r * 0.94, 0, 0, r * 1.18);
  glow.addColorStop(0, 'rgba(218, 232, 255, 0.45)');
  glow.addColorStop(1, 'rgba(130, 168, 230, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
  ctx.fill();

  // Clip interior to exact carried circle radius
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.985, 0, Math.PI * 2);
  ctx.clip();

  const baseGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.26, r * 0.08, 0, 0, r * 1.02);
  baseGrad.addColorStop(0, '#f4f6fb');
  baseGrad.addColorStop(0.56, '#d1d8e6');
  baseGrad.addColorStop(0.86, '#9ba8be');
  baseGrad.addColorStop(1, '#5d6b84');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  // Maria dark basalt plains
  for (const m of MARIA) {
    ctx.save();
    ctx.translate(m.x * r, m.y * r);
    ctx.rotate(m.rot);
    const mg = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(m.rx, m.ry) * r);
    mg.addColorStop(0, `rgba(74, 86, 108, ${m.a})`);
    mg.addColorStop(0.7, `rgba(88, 100, 124, ${(m.a * 0.55).toFixed(3)})`);
    mg.addColorStop(1, 'rgba(88, 100, 124, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.ellipse(0, 0, m.rx * r, m.ry * r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sculpted craters with rim highlight and shadow bowl
  for (const c of CRATERS) {
    const cr = c.r * r;
    const x = c.x * r;
    const y = c.y * r;
    // Shadow side
    ctx.fillStyle = `rgba(54, 65, 86, ${c.depth})`;
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 2);
    ctx.fill();
    // Lit floor shifted down-right
    ctx.fillStyle = `rgba(218, 226, 240, ${(c.depth * 0.72).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x + cr * 0.14, y + cr * 0.16, cr * 0.84, 0, Math.PI * 2);
    ctx.fill();
    // Bright northwest rim arc
    ctx.strokeStyle = `rgba(248, 250, 255, ${(c.depth * 0.95).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, cr * 0.1);
    ctx.beginPath();
    ctx.arc(x, y, cr * 0.96, Math.PI * 0.82, Math.PI * 1.72);
    ctx.stroke();
  }

  // Subtle limb darkening terminator
  const limb = ctx.createRadialGradient(-r * 0.12, -r * 0.12, r * 0.55, 0, 0, r * 1.02);
  limb.addColorStop(0, 'rgba(0,0,0,0)');
  limb.addColorStop(0.84, 'rgba(20, 30, 52, 0.16)');
  limb.addColorStop(1, 'rgba(10, 16, 30, 0.44)');
  ctx.fillStyle = limb;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  ctx.restore();

  // Crisp bright lunar edge
  ctx.strokeStyle = 'rgba(228, 238, 255, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.985, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawMatchCutReticle(cx, cy, r, midStrength, cutX) {
  if (midStrength <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = midStrength;

  // Vertical splice line passing right through the aligned disc center
  const lineGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  lineGrad.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
  lineGrad.addColorStop(0.14, 'rgba(255, 255, 255, 0.88)');
  lineGrad.addColorStop(0.86, 'rgba(255, 255, 255, 0.88)');
  lineGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cutX, 0);
  ctx.lineTo(cutX, viewH);
  ctx.stroke();

  // Outer dashed alignment ring proving the two circles share exact geometry
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.92)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Solid compass registration ring slightly tighter
  ctx.strokeStyle = 'rgba(232, 162, 84, 0.85)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.045, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(158, 192, 245, 0.9)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.045, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // Cardinal registration ticks
  const tickInner = r * 1.09;
  const tickOuter = r * 1.21;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * tickInner, cy + Math.sin(ang) * tickInner);
    ctx.lineTo(cx + Math.cos(ang) * tickOuter, cy + Math.sin(ang) * tickOuter);
    ctx.stroke();
  }

  // Subtle corner film-splice diamond notches at top & bottom of disc
  const label = 'Ø LOCKED · MATCH CUT';
  ctx.font = '600 10px "Inter Var", sans-serif';
  const tw = ctx.measureText(label).width;
  const chipW = tw + 22;
  const chipH = 24;
  const chipX = cx - chipW / 2;
  const chipY = cy - r * 1.32 - chipH / 2;
  ctx.fillStyle = 'rgba(10, 12, 18, 0.86)';
  ctx.beginPath();
  ctx.roundRect(chipX, chipY, chipW, chipH, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#f7f4ee';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, chipY + chipH / 2 + 0.5);

  // Small clean side badges identifying left=drum / right=moon
  const drawSideTag = (text, x, y, align, color) => {
    ctx.fillStyle = color;
    ctx.font = '600 10px "Inter Var", sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  };
  drawSideTag('OUTGOING · DRUM', cx - r * 1.26, cy, 'right', '#f2bd7c');
  drawSideTag('INCOMING · MOON', cx + r * 1.26, cy, 'left', '#b4cff9');

  ctx.restore();
}

function render(rawP) {
  const p = clamp01(rawP);
  const cx = viewW * CONFIG.carryCenterXRatio;
  const cy = viewH * CONFIG.carryCenterYRatio;
  const baseR = Math.min(viewW, viewH) * CONFIG.carryRadiusRatio;

  // Wipe edge travels from right off-screen -> dead-center of the carried circle at p=0.5 -> left off-screen
  // Right-to-left optical splice reveals Scene B on the right side first so left copy transitions cleanly
  const cutX =
    p <= 0.5
      ? viewW + 40 - smoothstep(0.08, 0.5, p) * (viewW + 40 - cx)
      : cx - smoothstep(0.5, 0.92, p) * (cx + 40);

  const midStrength = Math.sin(clamp01((p - 0.2) / 0.6) * Math.PI);
  const r = baseR * (1 + midStrength * 0.025);

  // Update DOM clip-path for Scene B background layer
  const clipLeftPct = clamp01(cutX / viewW) * 100;
  sceneB.style.clipPath = `inset(0 0 0 ${clipLeftPct.toFixed(3)}%)`;

  // Update editorial copy cross-choreography (never overlapping!)
  const aOp = 1 - smoothstep(0.14, 0.34, p);
  const midOp = smoothstep(0.32, 0.44, p) * (1 - smoothstep(0.56, 0.68, p));
  const bOp = smoothstep(0.66, 0.86, p);

  copyA.style.opacity = aOp.toFixed(3);
  copyA.style.transform = `translateY(${(-50 - (1 - aOp) * 12).toFixed(2)}%)`;
  copyMid.style.opacity = midOp.toFixed(3);
  copyMid.style.transform = `translateY(${(-50 + (0.5 - p) * 24).toFixed(2)}%)`;
  copyB.style.opacity = bOp.toFixed(3);
  copyB.style.transform = `translateY(${(-50 + (1 - bOp) * 12).toFixed(2)}%)`;

  // HUD readouts
  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;
  const frameNum = Math.round(p * 24)
    .toString()
    .padStart(2, '0');
  if (p < 0.38) {
    hudDot.style.background = '#e8a254';
    hudDot.style.boxShadow = '0 0 12px rgba(232,162,84,0.7)';
    hudReel.textContent = 'REEL A · SOUNDSTAGE 04';
    hudTc.textContent = `00:01:14:${frameNum} · CUT 00/01`;
    footLabel.textContent = 'OUTGOING · SNARE DRUMHEAD';
    footRight.textContent = 'SCROLL TO CUT';
  } else if (p <= 0.62) {
    hudDot.style.background = '#f4f1ea';
    hudDot.style.boxShadow = '0 0 12px rgba(255,255,255,0.75)';
    hudReel.textContent = 'SPLICE · ALIGNMENT LOCK';
    hudTc.textContent = `00:01:14:12 · MATCH LOCK`;
    footLabel.textContent = 'CARRIED CIRCLE · 1 : 1 ALIGNMENT';
    footRight.textContent = 'HOLDING SHAPE';
  } else {
    hudDot.style.background = '#9ec0f5';
    hudDot.style.boxShadow = '0 0 12px rgba(158,192,245,0.75)';
    hudReel.textContent = 'REEL B · OBSERVATORY';
    hudTc.textContent = `00:03:40:${frameNum} · CUT 01/01`;
    footLabel.textContent = 'INCOMING · FULL MOON';
    footRight.textContent = 'CUT COMPLETE';
  }

  // Clear and paint full stage on canvas
  ctx.clearRect(0, 0, viewW, viewH);

  // Left side (Scene A)
  if (cutX > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, cutX, viewH);
    ctx.clip();
    drawStageBackdrop(cx, cy, r, p);
    drawSnareDrumhead(cx, cy, r);
    ctx.restore();
  }

  // Right side (Scene B)
  if (cutX < viewW) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(cutX, 0, viewW - cutX, viewH);
    ctx.clip();
    drawNightBackdrop(cx, cy, r, p);
    drawMoon(cx, cy, r);
    ctx.restore();
  }

  // Alignment reticle & splice line at mid-cut
  drawMatchCutReticle(cx, cy, r, midStrength, cutX);
}

resize();
window.addEventListener('resize', resize);

if (reducedMotion) {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      state.progress = self.progress < 0.5 ? 0 : 1;
      render(state.progress);
    },
  });
} else {
  gsap.to(state, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: () => render(state.progress),
  });
}
