import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stageLabel = document.getElementById('stage-label');
const coatReadout = document.getElementById('coat-readout');
const barFill = document.getElementById('bar-fill');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const V_W = 1280;
const V_H = 720;

const KNOBS = {
  scrub: 0.6,
  ionCount: 140,
  bubbleCount: 84,
};

let width = V_W;
let height = V_H;
let backdropCanvas;
let ionSprite;
let copperGlowSprite;
let ions = [];
let bubbles = [];
let rinseDrops = [];

// Tank & electrode geometry in virtual 1280x720 coordinates
const TANK = { x: 256, y: 238, w: 786, h: 400 };
const ANODE = { x: 320, y: 288, w: 80, h: 278 };
const CATHODE = { x: 678, y: 286, w: 282, h: 282 };

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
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

function buildAssets() {
  // 1. Dark studio chemistry bench backdrop
  backdropCanvas = document.createElement('canvas');
  backdropCanvas.width = V_W;
  backdropCanvas.height = V_H;
  const bc = backdropCanvas.getContext('2d');

  const wall = bc.createLinearGradient(0, 0, 0, 650);
  wall.addColorStop(0, '#090e11');
  wall.addColorStop(0.5, '#10181d');
  wall.addColorStop(1, '#0c1317');
  bc.fillStyle = wall;
  bc.fillRect(0, 0, V_W, V_H);

  // Soft cool backlit glow behind glass cell
  const cellGlow = bc.createRadialGradient(650, 430, 80, 650, 430, 540);
  cellGlow.addColorStop(0, 'rgba(32, 168, 168, 0.2)');
  cellGlow.addColorStop(0.5, 'rgba(18, 92, 102, 0.1)');
  cellGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  bc.fillStyle = cellGlow;
  bc.fillRect(0, 0, V_W, V_H);

  // Lab slate bench surface
  const bench = bc.createLinearGradient(0, 636, 0, V_H);
  bench.addColorStop(0, '#1d2428');
  bench.addColorStop(0.22, '#13191c');
  bench.addColorStop(1, '#070a0c');
  bc.fillStyle = bench;
  bc.fillRect(0, 636, V_W, V_H - 636);
  bc.fillStyle = 'rgba(148, 224, 220, 0.14)';
  bc.fillRect(0, 636, V_W, 1.5);

  // 2. Pre-rendered cyan-copper ion glow sprite (no per-particle gradient in frame loop!)
  ionSprite = document.createElement('canvas');
  ionSprite.width = 40;
  ionSprite.height = 40;
  const ig = ionSprite.getContext('2d');
  const rad1 = ig.createRadialGradient(20, 20, 1, 20, 20, 19);
  rad1.addColorStop(0, 'rgba(248, 222, 166, 0.96)');
  rad1.addColorStop(0.32, 'rgba(98, 238, 228, 0.72)');
  rad1.addColorStop(0.7, 'rgba(42, 184, 192, 0.18)');
  rad1.addColorStop(1, 'rgba(42, 184, 192, 0)');
  ig.fillStyle = rad1;
  ig.fillRect(0, 0, 40, 40);

  // 3. Pre-rendered warm copper plating front halo sprite
  copperGlowSprite = document.createElement('canvas');
  copperGlowSprite.width = 64;
  copperGlowSprite.height = 64;
  const cg = copperGlowSprite.getContext('2d');
  const rad2 = cg.createRadialGradient(32, 32, 2, 32, 32, 30);
  rad2.addColorStop(0, 'rgba(255, 226, 152, 0.85)');
  rad2.addColorStop(0.45, 'rgba(232, 148, 72, 0.34)');
  rad2.addColorStop(1, 'rgba(232, 148, 72, 0)');
  cg.fillStyle = rad2;
  cg.fillRect(0, 0, 64, 64);

  // 4. Deterministic ion, bubble & rinse droplet pools
  const rng = mulberry32(8421);
  ions = [];
  for (let i = 0; i < KNOBS.ionCount; i++) {
    ions.push({
      lane: rng(),
      phase: rng(),
      speed: 0.7 + rng() * 0.65,
      size: 10 + rng() * 14,
      amp: 6 + rng() * 20,
      freq: 1.5 + rng() * 2.5,
      warm: rng() > 0.45,
    });
  }

  bubbles = [];
  for (let i = 0; i < KNOBS.bubbleCount; i++) {
    bubbles.push({
      xOff: (rng() - 0.5) * 18,
      yPhase: rng(),
      r: 1.2 + rng() * 3.1,
      side: rng() > 0.32 ? 'cathode' : 'anode',
      wobble: rng() * Math.PI * 2,
    });
  }

  rinseDrops = [];
  for (let i = 0; i < 66; i++) {
    rinseDrops.push({
      rx: rng(),
      ry: rng(),
      len: 10 + rng() * 22,
      r: 1.4 + rng() * 2.8,
      fallPhase: rng(),
    });
  }
}

function drawCathodeShape(context, x, y, w, h) {
  const cut = 26;
  context.beginPath();
  context.moveTo(x + cut, y);
  context.lineTo(x + w - cut, y);
  context.lineTo(x + w, y + cut);
  context.lineTo(x + w, y + h - cut);
  context.lineTo(x + w - cut, y + h);
  context.lineTo(x + cut, y + h);
  context.lineTo(x, y + h - cut);
  context.lineTo(x, y + cut);
  context.closePath();
}

function drawPowerSupply(currentAmp) {
  const bx = 56;
  const by = 468;
  const bw = 148;
  const bh = 166;

  ctx.save();
  // Chassis shadow & body
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  const body = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  body.addColorStop(0, '#2a3338');
  body.addColorStop(1, '#151b1e');
  ctx.fillStyle = body;
  ctx.fillRect(bx, by, bw, bh);
  ctx.restore();

  ctx.strokeStyle = 'rgba(130, 178, 178, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

  // Analog ammeter dial window
  const dx = bx + 18;
  const dy = by + 20;
  const dw = bw - 36;
  const dh = 74;
  ctx.fillStyle = '#0c1315';
  ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeStyle = 'rgba(92, 208, 200, 0.35)';
  ctx.strokeRect(dx, dy, dw, dh);

  // Scale arc
  const cx = dx + dw * 0.5;
  const cy = dy + dh - 8;
  ctx.strokeStyle = 'rgba(232, 240, 236, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 44, -Math.PI * 0.84, -Math.PI * 0.16);
  ctx.stroke();

  // Ticks
  for (let i = 0; i <= 5; i++) {
    const a = lerp(-Math.PI * 0.84, -Math.PI * 0.16, i / 5);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
    ctx.lineTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
    ctx.stroke();
  }

  // Live ammeter needle
  const frac = clamp(currentAmp / 5, 0, 1);
  const na = lerp(-Math.PI * 0.84, -Math.PI * 0.16, frac);
  ctx.strokeStyle = '#ff7b47';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * 40, cy + Math.sin(na) * 40);
  ctx.stroke();
  ctx.fillStyle = '#d4dde0';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Digital text readout
  ctx.fillStyle = '#6ce2da';
  ctx.font = '600 12px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${currentAmp.toFixed(1)} A`, cx, by + 116);
  ctx.fillStyle = 'rgba(235, 240, 238, 0.56)';
  ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
  ctx.fillText('DC RECTIFIER', cx, by + 132);

  // Binding posts
  ctx.fillStyle = '#c8503c';
  ctx.beginPath();
  ctx.arc(bx + 42, by + 150, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#42a3a3';
  ctx.beginPath();
  ctx.arc(bx + bw - 42, by + 150, 6, 0, Math.PI * 2);
  ctx.fill();

  // Insulated braided wires routed cleanly OUTSIDE the glass tank perimeter (zero overlap!)
  ctx.save();
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  // Red + lead climbing outer-left rim cleanly to anode end of copper busbar
  ctx.strokeStyle = '#c4543a';
  ctx.beginPath();
  ctx.moveTo(bx + 42, by + 144);
  ctx.bezierCurveTo(bx - 16, 336, 138, 206, TANK.x - 14, 206);
  ctx.stroke();

  // Cool teal - lead running cleanly along bench base beneath tank and up outer-right wall to cathode post
  ctx.strokeStyle = '#2d9b9d';
  ctx.beginPath();
  ctx.moveTo(bx + bw - 42, by + 144);
  ctx.bezierCurveTo(212, 650, 236, 670, 560, 670);
  ctx.lineTo(1062, 670);
  ctx.bezierCurveTo(1108, 670, 1112, 208, TANK.x + TANK.w + 14, 208);
  ctx.stroke();
  ctx.restore();
}

function drawBusbarAndHooks() {
  // Overhead twin anodized support bar spanning cleanly above tank rim
  ctx.save();
  const barY = 204;
  const barGrad = ctx.createLinearGradient(0, barY - 6, 0, barY + 8);
  barGrad.addColorStop(0, '#c89b6e');
  barGrad.addColorStop(0.5, '#8f6038');
  barGrad.addColorStop(1, '#4b311b');
  ctx.fillStyle = barGrad;
  ctx.fillRect(TANK.x - 16, barY, TANK.w + 32, 10);

  // Brass hanger rods dropping into tank electrodes
  ctx.fillStyle = '#c88c52';
  ctx.fillRect(ANODE.x + ANODE.w * 0.5 - 5, barY + 2, 10, ANODE.y - barY + 4);
  ctx.fillStyle = '#b7a06c';
  ctx.fillRect(CATHODE.x + CATHODE.w * 0.5 - 6, barY + 2, 12, CATHODE.y - barY + 4);

  // Electrode hanger clamps
  ctx.fillStyle = '#242c30';
  ctx.fillRect(ANODE.x + ANODE.w * 0.5 - 12, barY - 4, 24, 18);
  ctx.fillRect(CATHODE.x + CATHODE.w * 0.5 - 14, barY - 4, 28, 18);

  // Clean polarity labels resting just above busbar (no overlaps!)
  ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e69f73';
  ctx.fillText('+  ANODE · Cu', ANODE.x + ANODE.w * 0.5, barY - 12);
  ctx.fillStyle = '#73e2dc';
  ctx.fillText('−  CATHODE · BRASS', CATHODE.x + CATHODE.w * 0.5, barY - 12);
  ctx.restore();
}

function drawAnode(dissolveT) {
  // Raw hammered copper slab dissolving & scalloping along its inner right face
  const erodePx = dissolveT * 26;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ANODE.x, ANODE.y);
  ctx.lineTo(ANODE.x + ANODE.w - erodePx * 0.45, ANODE.y);

  // Scalloped etched profile facing the cathode
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const py = ANODE.y + f * ANODE.h;
    const wave =
      Math.sin(f * Math.PI * 5.2) * 3.8 + Math.sin(f * Math.PI * 11.7) * 2.2;
    const belly = Math.sin(f * Math.PI) * erodePx;
    ctx.lineTo(ANODE.x + ANODE.w - belly - wave * dissolveT, py);
  }

  ctx.lineTo(ANODE.x, ANODE.y + ANODE.h);
  ctx.closePath();

  const cg = ctx.createLinearGradient(ANODE.x, ANODE.y, ANODE.x + ANODE.w, ANODE.y);
  cg.addColorStop(0, '#72331b');
  cg.addColorStop(0.45, '#bd5c34');
  cg.addColorStop(0.84, '#e08350');
  cg.addColorStop(1, '#5d2a16');
  ctx.fillStyle = cg;
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 198, 152, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Dissolution glow along active inner etched edge
  if (dissolveT > 0.08 && dissolveT < 0.94) {
    ctx.save();
    ctx.globalAlpha = Math.sin(dissolveT * Math.PI) * 0.6;
    for (let i = 1; i < 6; i++) {
      const gy = ANODE.y + (i / 6) * ANODE.h;
      const gx = ANODE.x + ANODE.w - erodePx * Math.sin((i / 6) * Math.PI);
      ctx.drawImage(copperGlowSprite, gx - 26, gy - 26, 52, 52);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawCathodeSurfaceDetails(style) {
  const cx = CATHODE.x + CATHODE.w * 0.5;
  const cy = CATHODE.y + CATHODE.h * 0.5;
  ctx.save();

  // Outer recessed chamfer groove
  drawCathodeShape(ctx, CATHODE.x + 14, CATHODE.y + 14, CATHODE.w - 28, CATHODE.h - 28);
  ctx.strokeStyle =
    style === 'bright' ? 'rgba(110, 56, 16, 0.46)' : 'rgba(28, 22, 12, 0.52)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Central horological recessed medallion ring
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.fillStyle =
    style === 'bright' ? 'rgba(196, 122, 54, 0.25)' : 'rgba(42, 36, 22, 0.28)';
  ctx.fill();
  ctx.strokeStyle =
    style === 'bright' ? 'rgba(255, 244, 212, 0.72)' : 'rgba(138, 122, 82, 0.32)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Inner engraved index dial ticks
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const r0 = isMajor ? 62 : 70;
    const r1 = 80;
    ctx.strokeStyle =
      style === 'bright' ? 'rgba(255, 242, 206, 0.85)' : 'rgba(148, 134, 96, 0.35)';
    ctx.lineWidth = isMajor ? 2.6 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Center jewel bore
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fillStyle = style === 'bright' ? '#362111' : '#1b1811';
  ctx.fill();
  ctx.strokeStyle =
    style === 'bright' ? 'rgba(255, 232, 178, 0.9)' : 'rgba(128, 114, 78, 0.4)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Corner mounting rivets
  const corners = [
    [CATHODE.x + 36, CATHODE.y + 36],
    [CATHODE.x + CATHODE.w - 36, CATHODE.y + 36],
    [CATHODE.x + CATHODE.w - 36, CATHODE.y + CATHODE.h - 36],
    [CATHODE.x + 36, CATHODE.y + CATHODE.h - 36],
  ];
  for (const [rx, ry] of corners) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = style === 'bright' ? '#fff0c8' : '#736544';
    ctx.fill();
    ctx.strokeStyle = style === 'bright' ? '#6c3e14' : '#2a2316';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCathode(plateFront, rinseT) {
  ctx.save();

  // Base plate drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 10;
  drawCathodeShape(ctx, CATHODE.x, CATHODE.y, CATHODE.w, CATHODE.h);
  ctx.fillStyle = '#3a3220';
  ctx.fill();
  ctx.restore();

  // Clip interior to octagonal brass workpiece
  ctx.save();
  drawCathodeShape(ctx, CATHODE.x, CATHODE.y, CATHODE.w, CATHODE.h);
  ctx.clip();

  // 1. DULL OXIDIZED BRASS (full base layer)
  const dull = ctx.createLinearGradient(CATHODE.x, CATHODE.y, CATHODE.x + CATHODE.w, CATHODE.y + CATHODE.h);
  dull.addColorStop(0, '#6a5d41');
  dull.addColorStop(0.5, '#594e36');
  dull.addColorStop(1, '#413826');
  ctx.fillStyle = dull;
  ctx.fillRect(CATHODE.x, CATHODE.y, CATHODE.w, CATHODE.h);

  // Subtle horizontal matte tarnish grain
  ctx.fillStyle = 'rgba(24, 20, 12, 0.14)';
  for (let y = CATHODE.y; y < CATHODE.y + CATHODE.h; y += 5) {
    ctx.fillRect(CATHODE.x, y, CATHODE.w, 1.5);
  }
  drawCathodeSurfaceDetails('dull');

  // 2. MIRROR-BRIGHT PLATED COPPER/BRASS FRONT creeping from left edge -> right edge!
  const frontX = CATHODE.x + CATHODE.w * plateFront;
  if (plateFront > 0.005) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(CATHODE.x - 10, CATHODE.y - 10);
    // Slightly organic curved advancing plating front when mid-process
    const frontAmp = Math.sin(clamp(plateFront, 0, 1) * Math.PI) * 20;
    const segs = 20;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const py = CATHODE.y + f * CATHODE.h;
      const bulge = Math.sin(f * Math.PI * 3.1) * frontAmp * 0.42 + Math.sin(f * Math.PI) * frontAmp;
      ctx.lineTo(frontX + bulge, py);
    }
    ctx.lineTo(CATHODE.x - 10, CATHODE.y + CATHODE.h + 10);
    ctx.closePath();
    ctx.clip();

    // Rich blazing mirror brass/copper sheen
    const bright = ctx.createLinearGradient(
      CATHODE.x,
      CATHODE.y,
      CATHODE.x + CATHODE.w,
      CATHODE.y + CATHODE.h
    );
    bright.addColorStop(0, '#c27a34');
    bright.addColorStop(0.24, '#f8d288');
    bright.addColorStop(0.42, '#fff5d8');
    bright.addColorStop(0.62, '#d8893f');
    bright.addColorStop(0.84, '#f6cc7f');
    bright.addColorStop(1, '#a96227');
    ctx.fillStyle = bright;
    ctx.fillRect(CATHODE.x, CATHODE.y, CATHODE.w, CATHODE.h);

    // Crisp diagonal studio reflection bands sweeping bright across the plated surface
    ctx.fillStyle = 'rgba(255, 252, 238, 0.34)';
    ctx.beginPath();
    ctx.moveTo(CATHODE.x + 28, CATHODE.y - 10);
    ctx.lineTo(CATHODE.x + 86, CATHODE.y - 10);
    ctx.lineTo(CATHODE.x - 24, CATHODE.y + CATHODE.h + 10);
    ctx.lineTo(CATHODE.x - 82, CATHODE.y + CATHODE.h + 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 250, 230, 0.24)';
    ctx.beginPath();
    ctx.moveTo(CATHODE.x + 172, CATHODE.y - 10);
    ctx.lineTo(CATHODE.x + 216, CATHODE.y - 10);
    ctx.lineTo(CATHODE.x + 96, CATHODE.y + CATHODE.h + 10);
    ctx.lineTo(CATHODE.x + 52, CATHODE.y + CATHODE.h + 10);
    ctx.closePath();
    ctx.fill();

    drawCathodeSurfaceDetails('bright');
    ctx.restore();

    // Glowing iridescent turquoise-gold reaction line directly on creeping plating front
    if (plateFront > 0.03 && plateFront < 0.96) {
      const edgeFade = Math.sin(clamp(plateFront, 0, 1) * Math.PI);
      ctx.save();
      ctx.strokeStyle = `rgba(116, 255, 242, ${0.88 * edgeFade})`;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const py = CATHODE.y + f * CATHODE.h;
        const bulge = Math.sin(f * Math.PI * 3.1) * frontAmp * 0.42 + Math.sin(f * Math.PI) * frontAmp;
        if (i === 0) ctx.moveTo(frontX + bulge, py);
        else ctx.lineTo(frontX + bulge, py);
      }
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 245, 200, ${0.95 * edgeFade})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Pre-rendered glow sprites along the leading bright front
      ctx.globalAlpha = 0.72 * edgeFade;
      for (let i = 1; i < 6; i++) {
        const f = i / 6;
        const py = CATHODE.y + f * CATHODE.h;
        const bulge = Math.sin(f * Math.PI * 3.1) * frontAmp * 0.42 + Math.sin(f * Math.PI) * frontAmp;
        ctx.drawImage(copperGlowSprite, frontX + bulge - 32, py - 32, 64, 64);
      }
      ctx.restore();
    }
  }

  // Glistening clear water rinse beads when rinsed at final stop
  if (rinseT > 0.05) {
    ctx.save();
    for (const d of rinseDrops) {
      const dx = CATHODE.x + d.rx * CATHODE.w;
      const dy = CATHODE.y + ((d.ry + rinseT * 0.25) % 0.94) * CATHODE.h;
      ctx.globalAlpha = rinseT * 0.75;
      ctx.fillStyle = 'rgba(218, 252, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(dx, dy, d.r * 0.75, d.r * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(dx - d.r * 0.2, dy - d.r * 0.3, d.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore(); // end clip

  // Outer chamfer bezel rim
  drawCathodeShape(ctx, CATHODE.x, CATHODE.y, CATHODE.w, CATHODE.h);
  ctx.strokeStyle =
    plateFront > 0.85 ? 'rgba(255, 240, 198, 0.88)' : 'rgba(136, 124, 92, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

function drawIonStream(activeT, p, liquidTopY) {
  if (activeT <= 0.02) return;
  ctx.save();

  // Clip stream inside tank liquid
  ctx.beginPath();
  ctx.rect(TANK.x + 4, liquidTopY + 2, TANK.w - 8, TANK.y + TANK.h - liquidTopY - 4);
  ctx.clip();

  // Faint curved electric-field streamlines from anode to cathode
  ctx.strokeStyle = `rgba(98, 232, 224, ${activeT * 0.2})`;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([8, 12]);
  ctx.lineDashOffset = -p * 180;
  for (let i = 0; i < 6; i++) {
    const f = (i + 0.5) / 6;
    const y0 = ANODE.y + 18 + f * (ANODE.h - 36);
    const y1 = CATHODE.y + 18 + f * (CATHODE.h - 36);
    const bend = (f - 0.5) * 44;
    ctx.beginPath();
    ctx.moveTo(ANODE.x + ANODE.w - 8, y0);
    ctx.quadraticCurveTo(540, (y0 + y1) * 0.5 + bend, CATHODE.x + 12, y1);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Drifting glowing Cu²⁺ ions blitted from pre-rendered offscreen sprite
  for (const ion of ions) {
    const t = (ion.phase + p * 3.8 * ion.speed) % 1;
    const x = lerp(ANODE.x + ANODE.w - 14, CATHODE.x + 28, t);
    const baseY = lerp(ANODE.y + 16, ANODE.y + ANODE.h - 16, ion.lane);
    const y = baseY + Math.sin(t * Math.PI * ion.freq + ion.phase * 6.28) * ion.amp;
    const fade = Math.sin(t * Math.PI) * activeT;
    ctx.globalAlpha = fade * (ion.warm ? 0.88 : 0.65);
    const sprite = ion.warm ? copperGlowSprite : ionSprite;
    ctx.drawImage(sprite, x - ion.size * 0.5, y - ion.size * 0.5, ion.size, ion.size);
  }
  ctx.restore();
}

function drawBubbles(activeT, p, liquidTopY) {
  if (activeT <= 0.02) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(TANK.x + 4, liquidTopY + 2, TANK.w - 8, TANK.y + TANK.h - liquidTopY - 4);
  ctx.clip();

  for (const b of bubbles) {
    const t = (b.yPhase + p * 4.5) % 1;
    const bxBase = b.side === 'cathode' ? CATHODE.x + 6 : ANODE.x + ANODE.w - 12;
    const x = bxBase + b.xOff + Math.sin(t * 14 + b.wobble) * 5;
    const y = lerp(TANK.y + TANK.h - 52, liquidTopY + 8, t);
    ctx.globalAlpha = activeT * (0.28 + 0.5 * (1 - t));
    ctx.strokeStyle = 'rgba(218, 255, 252, 0.86)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRinseSpray(rinseT, liquidTopY) {
  if (rinseT <= 0.04) return;
  ctx.save();
  // Crisp clean water rinse spray jets angled over the plated brass piece
  const jets = 18;
  for (let i = 0; i < jets; i++) {
    const f = i / (jets - 1);
    const x0 = CATHODE.x - 16 + f * (CATHODE.w + 26);
    const y0 = TANK.y + 8;
    const y1 = liquidTopY - 4;
    const overPlate = x0 > CATHODE.x + 12 && x0 < CATHODE.x + CATHODE.w - 12;
    const alpha = rinseT * (overPlate ? 0.14 : 0.28) * (0.45 + 0.55 * Math.sin(f * Math.PI));
    ctx.strokeStyle = `rgba(218, 250, 255, ${alpha})`;
    ctx.lineWidth = 1.2 + (i % 3) * 0.5;
    ctx.setLineDash([12, 16]);
    ctx.lineDashOffset = -rinseT * 140 - i * 11;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + 18, y1);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Soft sparkling mist droplets falling off bottom edge into turquoise pool below
  for (let i = 0; i < 28; i++) {
    const f = (i * 0.37) % 1;
    const dx = CATHODE.x + 14 + f * (CATHODE.w - 28);
    const dy = CATHODE.y + CATHODE.h + ((rinseT * 180 + i * 27) % 62);
    if (dy < liquidTopY + 12) {
      ctx.fillStyle = `rgba(225, 252, 255, ${rinseT * 0.72})`;
      ctx.beginPath();
      ctx.ellipse(dx, dy, 1.8, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawLiquidOverlay(liquidTopY, p, waveAmp) {
  const h = TANK.y + TANK.h - liquidTopY;
  if (h <= 2) return;

  ctx.save();
  // Translucent blue-green CuSO4 electrolyte fill tint
  ctx.beginPath();
  ctx.moveTo(TANK.x + 4, liquidTopY);
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const wx = TANK.x + 4 + f * (TANK.w - 8);
    const wy = liquidTopY + Math.sin(f * Math.PI * 4.2 + p * 18) * waveAmp;
    ctx.lineTo(wx, wy);
  }
  ctx.lineTo(TANK.x + TANK.w - 4, TANK.y + TANK.h - 4);
  ctx.lineTo(TANK.x + 4, TANK.y + TANK.h - 4);
  ctx.closePath();

  const lg = ctx.createLinearGradient(0, liquidTopY, 0, TANK.y + TANK.h);
  lg.addColorStop(0, 'rgba(26, 178, 176, 0.28)');
  lg.addColorStop(0.45, 'rgba(10, 128, 134, 0.36)');
  lg.addColorStop(1, 'rgba(4, 52, 62, 0.56)');
  ctx.fillStyle = lg;
  ctx.fill();

  // Bright glass-liquid meniscus highlight line
  ctx.strokeStyle = 'rgba(154, 252, 246, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const wx = TANK.x + 4 + f * (TANK.w - 8);
    const wy = liquidTopY + Math.sin(f * Math.PI * 4.2 + p * 18) * waveAmp;
    if (i === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawTankBack(liquidTopY) {
  // Deep interior back wall of borosilicate tank
  ctx.save();
  ctx.fillStyle = '#071b20';
  ctx.fillRect(TANK.x, TANK.y, TANK.w, TANK.h);

  const bgLiq = ctx.createLinearGradient(0, liquidTopY, 0, TANK.y + TANK.h);
  bgLiq.addColorStop(0, '#0f6a72');
  bgLiq.addColorStop(0.45, '#094e59');
  bgLiq.addColorStop(1, '#052932');
  ctx.fillStyle = bgLiq;
  ctx.fillRect(TANK.x + 4, liquidTopY, TANK.w - 8, TANK.y + TANK.h - liquidTopY - 4);
  ctx.restore();
}

function drawTankGlassFront() {
  ctx.save();
  // Anodized dark tank pedestal stand resting on lab bench
  ctx.fillStyle = '#182024';
  ctx.fillRect(TANK.x - 10, TANK.y + TANK.h, TANK.w + 20, 22);
  ctx.strokeStyle = 'rgba(128, 212, 210, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(TANK.x - 10, TANK.y + TANK.h, TANK.w + 20, 22);

  // Thick glass vertical specular wall edges
  ctx.strokeStyle = 'rgba(196, 248, 246, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(TANK.x + 2, TANK.y + 2, TANK.w - 4, TANK.h - 4);

  // Crisp left & right glass wall reflections
  ctx.fillStyle = 'rgba(218, 252, 252, 0.08)';
  ctx.fillRect(TANK.x + 12, TANK.y + 8, 16, TANK.h - 16);
  ctx.fillRect(TANK.x + TANK.w - 22, TANK.y + 8, 8, TANK.h - 16);
  ctx.restore();
}

function updateReadout(p, plateFront) {
  const microns = (plateFront * 28.0).toFixed(1);
  coatReadout.textContent = `${microns} µm`;
  barFill.style.width = `${Math.max(2, Math.round(plateFront * 100))}%`;
  if (p < 0.2) stageLabel.textContent = '01 · Dull In Bath';
  else if (p < 0.78) stageLabel.textContent = '02 · Creeping Shine';
  else stageLabel.textContent = '03 · Plated & Rinsed';
}

function render(progress) {
  const p = clamp(progress, 0, 1);

  // Timeline choreography:
  // 0.00 -> 0.14 : dull brass fully submerged in calm green-blue bath
  // 0.10 -> 0.80 : active copper dissolution, ion stream, bright metal front creeps 0% -> 100%
  // 0.74 -> 1.00 : electrolyte drains down exposing blazing mirror piece + sparkling rinse spray!
  const plateFront = smoothstep(0.12, 0.8, p);
  const dissolveT = smoothstep(0.1, 0.85, p);
  const flowActive = smoothstep(0.08, 0.22, p) * (1 - smoothstep(0.74, 0.88, p));
  const drainT = smoothstep(0.74, 1.0, p);
  const rinseT = smoothstep(0.78, 1.0, p);
  const currentAmp = lerp(0.4, 4.6, smoothstep(0.04, 0.18, p)) * (1 - smoothstep(0.72, 0.86, p));
  const liquidTopY = lerp(TANK.y + 22, TANK.y + TANK.h - 72, drainT);
  const waveAmp = lerp(1.5, 4.5, flowActive) + drainT * 0.8;

  updateReadout(p, plateFront);

  ctx.save();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Cover-fit studio backdrop
  const cover = Math.max(width / V_W, height / V_H);
  const ox = (width - V_W * cover) * 0.5;
  const oy = (height - V_H * cover) * 0.5;
  ctx.drawImage(backdropCanvas, ox, oy, V_W * cover, V_H * cover);

  // Fit scene artwork cleanly inside viewport with zero clipping
  const scale = Math.min(width / V_W, height / V_H);
  const fx = (width - V_W * scale) * 0.5;
  const fy = (height - V_H * scale) * 0.5;
  ctx.translate(fx, fy);
  ctx.scale(scale, scale);

  // Benchtop rectifier & leads
  drawPowerSupply(currentAmp);

  // Tank back wall & background electrolyte color
  drawTankBack(liquidTopY);

  // Busbar & hanger clamps
  drawBusbarAndHooks();

  // Submerged copper anode (dissolves along inner edge)
  drawAnode(dissolveT);

  // Submerged brass cathode (bright mirror front creeps left -> right)
  drawCathode(plateFront, rinseT);

  // Drifting glowing Cu2+ ions & electric field streamlines
  drawIonStream(flowActive, p, liquidTopY);

  // Rising micro-bubbles along cathode & anode
  drawBubbles(flowActive, p, liquidTopY);

  // Front translucent liquid overlay & glowing meniscus
  drawLiquidOverlay(liquidTopY, p, waveAmp);

  // Sparkling clear rinse mist spraying across newly plated piece at end
  drawRinseSpray(rinseT, liquidTopY);

  // Thick glass tank front reflections & pedestal
  drawTankGlassFront();

  ctx.restore();
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  render(proxy.p);
}

const proxy = { p: 0 };

buildAssets();
resize();
window.addEventListener('resize', resize);

document.fonts.load('700 46px "Mona Sans Var"').then(() => {
  render(proxy.p);
  ScrollTrigger.refresh();
});

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: REDUCED ? true : KNOBS.scrub,
  },
  onUpdate: () => render(proxy.p),
});
