import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const WALK_LENGTH_M = 92;
const MAX_LAY_DEG = 720;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const hudPhase = document.getElementById('hud-phase');
const hudTwist = document.getElementById('hud-twist');
const hudDist = document.getElementById('hud-dist');
const meterFill = document.getElementById('meter-fill');
const meterVal = document.getElementById('meter-val');
const steps = [
  document.getElementById('step-0'),
  document.getElementById('step-1'),
  document.getElementById('step-2'),
];

const LW = 1280;
const LH = 720;
const VX = 846;
const VY = 308;

// Whorl headstock hub center in logical 1280×720 space
const WHORL_CX = 326;
const WHORL_CY = 442;

let viewW = LW;
let viewH = LH;
let dpr = 1;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function project(x, y, z) {
  const k = 1 / (1 + z * 5.4);
  return {
    x: VX + (x - 140) * k,
    y: VY + (430 - y) * k,
    k,
  };
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  viewW = Math.max(1, rect.width);
  viewH = Math.max(1, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  render(state.p);
}

const MOTES = Array.from({ length: 44 }, (_, i) => {
  const s = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  const r1 = s - Math.floor(s);
  const s2 = Math.sin(i * 269.5 + 11.3) * 29483.12;
  const r2 = s2 - Math.floor(s2);
  const s3 = Math.sin(i * 419.2 + 7.9) * 18273.44;
  const r3 = s3 - Math.floor(s3);
  return { x: r1 * 880 + 260, y: r2 * 430 + 110, r: 0.9 + r3 * 1.9, sp: 0.6 + r1 * 1.4 };
});

function drawShed(p) {
  const bg = ctx.createLinearGradient(0, 0, 0, LH);
  bg.addColorStop(0, '#120e0a');
  bg.addColorStop(0.46, '#211810');
  bg.addColorStop(1, '#100c08');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, LW, LH);

  const gableScale = 1 / (1 + 1.0 * 5.4);
  const gx = VX - 140 * gableScale;
  const gy = VY + 430 * gableScale;
  const doorW = 240 * gableScale;
  const doorH = 310 * gableScale;

  const halo = ctx.createRadialGradient(gx, gy - doorH * 0.48, 8, gx, gy - doorH * 0.45, 390);
  halo.addColorStop(0, `rgba(244, 206, 138, ${0.44 + p * 0.12})`);
  halo.addColorStop(0.35, 'rgba(182, 130, 62, 0.18)');
  halo.addColorStop(1, 'rgba(18, 14, 10, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, LW, LH);

  const doorGrad = ctx.createLinearGradient(gx, gy - doorH, gx, gy);
  doorGrad.addColorStop(0, '#f4e0b8');
  doorGrad.addColorStop(0.58, '#c99952');
  doorGrad.addColorStop(1, '#6f5129');
  ctx.fillStyle = doorGrad;
  ctx.fillRect(gx - doorW * 0.5, gy - doorH, doorW, doorH);

  ctx.strokeStyle = 'rgba(42, 30, 18, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(gx - doorW * 0.5, gy - doorH * 0.36);
  ctx.lineTo(gx + doorW * 0.5, gy - doorH * 0.36);
  ctx.moveTo(gx - doorW * 0.12, gy - doorH * 0.36);
  ctx.lineTo(gx - doorW * 0.12, gy - doorH * 0.85);
  ctx.stroke();

  // Floor plane
  const fL0 = project(-940, 0, 0);
  const fR0 = project(980, 0, 0);
  const fL1 = project(-520, 0, 1.0);
  const fR1 = project(600, 0, 1.0);
  const floorGrad = ctx.createLinearGradient(0, VY + 60, 0, LH);
  floorGrad.addColorStop(0, '#3a2b1c');
  floorGrad.addColorStop(0.45, '#2b1f14');
  floorGrad.addColorStop(1, '#19120c');
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(fL1.x, fL1.y);
  ctx.lineTo(fR1.x, fR1.y);
  ctx.lineTo(fR0.x, fR0.y);
  ctx.lineTo(fL0.x, fL0.y);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = 1;
  for (let i = -10; i <= 10; i++) {
    const wx = i * 92;
    const a = project(wx, 0, 0);
    const b = project(wx * 0.56, 0, 1.0);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(10, 7, 4, 0.58)' : 'rgba(210, 168, 98, 0.08)';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let j = 1; j <= 11; j++) {
    const z = j * 0.082;
    const a = project(-860, 0, z);
    const b = project(940, 0, z);
    ctx.strokeStyle = `rgba(10, 7, 4, ${0.42 * (1 - z * 0.55)})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Sunlit right-clerestory shafts
  for (const zs of [0.16, 0.36, 0.58, 0.8]) {
    const s0 = project(520, 480, zs - 0.05);
    const s1 = project(520, 480, zs + 0.04);
    const f0 = project(-160, 0, zs + 0.03);
    const f1 = project(-160, 0, zs - 0.05);
    const sg = ctx.createLinearGradient(s0.x, s0.y, f0.x, f0.y);
    sg.addColorStop(0, 'rgba(242, 200, 118, 0.13)');
    sg.addColorStop(0.65, 'rgba(219, 170, 86, 0.06)');
    sg.addColorStop(1, 'rgba(219, 170, 86, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(s0.x, s0.y);
    ctx.lineTo(s1.x, s1.y);
    ctx.lineTo(f0.x, f0.y);
    ctx.lineTo(f1.x, f1.y);
    ctx.closePath();
    ctx.fill();
  }

  // Timber A-frame bents
  for (let i = 9; i >= 0; i--) {
    const z = i * 0.105;
    const pL = project(-580, 0, z);
    const pR = project(580, 0, z);
    const eL = project(-580, 470, z);
    const eR = project(580, 470, z);
    const peak = project(0, 710, z);
    const beamW = Math.max(2, 22 * pL.k);
    const shade = lerp(0.18, 0.58, z);

    ctx.strokeStyle = `rgba(${Math.round(48 * (1 - shade * 0.45))}, ${Math.round(35 * (1 - shade * 0.45))}, ${Math.round(23 * (1 - shade * 0.45))}, 0.94)`;
    ctx.lineWidth = beamW;
    ctx.beginPath();
    ctx.moveTo(pL.x, pL.y);
    ctx.lineTo(eL.x, eL.y);
    ctx.lineTo(peak.x, peak.y);
    ctx.lineTo(eR.x, eR.y);
    ctx.lineTo(pR.x, pR.y);
    ctx.stroke();

    ctx.lineWidth = beamW * 0.72;
    const tL = project(-430, 520, z);
    const tR = project(430, 520, z);
    ctx.beginPath();
    ctx.moveTo(tL.x, tL.y);
    ctx.lineTo(tR.x, tR.y);
    ctx.stroke();

    if (i < 8 && i % 2 === 1) {
      const w0 = project(566, 260, z - 0.02);
      const w1 = project(566, 405, z - 0.02);
      const w2 = project(566, 405, z + 0.06);
      const w3 = project(566, 260, z + 0.06);
      ctx.fillStyle = `rgba(244, 210, 140, ${0.22 + (1 - z) * 0.14})`;
      ctx.beginPath();
      ctx.moveTo(w0.x, w0.y);
      ctx.lineTo(w1.x, w1.y);
      ctx.lineTo(w2.x, w2.y);
      ctx.lineTo(w3.x, w3.y);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = `rgba(220, 174, 96, ${0.18 * (1 - z * 0.6)})`;
    ctx.lineWidth = Math.max(0.8, 2 * pL.k);
    ctx.beginPath();
    ctx.moveTo(pL.x + beamW * 0.45, pL.y);
    ctx.lineTo(eL.x + beamW * 0.45, eL.y);
    ctx.moveTo(pR.x - beamW * 0.45, pR.y);
    ctx.lineTo(eR.x - beamW * 0.45, eR.y);
    ctx.stroke();
  }

  // Steel laying rails
  for (const railX of [-152, 152]) {
    const r0 = project(railX, 4, 0);
    const r1 = project(railX, 4, 0.98);
    ctx.strokeStyle = '#120e0a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(r0.x, r0.y + 3);
    ctx.lineTo(r1.x, r1.y + 1);
    ctx.stroke();

    const rg = ctx.createLinearGradient(r0.x, r0.y, r1.x, r1.y);
    rg.addColorStop(0, '#c8b08a');
    rg.addColorStop(0.5, '#7c6a50');
    rg.addColorStop(1, '#3d3326');
    ctx.strokeStyle = rg;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(r0.x, r0.y);
    ctx.lineTo(r1.x, r1.y);
    ctx.stroke();
  }
}

function drawTrolley(zTrolley, spinAngle, tensionGlow) {
  const c = project(0, 0, zTrolley);
  const s = c.k;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 4 * s, 210 * s, 32 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const wx of [-152, 152]) {
    const wh = project(wx, 48, zTrolley);
    ctx.strokeStyle = '#1c150f';
    ctx.fillStyle = '#3a3026';
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.arc(wh.x, wh.y, 44 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(218, 174, 96, 0.55)';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(wh.x, wh.y, 38 * s, -Math.PI * 0.85, Math.PI * 0.1);
    ctx.stroke();

    ctx.strokeStyle = '#211912';
    ctx.lineWidth = 4.5 * s;
    for (let k = 0; k < 6; k++) {
      const a = spinAngle * 0.35 + (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(wh.x, wh.y);
      ctx.lineTo(wh.x + Math.cos(a) * 38 * s, wh.y + Math.sin(a) * 38 * s);
      ctx.stroke();
    }
  }

  const deckL = project(-190, 74, zTrolley);
  const deckR = project(190, 74, zTrolley);
  const deckH = 38 * s;

  const tg = ctx.createLinearGradient(deckL.x, deckL.y - deckH, deckL.x, deckL.y);
  tg.addColorStop(0, '#785634');
  tg.addColorStop(1, '#3b2817');
  ctx.fillStyle = tg;
  ctx.fillRect(deckL.x, deckL.y - deckH, deckR.x - deckL.x, deckH);
  ctx.strokeStyle = '#1d140c';
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(deckL.x, deckL.y - deckH, deckR.x - deckL.x, deckH);

  const uBaseL = project(-112, 108, zTrolley);
  const uBaseR = project(112, 108, zTrolley);
  const uTop = project(0, 290, zTrolley);
  ctx.fillStyle = '#5e4124';
  ctx.beginPath();
  ctx.moveTo(uBaseL.x, uBaseL.y);
  ctx.lineTo(uTop.x - 42 * s, uTop.y);
  ctx.lineTo(uTop.x + 42 * s, uTop.y);
  ctx.lineTo(uBaseR.x, uBaseR.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#24180d';
  ctx.stroke();

  // Grooved wooden laying top (cone) pointing toward foreground whorl
  const topC = project(0, 206, zTrolley - 0.015);
  const coneW = 84 * s;
  const coneL = 94 * s;
  const cg = ctx.createLinearGradient(topC.x, topC.y - coneW * 0.55, topC.x, topC.y + coneW * 0.55);
  cg.addColorStop(0, '#e3b564');
  cg.addColorStop(0.45, '#8c612c');
  cg.addColorStop(1, '#3e2915');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(topC.x + 12 * s, topC.y - coneW * 0.42);
  ctx.lineTo(topC.x - coneL * 0.72, topC.y - 10 * s);
  ctx.lineTo(topC.x - coneL * 0.72, topC.y + 10 * s);
  ctx.lineTo(topC.x + 12 * s, topC.y + coneW * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(246, 214, 146, ${0.42 + tensionGlow * 0.45})`;
  ctx.lineWidth = 2 * s;
  ctx.stroke();

  ctx.strokeStyle = '#261e17';
  ctx.lineWidth = 4.5 * s;
  ctx.beginPath();
  ctx.ellipse(topC.x + 10 * s, topC.y, 11 * s, coneW * 0.43, 0, 0, Math.PI * 2);
  ctx.stroke();

  return topC;
}

// Connected screen-space 3-strand helix stretching directly from whorl hooks -> trolley laying top
function drawConnectedStrands(endPt, endScale, p, spinAngle, blurAmt) {
  const segs = 110;
  const startX = WHORL_CX + 18;
  const startY = WHORL_CY - 4;
  const startR = 32;
  const endR = Math.max(4, 24 * endScale);

  const strandCols = [
    { body: '#d8ab5b', hi: '#f7e1aa', dark: '#543918' },
    { body: '#be8c3d', hi: '#ecd08c', dark: '#3e2911' },
    { body: '#a8762d', hi: '#e2bc72', dark: '#2d1e0d' },
  ];

  // Tight twist kicks in as p moves past 0; nip point slides from whorl toward trolley
  const twistTurns = lerp(0.55, 11.5, smoothstep(0.0, 0.72, p));
  const tarBlend = smoothstep(0.18, 0.72, p);

  // Subtle rotational motion-blur halo behind strands during hard lay
  if (blurAmt > 0.05) {
    ctx.save();
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const cx = lerp(startX, endPt.x, t);
        const cy = lerp(startY, endPt.y, t) + Math.sin(t * Math.PI) * lerp(24, 4, p);
        const rad = lerp(startR, endR, t) * (1 - 0.55 * tarBlend * smoothstep(0.12, 0.55, t));
        const a = spinAngle + t * twistTurns * Math.PI * 2 + (sIdx * Math.PI * 2) / 3;
        const px = cx + Math.cos(a) * rad * 0.25;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = `rgba(244, 206, 128, ${blurAmt * 0.2})`;
      ctx.lineWidth = lerp(22, 6, 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Build strand centerlines then render depth-sorted short passes cleanly overlapped
  const slices = [];
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    // Slight catenary droop when strands are unlaid at start; taut flat line during hard lay
    const droop0 = Math.sin(t0 * Math.PI) * lerp(26, 4, smoothstep(0, 0.55, p));
    const droop1 = Math.sin(t1 * Math.PI) * lerp(26, 4, smoothstep(0, 0.55, p));

    // Nip contraction: front portion squeezes tighter into one hard-laid line as p climbs
    const squeeze0 = lerp(1, 0.36, tarBlend * (1 - smoothstep(0.42, 0.9, t0)));
    const squeeze1 = lerp(1, 0.36, tarBlend * (1 - smoothstep(0.42, 0.9, t1)));
    const r0 = lerp(startR, endR, t0) * squeeze0;
    const r1 = lerp(startR, endR, t1) * squeeze1;

    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const a0 = spinAngle + t0 * twistTurns * Math.PI * 2 + (sIdx * Math.PI * 2) / 3;
      const a1 = spinAngle + t1 * twistTurns * Math.PI * 2 + (sIdx * Math.PI * 2) / 3;
      const x0 = lerp(startX, endPt.x, t0) + Math.cos(a0) * r0 * 0.22;
      const y0 = lerp(startY, endPt.y, t0) + droop0 + Math.sin(a0) * r0;
      const x1 = lerp(startX, endPt.x, t1) + Math.cos(a1) * r1 * 0.22;
      const y1 = lerp(startY, endPt.y, t1) + droop1 + Math.sin(a1) * r1;
      const depth = Math.sin((a0 + a1) * 0.5);
      slices.push({ sIdx, x0, y0, x1, y1, tm, depth });
    }
  }
  // Draw back-to-front by strand depth so crossovers interlock naturally
  slices.sort((u, v) => u.depth - v.depth);

  for (const sl of slices) {
    const col = strandCols[sl.sIdx];
    const w = lerp(17, Math.max(3.6, 17 * endScale), sl.tm);
    const front = 0.5 + 0.5 * sl.depth;

    ctx.lineCap = 'round';
    // Subtle dark tar casing
    ctx.strokeStyle = '#1b140d';
    ctx.lineWidth = w + 3.2;
    ctx.beginPath();
    ctx.moveTo(sl.x0, sl.y0);
    ctx.lineTo(sl.x1, sl.y1);
    ctx.stroke();

    // Rich golden hemp strand body (darkens slightly in tar shadow troughs)
    ctx.strokeStyle = front > 0.36 ? col.body : col.dark;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(sl.x0, sl.y0);
    ctx.lineTo(sl.x1, sl.y1);
    ctx.stroke();

    // Warm sunlit hemp / tar-sheen crest highlight
    if (front > 0.42) {
      ctx.strokeStyle = col.hi;
      ctx.globalAlpha = lerp(0.28, 0.72, front);
      ctx.lineWidth = Math.max(1.2, w * 0.28);
      ctx.beginPath();
      ctx.moveTo(sl.x0, sl.y0 - w * 0.18);
      ctx.lineTo(sl.x1, sl.y1 - w * 0.18);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function drawWhorlHead(spinAngle, spinBlur) {
  const cx = WHORL_CX;
  const cy = WHORL_CY;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.beginPath();
  ctx.ellipse(cx + 12, cy + 168, 178, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#3b2817';
  ctx.strokeStyle = '#181009';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 105, cy + 165);
  ctx.lineTo(cx - 64, cy - 28);
  ctx.lineTo(cx - 24, cy - 28);
  ctx.lineTo(cx - 56, cy + 165);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + 18, cy + 165);
  ctx.lineTo(cx + 38, cy - 28);
  ctx.lineTo(cx + 76, cy - 28);
  ctx.lineTo(cx + 66, cy + 165);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#533921';
  ctx.fillRect(cx - 98, cy + 68, 190, 28);
  ctx.strokeRect(cx - 98, cy + 68, 190, 28);

  const wheelR = 112;
  ctx.save();
  ctx.translate(cx, cy - 4);

  if (spinBlur > 0.03) {
    for (let i = 0; i < 12; i++) {
      const a0 = spinAngle + (i * Math.PI) / 6;
      const arcLen = 0.3 + spinBlur * 0.52;
      ctx.strokeStyle = `rgba(232, 186, 98, ${spinBlur * (0.14 + (i % 3) * 0.08)})`;
      ctx.lineWidth = 10 + spinBlur * 18;
      ctx.beginPath();
      ctx.arc(0, 0, wheelR - 14 - (i % 2) * 18, a0, a0 + arcLen);
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(248, 224, 166, ${spinBlur * 0.34})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, wheelR + 12, spinAngle, spinAngle + Math.PI * 1.15);
    ctx.stroke();
  }

  const rimGrad = ctx.createRadialGradient(-28, -32, 16, 0, 0, wheelR + 6);
  rimGrad.addColorStop(0, '#c69a50');
  rimGrad.addColorStop(0.68, '#5f4624');
  rimGrad.addColorStop(1, '#1d150e');
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(246, 212, 138, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR + 9, -Math.PI * 0.9, -Math.PI * 0.15);
  ctx.stroke();

  const ghosts = spinBlur > 0.25 ? 4 : 1;
  for (let g = 0; g < ghosts; g++) {
    const ga = spinAngle - g * 0.14 * spinBlur;
    ctx.globalAlpha = g === 0 ? 1 : 0.24 * spinBlur;
    ctx.strokeStyle = g === 0 ? '#8c6935' : '#e6be72';
    ctx.lineWidth = g === 0 ? 11 : 6;
    for (let k = 0; k < 6; k++) {
      const a = ga + (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (wheelR - 6), Math.sin(a) * (wheelR - 6));
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Cast-brass hub & 3 strand hooks
  ctx.fillStyle = '#2d2218';
  ctx.strokeStyle = '#d9ac5e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (let h = 0; h < 3; h++) {
    const ha = spinAngle + (h * Math.PI * 2) / 3;
    ctx.fillStyle = '#f0ca78';
    ctx.beginPath();
    ctx.arc(Math.cos(ha) * 28, Math.sin(ha) * 28, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// Smooth, realistic continuous helical hawser coil (no harsh capsule stripes!)
function drawFinishedCoil(alpha, liftY) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(808, 496 + liftY);

  // Wooden floor battens beneath the hawser
  ctx.fillStyle = '#3b2817';
  ctx.strokeStyle = '#181009';
  ctx.lineWidth = 2;
  for (const bx of [-166, 128]) {
    ctx.beginPath();
    ctx.moveTo(bx, 118);
    ctx.lineTo(bx + 36, 118);
    ctx.lineTo(bx + 54, -44);
    ctx.lineTo(bx + 22, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Soft heavy floor shadow
  const sg = ctx.createRadialGradient(0, 56, 30, 0, 56, 300);
  sg.addColorStop(0, 'rgba(0,0,0,0.82)');
  sg.addColorStop(0.62, 'rgba(0,0,0,0.34)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(0, 62, 300, 122, 0, 0, Math.PI * 2);
  ctx.fill();

  const rings = [
    { yOff: 38, rx: 238, ry: 98, thick: 22, shade: '#6e5025' },
    { yOff: 34, rx: 214, ry: 88, thick: 22, shade: '#805e2b' },
    { yOff: 28, rx: 190, ry: 78, thick: 22, shade: '#916a31' },
    { yOff: 22, rx: 166, ry: 68, thick: 22, shade: '#a27838' },
    { yOff: 12, rx: 204, ry: 84, thick: 22, shade: '#aa7e3c' },
    { yOff: 6, rx: 180, ry: 74, thick: 22, shade: '#bc8d45' },
    { yOff: 0, rx: 154, ry: 63, thick: 21, shade: '#c7984c' },
    { yOff: -10, rx: 164, ry: 67, thick: 21, shade: '#cea052' },
    { yOff: -16, rx: 138, ry: 56, thick: 21, shade: '#d4a657' },
    { yOff: -22, rx: 112, ry: 46, thick: 20, shade: '#d9ae5e' },
    { yOff: -26, rx: 88, ry: 36, thick: 19, shade: '#c89b4e' },
  ];

  for (const ring of rings) {
    // Deep tar-shadow outer outline
    ctx.strokeStyle = '#1b140d';
    ctx.lineWidth = ring.thick + 5;
    ctx.beginPath();
    ctx.ellipse(0, ring.yOff, ring.rx, ring.ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Rich continuous hemp-gold body with tar sheen gradient
    const rg = ctx.createLinearGradient(-ring.rx, ring.yOff - ring.ry, ring.rx, ring.yOff + ring.ry);
    rg.addColorStop(0, '#a87d39');
    rg.addColorStop(0.32, ring.shade);
    rg.addColorStop(0.68, '#7e5a26');
    rg.addColorStop(1, '#3b2914');
    ctx.strokeStyle = rg;
    ctx.lineWidth = ring.thick;
    ctx.beginPath();
    ctx.ellipse(0, ring.yOff, ring.rx, ring.ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle helical diagonal strand-lay ridges carved smoothly around the coil circumference
    const tickCount = Math.round(ring.rx * 0.24);
    ctx.strokeStyle = 'rgba(26, 18, 10, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let k = 0; k < tickCount; k++) {
      const a = (k / tickCount) * Math.PI * 2;
      const cx = Math.cos(a) * ring.rx;
      const cy = ring.yOff + Math.sin(a) * ring.ry;
      const nx = Math.cos(a);
      const ny = Math.sin(a) * 0.45;
      const tx = -Math.sin(a);
      const ty = Math.cos(a) * 0.45;
      const half = ring.thick * 0.42;
      ctx.beginPath();
      ctx.moveTo(cx - nx * half - tx * 4, cy - ny * half - ty * 4);
      ctx.lineTo(cx + nx * half + tx * 4, cy + ny * half + ty * 4);
      ctx.stroke();
    }

    // Crisp warm specular tar sheen along front upper arc
    ctx.strokeStyle = 'rgba(250, 224, 162, 0.44)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, ring.yOff - ring.thick * 0.16, ring.rx, ring.ry, 0, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
  }

  // Inner dark shadow well of the finished coil
  ctx.fillStyle = 'rgba(14, 10, 6, 0.85)';
  ctx.beginPath();
  ctx.ellipse(0, -26, 72, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Leading end draped cleanly over front-right with crimson whipping & brass cap
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#18110b';
  ctx.lineWidth = 27;
  ctx.beginPath();
  ctx.moveTo(164, -12);
  ctx.bezierCurveTo(212, 6, 250, 44, 222, 88);
  ctx.stroke();

  const endGrad = ctx.createLinearGradient(164, -12, 222, 88);
  endGrad.addColorStop(0, '#d8aa58');
  endGrad.addColorStop(1, '#94682b');
  ctx.strokeStyle = endGrad;
  ctx.lineWidth = 21;
  ctx.beginPath();
  ctx.moveTo(164, -12);
  ctx.bezierCurveTo(212, 6, 250, 44, 222, 88);
  ctx.stroke();

  // Diagonal ply seams along tail
  ctx.strokeStyle = 'rgba(26, 18, 10, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(192, -4); ctx.lineTo(182, 12);
  ctx.moveTo(214, 14); ctx.lineTo(200, 29);
  ctx.moveTo(230, 38); ctx.lineTo(213, 49);
  ctx.stroke();

  // Crimson seizing / whipping wrap band
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#a8342a';
  ctx.lineWidth = 23;
  ctx.beginPath();
  ctx.moveTo(236, 61);
  ctx.lineTo(225, 81);
  ctx.stroke();

  // Brass coil tally tag resting on front rim
  ctx.fillStyle = '#cf9f52';
  ctx.strokeStyle = '#2d1f0e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-248, 38, 82, 28, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1a120b';
  ctx.font = '700 11px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NO. 4 · 92M', -207, 52);

  ctx.restore();
}

function drawDust(p, blurAmt) {
  ctx.save();
  for (const m of MOTES) {
    const x = m.x + Math.sin(p * Math.PI * 3 + m.sp) * 28;
    const y = m.y - p * 45 * m.sp * 0.4;
    ctx.fillStyle = `rgba(246, 216, 152, ${0.14 + blurAmt * 0.28})`;
    ctx.beginPath();
    ctx.arc(x, y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function updateHUD(p) {
  const trolleyM = Math.round(lerp(4, WALK_LENGTH_M, smoothstep(0, 0.78, p)));
  const layDeg = Math.round(lerp(0, MAX_LAY_DEG, smoothstep(0.05, 0.85, p)));
  let phaseIdx = 0;
  let phaseLabel = 'Tension';
  if (p >= 0.74) {
    phaseIdx = 2;
    phaseLabel = 'Coiled';
  } else if (p >= 0.22) {
    phaseIdx = 1;
    phaseLabel = 'Hard Lay';
  }

  hudPhase.textContent = phaseLabel;
  hudTwist.textContent = `${layDeg}° Lay`;
  hudDist.textContent = `${trolleyM} m`;
  meterFill.style.transform = `scaleX(${p.toFixed(4)})`;
  meterVal.textContent = `${Math.round(p * 100)}%`;

  steps.forEach((el, i) => el.classList.toggle('is-active', i === phaseIdx));
}

function render(p) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#14100c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const scale = Math.max(viewW / LW, viewH / LH);
  const ox = (viewW - LW * scale) * 0.5;
  const oy = (viewH - LH * scale) * 0.5;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr);

  const zTrolley = lerp(0.18, 0.88, smoothstep(0.0, 0.76, p));
  const spinAngle = p * Math.PI * 10;
  const spinBlur = Math.sin(clamp01(p / 0.82) * Math.PI) * 0.92;
  const coilAlpha = smoothstep(0.68, 0.92, p);
  const coilLift = (1 - coilAlpha) * 34;

  drawShed(p);
  const trolleyTop = drawTrolley(zTrolley, spinAngle, spinBlur);

  // Strands stay physically connected from the brass whorl hooks all the way to the trolley top!
  ctx.save();
  ctx.globalAlpha = 1 - coilAlpha * 0.45;
  drawConnectedStrands(trolleyTop, trolleyTop.k, p, spinAngle, spinBlur);
  ctx.restore();

  drawDust(p, spinBlur);
  drawWhorlHead(spinAngle, spinBlur);
  drawFinishedCoil(coilAlpha, coilLift);

  updateHUD(p);
}

const state = { p: 0 };
resize();
window.addEventListener('resize', resize);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  state.p = 0.5;
  render(state.p);
} else {
  gsap.to(state, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(state.p),
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
