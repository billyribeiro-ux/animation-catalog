import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('silver-canvas');
const ctx = canvas.getContext('2d');
const dayLabelEl = document.getElementById('day-label');
const stageTagEl = document.getElementById('stage-tag');
const patinaPinEl = document.getElementById('patina-pin');
const strokeCountEl = document.getElementById('stroke-count');
const oxPctEl = document.getElementById('ox-pct');
const phaseItems = Array.from(document.querySelectorAll('.phase-item'));

const CONFIG = {
  scrub: 0.6,
  maxDpr: 1.5,
  sheetW: 720,
  sheetH: 520,
};

let width = 1280;
let height = 720;
let dpr = 1;
let progress = 0;

let chalkCanvas = null;
let strokes = [];

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Physically inspired silver -> warm bronze -> deep tarnished Ag2S umber-grey color ramp
function patinaColor(age, alpha, densityBoost = 0) {
  let r, g, b;
  if (age < 0.48) {
    const u = age / 0.48;
    // Pale cool silver-slate -> warm golden bronze
    r = lerp(182, 146, u);
    g = lerp(181, 108, u);
    b = lerp(174, 66, u);
  } else {
    const u = (age - 0.48) / 0.52;
    // Warm golden bronze -> deep velvet umber-grey tarnish
    r = lerp(146, 52 - densityBoost * 10, u);
    g = lerp(108, 42 - densityBoost * 8, u);
    b = lerp(66, 33 - densityBoost * 6, u);
  }
  const finalA = alpha * lerp(0.58, 1.0, Math.pow(age, 0.72));
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${finalA.toFixed(3)})`;
}

function buildChalkGround() {
  const c = document.createElement('canvas');
  c.width = CONFIG.sheetW;
  c.height = CONFIG.sheetH;
  const g = c.getContext('2d');

  // Warm bone-chalk / gesso prepared ground
  const bg = g.createRadialGradient(
    CONFIG.sheetW * 0.48,
    CONFIG.sheetH * 0.46,
    40,
    CONFIG.sheetW * 0.5,
    CONFIG.sheetH * 0.5,
    CONFIG.sheetW * 0.72
  );
  bg.addColorStop(0, '#f5efe0');
  bg.addColorStop(0.65, '#ebe1cb');
  bg.addColorStop(1, '#dfd2b6');
  g.fillStyle = bg;
  g.fillRect(0, 0, CONFIG.sheetW, CONFIG.sheetH);

  // Subtle horizontal gesso brush tooth from bone-ash ground preparation
  const rng = makeRng(1504);
  for (let y = 0; y < CONFIG.sheetH; y += 2) {
    const a = 0.015 + rng() * 0.024;
    g.fillStyle = rng() > 0.5 ? `rgba(255, 252, 245, ${a})` : `rgba(148, 126, 94, ${a * 0.85})`;
    g.fillRect(0, y, CONFIG.sheetW, 1);
  }

  // Fine chalk mineral specks
  for (let i = 0; i < 6500; i++) {
    const x = rng() * CONFIG.sheetW;
    const y = rng() * CONFIG.sheetH;
    const a = rng() * 0.055;
    g.fillStyle = rng() > 0.45 ? `rgba(128, 106, 78, ${a})` : `rgba(255, 253, 248, ${a * 1.4})`;
    g.fillRect(x, y, 1, 1);
  }

  return c;
}

// Generate ~2,400 delicate Renaissance metalpoint hatching & cross-hatching strokes
// forming a sculpted Chambered Nautilus shell in golden logarithmic proportion
function buildSilverpointStrokes() {
  const rng = makeRng(1498);
  const out = [];
  const cx = CONFIG.sheetW * 0.47;
  const cy = CONFIG.sheetH * 0.555;

  const pushStroke = (pts, width, baseAlpha, birth, boost = 0) => {
    out.push({ pts, width, baseAlpha, birth, boost });
  };

  // Logarithmic spiral helper (centered at shell apex)
  const a = 9.5;
  const b = 0.215;
  const maxTheta = Math.PI * 4.35;
  const spiralPt = (theta, scale = 1) => {
    const r = a * Math.exp(b * theta) * scale;
    const ang = theta - 0.55;
    return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
  };

  // Layer 1: Faint geometric compass construction arcs & Fibonacci crosshair (born very early!)
  const ratioCircles = [42, 74, 120, 194];
  ratioCircles.forEach((rad, idx) => {
    const pts = [];
    const segs = 36;
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      pts.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad]);
    }
    pushStroke(pts, 0.75, 0.32, 0.0 + idx * 0.02, 0);
  });
  pushStroke(
    [[cx - 210, cy], [cx + 210, cy]],
    0.7,
    0.3,
    0.02,
    0
  );
  pushStroke(
    [[cx, cy - 190], [cx, cy + 170]],
    0.7,
    0.3,
    0.03,
    0
  );

  // Layer 2: Primary double-etched logarithmic spiral outer & inner contours
  for (let pass = 0; pass < 3; pass++) {
    const steps = 110;
    let seg = [];
    for (let i = 0; i <= steps; i++) {
      const theta = (i / steps) * maxTheta;
      const sc = pass === 0 ? 1 : pass === 1 ? 0.985 : 1.012;
      const [px, py] = spiralPt(theta, sc);
      seg.push([px + (rng() - 0.5) * 0.9, py + (rng() - 0.5) * 0.9]);
      if (i % 14 === 0 && i > 0) {
        pushStroke(seg, pass === 0 ? 1.55 : 0.9, pass === 0 ? 0.9 : 0.58, (i / steps) * 0.1, 0.28);
        seg = [seg[seg.length - 1]];
      }
    }
    if (seg.length > 1) {
      pushStroke(seg, pass === 0 ? 1.55 : 0.9, pass === 0 ? 0.9 : 0.58, 0.1, 0.28);
    }
  }

  // Layer 3: Sculpted curved chamber septa radiating from inner whorl to outer shell lip
  const chamberCount = 30;
  for (let c = 2; c < chamberCount; c++) {
    const tNorm = c / chamberCount;
    const thetaOuter = 1.6 + tNorm * (maxTheta - 1.6);
    const thetaInner = thetaOuter - Math.PI * 2;
    const [ox, oy] = spiralPt(thetaOuter, 1);
    const [ix, iy] = thetaInner > 0.2 ? spiralPt(thetaInner, 1) : [cx, cy];

    const mx = (ox + ix) * 0.5;
    const my = (oy + iy) * 0.5;
    const dx = ox - ix;
    const dy = oy - iy;
    const len = Math.hypot(dx, dy);
    const nx = -dy / (len || 1);
    const ny = dx / (len || 1);

    // Classic Nautilus S-curved septal wall
    const bend = len * 0.26;
    const pts = [];
    for (let s = 0; s <= 12; s++) {
      const u = s / 12;
      const curve = Math.sin(u * Math.PI) * bend;
      const sCurve = Math.sin(u * Math.PI * 2) * bend * 0.22;
      pts.push([
        lerp(ix, ox, u) + nx * (curve + sCurve) + (rng() - 0.5) * 0.6,
        lerp(iy, oy, u) + ny * (curve + sCurve) + (rng() - 0.5) * 0.6,
      ]);
    }
    pushStroke(pts, 1.05 + tNorm * 0.35, 0.76, 0.04 + tNorm * 0.14, 0.18);

    // Layer 4: Delicate curved parallel form-hatching inside each chamber
    // Upper-left shell surface receives soft bone-chalk light; lower-right & inner seams receive rich shadow!
    const hatchRows = Math.round(9 + tNorm * 28);
    for (let h = 0; h < hatchRows; h++) {
      const v = (h + 0.3 + rng() * 0.4) / hatchRows;
      const sx = lerp(ix, ox, v) + nx * Math.sin(v * Math.PI) * bend;
      const sy = lerp(iy, oy, v) + ny * Math.sin(v * Math.PI) * bend;

      // Determine surface light from top-left key illumination
      const relAng = Math.atan2(sy - cy, sx - cx);
      const shadowFactor = clamp(0.45 + 0.42 * Math.sin(relAng + 0.65) + (1 - v) * 0.45, 0.12, 1.0);
      const nextTheta = thetaOuter - (Math.PI * 2.2) / chamberCount;
      const segLen = Math.max(5, (len / chamberCount) * (0.9 + shadowFactor * 1.15) * (0.65 + rng() * 0.5));
      const tx = -Math.sin(thetaOuter - 0.55);
      const ty = Math.cos(thetaOuter - 0.55);

      const hPts = [
        [sx, sy],
        [sx - tx * segLen * 0.5 + nx * 1.4, sy - ty * segLen * 0.5 + ny * 1.4],
        [sx - tx * segLen, sy - ty * segLen],
      ];
      // Earlier hatches appear near inner whorl and crest; outer dense hatches finish mid-scroll
      const birth = 0.08 + tNorm * 0.36 + rng() * 0.14;
      pushStroke(
        hPts,
        0.55 + shadowFactor * 0.52,
        0.26 + shadowFactor * 0.52,
        birth,
        shadowFactor > 0.7 ? 0.32 : 0.05
      );

      // Layer 5: Deep diagonal Renaissance cross-hatching inside core shadows & chamber lips
      if (shadowFactor > 0.44 && nextTheta > 0) {
        const crossAngle = thetaOuter + 0.58;
        const cxDir = Math.cos(crossAngle);
        const cyDir = Math.sin(crossAngle);
        const cl = segLen * (0.72 + rng() * 0.5);
        pushStroke(
          [
            [sx - cxDir * cl * 0.35, sy - cyDir * cl * 0.35],
            [sx + cxDir * cl * 0.65, sy + cyDir * cl * 0.65],
          ],
          0.55 + shadowFactor * 0.5,
          0.26 + shadowFactor * 0.54,
          0.28 + tNorm * 0.24 + rng() * 0.12,
          0.48
        );
      }
    }
  }

  // Layer 6: Delicate organic striped tiger-flames along outer living chamber (classic Nautilus signature)
  for (let i = 0; i < 42; i++) {
    const u = i / 41;
    const theta = lerp(maxTheta - 1.55, maxTheta, u);
    const [ox, oy] = spiralPt(theta, 0.99);
    const [ix, iy] = spiralPt(theta - 0.18, 0.62);
    const bandWidth = 3 + (i % 3);
    for (let k = 0; k < bandWidth; k++) {
      const off = (k - bandWidth * 0.5) * 2.1;
      const dx = ox - ix;
      const dy = oy - iy;
      const l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l;
      const ny = dx / l;
      const midX = (ox + ix) * 0.5 + nx * (off + Math.sin(u * 12) * 7);
      const midY = (oy + iy) * 0.5 + ny * (off + Math.sin(u * 12) * 7);
      pushStroke(
        [
          [ox + nx * off, oy + ny * off],
          [midX, midY],
          [ix + nx * off * 0.6, iy + ny * off * 0.6],
        ],
        0.72 + (k === 1 ? 0.35 : 0),
        0.42 + u * 0.32,
        0.3 + u * 0.25 + rng() * 0.08,
        0.45
      );
    }
  }

  // Layer 7: Soft cast table shadow strokes beneath the curved shell base
  for (let i = 0; i < 120; i++) {
    const u = i / 119;
    const sx = cx - 90 + u * 265 + (rng() - 0.5) * 14;
    const sy = cy + 128 + Math.sin(u * Math.PI) * 18 + (rng() - 0.5) * 18;
    const len = 18 + Math.sin(u * Math.PI) * 38 + rng() * 14;
    const aVal = (0.16 + Math.sin(u * Math.PI) * 0.42) * (0.6 + rng() * 0.5);
    pushStroke(
      [
        [sx - len * 0.45, sy + 2.5],
        [sx + len * 0.55, sy - 2.5],
      ],
      0.7,
      aVal,
      0.24 + u * 0.3 + rng() * 0.08,
      0.38
    );
  }

  // Layer 8: Delicate scale ruler & Florentine study ticks in bottom-right margin of chalk plate
  const rY = CONFIG.sheetH - 46;
  const rX = CONFIG.sheetW - 186;
  pushStroke([[rX, rY], [rX + 128, rY]], 0.85, 0.62, 0.04, 0.15);
  for (let t = 0; t <= 8; t++) {
    const tx = rX + t * 16;
    const th = t % 4 === 0 ? 8 : 4;
    pushStroke([[tx, rY - th], [tx, rY + 2]], 0.75, 0.56, 0.05 + t * 0.01, 0.15);
  }

  return out;
}

function drawStylus(tipX, tipY, angleRad, lifted) {
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(angleRad);

  // Cast shadow beneath ebony & silver stylus
  const liftOffset = lifted ? 6 : 10;
  ctx.save();
  ctx.translate(liftOffset, liftOffset + 2);
  ctx.fillStyle = `rgba(22, 16, 10, ${lifted ? 0.24 : 0.34})`;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(188, -6);
  ctx.lineTo(188, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Fine sterling-silver wire drawing nib
  const nibGrad = ctx.createLinearGradient(0, -3, 0, 3);
  nibGrad.addColorStop(0, '#ffffff');
  nibGrad.addColorStop(0.5, '#a8a69e');
  nibGrad.addColorStop(1, '#585650');
  ctx.fillStyle = nibGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(26, -3.2);
  ctx.lineTo(26, 3.2);
  ctx.closePath();
  ctx.fill();

  // Knurled tarnished-brass & silver collet ferrule
  const ferrGrad = ctx.createLinearGradient(0, -6, 0, 6);
  ferrGrad.addColorStop(0, '#f3ebd8');
  ferrGrad.addColorStop(0.45, '#b69f78');
  ferrGrad.addColorStop(1, '#4f412c');
  ctx.fillStyle = ferrGrad;
  ctx.fillRect(26, -5.5, 22, 11);

  // Slender turned walnut / ebony wooden holder shaft
  const woodGrad = ctx.createLinearGradient(0, -6, 0, 6);
  woodGrad.addColorStop(0, '#7a5234');
  woodGrad.addColorStop(0.32, '#4a2e1a');
  woodGrad.addColorStop(0.7, '#28170c');
  woodGrad.addColorStop(1, '#180d06');
  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  ctx.moveTo(48, -5.6);
  ctx.lineTo(192, -3.8);
  ctx.quadraticCurveTo(202, 0, 192, 3.8);
  ctx.lineTo(48, 5.6);
  ctx.closePath();
  ctx.fill();

  // Delicate sterling cap finial
  ctx.fillStyle = '#cfcdc6';
  ctx.beginPath();
  ctx.arc(194, 0, 3.6, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.fill();

  ctx.restore();
}

function drawFrame() {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const t = progress;
  // Time-lapse oxidation driver:
  // t = 0.0 -> Day 01, early fresh pale silver strokes (~28% laid, barely tarnished)
  // t = 0.5 -> Day 22, ~88% strokes laid, older contours warm bronze while new outer lines stay cool silver!
  // t = 1.0 -> Day 68, 100% strokes laid & deeply tarnished into rich warm umber-grey patina
  const ageDriver = lerp(0.24, 1.62, t);

  // Place chalk sheet prominently center-right, safe margins from editorial rail & viewport edges
  const leftMargin = width > 820 ? 396 : 24;
  const rightMargin = width > 820 ? 48 : 24;
  const availW = width - leftMargin - rightMargin;
  const availH = height - 88;
  const scale = Math.min(availW / CONFIG.sheetW, availH / CONFIG.sheetH, 1.08);
  const sw = CONFIG.sheetW * scale;
  const sh = CONFIG.sheetH * scale;
  const sx = leftMargin + (availW - sw) * 0.5;
  const sy = (height - sh) * 0.5;

  // Cast shadow beneath chalk-prepared museum plate
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = '#ece3cf';
  ctx.fillRect(sx, sy, sw, sh);
  ctx.restore();

  // Draw bone-chalk prepared sheet surface
  if (chalkCanvas) {
    ctx.drawImage(chalkCanvas, sx, sy, sw, sh);
  }

  // Delicate double ruled plate frame (oxidizes gently along with the drawing)
  const frameAge = clamp((ageDriver - 0.08) / 0.9);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(scale, scale);

  ctx.strokeStyle = patinaColor(frameAge, 0.55, 0.1);
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, CONFIG.sheetW - 40, CONFIG.sheetH - 40);
  ctx.strokeStyle = patinaColor(frameAge, 0.28, 0.05);
  ctx.strokeRect(25, 25, CONFIG.sheetW - 50, CONFIG.sheetH - 50);

  // Small plate header lettering in top-left corner inside sheet
  ctx.fillStyle = patinaColor(clamp(frameAge * 1.05), 0.78, 0.18);
  ctx.font = '600 9.5px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TABULA IV · PREPARED CHALK GROUND', 38, 42);
  ctx.textAlign = 'right';
  ctx.fillText('AG 925 STYLUS', CONFIG.sheetW - 38, 42);

  // Render every active silverpoint stroke with its individual live tarnish age
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let drawnCount = 0;
  let totalOx = 0;

  for (let i = 0; i < strokes.length; i++) {
    const st = strokes[i];
    if (ageDriver < st.birth) continue;
    drawnCount++;

    const rawAge = (ageDriver - st.birth) / 0.58;
    const age = clamp(rawAge, 0, 1);
    totalOx += age;

    // Slight smooth stroke reveal for newly deposited lines
    const drawFrac = clamp((ageDriver - st.birth) / 0.08, 0.15, 1);
    const pts = st.pts;
    const maxIdx = Math.max(1, Math.round((pts.length - 1) * drawFrac));

    ctx.strokeStyle = patinaColor(age, st.baseAlpha, st.boost);
    ctx.lineWidth = st.width * lerp(0.88, 1.08, age);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let j = 1; j <= maxIdx; j++) {
      ctx.lineTo(pts[j][0], pts[j][1]);
    }
    ctx.stroke();
  }

  // Bottom museum caption maturing in step with the tarnish
  ctx.fillStyle = patinaColor(clamp(frameAge * 1.1), 0.85, 0.2);
  ctx.font = '500 13px "Lora Var", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Nautilus pompilius — Section Study', 38, CONFIG.sheetH - 42);

  ctx.font = '600 9px "Inter Var", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('SCALE 1 : 1', CONFIG.sheetW - 122, CONFIG.sheetH - 60);

  ctx.restore();

  // Animated ebony & sterling silverpoint stylus:
  // t=0.0 -> nib poised on the early outer spiral contour
  // t=0.5 -> nib actively cross-hatching the upper-right crest
  // t=1.0 -> lifted off and resting neatly along the lower-right margin of the chalk plate
  let tipX, tipY, angleRad, lifted;
  if (t < 0.82) {
    const u = t / 0.82;
    const localX = lerp(CONFIG.sheetW * 0.62, CONFIG.sheetW * 0.72, u) + Math.sin(u * Math.PI * 3) * 18;
    const localY = lerp(CONFIG.sheetH * 0.44, CONFIG.sheetH * 0.30, u) + Math.cos(u * Math.PI * 2.5) * 16;
    tipX = sx + localX * scale;
    tipY = sy + localY * scale;
    angleRad = lerp(-0.56, -0.42, u);
    lifted = false;
  } else {
    const u = smoothstep(0.82, 1.0, t);
    const startX = sx + CONFIG.sheetW * 0.72 * scale;
    const startY = sy + CONFIG.sheetH * 0.30 * scale;
    const restX = sx + (CONFIG.sheetW - 70) * scale;
    const restY = sy + (CONFIG.sheetH - 180) * scale;
    tipX = lerp(startX, restX, u);
    tipY = lerp(startY, restY, u);
    angleRad = lerp(-0.42, -1.78, u);
    lifted = true;
  }
  drawStylus(tipX, tipY, angleRad, lifted);

  ctx.restore();

  // Update editorial readouts
  const day = Math.round(lerp(1, 68, Math.pow(t, 1.15)));
  const avgOx = drawnCount ? Math.round((totalOx / drawnCount) * 100) : 0;
  dayLabelEl.textContent = `Day ${String(day).padStart(2, '0')}`;
  strokeCountEl.textContent = `${drawnCount.toLocaleString()} Strokes`;
  oxPctEl.textContent = `${avgOx}% Oxidized`;
  patinaPinEl.style.left = `${(t * 100).toFixed(1)}%`;

  const stepIdx = t < 0.25 ? 0 : t < 0.78 ? 1 : 2;
  phaseItems.forEach((el, i) => el.classList.toggle('active', i === stepIdx));
  stageTagEl.textContent =
    stepIdx === 0 ? 'Fresh Silver' : stepIdx === 1 ? 'Bronze Patina' : 'Deep Tarnish';
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  drawFrame();
}

function init() {
  chalkCanvas = buildChalkGround();
  strokes = buildSilverpointStrokes();
  resize();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { t: 0 };

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reduced ? true : CONFIG.scrub,
    },
    onUpdate: () => {
      progress = proxy.t;
      drawFrame();
    },
  });

  window.addEventListener('resize', resize);
}

init();
