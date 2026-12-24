import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const BELL_START = 0.72;

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

// Classic Olympic poster-color blocks lining the top velodrome balustrade
const POSTER_COLORS = [
  '#e03c2f', // vermilion
  '#f4a63a', // marigold
  '#f4efe4', // cream
  '#1f54ad', // cobalt
  '#239686', // teal
  '#d9385f', // cerise
  '#f4b73f', // amber
  '#f4efe4', // cream
];

// Deterministic PRNG for speed lines and wood streaks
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

const rand = mulberry32(99104);
const SPEED_LINES = Array.from({ length: 48 }, () => ({
  lane: 0.04 + rand() * 0.94,
  phase: rand(),
  len: 0.08 + rand() * 0.19,
  width: 1.2 + rand() * 2.8,
  colorIdx: Math.floor(rand() * POSTER_COLORS.length),
  speed: 0.8 + rand() * 0.8,
}));

const RIM_SPARKS = Array.from({ length: 24 }, () => ({
  x: rand(),
  yOff: rand() * 44,
  len: 42 + rand() * 110,
  speed: 0.7 + rand() * 0.9,
  width: 1.5 + rand() * 2.5,
}));

const canvas = document.getElementById('velo');
const ctx = canvas.getContext('2d');
const headlineEl = document.getElementById('headline');
const valLap = document.getElementById('val-lap');
const valSpeed = document.getElementById('val-speed');
const valBank = document.getElementById('val-bank');
const sbLapBox = document.getElementById('sb-lap-box');
const segs = Array.from(document.querySelectorAll('.seg'));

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

// Compute a sweeping 45° banked curve point: u along track [-0.1..1.1], v up banking [0=apron, 1=rim]
function trackPoint(u, v, bowlLift) {
  const x = lerp(-vw * 0.08, vw * 1.08, u);
  // Sweeping concave velodrome bowl curve rising on the left and right, kept cleanly below the dark header band
  const arch = Math.sin(u * Math.PI);
  const rimY = vh * (0.295 - bowlLift * 0.025) + arch * vh * 0.042;
  const apronY = vh * (0.945 + bowlLift * 0.01) - arch * vh * 0.055;
  const y = lerp(apronY, rimY, Math.pow(v, 0.92));
  const bow = Math.sin(u * Math.PI) * (1 - v) * 24;
  return [x, y + bow];
}

function drawVault(p, bellMix) {
  // Architectural stadium ceiling backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, vh);
  bg.addColorStop(0, bellMix > 0.2 ? '#1a1120' : '#0f131b');
  bg.addColorStop(0.45, bellMix > 0.2 ? '#231727' : '#18202f');
  bg.addColorStop(1, '#0b0e14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, vw, vh);

  // Overhead steel roof truss ribs sweeping above the bowl rim
  ctx.save();
  ctx.strokeStyle = `rgba(244, 239, 228, ${(0.08 + bellMix * 0.05).toFixed(3)})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const xTop = lerp(vw * 0.04, vw * 0.96, u);
    const xBot = lerp(-vw * 0.04, vw * 1.04, u);
    ctx.beginPath();
    ctx.moveTo(xTop, 0);
    ctx.lineTo(xBot, vh * 0.28);
    ctx.stroke();
  }

  // Glowing tungsten stadium light strip banks
  const beamAlpha = lerp(0.11, 0.22, p);
  for (let i = 0; i < 4; i++) {
    const lx = vw * (0.18 + i * 0.22) - ((p * 260) % (vw * 0.22)) * 0.35;
    const grad = ctx.createRadialGradient(lx, vh * 0.14, 12, lx, vh * 0.42, vw * 0.28);
    grad.addColorStop(0, bellMix > 0.3 && i % 2 === 0 ? `rgba(255, 118, 62, ${beamAlpha})` : `rgba(255, 236, 194, ${beamAlpha})`);
    grad.addColorStop(1, 'rgba(255, 236, 194, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vw, vh * 0.72);
  }
  ctx.restore();
}

function drawBalustradeAndPosters(p, bowlLift, bellMix) {
  const steps = 42;
  const bandBot = 1.0;
  const bandTop = 1.12;

  // Dark balustrade rim strip
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const [x, y] = trackPoint(u, bandTop, bowlLift);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const [x, y] = trackPoint(u, bandBot, bowlLift);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#181e29';
  ctx.fill();

  // Olympic poster-color advertising panels rushing along the upper balustrade
  const panelCount = 14;
  const scrollShift = p * 3.8;

  ctx.save();
  ctx.clip();
  for (let i = -2; i < panelCount + 4; i++) {
    const rawU = (i - (scrollShift % 1)) / panelCount;
    const u0 = rawU;
    const u1 = rawU + 1 / panelCount - 0.008;
    const color = POSTER_COLORS[((i + Math.floor(scrollShift)) % POSTER_COLORS.length + POSTER_COLORS.length) % POSTER_COLORS.length];

    const [x0, y0] = trackPoint(u0, bandTop - 0.015, bowlLift);
    const [x1, y1] = trackPoint(u1, bandTop - 0.015, bowlLift);
    const [x2, y2] = trackPoint(u1, bandBot + 0.012, bowlLift);
    const [x3, y3] = trackPoint(u0, bandBot + 0.012, bowlLift);

    ctx.fillStyle = color;
    ctx.globalAlpha = lerp(0.84, 0.96, bellMix);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.closePath();
    ctx.fill();

    // Crisp poster typography bars when slow, smearing out into horizontal streaks at bell lap
    if (bellMix < 0.72) {
      ctx.globalAlpha = (1 - bellMix / 0.72) * 0.42;
      ctx.fillStyle = color === '#f4efe4' ? '#141922' : '#fff8ec';
      const midX = (x0 + x1) * 0.5;
      const midY = (y0 + y2) * 0.5;
      ctx.fillRect(midX - 18, midY - 3, 36, 6);
    }
  }
  ctx.restore();

  // Chromatic motion-blur overlay streaks across the rim during Bell Lap!
  if (bellMix > 0.05) {
    ctx.save();
    for (let i = 0; i < 20; i++) {
      const v = lerp(1.01, 1.13, i / 19);
      const col = POSTER_COLORS[i % POSTER_COLORS.length];
      ctx.strokeStyle = col;
      ctx.globalAlpha = bellMix * (0.45 + 0.25 * Math.sin(i * 1.7));
      ctx.lineWidth = 4 + (i % 3) * 2;
      ctx.beginPath();
      for (let s = 0; s <= 24; s++) {
        const [x, y] = trackPoint(s / 24, v, bowlLift);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Polished steel top handrail
  ctx.strokeStyle = '#d8d2c6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const [x, y] = trackPoint(i / steps, bandTop, bowlLift);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawCedarTrack(p, bowlLift, bellMix) {
  const planks = 28;
  const steps = 38;

  // Individual curved Siberian-cedar plank bands from v=0 (apron) to v=1 (rim)
  for (let k = 0; k < planks; k++) {
    const v0 = k / planks;
    const v1 = (k + 1) / planks;
    const isApron = k < 3;

    let fill;
    if (isApron) {
      fill = k % 2 === 0 ? '#1f569c' : '#2561ad';
    } else {
      // Alternating natural warm cedar tone + depth curvature lighting
      const light = 0.72 + Math.sin(v0 * Math.PI * 0.92) * 0.34;
      const woodVar = ((k * 7) % 5) * 4 - 8;
      const r = clamp(Math.round((194 + woodVar) * light), 0, 255);
      const g = clamp(Math.round((128 + woodVar * 0.7) * light), 0, 255);
      const b = clamp(Math.round((66 + woodVar * 0.45) * light), 0, 255);
      fill = `rgb(${r},${g},${b})`;
    }

    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const [x, y] = trackPoint(i / steps, v1, bowlLift);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const [x, y] = trackPoint(i / steps, v0, bowlLift);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();

    // Fine dark plank seam line (softens as motion blur ramps up)
    ctx.strokeStyle = isApron ? 'rgba(12, 32, 66, 0.25)' : `rgba(82, 44, 16, ${(0.34 * (1 - bellMix * 0.5)).toFixed(2)})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const [x, y] = trackPoint(i / steps, v0, bowlLift);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Glossy stadium floodlight sheen sweeping across curved timber
  const sheenGrad = ctx.createLinearGradient(0, vh * 0.24, 0, vh * 0.92);
  sheenGrad.addColorStop(0, 'rgba(255, 244, 214, 0.24)');
  sheenGrad.addColorStop(0.45, 'rgba(255, 232, 182, 0.04)');
  sheenGrad.addColorStop(1, 'rgba(16, 12, 8, 0.35)');
  ctx.fillStyle = sheenGrad;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const [x, y] = trackPoint(i / steps, 1.0, bowlLift);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const [x, y] = trackPoint(i / steps, 0.0, bowlLift);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // At Bell Lap, the cedar boards melt into sweeping ribbons of Olympic poster colour!
  if (bellMix > 0.04) {
    ctx.save();
    // Clip to track surface
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const [x, y] = trackPoint(i / steps, 1.0, bowlLift);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const [x, y] = trackPoint(i / steps, 0.0, bowlLift);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.clip();

    SPEED_LINES.forEach((sl) => {
      const col = POSTER_COLORS[sl.colorIdx];
      const uStart = ((sl.phase - p * 3.8 * sl.speed) % 1.3 + 1.3) % 1.3 - 0.15;
      const uEnd = uStart + sl.len * (1 + bellMix * 1.4);
      ctx.strokeStyle = col;
      ctx.globalAlpha = bellMix * (0.28 + sl.lane * 0.28);
      ctx.lineWidth = sl.width * (1.2 + bellMix * 3.4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let s = 0; s <= 10; s++) {
        const [x, y] = trackPoint(lerp(uStart, uEnd, s / 10), sl.lane, bowlLift);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
    ctx.restore();
  }

  // Painted classic velodrome lane lines: Black datum, Red sprinter's, Blue stayer's
  const lanes = [
    { v: 0.135, color: '#14151a', width: 4.5 }, // black measurement line
    { v: 0.285, color: '#d43025', width: 3.6 }, // red sprinter's line
    { v: 0.56, color: '#215db5', width: 3.6 }, // blue stayer's line
  ];
  lanes.forEach((ln) => {
    ctx.strokeStyle = ln.color;
    ctx.lineWidth = ln.width;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const [x, y] = trackPoint(i / steps, ln.v, bowlLift);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  });

  // Cutaway diagonal architectural edge markers showing the 45° bank angle
  const [ex0, ey0] = trackPoint(0.11, 0.1, bowlLift);
  const [ex1, ey1] = trackPoint(0.11, 0.88, bowlLift);
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 239, 228, 0.34)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey0);
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(16, 20, 28, 0.72)';
  ctx.beginPath();
  ctx.roundRect(ex1 + 6, ey0 - 20, 56, 17, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 239, 228, 0.9)';
  ctx.font = '700 9.5px "Inter Var", sans-serif';
  ctx.fillText('45° BANK', ex1 + 11, ey0 - 8);
  ctx.restore();

  // Checkered Finish / Bell Line painted across track
  const finishU = lerp(1.06, 0.72, smoothstep(0.62, 1.0, p));
  if (finishU > 0 && finishU < 1.08) {
    const segsCount = 12;
    for (let k = 0; k < segsCount; k++) {
      const va = lerp(0.11, 0.99, k / segsCount);
      const vb = lerp(0.11, 0.99, (k + 1) / segsCount);
      const [x0, y0] = trackPoint(finishU - 0.012, va, bowlLift);
      const [x1, y1] = trackPoint(finishU + 0.012, va, bowlLift);
      const [x2, y2] = trackPoint(finishU + 0.012, vb, bowlLift);
      const [x3, y3] = trackPoint(finishU - 0.012, vb, bowlLift);
      ctx.fillStyle = k % 2 === 0 ? '#f4efe4' : '#12151c';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// Draw a crisp articulated track cyclist leaned into the bank angle
function drawCyclist(x, y, bankRad, scale, pedalPhase, kit, speedMix) {
  ctx.save();
  ctx.translate(x, y);
  // Subtle perspective bank lean toward the camera!
  ctx.rotate(bankRad);
  ctx.scale(scale, scale);

  // Soft contact shadow against cedar boards
  ctx.fillStyle = 'rgba(24, 12, 4, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 32, 76, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const rearX = -46;
  const frontX = 48;
  const wheelY = 2;
  const r = 30;

  // Rear solid carbon disc wheel with spinning gloss arc
  ctx.fillStyle = '#181c24';
  ctx.beginPath();
  ctx.arc(rearX, wheelY, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#384052';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Gloss highlight arc spinning on disc wheel
  ctx.strokeStyle = `rgba(244, 239, 228, ${(0.25 + speedMix * 0.4).toFixed(2)})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(rearX, wheelY, r - 6, pedalPhase, pedalPhase + 0.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rearX, wheelY, r - 6, pedalPhase + Math.PI, pedalPhase + Math.PI + 0.9);
  ctx.stroke();

  // Front deep-section aero wheel
  ctx.fillStyle = 'rgba(18, 22, 30, 0.25)';
  ctx.beginPath();
  ctx.arc(frontX, wheelY, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#181c24';
  ctx.lineWidth = 7.5;
  ctx.stroke();
  ctx.strokeStyle = kit.accent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(frontX, wheelY, r - 4, -pedalPhase * 1.4, -pedalPhase * 1.4 + 1.2);
  ctx.stroke();

  // Hubs
  ctx.fillStyle = '#cfd4dc';
  ctx.beginPath();
  ctx.arc(rearX, wheelY, 3.5, 0, Math.PI * 2);
  ctx.arc(frontX, wheelY, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Track bike aero frame geometry
  ctx.strokeStyle = kit.frame;
  ctx.lineWidth = 5.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rearX, wheelY); // chainstay
  ctx.lineTo(-4, 6); // bottom bracket
  ctx.lineTo(31, -24); // downtube
  ctx.lineTo(frontX, wheelY); // fork
  ctx.moveTo(rearX, wheelY); // seatstay
  ctx.lineTo(-17, -28); // seat cluster
  ctx.lineTo(-4, 6); // seat tube
  ctx.moveTo(-17, -28);
  ctx.lineTo(31, -24); // top tube
  ctx.stroke();

  // Drop sprint handlebars
  ctx.strokeStyle = '#191d24';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(31, -24);
  ctx.lineTo(42, -26);
  ctx.quadraticCurveTo(50, -25, 44, -12);
  ctx.stroke();

  // Saddle
  ctx.strokeStyle = '#15181e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-28, -37);
  ctx.lineTo(-10, -37);
  ctx.stroke();

  // Back leg (slightly darker)
  const px1 = -4 + Math.cos(pedalPhase) * 14;
  const py1 = 6 + Math.sin(pedalPhase) * 14;
  const kx1 = lerp(-12, px1, 0.55) + 12;
  const ky1 = lerp(-40, py1, 0.52) - 4;
  ctx.strokeStyle = kit.legDark;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-16, -42);
  ctx.lineTo(kx1, ky1);
  ctx.lineTo(px1, py1);
  ctx.stroke();

  // Torso aero skinsuit tucked low
  ctx.fillStyle = kit.jersey;
  ctx.beginPath();
  ctx.moveTo(-20, -36);
  ctx.quadraticCurveTo(4, -64, 30, -48);
  ctx.lineTo(24, -34);
  ctx.quadraticCurveTo(2, -42, -16, -28);
  ctx.closePath();
  ctx.fill();

  // Kit stripe
  ctx.strokeStyle = kit.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-10, -43);
  ctx.lineTo(22, -45);
  ctx.stroke();

  // Front leg (bright foreground)
  const px2 = -4 + Math.cos(pedalPhase + Math.PI) * 14;
  const py2 = 6 + Math.sin(pedalPhase + Math.PI) * 14;
  const kx2 = lerp(-12, px2, 0.55) + 13;
  const ky2 = lerp(-40, py2, 0.52) - 6;
  ctx.strokeStyle = kit.leg;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-14, -40);
  ctx.lineTo(kx2, ky2);
  ctx.lineTo(px2, py2);
  ctx.stroke();
  // Shoe
  ctx.fillStyle = kit.accent;
  ctx.beginPath();
  ctx.roundRect(px2 - 4, py2 - 4, 15, 7, 3);
  ctx.fill();

  // Arm reaching forward to drop bars
  ctx.strokeStyle = kit.jersey;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(26, -46);
  ctx.lineTo(36, -32);
  ctx.lineTo(44, -18);
  ctx.stroke();

  // Teardrop aero helmet & visor
  ctx.fillStyle = kit.helmet;
  ctx.beginPath();
  ctx.moveTo(14, -64); // aero tail
  ctx.quadraticCurveTo(38, -74, 48, -56);
  ctx.quadraticCurveTo(44, -46, 30, -50);
  ctx.closePath();
  ctx.fill();
  // Dark aero visor
  ctx.fillStyle = '#0e131b';
  ctx.beginPath();
  ctx.ellipse(42, -55, 6.5, 4, 0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSpeedAndSlipstream(leadX, leadY, draftX, draftY, bowlLift, p, bellMix) {
  // Aerodynamic slipstream drafting ribbons linking lead rider back to drafting rider
  const ribbonAlpha = lerp(0.16, 0.58, smoothstep(0.16, 0.55, p));
  for (let i = 0; i < 4; i++) {
    const oy = (i - 1.5) * 14 - 38;
    const grad = ctx.createLinearGradient(leadX - 180, leadY + oy, leadX + 40, leadY + oy);
    grad.addColorStop(0, 'rgba(255, 250, 236, 0)');
    grad.addColorStop(0.55, `rgba(255, 250, 236, ${ribbonAlpha.toFixed(2)})`);
    grad.addColorStop(1, 'rgba(255, 250, 236, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = i === 1 || i === 2 ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(leadX + 26, leadY + oy);
    ctx.bezierCurveTo(leadX - 38, leadY + oy + Math.sin(i + p * 10) * 6, draftX + 35, draftY + oy + 4, draftX - 110, draftY + oy + 12);
    ctx.stroke();
  }

  // Speed lines spilling off the upper rim of the velodrome!
  const rimIntensity = lerp(0.18, 0.98, smoothstep(0.22, 1.0, p));
  RIM_SPARKS.forEach((sp, i) => {
    const u = ((sp.x - p * 2.6 * sp.speed) % 1.2 + 1.2) % 1.2 - 0.1;
    const [rx, ry] = trackPoint(u, 1.01, bowlLift);
    const sx = rx;
    const sy = ry - sp.yOff * (0.85 + rimIntensity * 0.95);
    ctx.strokeStyle = bellMix > 0.18 ? POSTER_COLORS[i % POSTER_COLORS.length] : 'rgba(255, 244, 218, 0.92)';
    ctx.globalAlpha = rimIntensity * (0.45 + (i % 3) * 0.18);
    ctx.lineWidth = sp.width * (1 + bellMix * 0.65);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - sp.len * (0.85 + bellMix * 0.9), sy + 4);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}

function drawBellIndicator(bellMix) {
  if (bellMix < 0.08) return;
  const bx = vw * 0.695;
  const by = vh * 0.105;
  ctx.save();
  ctx.globalAlpha = bellMix;
  // Concentric ringing brass sound arcs
  for (let r = 1; r <= 3; r++) {
    ctx.strokeStyle = `rgba(244, 183, 63, ${(0.8 - r * 0.2).toFixed(2)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bx, by, 18 + r * 14, -0.5, 0.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, by, 18 + r * 14, Math.PI - 0.55, Math.PI + 0.5);
    ctx.stroke();
  }
  // Golden lap bell dome
  ctx.fillStyle = '#f4b73f';
  ctx.strokeStyle = '#5c3c09';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - 16, by + 12);
  ctx.quadraticCurveTo(bx - 15, by - 14, bx, by - 14);
  ctx.quadraticCurveTo(bx + 15, by - 14, bx + 16, by + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Clapper bead
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(bx + 4, by + 13, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function updateUI(p, bankDeg, bellMix) {
  const speed = lerp(52.4, 76.2, Math.pow(p, 0.88));
  valSpeed.textContent = speed.toFixed(1);
  valBank.textContent = `${Math.round(bankDeg)}°`;

  if (p < 0.34) {
    headlineEl.textContent = 'Entry line. Speed building.';
    valLap.textContent = 'LAP 3';
    sbLapBox.classList.remove('bell');
  } else if (p < BELL_START) {
    headlineEl.textContent = 'High on the 45° cedar bank.';
    valLap.textContent = 'LAP 2';
    sbLapBox.classList.remove('bell');
  } else {
    headlineEl.textContent = 'Bell lap. Full gas.';
    valLap.textContent = 'BELL';
    sbLapBox.classList.add('bell');
  }

  const cuts = [0, 0.34, BELL_START, 1];
  segs.forEach((seg, idx) => {
    const a = cuts[idx];
    const b = cuts[idx + 1];
    const f = clamp((p - a) / (b - a));
    seg.querySelector('.seg-fill').style.width = `${(f * 100).toFixed(1)}%`;
    seg.classList.toggle('active', p >= a && (p < b || (idx === 2 && p >= 0.99)));
  });

  // Subtle amber edge glow when bell sounds
  if (bellMix > 0.2) {
    headlineEl.style.textShadow = `0 0 28px rgba(244, 183, 63, ${(bellMix * 0.42).toFixed(2)})`;
  } else {
    headlineEl.style.textShadow = 'none';
  }
}

function render(p) {
  const bellMix = smoothstep(BELL_START, 0.96, p);
  const bowlLift = smoothstep(0.0, 0.65, p);

  drawVault(p, bellMix);
  drawBalustradeAndPosters(p, bowlLift, bellMix);
  drawCedarTrack(p, bowlLift, bellMix);

  // Two riders ride across the sweeping banked curve, drafting tighter into Turn 3 and surging on Bell Lap!
  const leadU = lerp(0.42, 0.62, smoothstep(0, 1, p));
  const draftGap = lerp(0.20, 0.125, smoothstep(0.15, 0.72, p)); // inches off rear wheel, lunging slightly side-by-side at end
  const leadV = lerp(0.32, 0.48, Math.sin(p * Math.PI * 0.85)) - bellMix * 0.08;
  const draftV = leadV + bellMix * 0.11;
  const draftU = leadU - draftGap + bellMix * 0.03;

  const [leadX, leadY] = trackPoint(leadU, leadV, bowlLift);
  const [draftX, draftY] = trackPoint(draftU, draftV, bowlLift);

  const bankDeg = lerp(24, 45.5, smoothstep(0.0, 0.52, p)) + bellMix * 1.2;
  const tiltRad = lerp(-0.08, -0.22, smoothstep(0, 0.65, p));
  const riderScale = lerp(1.02, 1.18, smoothstep(0, 0.85, p));
  const pedalPhase = p * Math.PI * 14;

  drawSpeedAndSlipstream(leadX, leadY, draftX, draftY, bowlLift, p, bellMix);

  // Drafting rider behind slightly higher up the bank
  drawCyclist(draftX, draftY, tiltRad * 1.05, riderScale * 0.96, pedalPhase + 0.8, {
    frame: '#e5e9f0',
    jersey: '#1e52b5',
    accent: '#f4b73f',
    helmet: '#f4efe4',
    leg: '#253966',
    legDark: '#162340',
  }, p);

  // Lead rider in vermilion & cream skinsuit
  drawCyclist(leadX, leadY, tiltRad, riderScale * 1.03, pedalPhase, {
    frame: '#1a1d24',
    jersey: '#d93628',
    accent: '#f4efe4',
    helmet: '#d93628',
    leg: '#261a1a',
    legDark: '#160f0f',
  }, p);

  drawBellIndicator(bellMix);
  updateUI(p, bankDeg, bellMix);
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
  render(1);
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
