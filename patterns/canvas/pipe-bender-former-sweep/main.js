import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.6,
  formerRadius: 132,
  tubeRadius: 14,
  overbendDeg: 93.2,
  targetDeg: 90.0,
  straightLeadLen: 315,
  straightTailLen: 295,
  handleLen: 232,
  maxOvalityPct: 2.3,
  residualOvalityPct: 0.8,
};

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const phaseLabel = document.getElementById('phaseLabel');
const phaseFill = document.getElementById('phaseFill');
const valAngle = document.getElementById('valAngle');
const valOval = document.getElementById('valOval');
const valSpring = document.getElementById('valSpring');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

let viewW = 1280;
let viewH = 720;
let dpr = 1;
let benchCanvas = null;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function buildBenchTexture(w, h) {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(w));
  off.height = Math.max(1, Math.round(h));
  const c = off.getContext('2d');

  // Deep anodized drafting-bench slate base
  const bg = c.createRadialGradient(w * 0.64, h * 0.48, 30, w * 0.56, h * 0.5, Math.max(w, h) * 0.78);
  bg.addColorStop(0, '#222b34');
  bg.addColorStop(0.45, '#161c23');
  bg.addColorStop(1, '#0d1116');
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);

  // Subtle brushed horizontal grain
  c.save();
  for (let i = 0; i < 420; i++) {
    const y = (i * 1.9 + ((i * 73) % 19)) % h;
    const alpha = (i % 5 === 0 ? 0.03 : 0.014);
    c.fillStyle = i % 2 === 0 ? `rgba(210, 224, 240, ${alpha})` : `rgba(0, 0, 0, ${alpha * 1.4})`;
    c.fillRect(0, y, w, 1);
  }
  c.restore();

  // Architectural millimeter grid centered on the bench side
  const step = 36;
  c.save();
  c.strokeStyle = 'rgba(165, 190, 212, 0.055)';
  c.lineWidth = 1;
  c.beginPath();
  for (let x = Math.round(w * 0.02); x < w; x += step) {
    c.moveTo(x + 0.5, 0);
    c.lineTo(x + 0.5, h);
  }
  for (let y = Math.round(h * 0.02); y < h; y += step) {
    c.moveTo(0, y + 0.5);
    c.lineTo(w, y + 0.5);
  }
  c.stroke();

  c.strokeStyle = 'rgba(195, 214, 232, 0.1)';
  c.beginPath();
  for (let x = Math.round(w * 0.02); x < w; x += step * 4) {
    c.moveTo(x + 0.5, 0);
    c.lineTo(x + 0.5, h);
  }
  for (let y = Math.round(h * 0.02); y < h; y += step * 4) {
    c.moveTo(0, y + 0.5);
    c.lineTo(w, y + 0.5);
  }
  c.stroke();
  c.restore();

  // Soft dark vignette on the left for editorial copy clarity
  const leftShade = c.createLinearGradient(0, 0, w * 0.42, 0);
  leftShade.addColorStop(0, 'rgba(9, 12, 16, 0.72)');
  leftShade.addColorStop(0.65, 'rgba(9, 12, 16, 0.25)');
  leftShade.addColorStop(1, 'rgba(9, 12, 16, 0)');
  c.fillStyle = leftShade;
  c.fillRect(0, 0, w * 0.42, h);

  // Drafting crosshairs / frame rule
  c.strokeStyle = 'rgba(213, 178, 110, 0.22)';
  c.lineWidth = 1;
  const pad = 20;
  c.beginPath();
  c.moveTo(w - pad - 18, pad);
  c.lineTo(w - pad, pad);
  c.lineTo(w - pad, pad + 18);
  c.moveTo(w - pad - 18, h - pad);
  c.lineTo(w - pad, h - pad);
  c.lineTo(w - pad, h - pad - 18);
  c.stroke();

  return off;
}

function resize() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  benchCanvas = buildBenchTexture(viewW, viewH);
  render(proxy.p);
}

// Compute kinematics for normalized progress p in [0, 1]
function getState(p) {
  // Phase 1 (0..0.72): shoe sweeps tube from 0° to 93.2° (overbend) — near-linear so mid-frame lands ~60°
  // Phase 2 (0.72..0.86): handle returns clockwise to parked angle; tube springs back to 90.0°
  // Phase 3 (0.86..1.00): finished 90° curve lifts smoothly off the former
  const sweepRaw = clamp01((p - 0.02) / 0.68);
  const sweepT = sweepRaw * 0.65 + smoothstep(0.0, 1.0, sweepRaw) * 0.35;
  const returnT = smoothstep(0.68, 0.84, p);
  const liftT = smoothstep(0.82, 1.0, p);

  const bendDeg = p <= 0.68
    ? lerp(0, CONFIG.overbendDeg, sweepT)
    : lerp(CONFIG.overbendDeg, CONFIG.targetDeg, returnT);

  const shoeDeg = p <= 0.66
    ? lerp(0, CONFIG.overbendDeg, sweepT)
    : lerp(CONFIG.overbendDeg, -62, returnT);

  const springLoad = p <= 0.68
    ? Math.sin(sweepT * Math.PI * 0.5) * 3.2
    : lerp(3.2, 0, returnT);

  const ovalityPct = p <= 0.68
    ? lerp(0, CONFIG.maxOvalityPct, Math.sin(sweepT * Math.PI * 0.5))
    : lerp(CONFIG.maxOvalityPct, CONFIG.residualOvalityPct, smoothstep(0.68, 0.9, p));

  const clampRelease = smoothstep(0.72, 0.86, p);
  const liftX = lerp(0, -68, liftT);
  const liftY = lerp(0, -34, liftT);
  const liftScale = lerp(1, 1.035, liftT);
  const ghostAlpha = smoothstep(0.82, 0.98, p);

  return {
    bendDeg,
    shoeDeg,
    springLoad,
    ovalityPct,
    sweepT,
    returnT,
    liftT,
    clampRelease,
    liftX,
    liftY,
    liftScale,
    ghostAlpha,
  };
}

function drawDraftingGuides(cx, cy, R, state) {
  ctx.save();
  // Reference center axes
  ctx.strokeStyle = 'rgba(213, 178, 110, 0.2)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(cx - R - 135, cy);
  ctx.lineTo(cx + R + 165, cy);
  ctx.moveTo(cx, cy - R - 95);
  ctx.lineTo(cx, cy + R + 115);
  ctx.stroke();
  ctx.setLineDash([]);

  // Swept sector shading behind the bend arc (0..bendDeg CCW from -90°)
  if (state.bendDeg > 1.5) {
    const startRad = -Math.PI / 2;
    const endRad = startRad - (state.bendDeg * Math.PI) / 180;
    ctx.save();
    ctx.fillStyle = `rgba(224, 141, 82, ${0.09 + state.liftT * 0.04})`;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R + 42, startRad, endRad, true);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(224, 141, 82, 0.58)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 42, startRad, endRad, true);
    ctx.stroke();
    ctx.restore();
  }

  // Degree protractor arc around upper-left quadrant
  const pR = R + 54;
  ctx.strokeStyle = 'rgba(210, 224, 240, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, pR, -Math.PI - 0.15, -Math.PI / 2 + 0.15, false);
  ctx.stroke();

  ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let deg = 0; deg <= 90; deg += 15) {
    const a = -Math.PI / 2 - (deg * Math.PI) / 180;
    const major = deg % 30 === 0;
    const inner = pR - (major ? 8 : 4);
    const outer = pR + (major ? 6 : 2);
    ctx.strokeStyle = major ? 'rgba(213, 178, 110, 0.65)' : 'rgba(210, 224, 240, 0.25)';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();

    if (major) {
      const lx = cx + Math.cos(a) * (pR + 20);
      const ly = cy + Math.sin(a) * (pR + 20);
      ctx.fillStyle = deg <= Math.round(state.bendDeg + 1) ? '#f0c18f' : 'rgba(240, 236, 228, 0.42)';
      ctx.fillText(`${deg}°`, lx, ly);
    }
  }

  ctx.restore();
}

function drawFormer(cx, cy, R) {
  ctx.save();
  // Cast shadow onto bench
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.arc(cx + 12, cy + 16, R + 12, 0, Math.PI * 2);
  ctx.fill();

  // Outer machined rim flange (grooved bed where pipe sits)
  const grooveGrad = ctx.createRadialGradient(cx - 24, cy - 28, R * 0.4, cx, cy, R + 13);
  grooveGrad.addColorStop(0, '#3a424c');
  grooveGrad.addColorStop(0.75, '#2b323b');
  grooveGrad.addColorStop(0.89, '#191e24');
  grooveGrad.addColorStop(0.95, '#47525f');
  grooveGrad.addColorStop(1, '#252b33');
  ctx.fillStyle = grooveGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R + 13, 0, Math.PI * 2);
  ctx.fill();

  // Highlighted concave groove track ring
  ctx.strokeStyle = 'rgba(220, 232, 245, 0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(8, 10, 14, 0.65)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(180, 198, 218, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 5, -Math.PI * 0.9, -Math.PI * 0.05);
  ctx.stroke();

  // Inner recessed cast-iron body
  const bodyGrad = ctx.createRadialGradient(cx - 32, cy - 36, 12, cx, cy, R - 13);
  bodyGrad.addColorStop(0, '#444e59');
  bodyGrad.addColorStop(0.65, '#2c333c');
  bodyGrad.addColorStop(1, '#1c2128');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 13, 0, Math.PI * 2);
  ctx.fill();

  // Weight-saving machined cutouts (6 radial slots)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * (R * 0.56), cy + Math.sin(a) * (R * 0.56));
    ctx.rotate(a);
    ctx.fillStyle = '#12171c';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(205, 220, 236, 0.16)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();
  }

  // Engraved concentric rings & stencil mark
  ctx.strokeStyle = 'rgba(240, 236, 228, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.8, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = 'rgba(213, 178, 110, 0.78)';
  ctx.font = '700 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FORMER · R132', cx, cy + R * 0.79 - 14);
  ctx.fillStyle = 'rgba(240, 236, 228, 0.5)';
  ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
  ctx.fillText('22 MM OD', cx, cy + R * 0.79);
  ctx.restore();

  // Brass alignment rim pin at 0° tangent (12 o'clock)
  ctx.fillStyle = '#d5b26e';
  ctx.beginPath();
  ctx.arc(cx, cy - R + 18, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#11161c';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}

function drawFixedClamp(cx, cy, R, clampRelease) {
  const clampX = cx + 64;
  const tubeY = cy - R;
  const slideY = -clampRelease * 18;

  ctx.save();
  ctx.translate(clampX, tubeY + slideY);

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(-30 + 6, -34 + 8, 60, 56);

  // Brass clamp saddle
  const g = ctx.createLinearGradient(-30, -34, 30, 22);
  g.addColorStop(0, '#c8a35e');
  g.addColorStop(0.45, '#e8cd8b');
  g.addColorStop(1, '#7f622c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-28, -32, 56, 48, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 14, 6, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Retaining jaw groove shadow
  ctx.fillStyle = 'rgba(28, 20, 10, 0.55)';
  ctx.fillRect(-24, -14, 48, 4);

  // Two hex bolts
  [-15, 15].forEach((bx) => {
    ctx.fillStyle = '#313942';
    ctx.beginPath();
    ctx.arc(bx, -23, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d8e0e8';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  });

  // Label plate
  ctx.fillStyle = '#1b1d20';
  ctx.font = '700 8px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STOP', 0, 6);

  ctx.restore();
}

function drawCopperPath(points, radius, scaleX, isShadow) {
  if (points.length < 2) return;
  const strokePath = () => {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
  };

  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';

  if (isShadow) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = radius * 2.15 * scaleX;
    strokePath();
    ctx.stroke();
    return;
  }

  // Deep oxidized edge base
  ctx.strokeStyle = '#4c200d';
  ctx.lineWidth = radius * 2 * scaleX + 2;
  strokePath();
  ctx.stroke();

  // Main copper body
  ctx.strokeStyle = '#a85124';
  ctx.lineWidth = radius * 2 * scaleX;
  strokePath();
  ctx.stroke();

  // Mid warm sheen
  ctx.strokeStyle = '#d67e47';
  ctx.lineWidth = radius * 1.42 * scaleX;
  strokePath();
  ctx.stroke();

  // Bright drawn highlight band
  ctx.strokeStyle = '#f2be8f';
  ctx.lineWidth = radius * 0.56 * scaleX;
  strokePath();
  ctx.stroke();

  // Razor specular wire highlight
  ctx.strokeStyle = 'rgba(255, 245, 232, 0.85)';
  ctx.lineWidth = radius * 0.16 * scaleX;
  strokePath();
  ctx.stroke();
}

function sampleTube(cx, cy, R, bendDeg) {
  const lead = CONFIG.straightLeadLen;
  const arcLenTotal = (CONFIG.targetDeg * Math.PI * R) / 180;
  const bendRad = (bendDeg * Math.PI) / 180;
  const currentArcLen = bendRad * R;
  const straightTail = Math.max(40, CONFIG.straightTailLen - currentArcLen * 0.58);

  const pts = [];
  // Fixed right-side straight segment ending at top tangent (cx, cy - R)
  const leadSteps = 10;
  for (let i = 0; i <= leadSteps; i++) {
    const t = i / leadSteps;
    pts.push({ x: cx + lead * (1 - t), y: cy - R });
  }

  // Arc segment curving CCW from -90° to -90° - bendRad
  const arcSteps = Math.max(2, Math.round((bendDeg / 90) * 44));
  for (let i = 1; i <= arcSteps; i++) {
    const a = -Math.PI / 2 - (i / arcSteps) * bendRad;
    pts.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R });
  }

  // Exiting straight tail tangent to end of arc
  const endAngle = -Math.PI / 2 - bendRad;
  // CCW tangent direction is (sin(a), -cos(a))
  const tx = Math.sin(endAngle);
  const ty = -Math.cos(endAngle);
  const ex = cx + Math.cos(endAngle) * R;
  const ey = cy + Math.sin(endAngle) * R;

  const tailSteps = 8;
  for (let i = 1; i <= tailSteps; i++) {
    const d = (i / tailSteps) * straightTail;
    pts.push({ x: ex + tx * d, y: ey + ty * d });
  }

  return { pts, endPoint: { x: ex, y: ey }, tx, ty, arcLenTotal };
}

function drawInternalSpring(cx, cy, R, state) {
  if (state.bendDeg < 6 || state.liftT > 0.7) return;
  const alpha = (1 - smoothstep(0.62, 0.85, proxy.p)) * smoothstep(0.05, 0.25, proxy.p) * 0.72;
  if (alpha < 0.02) return;

  const bendRad = (state.bendDeg * Math.PI) / 180;
  const coils = Math.max(6, Math.round(state.bendDeg * 0.22));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(218, 232, 245, 0.85)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i <= coils; i++) {
    const frac = i / coils;
    const a = -Math.PI / 2 - frac * bendRad;
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    const px = cx + nx * R;
    const py = cy + ny * R;
    const hw = CONFIG.tubeRadius * 0.78;
    ctx.beginPath();
    ctx.moveTo(px - nx * hw, py - ny * hw);
    ctx.lineTo(px + nx * hw, py + ny * hw);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTubeAndEnds(cx, cy, R, state) {
  const { pts } = sampleTube(cx, cy, R, state.bendDeg);
  const slightFlat = 1 + (state.ovalityPct / 100) * 1.9; // subtly amplified visually so eye notices

  ctx.save();
  ctx.translate(cx + state.liftX, cy + state.liftY);
  ctx.scale(state.liftScale, state.liftScale);
  ctx.translate(-cx, -cy);

  // Drop shadow moves further out as tube lifts off former
  const shX = lerp(4, 24, state.liftT);
  const shY = lerp(6, 30, state.liftT);
  ctx.save();
  ctx.translate(shX, shY);
  drawCopperPath(pts, CONFIG.tubeRadius, 1, true);
  ctx.restore();

  // Main copper tube body
  drawCopperPath(pts, CONFIG.tubeRadius, 1, false);

  // Subtle darker band along inner compression radius inside bend when flattening
  if (state.bendDeg > 8) {
    const bendRad = (state.bendDeg * Math.PI) / 180;
    ctx.save();
    ctx.strokeStyle = `rgba(55, 22, 10, ${0.28 * clamp01(state.ovalityPct / 2.2)})`;
    ctx.lineWidth = 4 * slightFlat;
    ctx.beginPath();
    ctx.arc(cx, cy, R - CONFIG.tubeRadius + 4.5, -Math.PI / 2, -Math.PI / 2 - bendRad, true);
    ctx.stroke();

    // Outer tension warm gleam along outer radius
    ctx.strokeStyle = `rgba(255, 222, 184, ${0.46 * clamp01(state.ovalityPct / 2.2)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, R + CONFIG.tubeRadius - 4.5, -Math.PI / 2, -Math.PI / 2 - bendRad, true);
    ctx.stroke();
    ctx.restore();
  }

  // Hollow dark pipe ends showing wall thickness
  const start = pts[0];
  const end = pts[pts.length - 1];
  const drawEndCap = (p, angleRad) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angleRad);
    ctx.fillStyle = '#c8713a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, CONFIG.tubeRadius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#18100c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2, CONFIG.tubeRadius - 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawEndCap(start, 0);
  const prev = pts[pts.length - 2];
  drawEndCap(end, Math.atan2(end.y - prev.y, end.x - prev.x));

  // Internal coil spring schematic overlay across the active bend
  drawInternalSpring(cx, cy, R, state);

  // Subtle brass recoil arrows on finished bend off former (placed cleanly in outer upper-left void)
  if (state.ghostAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = state.ghostAlpha;
    const lx = cx - R - 20;
    const ly = cy - R - 26;
    ctx.strokeStyle = '#d5b26e';
    ctx.lineWidth = 1.4;
    // Right-angle corner bracket framing the finished 90° bend
    ctx.beginPath();
    ctx.moveTo(lx + 16, ly + 36);
    ctx.lineTo(lx + 16, ly + 14);
    ctx.lineTo(lx + 38, ly + 14);
    ctx.stroke();

    ctx.fillStyle = '#f0ece4';
    ctx.font = '700 12px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('90.0° TRUE', lx, ly - 10);
    ctx.fillStyle = '#d5b26e';
    ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
    ctx.fillText('R 132 MM · OFF FORMER', lx, ly + 6);
    ctx.restore();
  }

  ctx.restore();
}

function drawShoeAndHandle(cx, cy, R, state) {
  const rad = -Math.PI / 2 - (state.shoeDeg * Math.PI) / 180;
  const shoeR = R + CONFIG.tubeRadius + 7;
  const handleR = CONFIG.handleLen;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rad);

  // Cast shadow of rotating yoke and lever arm
  ctx.save();
  ctx.translate(10, 12);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(handleR, 0);
  ctx.stroke();
  ctx.restore();

  // Heavy machined steel yoke arm
  const armGrad = ctx.createLinearGradient(0, -14, 0, 14);
  armGrad.addColorStop(0, '#c6d1dc');
  armGrad.addColorStop(0.35, '#8695a4');
  armGrad.addColorStop(0.7, '#4c5763');
  armGrad.addColorStop(1, '#2f3740');
  ctx.fillStyle = armGrad;
  ctx.beginPath();
  ctx.moveTo(-22, -16);
  ctx.lineTo(shoeR + 12, -12);
  ctx.lineTo(shoeR + 12, 12);
  ctx.lineTo(-22, 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 26, 32, 0.65)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Tubular lever handle extension past shoe
  const leverGrad = ctx.createLinearGradient(0, -8, 0, 8);
  leverGrad.addColorStop(0, '#d8e0e8');
  leverGrad.addColorStop(0.45, '#7e8c9a');
  leverGrad.addColorStop(1, '#363f48');
  ctx.fillStyle = leverGrad;
  ctx.beginPath();
  ctx.roundRect(shoeR + 4, -8.5, handleR - shoeR - 54, 17, 4);
  ctx.fill();

  // Knurled terracotta-rubber grip at end of handle
  const gripX = handleR - 54;
  const gripGrad = ctx.createLinearGradient(gripX, -12, gripX, 12);
  gripGrad.addColorStop(0, '#c45129');
  gripGrad.addColorStop(0.4, '#e06e3f');
  gripGrad.addColorStop(1, '#61220c');
  ctx.fillStyle = gripGrad;
  ctx.beginPath();
  ctx.roundRect(gripX, -11.5, 62, 23, 8);
  ctx.fill();

  ctx.strokeStyle = 'rgba(30, 12, 6, 0.45)';
  ctx.lineWidth = 1.2;
  for (let gx = gripX + 8; gx < gripX + 54; gx += 6) {
    ctx.beginPath();
    ctx.moveTo(gx, -10.5);
    ctx.lineTo(gx, 10.5);
    ctx.stroke();
  }

  // Brass grooved pressure shoe / curved slipper hugging the outer wall of the tube
  ctx.save();
  const shoeGrad = ctx.createLinearGradient(shoeR - 14, -34, shoeR + 14, 34);
  shoeGrad.addColorStop(0, '#f0d592');
  shoeGrad.addColorStop(0.5, '#c59d4f');
  shoeGrad.addColorStop(1, '#7a5a24');
  ctx.fillStyle = shoeGrad;
  ctx.beginPath();
  ctx.arc(0, 0, shoeR + 10, -0.26, 0.26);
  ctx.arc(0, 0, R + CONFIG.tubeRadius + 1, 0.26, -0.26, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 14, 6, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Roller guide pin inside shoe
  ctx.fillStyle = '#252c34';
  ctx.beginPath();
  ctx.arc(shoeR + 1, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8e0e8';
  ctx.beginPath();
  ctx.arc(shoeR + 1, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Heavy hex pivot bolt at former center
  const nutGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 22);
  nutGrad.addColorStop(0, '#e3ebf2');
  nutGrad.addColorStop(0.5, '#7e8b98');
  nutGrad.addColorStop(1, '#2b323a');
  ctx.fillStyle = nutGrad;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const vx = Math.cos(a) * 20;
    const vy = Math.sin(a) * 20;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#14191e';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#1c232b';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d5b26e';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawOvalityInset(state) {
  if (viewW < 640) return;
  const w = 228;
  const h = 152;
  const x = viewW - w - Math.max(24, viewW * 0.032);
  const y = viewH - h - Math.max(24, viewH * 0.045);

  ctx.save();
  // Card backing
  ctx.fillStyle = 'rgba(13, 18, 24, 0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 236, 228, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Header
  ctx.fillStyle = 'rgba(213, 178, 110, 0.88)';
  ctx.font = '700 9.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTION A–A · OVALITY', x + 14, y + 20);

  // Magnified tube cross-section
  const ox = x + 76;
  const oy = y + 88;
  const baseR = 38;
  const delta = (state.ovalityPct / 2.3) * 6.5;
  const rx = baseR + delta * 0.72;
  const ry = baseR - delta;

  // Reference nominal circle dashed
  ctx.strokeStyle = 'rgba(210, 224, 240, 0.25)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.arc(ox, oy, baseR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Actual copper cross-section ellipse wall
  ctx.fillStyle = '#d47840';
  ctx.beginPath();
  ctx.ellipse(ox, oy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#f4c598';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Hollow interior bore
  ctx.fillStyle = '#0d1218';
  ctx.beginPath();
  ctx.ellipse(ox, oy, rx - 8.5, ry - 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dimension ticks
  const dHoriz = (22.0 + (state.ovalityPct / 100) * 14).toFixed(2);
  const dVert = (22.0 - (state.ovalityPct / 100) * 18).toFixed(2);

  ctx.fillStyle = '#f0ece4';
  ctx.font = '600 11px "Inter Var", system-ui, sans-serif';
  ctx.fillText(`W  ${dHoriz} mm`, x + 132, y + 72);
  ctx.fillText(`H  ${dVert} mm`, x + 132, y + 92);

  ctx.fillStyle = 'rgba(240, 236, 228, 0.56)';
  ctx.font = '500 10px "Inter Var", system-ui, sans-serif';
  ctx.fillText(`Δ  ${state.ovalityPct.toFixed(1)}%`, x + 132, y + 114);

  // Axis arrows
  ctx.strokeStyle = 'rgba(213, 178, 110, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ox - rx - 6, oy);
  ctx.lineTo(ox + rx + 6, oy);
  ctx.moveTo(ox, oy - ry - 6);
  ctx.lineTo(ox, oy + ry + 6);
  ctx.stroke();

  ctx.restore();
}

function drawGhostFormerMarker(cx, cy, R, state) {
  if (state.liftT < 0.08) return;
  ctx.save();
  ctx.globalAlpha = state.liftT * 0.65;
  ctx.strokeStyle = 'rgba(213, 178, 110, 0.65)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI, true);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function updateHUD(p, state) {
  if (p < 0.25) phaseLabel.textContent = 'Stage 01 · Clamped Straight';
  else if (p < 0.72) phaseLabel.textContent = 'Stage 02 · Shoe Mid-Sweep';
  else phaseLabel.textContent = 'Stage 03 · Released True 90°';

  phaseFill.style.width = `${Math.round(p * 100)}%`;
  valAngle.textContent = `${state.bendDeg.toFixed(1)}°`;
  valOval.textContent = `${state.ovalityPct.toFixed(1)}%`;
  valSpring.textContent = state.springLoad > 0.05 ? `+${state.springLoad.toFixed(1)}°` : '0.0°';
}

function render(p) {
  if (!benchCanvas) return;
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.drawImage(benchCanvas, 0, 0, viewW, viewH);

  // Position former squarely in the clear right-center composition zone
  const compact = viewW < 760;
  const scale = compact ? Math.min(viewW / 680, 0.65) : Math.min(viewW / 1280, viewH / 720, 1.08);
  const cx = compact ? viewW * 0.54 : viewW * 0.615;
  const cy = compact ? viewH * 0.58 : viewH * 0.55;
  const R = CONFIG.formerRadius;
  const state = getState(p);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  drawDraftingGuides(cx, cy, R, state);
  drawFormer(cx, cy, R);
  drawGhostFormerMarker(cx, cy, R, state);
  drawFixedClamp(cx, cy, R, state.clampRelease);
  // Draw lever arm & shoe slightly behind tube lift at end, or wrapping tube while bending
  if (state.liftT < 0.5) {
    drawTubeAndEnds(cx, cy, R, state);
    drawShoeAndHandle(cx, cy, R, state);
  } else {
    drawShoeAndHandle(cx, cy, R, state);
    drawTubeAndEnds(cx, cy, R, state);
  }

  ctx.restore();

  drawOvalityInset(state);
  updateHUD(p, state);
}

window.addEventListener('resize', resize);

document.fonts.ready.then(() => {
  resize();
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reducedMotion ? false : CONFIG.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
});
