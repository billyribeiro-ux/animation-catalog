import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.65,
  sheetCount: 4,
  bubbleCount: 18,
  dprCap: 1.5,
};

const bay = document.getElementById('hoarding-bay');
const canvas = document.getElementById('paste-canvas');
const ctx = canvas.getContext('2d');
const posterOld = document.getElementById('poster-old');
const posterNew = document.getElementById('poster-new');
const copyOld = document.getElementById('copy-old');
const copyNew = document.getElementById('copy-new');
const midBadge = document.getElementById('mid-badge');
const frameStatus = document.getElementById('frame-status');
const footLeft = document.getElementById('foot-left');
const footRight = document.getElementById('foot-right');
const progressFill = document.getElementById('progress-fill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { progress: 0 };

let bayW = 1236;
let bayH = 674;
let dpr = 1;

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

const rngB = mulberry32(773109);
const BUBBLES = Array.from({ length: CONFIG.bubbleCount }, () => ({
  u: 0.12 + rngB() * 0.78, // relative inside active sheet
  v: 0.14 + rngB() * 0.72,
  rx: 12 + rngB() * 22,
  ry: 8 + rngB() * 14,
  rot: (rngB() - 0.5) * 0.9,
}));

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function drawSheetSeams() {
  const sw = bayW / CONFIG.sheetCount;
  ctx.save();
  for (let i = 1; i < CONFIG.sheetCount; i++) {
    const sx = i * sw;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, bayH);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx + 1.2, 0);
    ctx.lineTo(sx + 1.2, bayH);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWetPasteHoarding(xStart, xEnd, p) {
  if (xEnd <= xStart) return;
  const w = xEnd - xStart;
  ctx.save();
  ctx.beginPath();
  ctx.rect(xStart, 0, w, bayH);
  ctx.clip();

  // Warm weathered timber/metal backing board soaked with translucent wheat paste
  const boardGrad = ctx.createLinearGradient(xStart, 0, xEnd, bayH);
  boardGrad.addColorStop(0, '#5a5042');
  boardGrad.addColorStop(0.5, '#6d6150');
  boardGrad.addColorStop(1, '#473e33');
  ctx.fillStyle = boardGrad;
  ctx.fillRect(xStart, 0, w, bayH);

  // Subtle horizontal plank / seam joints on bare hoarding
  ctx.strokeStyle = 'rgba(30, 24, 18, 0.28)';
  ctx.lineWidth = 1.5;
  for (let y = 78; y < bayH; y += 84) {
    ctx.beginPath();
    ctx.moveTo(xStart, y);
    ctx.lineTo(xEnd, y);
    ctx.stroke();
  }

  // Sweeping wet wheat-paste brush arcs & glossy specular sheen
  ctx.strokeStyle = 'rgba(248, 240, 224, 0.28)';
  for (let i = 0; i < 14; i++) {
    const yy = (i / 13) * bayH;
    const wave = Math.sin(i * 1.4 + p * 8) * 18;
    ctx.lineWidth = 14 + (i % 3) * 8;
    ctx.beginPath();
    ctx.moveTo(xStart - 20, yy + wave);
    ctx.quadraticCurveTo(xStart + w * 0.5, yy - wave * 1.6, xEnd + 20, yy + wave * 0.5);
    ctx.stroke();
  }

  // Diagonal wet sheen highlight
  const sheenGrad = ctx.createLinearGradient(xStart, 0, xEnd, bayH * 0.8);
  sheenGrad.addColorStop(0, 'rgba(255, 252, 245, 0.0)');
  sheenGrad.addColorStop(0.38, 'rgba(255, 252, 245, 0.26)');
  sheenGrad.addColorStop(0.52, 'rgba(255, 252, 245, 0.08)');
  sheenGrad.addColorStop(1, 'rgba(255, 252, 245, 0.0)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(xStart, 0, w, bayH);

  // Subtle stenciled bay label underneath the poster
  ctx.fillStyle = 'rgba(244, 236, 220, 0.22)';
  ctx.font = '700 12px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WHEAT-PASTE SIZED', xStart + w * 0.5, bayH * 0.5 - 8);
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.fillText('ALLOW 30S TACK', xStart + w * 0.5, bayH * 0.5 + 10);

  ctx.restore();
}

function drawPaperSagDrape(xStart, xEnd, sagProgress) {
  // Incoming paper hangs slightly sagged off the top edge of the exposed sized bay
  if (sagProgress <= 0.01) return;
  const w = xEnd - xStart;
  const drapeH = bayH * (0.22 + sagProgress * 0.34);

  ctx.save();
  // Cast shadow under sagging bottom lip onto the wet board
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.moveTo(xStart, drapeH + 10);
  ctx.quadraticCurveTo(xStart + w * 0.5, drapeH + 54, xEnd, drapeH + 18);
  ctx.lineTo(xEnd, drapeH - 10);
  ctx.lineTo(xStart, drapeH - 10);
  ctx.closePath();
  ctx.fill();

  // Cream sagging paper flap curling softly down from top seam
  const paperGrad = ctx.createLinearGradient(xStart, 0, xStart, drapeH + 34);
  paperGrad.addColorStop(0, '#f4efe5');
  paperGrad.addColorStop(0.62, '#ebe4d6');
  paperGrad.addColorStop(0.88, '#d2c7b4');
  paperGrad.addColorStop(1, '#f7f3eb');
  ctx.fillStyle = paperGrad;
  ctx.beginPath();
  ctx.moveTo(xStart, 0);
  ctx.lineTo(xEnd, 0);
  ctx.lineTo(xEnd, drapeH);
  ctx.quadraticCurveTo(xStart + w * 0.5, drapeH + 38, xStart, drapeH - 6);
  ctx.closePath();
  ctx.fill();

  // Gentle vertical billow highlight
  const billow = ctx.createLinearGradient(xStart, 0, xEnd, 0);
  billow.addColorStop(0, 'rgba(0, 0, 0, 0.08)');
  billow.addColorStop(0.32, 'rgba(255, 255, 255, 0.32)');
  billow.addColorStop(0.65, 'rgba(0, 0, 0, 0.05)');
  billow.addColorStop(1, 'rgba(255, 255, 255, 0.16)');
  ctx.fillStyle = billow;
  ctx.fill();

  ctx.restore();
}

function drawAirBubbles(activeXStart, activeXEnd, intensity, squeegeeX) {
  if (intensity <= 0.02) return;
  const w = activeXEnd - activeXStart;

  ctx.save();
  for (const b of BUBBLES) {
    const bx = activeXStart + b.u * w;
    const by = b.v * bayH;
    // Bubbles ahead of the squeegee are full; behind it they flatten away
    const ahead = clamp01((bx - squeegeeX + 36) / 100);
    const alpha = intensity * (0.18 + ahead * 0.82);
    if (alpha < 0.06) continue;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(b.rot);

    // Shadow crescent on bottom-right side of wet paper blister
    const shad = ctx.createRadialGradient(4, 4, 2, 0, 0, b.rx * 1.18);
    shad.addColorStop(0, `rgba(28, 22, 16, ${(0.4 * alpha).toFixed(3)})`);
    shad.addColorStop(0.68, `rgba(28, 22, 16, ${(0.2 * alpha).toFixed(3)})`);
    shad.addColorStop(1, 'rgba(28, 22, 16, 0)');
    ctx.fillStyle = shad;
    ctx.beginPath();
    ctx.ellipse(2, 3, b.rx * 1.15, b.ry * 1.18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular puffed top highlight
    const hi = ctx.createRadialGradient(-b.rx * 0.25, -b.ry * 0.25, 1, 0, 0, b.rx);
    hi.addColorStop(0, `rgba(255, 255, 255, ${(0.88 * alpha).toFixed(3)})`);
    hi.addColorStop(0.55, `rgba(240, 232, 218, ${(0.36 * alpha).toFixed(3)})`);
    hi.addColorStop(1, 'rgba(240, 232, 218, 0)');
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.rx, b.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
  ctx.restore();
}

function drawWetSheenBand(xEnd, sheenAlpha) {
  if (sheenAlpha <= 0.01) return;
  ctx.save();
  const bandX = xEnd - 150;
  const grad = ctx.createLinearGradient(bandX - 90, 0, bandX + 120, bayH);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.45, `rgba(255, 252, 245, ${(0.34 * sheenAlpha).toFixed(3)})`);
  grad.addColorStop(0.55, `rgba(255, 252, 245, ${(0.12 * sheenAlpha).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, Math.max(0, xEnd), bayH);
  ctx.restore();
}

function drawOldSheetPeelCurl(xEdge, p) {
  // Dramatic top-right kraft-paper peel flap on the retreating old poster
  const peelAmount = Math.sin(clamp01((p - 0.08) / 0.84) * Math.PI);
  if (peelAmount <= 0.03 || xEdge >= bayW + 10) return;

  const curlW = 86 + peelAmount * 145;
  const flapX = Math.max(0, xEdge);

  ctx.save();
  // Deep cast shadow behind the curling old paper onto the hoarding
  const shadGrad = ctx.createLinearGradient(flapX - 18, 0, flapX + curlW + 30, 0);
  shadGrad.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  shadGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.16)');
  shadGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadGrad;
  ctx.beginPath();
  ctx.moveTo(flapX - 14, 0);
  ctx.lineTo(flapX + curlW + 26, 0);
  ctx.lineTo(flapX + curlW * 0.45, bayH);
  ctx.lineTo(flapX - 14, bayH);
  ctx.closePath();
  ctx.fill();

  // Warm kraft-paper backing curling back toward the right
  const kraftGrad = ctx.createLinearGradient(flapX, 0, flapX + curlW, bayH * 0.5);
  kraftGrad.addColorStop(0, '#c6b496');
  kraftGrad.addColorStop(0.32, '#e2d5be');
  kraftGrad.addColorStop(0.68, '#cbb99b');
  kraftGrad.addColorStop(1, '#9c8b70');
  ctx.fillStyle = kraftGrad;
  ctx.beginPath();
  ctx.moveTo(flapX, 0);
  ctx.quadraticCurveTo(flapX + curlW * 0.72, bayH * 0.08, flapX + curlW, bayH * 0.24);
  ctx.bezierCurveTo(
    flapX + curlW * 0.78,
    bayH * 0.56,
    flapX + curlW * 0.42,
    bayH * 0.82,
    flapX + 18,
    bayH
  );
  ctx.lineTo(flapX, bayH);
  ctx.closePath();
  ctx.fill();

  // Subtle torn deckle ink edge on old paper curl
  ctx.strokeStyle = 'rgba(72, 58, 42, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Faint reversed halftone bleed hint along underside
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(217, 78, 31, 0.08)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(flapX + curlW * 0.45, 110 + i * 90, 24 + (i % 2) * 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function drawSmoothingSqueegee(sx, p, vis) {
  if (vis <= 0.02) return;
  const sy = bayH * (0.5 + Math.sin(p * Math.PI * 5.0) * 0.14);

  ctx.save();
  ctx.globalAlpha = vis;
  ctx.translate(sx, sy);
  ctx.rotate(-0.14);

  // Soft tool shadow onto freshly smoothed poster
  ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
  ctx.beginPath();
  ctx.roundRect(-10, -142, 34, 294, 4);
  ctx.fill();

  // Long angled wooden smoothing brush handle (goes downward-right, away from left headline)
  const handleGrad = ctx.createLinearGradient(0, -14, 185, 42);
  handleGrad.addColorStop(0, '#c2925a');
  handleGrad.addColorStop(0.5, '#e2be8b');
  handleGrad.addColorStop(1, '#8c6135');
  ctx.fillStyle = handleGrad;
  ctx.beginPath();
  ctx.moveTo(14, -14);
  ctx.lineTo(192, 68);
  ctx.lineTo(184, 88);
  ctx.lineTo(12, 16);
  ctx.closePath();
  ctx.fill();

  // Brass ferrule collar
  ctx.fillStyle = '#d4a659';
  ctx.beginPath();
  ctx.roundRect(4, -28, 22, 56, 3);
  ctx.fill();

  // Wide hardwood brush stock
  const stockGrad = ctx.createLinearGradient(-12, 0, 14, 0);
  stockGrad.addColorStop(0, '#8a5d32');
  stockGrad.addColorStop(0.5, '#d6ad78');
  stockGrad.addColorStop(1, '#6d4723');
  ctx.fillStyle = stockGrad;
  ctx.beginPath();
  ctx.roundRect(-10, -148, 22, 296, 5);
  ctx.fill();

  // Natural fanned bristle / rubber squeegee blade pressing left against paper
  const bristleGrad = ctx.createLinearGradient(-32, 0, -8, 0);
  bristleGrad.addColorStop(0, '#2a221c');
  bristleGrad.addColorStop(0.45, '#d9cbb2');
  bristleGrad.addColorStop(1, '#a99576');
  ctx.fillStyle = bristleGrad;
  ctx.beginPath();
  ctx.roundRect(-30, -150, 22, 300, 3);
  ctx.fill();

  // Fine bristle lines
  ctx.strokeStyle = 'rgba(72, 56, 40, 0.32)';
  ctx.lineWidth = 1;
  for (let y = -142; y <= 142; y += 8) {
    ctx.beginPath();
    ctx.moveTo(-29, y);
    ctx.lineTo(-10, y);
    ctx.stroke();
  }

  ctx.restore();
}

function render(rawP) {
  const p = clamp01(rawP);

  // Key horizontal boundaries across the 4-sheet billboard bay:
  // newEdge = right edge of newly laid incoming poster
  // wetGap = exposed wheat-paste sized hoarding gap between new sheet and retreating old poster
  // oldEdge = left edge of remaining old poster
  const newEdge = smoothstep(0.06, 0.88, p) * bayW;
  const gapFactor = Math.sin(clamp01((p - 0.04) / 0.92) * Math.PI);
  const wetGap = gapFactor * (bayW * 0.24);
  const oldEdge = Math.min(bayW, newEdge + wetGap);

  // Clip DOM poster layers cleanly
  const newRightPct = clamp01(1 - newEdge / bayW) * 100;
  posterNew.style.clipPath = `inset(0 ${newRightPct.toFixed(3)}% 0 0)`;

  const oldLeftPct = clamp01(oldEdge / bayW) * 100;
  posterOld.style.clipPath = `inset(0 0 0 ${oldLeftPct.toFixed(3)}%)`;

  // Clean copy visibility — never sliced awkwardly in mid-frame
  copyOld.style.opacity = (1 - smoothstep(0.14, 0.32, p)).toFixed(3);
  copyNew.style.opacity = smoothstep(0.68, 0.86, p).toFixed(3);

  const midVis = smoothstep(0.32, 0.44, p) * (1 - smoothstep(0.58, 0.70, p));
  midBadge.style.opacity = midVis.toFixed(3);

  const activeSheet = Math.min(4, Math.max(1, Math.floor(p * 4) + 1));
  midBadge.textContent = `PASTE-UP · SHEET ${activeSheet} OF 4 · SQUEEGEE ACTIVE`;
  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;

  if (p < 0.28) {
    frameStatus.textContent = 'OUTGOING POSTER · DRY';
    footLeft.textContent = 'FOUR-SHEET BILLBOARD';
    footRight.textContent = 'SCROLL TO PASTE';
  } else if (p <= 0.74) {
    frameStatus.textContent = `PASTING · BAY ${activeSheet}/4 WET`;
    footLeft.textContent = 'WHEAT-PASTE SIZING & SQUEEGEE';
    footRight.textContent = 'SMOOTHING BUBBLES';
  } else {
    frameStatus.textContent = 'INCOMING POSTER · FLUSH';
    footLeft.textContent = 'ALL 4 SHEETS SMOOTH';
    footRight.textContent = 'PASTE-UP COMPLETE';
  }

  // Render canvas overlays
  ctx.clearRect(0, 0, bayW, bayH);

  // Exposed wet wheat-paste hoarding between incoming edge & peeling old sheet
  drawWetPasteHoarding(newEdge, oldEdge, p);

  // Soft paper sag hanging down inside the wet sized gap
  drawPaperSagDrape(newEdge, oldEdge, gapFactor);

  // Wet sheen ribbon trailing on the newly pasted poster
  drawWetSheenBand(newEdge, gapFactor * 0.9);

  // Air bubbles pushed right along the newly laid sheet ahead of squeegee
  const bubbleStart = Math.max(0, newEdge - bayW * 0.28);
  const squeegeeX = newEdge - 14 + Math.sin(p * Math.PI * 6) * 8;
  drawAirBubbles(bubbleStart, newEdge, gapFactor, squeegeeX);

  // Subtle 4-sheet vertical paste seams across the whole bay
  drawSheetSeams();

  // Peeling kraft-paper curl on the retreating old poster
  drawOldSheetPeelCurl(oldEdge, p);

  // Long-handled wooden smoothing squeegee brush
  const brushVis = smoothstep(0.05, 0.14, p) * (1 - smoothstep(0.84, 0.94, p));
  drawSmoothingSqueegee(squeegeeX, p, brushVis);
}

function resize() {
  const rect = bay.getBoundingClientRect();
  bayW = Math.max(300, Math.round(rect.width));
  bayH = Math.max(200, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.dprCap);
  canvas.width = Math.round(bayW * dpr);
  canvas.height = Math.round(bayH * dpr);
  canvas.style.width = `${bayW}px`;
  canvas.style.height = `${bayH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(state.progress);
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
