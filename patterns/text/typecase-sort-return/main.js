/**
 * Typecase sort return.
 *
 * A California job case is laid out in authentic proportions (oversized frequency bays for
 * e, t, a, o, i, n, s, r, h, d in the center; punctuation and rare letters left; uppercase
 * A–Z in a neat grid on the right). After printing, 34 metal sorts lie scattered across the
 * galley lip and open apron; scrolling lifts each sort along an individual parabolic arc with
 * a glinting brass shank until every letter settles home in its labeled compartment.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PHRASE = 'THE ALPHABET ADDRESS BOOK PRINTED';
const ARC_HEIGHT = 175; // max parabolic lift in px
const STAGGER_SPREAD = 0.42; // scroll window across which sorts depart
const GLINT_INTENSITY = 1.0; // brass highlight strength in mid-flight
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const countEl = document.querySelector('[data-count]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Authentic California Job Case layout in normalized grid coordinates (21 cols x 7 rows).
// Left section: cols 0..6, Center lowercase: cols 7..13, Right uppercase: cols 14..20.
const COMPARTMENTS = [
  // Left section (rare lowercase + ligatures)
  { key: 'j', x: 0, y: 0, w: 1.4, h: 1.4 },
  { key: 'k', x: 1.4, y: 0, w: 1.4, h: 1.4 },
  { key: 'b', x: 2.8, y: 0, w: 2.1, h: 1.7 },
  { key: 'c', x: 4.9, y: 0, w: 2.1, h: 1.7 },
  { key: 'q', x: 0, y: 1.4, w: 1.4, h: 1.4 },
  { key: 'x', x: 1.4, y: 1.4, w: 1.4, h: 1.4 },
  { key: 'd', x: 2.8, y: 1.7, w: 2.1, h: 2.1 },
  { key: 'e', x: 4.9, y: 1.7, w: 2.1, h: 2.7 },
  { key: 'z', x: 0, y: 2.8, w: 1.4, h: 1.4 },
  { key: 'f', x: 1.4, y: 2.8, w: 1.4, h: 1.4 },
  { key: 'g', x: 0, y: 4.2, w: 1.4, h: 1.4 },
  { key: 'p', x: 1.4, y: 4.2, w: 1.4, h: 1.4 },
  { key: 'l', x: 2.8, y: 3.8, w: 2.1, h: 1.8 },
  { key: 'm', x: 0, y: 5.6, w: 2.8, h: 1.4 },
  { key: 'w', x: 2.8, y: 5.6, w: 2.1, h: 1.4 },
  { key: 'y', x: 4.9, y: 4.4, w: 2.1, h: 2.6 },

  // Center section (high-frequency lowercase)
  { key: 'i', x: 7, y: 0, w: 2.3, h: 2.1 },
  { key: 's', x: 9.3, y: 0, w: 2.3, h: 2.1 },
  { key: 'u', x: 11.6, y: 0, w: 2.4, h: 2.1 },
  { key: 'h', x: 7, y: 2.1, w: 2.3, h: 2.4 },
  { key: 'o', x: 9.3, y: 2.1, w: 2.3, h: 2.4 },
  { key: 'a', x: 11.6, y: 2.1, w: 2.4, h: 2.4 },
  { key: 't', x: 7, y: 4.5, w: 2.3, h: 2.5 },
  { key: 'n', x: 9.3, y: 4.5, w: 2.3, h: 2.5 },
  { key: 'r', x: 11.6, y: 4.5, w: 2.4, h: 2.5 },

  // Right section (Uppercase A–Z + v)
  { key: 'A', x: 14, y: 0, w: 1.4, h: 1.4 },
  { key: 'B', x: 15.4, y: 0, w: 1.4, h: 1.4 },
  { key: 'C', x: 16.8, y: 0, w: 1.4, h: 1.4 },
  { key: 'D', x: 18.2, y: 0, w: 1.4, h: 1.4 },
  { key: 'E', x: 19.6, y: 0, w: 1.4, h: 1.4 },

  { key: 'F', x: 14, y: 1.4, w: 1.4, h: 1.4 },
  { key: 'G', x: 15.4, y: 1.4, w: 1.4, h: 1.4 },
  { key: 'H', x: 16.8, y: 1.4, w: 1.4, h: 1.4 },
  { key: 'I', x: 18.2, y: 1.4, w: 1.4, h: 1.4 },
  { key: 'K', x: 19.6, y: 1.4, w: 1.4, h: 1.4 },

  { key: 'L', x: 14, y: 2.8, w: 1.4, h: 1.4 },
  { key: 'M', x: 15.4, y: 2.8, w: 1.4, h: 1.4 },
  { key: 'N', x: 16.8, y: 2.8, w: 1.4, h: 1.4 },
  { key: 'O', x: 18.2, y: 2.8, w: 1.4, h: 1.4 },
  { key: 'P', x: 19.6, y: 2.8, w: 1.4, h: 1.4 },

  { key: 'R', x: 14, y: 4.2, w: 1.4, h: 1.4 },
  { key: 'S', x: 15.4, y: 4.2, w: 1.4, h: 1.4 },
  { key: 'T', x: 16.8, y: 4.2, w: 1.4, h: 1.4 },
  { key: 'U', x: 18.2, y: 4.2, w: 1.4, h: 1.4 },
  { key: 'V', x: 19.6, y: 4.2, w: 1.4, h: 1.4 },

  { key: 'W', x: 14, y: 5.6, w: 1.4, h: 1.4 },
  { key: 'X', x: 15.4, y: 5.6, w: 1.4, h: 1.4 },
  { key: 'Y', x: 16.8, y: 5.6, w: 1.4, h: 1.4 },
  { key: 'Z', x: 18.2, y: 5.6, w: 1.4, h: 1.4 },
  { key: 'v', x: 19.6, y: 5.6, w: 1.4, h: 1.4 },
];

const bayByKey = new Map(COMPARTMENTS.map((b) => [b.key, b]));

// Build the list of metal sorts to distribute
const rng = makeRng(2026);
const rawChars = PHRASE.replace(/\s+/g, '').split('');
// Mix uppercase capitals (initials) and lowercase letters so all three sections refill visibly
const sorts = rawChars.map((ch, idx) => {
  const useUpper = idx % 4 === 0 && bayByKey.has(ch.toUpperCase());
  const key = useUpper ? ch.toUpperCase() : ch.toLowerCase();
  const bay = bayByKey.get(key) || bayByKey.get(key.toUpperCase()) || bayByKey.get('e');
  return {
    char: bay.key,
    bay,
    // Scattered start position in normalized case-space (along lower apron & scattered galley pile)
    startNx: 0.08 + rng() * 0.84,
    startNy: 0.72 + rng() * 0.25,
    startRot: (rng() - 0.5) * 1.35,
    // Stack slot within the bay
    slotX: 0.34 + rng() * 0.38,
    slotY: 0.42 + rng() * 0.36,
    endRot: (rng() - 0.5) * 0.06,
    // Flight timing
    depart: (idx / Math.max(1, rawChars.length - 1)) * STAGGER_SPREAD,
    arcScale: 0.68 + rng() * 0.52,
    spinDir: rng() < 0.5 ? -1 : 1,
    glintPhase: rng() * Math.PI * 2,
  };
});

// Pre-seeded ambient sorts already sitting deep in some bays so the case feels authentic
const ambientSorts = COMPARTMENTS.map((bay, i) => ({
  bay,
  count: 1 + (i % 2),
}));

let vw = window.innerWidth;
let vh = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let currentProgress = 0;

function resize() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  draw(currentProgress);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function drawSort(x, y, w, h, rot, char, altitude, glint) {
  ctx.save();
  ctx.translate(x, y);

  // Detached shadow on the case below when airborne
  const shadowOffset = 4 + altitude * 0.24;
  ctx.save();
  ctx.translate(shadowOffset * 0.45, shadowOffset);
  ctx.rotate(rot);
  ctx.fillStyle = `rgba(6, 4, 2, ${Math.max(0.18, 0.56 - altitude * 0.0022)})`;
  roundRect(ctx, -w / 2, -h / 2, w, h, 3);
  ctx.fill();
  ctx.restore();

  // Scale slightly upward with altitude (perspective lift toward camera)
  const liftScale = 1 + altitude * 0.0018;
  ctx.scale(liftScale, liftScale);
  ctx.rotate(rot);

  // Brass shank / metal body leg visible on the lower/side bevel
  const shankDepth = 7 + altitude * 0.045;
  const brassGrad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2 + shankDepth);
  brassGrad.addColorStop(0, '#8d6d3b');
  brassGrad.addColorStop(0.45, '#d9b166');
  brassGrad.addColorStop(0.7, '#f8dfa0');
  brassGrad.addColorStop(1, '#6f5127');

  ctx.fillStyle = brassGrad;
  roundRect(ctx, -w / 2, -h / 2 + 2, w, h + shankDepth - 2, 3);
  ctx.fill();

  // Lead-antimony top block face
  const faceGrad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  faceGrad.addColorStop(0, '#5a5855');
  faceGrad.addColorStop(0.5, '#3b3937');
  faceGrad.addColorStop(1, '#262422');
  ctx.fillStyle = faceGrad;
  roundRect(ctx, -w / 2, -h / 2, w, h, 2.5);
  ctx.fill();

  // Crisp metallic rim highlight
  ctx.strokeStyle = `rgba(246, 224, 172, ${0.38 + glint * 0.45})`;
  ctx.lineWidth = 1;
  roundRect(ctx, -w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1, 2);
  ctx.stroke();

  // Typewriter/letterpress nick notch on the brass belly
  ctx.fillStyle = '#2d2215';
  ctx.fillRect(-w * 0.22, h / 2 + 1.5, w * 0.44, 2.2);

  // Raised relief letter face
  ctx.fillStyle = '#f3e5c8';
  ctx.font = `700 ${Math.round(h * 0.62)}px "Lora Var", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, 0, -0.5);

  // Specular brass glint flare while airborne
  if (glint > 0.08) {
    ctx.save();
    ctx.globalAlpha = glint * 0.78 * GLINT_INTENSITY;
    const gx = w * 0.28;
    const gy = h * 0.46;
    ctx.strokeStyle = '#fff3cf';
    ctx.lineWidth = 1.6;
    const r = 6 + glint * 11;
    ctx.beginPath();
    ctx.moveTo(gx - r, gy);
    ctx.lineTo(gx + r, gy);
    ctx.moveTo(gx, gy - r * 0.7);
    ctx.lineTo(gx, gy + r * 0.7);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function draw(progress) {
  currentProgress = Math.max(0, Math.min(1, progress));
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, vw, vh);

  // Case geometry positioned cleanly below the masthead (masthead occupies y: 20..124)
  const marginX = Math.max(40, vw * 0.045);
  const topY = 148;
  const bottomPad = 38;
  const maxW = vw - marginX * 2;
  const maxH = Math.max(240, vh - topY - bottomPad);

  // Keep a classic wide California job case aspect (~2.25:1)
  const caseW = Math.min(maxW, maxH * 2.28, 1140);
  const caseH = caseW / 2.28;
  const caseX = (vw - caseW) * 0.5;
  const caseY = topY + (maxH - caseH) * 0.44;

  // Outer wooden case frame with deep tabletop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 20;
  const woodGrad = ctx.createLinearGradient(caseX, caseY, caseX, caseY + caseH);
  woodGrad.addColorStop(0, '#5a3b24');
  woodGrad.addColorStop(0.5, '#472e1b');
  woodGrad.addColorStop(1, '#362113');
  ctx.fillStyle = woodGrad;
  roundRect(ctx, caseX - 16, caseY - 16, caseW + 32, caseH + 32, 8);
  ctx.fill();
  ctx.restore();

  // Inner recessed oak bed
  ctx.fillStyle = '#20150e';
  ctx.fillRect(caseX, caseY, caseW, caseH);

  // Brass corner brackets on the wooden job case
  const bSize = 18;
  ctx.strokeStyle = '#c59751';
  ctx.lineWidth = 2.5;
  [
    [caseX - 13, caseY - 13, 1, 1],
    [caseX + caseW + 13, caseY - 13, -1, 1],
    [caseX - 13, caseY + caseH + 13, 1, -1],
    [caseX + caseW + 13, caseY + caseH + 13, -1, -1],
  ].forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx + dx * bSize, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * bSize);
    ctx.stroke();
  });

  const cellW = caseW / 21;
  const cellH = caseH / 7;

  // Draw all wooden compartments and their stamped brass/cream address labels
  for (const bay of COMPARTMENTS) {
    const bx = caseX + bay.x * cellW;
    const by = caseY + bay.y * cellH;
    const bw = bay.w * cellW;
    const bh = bay.h * cellH;

    // Recessed bay floor
    const floorGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
    floorGrad.addColorStop(0, '#1a110b');
    floorGrad.addColorStop(1, '#261a12');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);

    // Subtle inner bevel shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 2.5, by + 2.5, bw - 5, bh - 5);

    // Wooden partition slats
    ctx.strokeStyle = '#6c492d';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, bw, bh);

    // Top highlight on wooden slats
    ctx.strokeStyle = 'rgba(220, 174, 118, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx + 1, by + 1);
    ctx.lineTo(bx + bw - 1, by + 1);
    ctx.stroke();

    // Compartment letter address label in top-left corner
    ctx.fillStyle = 'rgba(228, 193, 132, 0.72)';
    ctx.font = `600 ${Math.max(10, Math.round(cellH * 0.24))}px "Lora Var", serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(bay.key, bx + 7, by + 5);
  }

  // Heavy center section dividers (separating left, lowercase center, and uppercase right)
  ctx.fillStyle = '#7b5535';
  ctx.fillRect(caseX + 7 * cellW - 2.5, caseY - 2, 5, caseH + 4);
  ctx.fillRect(caseX + 14 * cellW - 2.5, caseY - 2, 5, caseH + 4);

  // Subtle ambient sorts resting deep inside compartments
  for (const amb of ambientSorts) {
    const bx = caseX + amb.bay.x * cellW;
    const by = caseY + amb.bay.y * cellH;
    const bw = amb.bay.w * cellW;
    const bh = amb.bay.h * cellH;
    ctx.fillStyle = 'rgba(130, 112, 86, 0.16)';
    ctx.fillRect(bx + bw * 0.52, by + bh * 0.52, Math.min(18, bw * 0.34), Math.min(14, bh * 0.32));
  }

  // Compute each sort's state at currentProgress
  const sortW = Math.max(24, Math.min(34, cellW * 0.62));
  const sortH = sortW * 1.12;
  const flightDuration = 1 - STAGGER_SPREAD;

  let casedCount = 0;
  let flyingCount = 0;

  const renderQueue = sorts.map((s) => {
    const rawT = (currentProgress - s.depart) / flightDuration;
    const t = Math.max(0, Math.min(1, rawT));
    const eased = reduced ? (t > 0.5 ? 1 : 0) : easeInOutCubic(t);

    if (t >= 0.995) casedCount++;
    else if (t > 0.005) flyingCount++;

    // Start: scattered across lower apron & front lip of the workbench/case
    const sx = caseX + s.startNx * caseW;
    const sy = caseY + caseH * 0.55 + (s.startNy - 0.72) * (caseH * 1.65);

    // Target: inside its labeled California job case compartment
    const tx = caseX + (s.bay.x + s.bay.w * s.slotX) * cellW;
    const ty = caseY + (s.bay.y + s.bay.h * s.slotY) * cellH;

    // Parabolic flight arc (clamped so it never enters the masthead area)
    const arcLift = reduced ? 0 : Math.sin(eased * Math.PI) * ARC_HEIGHT * s.arcScale;
    const x = sx + (tx - sx) * eased;
    const rawY = sy + (ty - sy) * eased - arcLift;
    const y = Math.max(152, rawY);

    const rot = s.startRot * (1 - eased) + s.endRot * eased + (reduced ? 0 : Math.sin(eased * Math.PI) * 0.42 * s.spinDir);
    const altitude = Math.max(0, arcLift);
    const glint = reduced ? 0 : Math.sin(eased * Math.PI) * (0.55 + 0.45 * Math.sin(eased * Math.PI * 3 + s.glintPhase));

    return { s, sx, sy, tx, ty, x, y, rot, altitude, glint, eased, t };
  });

  // Draw faint golden flight trajectory arcs for currently airborne sorts
  if (!reduced) {
    ctx.save();
    for (const item of renderQueue) {
      if (item.t > 0.02 && item.t < 0.98) {
        const midX = (item.sx + item.tx) * 0.5;
        const midY = Math.max(150, (item.sy + item.ty) * 0.5 - ARC_HEIGHT * item.s.arcScale * 1.15);
        ctx.strokeStyle = `rgba(232, 188, 114, ${Math.sin(item.eased * Math.PI) * 0.24})`;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(item.sx, item.sy);
        ctx.quadraticCurveTo(midX, midY, item.tx, item.ty);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Sort by altitude so higher-flying sorts paint cleanly above resting ones
  renderQueue.sort((a, b) => a.altitude - b.altitude);

  for (const item of renderQueue) {
    drawSort(item.x, item.y, sortW, sortH, item.rot, item.s.char, item.altitude, item.glint);
  }

  // Subtle brass nameplate centered on the lower wooden rim
  const plateW = 196;
  const plateH = 18;
  const px = caseX + (caseW - plateW) * 0.5;
  const py = caseY + caseH + 2;
  ctx.fillStyle = '#b98b48';
  roundRect(ctx, px, py, plateW, plateH, 2);
  ctx.fill();
  ctx.fillStyle = '#1e140c';
  ctx.font = '700 9px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NO. 2735 · CALIFORNIA JOB CASE', px + plateW / 2, py + plateH / 2 + 0.5);

  ctx.restore();

  // Update header status chip
  countEl.textContent = `${String(casedCount).padStart(2, '0')} / ${sorts.length} CASED`;
  if (casedCount === 0 && flyingCount === 0) {
    stateEl.textContent = 'SCATTERED SORTS';
  } else if (casedCount === sorts.length) {
    stateEl.textContent = 'ORDERLY CASE';
  } else {
    stateEl.textContent = `${String(flyingCount).padStart(2, '0')} IN FLIGHT`;
  }
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

async function init() {
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load('700 28px "Lora Var"'),
    document.fonts.load('600 12px "Inter Var"'),
  ]);

  resize();

  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      draw(self.progress);
    },
  });

  window.addEventListener('resize', resize);
}

init();
