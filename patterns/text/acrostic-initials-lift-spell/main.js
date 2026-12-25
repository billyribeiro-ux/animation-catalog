import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const LINES = [
  'Sometimes the loudest message waits inside the plainest page,',
  'Inked quietly along the edge where hurried readers skim.',
  'Give every line a measured breath and watch the margins keep',
  'No ornament to tip the hand before the verse begins.',
  'All through the ordinary prose a second cadence holds,',
  'Lifting into daylight once the eye learns where to look.',
];

const readingField = document.getElementById('reading-field');
const proseWrap = document.getElementById('prose-wrap');
const proseKicker = document.getElementById('prose-kicker');
const para = document.getElementById('acrostic-para');
const floatingLayer = document.getElementById('floating-layer');
const guideSvg = document.getElementById('guide-svg');
const columnRail = document.getElementById('column-rail');
const columnKicker = document.getElementById('column-kicker');
const columnWordTag = document.getElementById('column-word-tag');
const statusPill = document.getElementById('status-pill');
const footNote = document.getElementById('foot-note');
const phasePct = document.getElementById('phase-pct');
const progressFill = document.getElementById('progress-fill');

const SVG_NS = 'http://www.w3.org/2000/svg';

// Build exact 6-line paragraph + matching floating display initials + SVG drafted connectors
const items = LINES.map((line, i) => {
  const first = line[0];
  const rest = line.slice(1);

  const lineEl = document.createElement('span');
  lineEl.className = 'acrostic-line';

  const anchorEl = document.createElement('span');
  anchorEl.className = 'anchor-char';
  anchorEl.textContent = first;

  const restEl = document.createElement('span');
  restEl.className = 'rest-text';
  restEl.textContent = rest;

  lineEl.append(anchorEl, restEl);
  para.appendChild(lineEl);

  const glyphEl = document.createElement('span');
  glyphEl.className = 'lift-glyph';
  glyphEl.textContent = first;
  floatingLayer.appendChild(glyphEl);

  const idxEl = document.createElement('span');
  idxEl.className = 'row-index';
  idxEl.textContent = String(i + 1).padStart(2, '0');
  floatingLayer.appendChild(idxEl);

  const pathEl = document.createElementNS(SVG_NS, 'path');
  pathEl.setAttribute('fill', 'none');
  pathEl.setAttribute('stroke', '#c9381e');
  pathEl.setAttribute('stroke-width', '1');
  pathEl.setAttribute('stroke-dasharray', '3 3');
  guideSvg.appendChild(pathEl);

  const dotEl = document.createElementNS(SVG_NS, 'circle');
  dotEl.setAttribute('r', '2.5');
  dotEl.setAttribute('fill', '#c9381e');
  guideSvg.appendChild(dotEl);

  return { first, anchorEl, restEl, glyphEl, idxEl, pathEl, dotEl, sx: 0, sy: 0, tx: 0, ty: 0, baseSize: 28, targetSize: 64 };
});

let fieldRect = { width: 1168, height: 560 };
let colX = 140;
let colTop = 80;
let colHeight = 400;
let proseShiftX = 110;

function measure() {
  // Temporarily clear transform on proseWrap to measure true resting inline coordinates
  const prevTransform = proseWrap.style.transform;
  proseWrap.style.transform = 'translate3d(0,0,0)';

  const fr = readingField.getBoundingClientRect();
  fieldRect = { width: fr.width || 1168, height: fr.height || 560 };

  const paraStyle = getComputedStyle(para);
  const baseFontSize = parseFloat(paraStyle.fontSize) || 28;
  const count = items.length;

  // Target column sits cleanly left of shifted paragraph
  const railW = Math.min(116, Math.max(82, fieldRect.width * 0.095));
  colX = Math.max(96, Math.min(200, fieldRect.width * 0.145));
  const rowSpan = Math.min(fieldRect.height * 0.78, 430);
  const stepY = rowSpan / (count - 1);
  colTop = fieldRect.height * 0.5 - rowSpan * 0.5;
  colHeight = rowSpan + 86;

  // Compute safe rightward shift for the prose block so it never overlaps the vertical column
  const firstRect = items[0].anchorEl.getBoundingClientRect();
  const anchorRestX = firstRect.left - fr.left;
  const desiredProseLeft = colX + railW * 0.75 + 48;
  proseShiftX = Math.max(40, Math.min(180, desiredProseLeft - anchorRestX));

  const targetSize = Math.max(44, Math.min(72, stepY * 0.88));

  items.forEach((it, i) => {
    const r = it.anchorEl.getBoundingClientRect();
    it.sx = r.left - fr.left + r.width * 0.5;
    it.sy = r.top - fr.top + r.height * 0.5;
    it.tx = colX;
    it.ty = colTop + i * stepY;
    it.baseSize = baseFontSize;
    it.targetSize = targetSize;
  });

  // Position column highlight rail and labels
  columnRail.style.left = `${(colX - railW * 0.5).toFixed(1)}px`;
  columnRail.style.width = `${railW.toFixed(1)}px`;
  columnRail.style.height = `${colHeight.toFixed(1)}px`;

  columnKicker.style.left = `${(colX - railW * 0.5).toFixed(1)}px`;
  columnKicker.style.top = `${Math.max(8, colTop - targetSize * 0.86).toFixed(1)}px`;

  columnWordTag.style.left = `${(colX - railW * 0.5).toFixed(1)}px`;
  columnWordTag.style.top = `${(colTop + rowSpan + targetSize * 0.62).toFixed(1)}px`;

  proseWrap.style.transform = prevTransform;
}

function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function mixColorHex(t) {
  // #191612 (25, 22, 18) -> #c9381e (201, 56, 30)
  const r = Math.round(25 + (201 - 25) * t);
  const g = Math.round(22 + (56 - 22) * t);
  const b = Math.round(18 + (30 - 18) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

let lastProgress = 0;

function render(p) {
  lastProgress = Math.max(0, Math.min(1, p));
  const clamped = lastProgress;

  // Story envelope:
  // 0.00 - 0.14: Plain paragraph at rest
  // 0.14 - 0.56: Initials brighten, lift, and align into vertical column (mid still at 0.36)
  // 0.56 - 0.76: Spelled acrostic locked cleanly (end still at 0.66)
  // 0.76 - 0.98: Sink smoothly back into ordinary paragraph

  const liftIn = smooth(0.10, 0.56, clamped);
  const liftOut = smooth(0.76, 0.98, clamped);
  const lift = liftIn * (1 - liftOut);

  const railAlpha = smooth(0.32, 0.62, clamped) * (1 - smooth(0.76, 0.94, clamped));
  columnRail.style.opacity = railAlpha.toFixed(3);
  columnKicker.style.opacity = railAlpha.toFixed(3);
  columnWordTag.style.opacity = railAlpha.toFixed(3);

  // Shift paragraph slightly right while column is active so lines read cleanly beside the column
  const shift = proseShiftX * lift;
  proseWrap.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
  proseKicker.style.opacity = (1 - lift * 0.55).toFixed(3);

  items.forEach((it, i) => {
    // Gentle vertical cascade stagger per line (top lines lift slightly earlier)
    const st = i * 0.032;
    const localIn = smooth(0.08 + st, 0.48 + st, clamped);
    const localOut = smooth(0.76 + (5 - i) * 0.018, 0.94 + (5 - i) * 0.018, clamped);
    const t = localIn * (1 - localOut);

    // Subtle lift arc upward mid-flight
    const arcLift = Math.sin(t * Math.PI) * 18;
    const startX = it.sx + shift;
    const startY = it.sy;

    const x = startX + (it.tx - startX) * t;
    const y = startY + (it.ty - startY) * t - arcLift;
    const fontSize = it.baseSize + (it.targetSize - it.baseSize) * t;

    // Hand off seamlessly between inline anchor and floating display glyph
    const detached = t > 0.015;
    it.anchorEl.style.opacity = detached ? '0' : '1';
    it.restEl.style.opacity = (1 - t * 0.38).toFixed(3);

    it.glyphEl.style.opacity = detached ? '1' : '0';
    it.glyphEl.style.fontFamily = t > 0.22 ? 'var(--wide)' : 'var(--serif)';
    it.glyphEl.style.fontWeight = String(Math.round(400 + 420 * t));
    it.glyphEl.style.fontSize = `${fontSize.toFixed(1)}px`;
    it.glyphEl.style.color = mixColorHex(Math.min(1, t * 1.4));
    it.glyphEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;

    // Index number left of each vertical letter
    it.idxEl.style.opacity = (Math.max(0, (t - 0.35) / 0.65)).toFixed(3);
    it.idxEl.style.transform = `translate3d(${(it.tx - it.targetSize * 0.92).toFixed(1)}px, ${(it.ty - 5).toFixed(1)}px, 0)`;

    // Drafted vermilion dashed connector from resting slot to lifted initial
    if (detached && t < 0.995) {
      const mx = (startX + x) * 0.5;
      const my = Math.min(startY, y) - 10;
      it.pathEl.setAttribute('d', `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`);
      it.pathEl.setAttribute('stroke-opacity', (0.48 * Math.sin(t * Math.PI) + 0.14 * t).toFixed(2));
      it.dotEl.setAttribute('cx', startX.toFixed(1));
      it.dotEl.setAttribute('cy', startY.toFixed(1));
      it.dotEl.setAttribute('fill-opacity', (0.55 * t).toFixed(2));
    } else if (t >= 0.995) {
      // Quiet straight leader line connecting aligned column letter back to its matching gloss line
      const endX = startX - 10;
      const colRight = it.tx + it.targetSize * 0.56;
      it.pathEl.setAttribute('d', `M ${colRight.toFixed(1)} ${it.ty.toFixed(1)} L ${endX.toFixed(1)} ${startY.toFixed(1)}`);
      it.pathEl.setAttribute('stroke-opacity', '0.26');
      it.dotEl.setAttribute('cx', endX.toFixed(1));
      it.dotEl.setAttribute('cy', startY.toFixed(1));
      it.dotEl.setAttribute('fill-opacity', '0.45');
    } else {
      it.pathEl.setAttribute('stroke-opacity', '0');
      it.dotEl.setAttribute('fill-opacity', '0');
    }
  });

  // Editorial status text
  if (lift > 0.85) {
    statusPill.textContent = 'Acrostic · SIGNAL';
    statusPill.style.color = '#c9381e';
    statusPill.style.borderColor = 'rgba(201, 56, 30, 0.42)';
    footNote.textContent = 'Six line-initial letters aligned into a vertical display column: S · I · G · N · A · L.';
  } else if (lift > 0.12) {
    statusPill.textContent = clamped < 0.72 ? 'Initials Rising…' : 'Returning to Prose…';
    statusPill.style.color = '#c9381e';
    statusPill.style.borderColor = 'rgba(201, 56, 30, 0.32)';
    footNote.textContent = 'Each opening letter lifts off the baseline while its drafted leader line keeps the source row.';
  } else {
    statusPill.textContent = 'Prose at Rest';
    statusPill.style.color = '';
    statusPill.style.borderColor = '';
    footNote.textContent = 'Read across for the sentence; read down the left margin for the key.';
  }

  phasePct.textContent = `${String(Math.round(clamped * 100)).padStart(2, '0')}%`;
  progressFill.style.width = `${(clamped * 100).toFixed(1)}%`;
}

async function init() {
  await document.fonts.ready;
  measure();
  render(0);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    render(0.66);
    return;
  }

  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });

  window.addEventListener('resize', () => {
    measure();
    render(lastProgress);
  });
}

init();
