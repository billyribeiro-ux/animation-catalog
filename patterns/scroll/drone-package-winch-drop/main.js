import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const HOVER_START = 0.28;
const RELEASE_AT = 0.68;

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

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

const rand = mulberry32(70421);

// Grass blade pool for vivid radial rotor-wash rippling
const GRASS = Array.from({ length: 340 }, (_, i) => {
  const row = i % 3;
  return {
    x: i / 339 + (rand() - 0.5) * 0.012,
    depth: row, // 0 back, 1 mid, 2 front
    h: 18 + row * 7 + rand() * 14,
    lean: (rand() - 0.5) * 0.22,
    phase: rand() * Math.PI * 2,
    tone: rand(),
  };
});

// Tiny garden wildflowers / clover specks
const FLOWERS = Array.from({ length: 28 }, () => ({
  x: 0.04 + rand() * 0.88,
  depth: rand(),
  size: 2.2 + rand() * 2.2,
  color: rand() > 0.45 ? '#fff8df' : rand() > 0.4 ? '#f2c14e' : '#e89d9b',
}));

// Soft cumulus clouds drifting subtly across morning sky
const CLOUDS = [
  { x: 0.24, y: 0.24, s: 0.92, speed: 0.04 },
  { x: 0.56, y: 0.14, s: 0.78, speed: 0.06 },
  { x: 0.73, y: 0.34, s: 1.05, speed: 0.035 },
];

// Downwash air ribbon seeds
const WASH_LINES = Array.from({ length: 14 }, (_, i) => ({
  offset: (i / 13) * 2 - 1,
  phase: rand(),
  speed: 0.8 + rand() * 0.5,
}));

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const headlineEl = document.getElementById('headline');
const subcopyEl = document.getElementById('subcopy');
const valAlt = document.getElementById('val-alt');
const valTether = document.getElementById('val-tether');
const valLatch = document.getElementById('val-latch');
const phaseItems = Array.from(document.querySelectorAll('.phase-item'));

let vw = 1280;
let vh = 720;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  vw = window.innerWidth;
  vh = window.innerHeight;
  canvas.width = Math.max(1, Math.round(vw * dpr));
  canvas.height = Math.max(1, Math.round(vh * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Compute physical drone / tether / package kinematics from scroll progress p
function getFlightState(p) {
  const dropZoneX = vw * 0.52;
  const groundY = vh * 0.785;

  let droneX, droneY, pitchDeg, tetherLen, boxX, boxY, boxTilt, latchOpen, washPower, altM;

  if (p < HOVER_START) {
    // Phase 1: Descending gracefully over the garden from upper-left
    const u = smoothstep(0, HOVER_START, p);
    droneX = lerp(vw * 0.34, dropZoneX, u);
    droneY = lerp(vh * 0.30, vh * 0.285, u);
    pitchDeg = lerp(11, 1.5, u);
    tetherLen = 0;
    boxX = droneX;
    boxY = droneY + 34;
    boxTilt = pitchDeg * 0.7;
    latchOpen = 0;
    washPower = lerp(0.18, 0.55, u);
    altM = lerp(14.2, 6.4, u);
  } else if (p < RELEASE_AT) {
    // Phase 2: Hovering over target, winch lowering package on swaying tether
    const u = (p - HOVER_START) / (RELEASE_AT - HOVER_START);
    const sway = Math.sin(u * Math.PI * 3.1) * (1 - u * 0.35) * 18;
    const microBob = Math.sin(u * Math.PI * 4) * 4;
    droneX = dropZoneX + Math.sin(u * Math.PI * 2) * 5;
    droneY = vh * 0.285 + microBob;
    pitchDeg = Math.cos(u * Math.PI * 2) * 1.4;
    // At p=0.50 -> u ≈ 0.55 -> box is clearly suspended mid-air on a long swaying tether!
    const maxLen = groundY - droneY - 46;
    const extend = easeInOut(clamp(u / 0.94));
    tetherLen = lerp(14, maxLen, extend);
    boxX = droneX + sway;
    boxY = droneY + 26 + tetherLen;
    boxTilt = sway * 0.42;
    latchOpen = smoothstep(0.9, 1.0, u);
    washPower = 0.85 + Math.sin(u * Math.PI) * 0.22;
    altM = 6.4 + microBob * 0.04;
  } else {
    // Phase 3: Released! Box sits settled, tether retracts, drone banks & climbs away upper-right
    const u = (p - RELEASE_AT) / (1 - RELEASE_AT);
    const climb = easeInOut(u);
    droneX = lerp(dropZoneX, vw * 0.82, climb);
    droneY = lerp(vh * 0.285, vh * 0.195, climb);
    pitchDeg = lerp(-2, -16, smoothstep(0, 0.45, u));
    tetherLen = lerp(groundY - vh * 0.285 - 46, 0, easeInOut(clamp(u / 0.42)));
    boxX = dropZoneX;
    boxY = groundY - 11;
    boxTilt = 0;
    latchOpen = 1;
    washPower = lerp(0.85, 0.06, smoothstep(0, 0.68, u));
    altM = lerp(6.4, 22.8, climb);
  }

  return { dropZoneX, groundY, droneX, droneY, pitchDeg, tetherLen, boxX, boxY, boxTilt, latchOpen, washPower, altM };
}

function drawCloud(x, y, s, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = `rgba(255, 253, 247, ${alpha})`;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.arc(28, -10, 34, 0, Math.PI * 2);
  ctx.arc(62, -2, 26, 0, Math.PI * 2);
  ctx.arc(32, 10, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGarden(groundY, s, p) {
  // Warm sky gradient with subtle sun glow top-center
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  skyGrad.addColorStop(0, '#9fc7de');
  skyGrad.addColorStop(0.54, '#d3e6ed');
  skyGrad.addColorStop(1, '#f3eedc');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, vw, vh);

  // Soft morning sun halo
  const sunX = vw * 0.68;
  const sunY = vh * 0.14;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, vw * 0.32);
  sunGlow.addColorStop(0, 'rgba(255, 248, 220, 0.72)');
  sunGlow.addColorStop(0.35, 'rgba(255, 244, 210, 0.25)');
  sunGlow.addColorStop(1, 'rgba(255, 244, 210, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, vw, vh);

  // Drifting clouds
  CLOUDS.forEach((c) => {
    const cx = ((c.x - p * c.speed + 1.2) % 1.2 - 0.1) * vw;
    drawCloud(cx, c.y * vh, c.s, 0.62);
  });

  // Distant rolling pine hills
  ctx.fillStyle = '#a4c0b2';
  ctx.beginPath();
  ctx.moveTo(0, groundY - 40);
  ctx.quadraticCurveTo(vw * 0.22, groundY - 118, vw * 0.48, groundY - 70);
  ctx.quadraticCurveTo(vw * 0.74, groundY - 126, vw, groundY - 54);
  ctx.lineTo(vw, groundY + 10);
  ctx.lineTo(0, groundY + 10);
  ctx.closePath();
  ctx.fill();

  // Mid-ground meadow ridge
  ctx.fillStyle = '#7ea37d';
  ctx.beginPath();
  ctx.moveTo(0, groundY - 22);
  ctx.quadraticCurveTo(vw * 0.3, groundY - 68, vw * 0.62, groundY - 34);
  ctx.quadraticCurveTo(vw * 0.85, groundY - 58, vw, groundY - 26);
  ctx.lineTo(vw, groundY + 16);
  ctx.lineTo(0, groundY + 16);
  ctx.closePath();
  ctx.fill();

  // Cedar slatted garden fence along background
  const fenceY = groundY - 56;
  ctx.fillStyle = '#b98f66';
  ctx.fillRect(0, fenceY + 12, vw, 6);
  ctx.fillRect(0, fenceY + 38, vw, 6);
  const slatStep = 22;
  for (let x = -4; x < vw + slatStep; x += slatStep) {
    ctx.fillStyle = (Math.floor(x / slatStep) % 2 === 0) ? '#c79d73' : '#be9469';
    ctx.fillRect(x, fenceY, 17, 64);
  }

  // Garden cottage tucked cleanly on the right (keeps upper sky clear for climbing drone!)
  const hx = vw * 0.75;
  const hy = groundY - 118;
  const hw = Math.min(230, vw * 0.19);
  const hh = 112;
  // Stucco facade
  ctx.fillStyle = '#f2eadc';
  ctx.strokeStyle = '#d3c5ae';
  ctx.lineWidth = 1.5;
  ctx.fillRect(hx, hy, hw, hh);
  ctx.strokeRect(hx, hy, hw, hh);
  // Terracotta gable roof
  ctx.fillStyle = '#bf5d3c';
  ctx.beginPath();
  ctx.moveTo(hx - 18, hy + 4);
  ctx.lineTo(hx + hw * 0.5, hy - 54);
  ctx.lineTo(hx + hw + 18, hy + 4);
  ctx.closePath();
  ctx.fill();
  // Roof ridge highlight
  ctx.strokeStyle = '#d97a58';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx - 16, hy + 3);
  ctx.lineTo(hx + hw * 0.5, hy - 52);
  ctx.lineTo(hx + hw + 16, hy + 3);
  ctx.stroke();
  // Timber door & warm window
  ctx.fillStyle = '#3f5b4a';
  ctx.beginPath();
  ctx.roundRect(hx + hw * 0.16, hy + hh - 62, 34, 62, [4, 4, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#627d79';
  ctx.fillRect(hx + hw * 0.52, hy + 30, 56, 40);
  ctx.strokeStyle = '#f2eadc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx + hw * 0.52 + 28, hy + 30);
  ctx.lineTo(hx + hw * 0.52 + 28, hy + 70);
  ctx.moveTo(hx + hw * 0.52, hy + 50);
  ctx.lineTo(hx + hw * 0.52 + 56, hy + 50);
  ctx.stroke();
  // Warm interior glow
  ctx.fillStyle = 'rgba(255, 224, 152, 0.35)';
  ctx.fillRect(hx + hw * 0.52 + 3, hy + 33, 22, 14);

  // Small garden olive tree on far-left framing edge
  const tx = vw * 0.085;
  ctx.fillStyle = '#6b533e';
  ctx.fillRect(tx - 6, groundY - 82, 12, 82);
  ctx.fillStyle = '#537b52';
  ctx.beginPath();
  ctx.arc(tx, groundY - 102, 46, 0, Math.PI * 2);
  ctx.arc(tx + 28, groundY - 84, 30, 0, Math.PI * 2);
  ctx.arc(tx - 26, groundY - 80, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6d9864';
  ctx.beginPath();
  ctx.arc(tx + 6, groundY - 114, 30, 0, Math.PI * 2);
  ctx.fill();

  // Raised timber planter bed left of drop zone
  const px = vw * 0.17;
  const py = groundY - 22;
  ctx.fillStyle = '#8d6241';
  ctx.fillRect(px, py, 128, 28);
  ctx.fillStyle = '#6d4a30';
  ctx.fillRect(px, py + 12, 128, 5);
  ctx.fillStyle = '#5b8a4e';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(px + 18 + i * 19, py - 4, 12 + (i % 2) * 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lush rolling lawn ground plane
  const lawnGrad = ctx.createLinearGradient(0, groundY - 18, 0, vh);
  lawnGrad.addColorStop(0, '#6a9d5c');
  lawnGrad.addColorStop(0.28, '#4e7f48');
  lawnGrad.addColorStop(1, '#2b4d2b');
  ctx.fillStyle = lawnGrad;
  ctx.fillRect(0, groundY - 12, vw, vh - groundY + 14);

  // Subtle sunlit lawn contour swath
  ctx.fillStyle = 'rgba(182, 214, 126, 0.22)';
  ctx.beginPath();
  ctx.ellipse(s.dropZoneX, groundY + 6, vw * 0.36, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stepping stone path leading from drop zone to cottage door
  const stones = [
    [s.dropZoneX + 86, groundY + 10, 26, 8],
    [s.dropZoneX + 142, groundY + 3, 24, 7.5],
    [s.dropZoneX + 194, groundY - 2, 22, 6.5],
    [s.dropZoneX + 244, groundY - 7, 20, 6],
  ];
  stones.forEach(([sx, sy, rx, ry]) => {
    ctx.fillStyle = '#dcd5c3';
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(65, 88, 52, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Chalk/sage garden drop-zone target pad
  ctx.save();
  ctx.translate(s.dropZoneX, groundY + 10);
  ctx.scale(1, 0.26);
  ctx.strokeStyle = 'rgba(255, 250, 236, 0.72)';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(230, 84, 34, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawGrassAndWash(s, p) {
  const { droneX, droneY, groundY, washPower } = s;

  // Translucent rotor downwash air columns rippling downward
  if (washPower > 0.08) {
    WASH_LINES.forEach((wl) => {
      const topX = droneX + wl.offset * 66;
      const spreadX = droneX + wl.offset * (135 + washPower * 65);
      const u = (wl.phase + p * 6 * wl.speed) % 1;
      const y0 = lerp(droneY + 18, groundY - 24, u * 0.55);
      const y1 = lerp(y0 + 36, groundY + 18, 0.7);
      const x0 = lerp(topX, spreadX, clamp((y0 - droneY) / (groundY - droneY)));
      const x1 = lerp(topX, spreadX, clamp((y1 - droneY) / (groundY - droneY)));
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, `rgba(255, 255, 250, 0)`);
      grad.addColorStop(0.5, `rgba(255, 255, 250, ${(0.34 * washPower).toFixed(3)})`);
      grad.addColorStop(1, `rgba(255, 255, 250, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(lerp(x0, x1, 0.5) + wl.offset * 12, lerp(y0, y1, 0.5), x1, y1);
      ctx.stroke();
    });

    // Horizontal ground-effect ripple ring expanding on lawn under drone
    for (let r = 0; r < 2; r++) {
      const rp = (p * 4.5 + r * 0.5) % 1;
      const rad = 36 + rp * 165 * washPower;
      ctx.save();
      ctx.translate(droneX, groundY + 14);
      ctx.scale(1, 0.16);
      ctx.strokeStyle = `rgba(244, 252, 224, ${((1 - rp) * 0.42 * washPower).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Soft cast shadow under package box (grows sharper & darker near lawn)
  const heightAboveGround = Math.max(0, groundY - 20 - s.boxY);
  const shadowFactor = 1 - clamp(heightAboveGround / (vh * 0.46));
  ctx.fillStyle = `rgba(18, 34, 20, ${(0.14 + shadowFactor * 0.36).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(s.boxX, groundY + 10, lerp(16, 36, shadowFactor), lerp(4, 10, shadowFactor), 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated individual tapered grass blades bent outward by rotor wash!
  const bladeColors = ['#386438', '#4b7e45', '#649850', '#84b260'];
  GRASS.forEach((g) => {
    const gx = g.x * vw;
    const gy = groundY + 4 + g.depth * 24;
    const dist = gx - droneX;
    const absDist = Math.abs(dist);
    const radius = 195 + washPower * 110;
    const proximity = Math.exp(-(absDist * absDist) / (2 * (radius * 0.52) ** 2));
    // Radial parting push away from drone center + shimmering ripple wave
    const dir = dist >= 0 ? 1 : -1;
    const ripple = Math.sin(absDist * 0.08 - p * 22 + g.phase) * 0.35;
    const bend = dir * washPower * proximity * (30 + ripple * 14) + Math.sin(p * 7 + g.phase) * 3.5;
    const baseHalfW = 1.6 + g.depth * 0.55;
    const tipX = gx + bend + g.lean * 18;
    const tipY = gy - g.h * (1 - Math.abs(bend) * 0.01);
    const ctrlX = gx + bend * 0.45 + g.lean * 10;
    const ctrlY = gy - g.h * 0.55;

    ctx.fillStyle = bladeColors[Math.min(3, Math.floor(g.tone * 4))];
    ctx.beginPath();
    ctx.moveTo(gx - baseHalfW, gy);
    ctx.quadraticCurveTo(ctrlX - baseHalfW * 0.45, ctrlY, tipX, tipY);
    ctx.quadraticCurveTo(ctrlX + baseHalfW * 0.45, ctrlY, gx + baseHalfW, gy);
    ctx.closePath();
    ctx.fill();
  });

  // Subtle wildflower specks nodding with the wash
  FLOWERS.forEach((fl) => {
    const fx = fl.x * vw;
    const fy = groundY + 6 + fl.depth * 22;
    const dist = fx - droneX;
    const push = (dist >= 0 ? 1 : -1) * washPower * Math.exp(-(dist * dist) / (2 * 130 * 130)) * 12;
    ctx.fillStyle = fl.color;
    ctx.beginPath();
    ctx.arc(fx + push, fy - 12, fl.size, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawParcel(x, y, tiltDeg) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((tiltDeg * Math.PI) / 180);

  const w = 54;
  const h = 42;
  // Front cardboard body
  ctx.fillStyle = '#c89b6a';
  ctx.strokeStyle = '#73502c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 3);
  ctx.fill();
  ctx.stroke();

  // Subtle right shaded side strip for 3D crispness
  ctx.fillStyle = '#b18352';
  ctx.fillRect(w * 0.24, -h / 2 + 1, w * 0.25, h - 2);

  // Woven kraft tape vertical seal
  ctx.fillStyle = '#e5cca6';
  ctx.fillRect(-7, -h / 2, 14, h * 0.46);
  ctx.strokeStyle = 'rgba(115, 80, 44, 0.4)';
  ctx.strokeRect(-7, -h / 2, 14, h * 0.46);

  // Orange priority stripe & shipping label
  ctx.fillStyle = '#faf6ee';
  ctx.fillRect(-w / 2 + 6, -2, 24, 15);
  ctx.fillStyle = '#222826';
  for (let b = 0; b < 6; b++) {
    ctx.fillRect(-w / 2 + 8 + b * 3, 2, b % 2 === 0 ? 1.8 : 1, 7);
  }
  ctx.fillStyle = '#e65422';
  ctx.fillRect(-w / 2 + 6, -2, 24, 3);

  // Top handle loop / latch ring
  ctx.strokeStyle = '#2a3330';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -h / 2, 6.5, Math.PI, 0);
  ctx.stroke();

  ctx.restore();
}

function drawTetherAndHook(s, p) {
  if (s.tetherLen < 4) return;
  const anchorX = s.droneX;
  const anchorY = s.droneY + 20;
  const hookX = p < RELEASE_AT ? s.boxX : s.droneX + Math.sin(p * 18) * 6;
  const hookY = p < RELEASE_AT ? s.boxY - 25 : anchorY + s.tetherLen;

  // Gently curving swaying tether line
  const ctrlX = lerp(anchorX, hookX, 0.48) + Math.sin(p * 14) * 14 * (s.tetherLen / 260);
  const ctrlY = lerp(anchorY, hookY, 0.5);

  ctx.save();
  ctx.strokeStyle = '#222928';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, hookX, hookY);
  ctx.stroke();

  // High-visibility signal-orange tracer dashes along cable
  ctx.strokeStyle = '#e65422';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 11]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Smart latch hook claw
  ctx.translate(hookX, hookY);
  ctx.fillStyle = '#242d2a';
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e65422';
  ctx.lineWidth = 2.2;
  const spread = s.latchOpen * 0.6;
  ctx.beginPath();
  ctx.moveTo(-2, 3);
  ctx.quadraticCurveTo(-8 - spread * 8, 9, -4 - spread * 7, 13);
  ctx.moveTo(2, 3);
  ctx.quadraticCurveTo(8 + spread * 8, 9, 4 + spread * 7, 13);
  ctx.stroke();
  ctx.restore();
}

function drawDrone(s, p) {
  const { droneX, droneY, pitchDeg } = s;

  // Subtle green LiDAR scan cone while hovering over drop zone
  if (p > 0.22 && p < RELEASE_AT + 0.04) {
    const coneAlpha = smoothstep(0.22, 0.34, p) * (1 - smoothstep(RELEASE_AT - 0.06, RELEASE_AT + 0.04, p));
    const coneGrad = ctx.createLinearGradient(droneX, droneY + 18, droneX, s.groundY + 12);
    coneGrad.addColorStop(0, `rgba(62, 168, 120, ${(0.2 * coneAlpha).toFixed(3)})`);
    coneGrad.addColorStop(1, `rgba(62, 168, 120, 0)`);
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(droneX - 8, droneY + 18);
    ctx.lineTo(droneX + 8, droneY + 18);
    ctx.lineTo(droneX + 68, s.groundY + 12);
    ctx.lineTo(droneX - 68, s.groundY + 12);
    ctx.closePath();
    ctx.fill();
  }

  // Climb / descent motion wake lines behind drone
  if (p < 0.26 || p > 0.72) {
    const dirX = p < 0.26 ? -1 : -1;
    const dirY = p < 0.26 ? -0.35 : 0.45;
    const alpha = p < 0.26 ? 1 - p / 0.26 : (p - 0.72) / 0.28;
    ctx.strokeStyle = `rgba(255, 255, 252, ${(0.52 * alpha).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const off = (i - 1.5) * 20;
      const sx = droneX + dirX * (70 + i * 16);
      const sy = droneY + off + dirY * 22;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dirX * (38 + i * 8), sy + dirY * 18);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(droneX, droneY);
  ctx.rotate((pitchDeg * Math.PI) / 180);

  // Landing skids
  ctx.strokeStyle = '#242c2a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-28, 12);
  ctx.lineTo(-36, 30);
  ctx.moveTo(28, 12);
  ctx.lineTo(36, 30);
  ctx.moveTo(-48, 30);
  ctx.lineTo(48, 30);
  ctx.stroke();

  // Carbon-fiber horizontal boom arms
  ctx.fillStyle = '#222b28';
  ctx.beginPath();
  ctx.roundRect(-84, -7, 168, 9, 4);
  ctx.fill();

  // Motor pods (4 coaxial/quad silhouette markers)
  [-80, -44, 44, 80].forEach((mx) => {
    ctx.fillStyle = '#2a3431';
    ctx.beginPath();
    ctx.roundRect(mx - 8, -16, 16, 13, 3);
    ctx.fill();

    // Spinning rotor blur disc
    ctx.save();
    ctx.translate(mx, -18);
    ctx.fillStyle = 'rgba(28, 36, 34, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.abs(mx) > 60 ? 32 : 24, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 1.6;
    const sweep = Math.cos(p * 85 + mx) * (Math.abs(mx) > 60 ? 28 : 20);
    ctx.beginPath();
    ctx.moveTo(-sweep, 0);
    ctx.lineTo(sweep, 0);
    ctx.stroke();
    ctx.restore();
  });

  // Main bone-white sculpted fuselage shell
  ctx.fillStyle = '#f5f2ea';
  ctx.strokeStyle = '#252e2c';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-42, 4);
  ctx.quadraticCurveTo(-30, -22, 0, -22);
  ctx.quadraticCurveTo(34, -22, 44, 4);
  ctx.lineTo(34, 15);
  ctx.lineTo(-34, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // High-contrast signal orange safety stripe
  ctx.fillStyle = '#e65422';
  ctx.fillRect(-31, -4, 62, 6);

  // Winch spool drum bay underneath fuselage
  ctx.fillStyle = '#1f2624';
  ctx.beginPath();
  ctx.roundRect(-14, 12, 28, 12, 3);
  ctx.fill();

  // Navigation strobe LEDs (red port, green starboard)
  ctx.fillStyle = '#ff4b3a';
  ctx.beginPath();
  ctx.arc(-80, -3, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2fd680';
  ctx.beginPath();
  ctx.arc(80, -3, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function updateUI(s, p) {
  valAlt.textContent = `${s.altM.toFixed(1)} m`;
  const tetherMeters = p < RELEASE_AT ? (s.tetherLen / 46).toFixed(1) : '0.0';
  valTether.textContent = `${tetherMeters} m`;

  if (p < HOVER_START) {
    headlineEl.textContent = 'Descending over the garden.';
    subcopyEl.textContent = 'Visual lock acquired; descending clear of the roofline.';
    valLatch.textContent = 'SECURED';
    valLatch.classList.remove('active');
  } else if (p < RELEASE_AT) {
    headlineEl.textContent = 'Winch lowering the parcel.';
    subcopyEl.textContent = 'Steady hover while rotor wash ripples across the lawn.';
    valLatch.textContent = 'LOWERING';
    valLatch.classList.add('active');
  } else {
    headlineEl.textContent = 'Released and climbing out.';
    subcopyEl.textContent = 'Box settled on target; tether stowed for return flight.';
    valLatch.textContent = 'RELEASED';
    valLatch.classList.remove('active');
  }

  const cuts = [0, HOVER_START, RELEASE_AT, 1];
  phaseItems.forEach((item, idx) => {
    const a = cuts[idx];
    const b = cuts[idx + 1];
    const f = clamp((p - a) / (b - a));
    item.querySelector('.phase-fill').style.width = `${(f * 100).toFixed(1)}%`;
    item.classList.toggle('active', p >= a && (p < b || (idx === 2 && p >= 0.99)));
  });
}

function render(p) {
  const s = getFlightState(p);
  drawGarden(s.groundY, s, p);
  drawGrassAndWash(s, p);
  drawTetherAndHook(s, p);
  drawParcel(s.boxX, s.boxY, s.boxTilt);
  drawDrone(s, p);
  updateUI(s, p);
}

resize();
render(0);

window.addEventListener('resize', () => {
  resize();
  render(proxy.p);
});

const proxy = { p: 0 };
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduceMotion) {
  render(0.5);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
