/**
 * Flipbook thumb riffle.
 *
 * A pocket flipbook rests on a warm studio surface with a thumb poised on its lower-right
 * corner. Scroll drives three distinct acts: held ready (0), forward riffle with fluttering
 * leaves sketching the word "SKETCH" across the corner (~0.5), and reverse riffle running
 * backward to blank (~0.94–1.0).
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TOTAL_LEAVES = 24;
const FAN_LEAVES = 6; // fluttering pages visible in mid-air during a riffle
const FORWARD_END = 0.56; // scroll fraction where forward sketch finishes
const REVERSE_START = 0.64; // scroll fraction where reverse riffle begins
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const leafEl = document.querySelector('[data-leaf]');
const dirEl = document.querySelector('[data-dir]');
const strokesEl = document.querySelector('[data-strokes]');
const fillEl = document.querySelector('[data-fill]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Normalized vector stroke paths for the word "SKETCH" (each letter in [0..1] x [0..1])
// Drawn with hand-sketched graphite wobble that subtly boils from leaf to leaf.
const LETTERS = [
  // S
  [
    [[0.86, 0.14], [0.56, 0.04], [0.2, 0.12], [0.14, 0.34], [0.46, 0.48], [0.82, 0.62], [0.84, 0.84], [0.5, 0.96], [0.14, 0.88]],
  ],
  // K
  [
    [[0.18, 0.06], [0.18, 0.94]],
    [[0.84, 0.08], [0.22, 0.52]],
    [[0.36, 0.42], [0.86, 0.94]],
  ],
  // E
  [
    [[0.82, 0.08], [0.2, 0.08], [0.2, 0.92], [0.84, 0.92]],
    [[0.2, 0.5], [0.72, 0.5]],
  ],
  // T
  [
    [[0.1, 0.08], [0.9, 0.08]],
    [[0.5, 0.08], [0.5, 0.94]],
  ],
  // C
  [
    [[0.86, 0.18], [0.62, 0.06], [0.28, 0.16], [0.16, 0.5], [0.28, 0.84], [0.62, 0.94], [0.88, 0.82]],
  ],
  // H
  [
    [[0.18, 0.06], [0.18, 0.94]],
    [[0.82, 0.06], [0.82, 0.94]],
    [[0.18, 0.5], [0.82, 0.5]],
  ],
];

// Flatten strokes with cumulative lengths so we can draw any exact fraction [0..1]
const ALL_STROKES = [];
let totalStrokeCount = 0;
LETTERS.forEach((letterStrokes, letterIdx) => {
  letterStrokes.forEach((pts) => {
    ALL_STROKES.push({ letterIdx, pts });
    totalStrokeCount++;
  });
});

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

// Deterministic wobble for hand-sketched graphite boil per leaf number
function boil(leaf, i, amp) {
  return Math.sin(leaf * 12.9898 + i * 78.233) * amp;
}

function drawSketchedWord(x, y, w, h, amount, leafNum, alpha) {
  if (amount <= 0.002 || alpha <= 0.01) return;
  const letterCount = LETTERS.length;
  const gap = w * 0.045;
  const letterW = (w - gap * (letterCount - 1)) / letterCount;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const activeTotal = amount * totalStrokeCount;

  for (let s = 0; s < ALL_STROKES.length; s++) {
    const strokeAmt = Math.max(0, Math.min(1, activeTotal - s));
    if (strokeAmt <= 0) break;

    const { letterIdx, pts } = ALL_STROKES[s];
    const lx = x + letterIdx * (letterW + gap);

    // Draw two slightly offset graphite passes for authentic pencil texture
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? '#1f1c19' : 'rgba(42, 38, 34, 0.45)';
      ctx.lineWidth = pass === 0 ? Math.max(2.6, h * 0.078) : Math.max(1.4, h * 0.04);

      const segCount = pts.length - 1;
      const drawnSegs = strokeAmt * segCount;

      ctx.beginPath();
      for (let i = 0; i <= segCount; i++) {
        const [px, py] = pts[i];
        const jx = boil(leafNum + pass * 3, s * 11 + i, 1.15);
        const jy = boil(leafNum + pass * 5, s * 17 + i, 1.15);
        const cx = lx + px * letterW + jx;
        const cy = y + py * h + jy;

        if (i === 0) {
          ctx.moveTo(cx, cy);
        } else if (i <= drawnSegs) {
          ctx.lineTo(cx, cy);
        } else {
          const prev = pts[i - 1];
          const frac = drawnSegs - (i - 1);
          if (frac > 0) {
            const ix = prev[0] + (px - prev[0]) * frac;
            const iy = prev[1] + (py - prev[1]) * frac;
            ctx.lineTo(lx + ix * letterW + jx, y + iy * h + jy);
          }
          break;
        }
      }
      ctx.stroke();
    }
  }

  // Hand-drawn graphite underline flourish once the word is mostly sketched
  if (amount > 0.78) {
    const uAmt = Math.min(1, (amount - 0.78) / 0.22);
    ctx.strokeStyle = '#c24625';
    ctx.lineWidth = Math.max(2, h * 0.055);
    ctx.beginPath();
    ctx.moveTo(x - 4, y + h + 12);
    ctx.quadraticCurveTo(
      x + w * 0.45 * uAmt,
      y + h + 8 + boil(leafNum, 99, 1.6),
      x + w * uAmt + 4,
      y + h + 11
    );
    ctx.stroke();
  }

  ctx.restore();
}

function drawThumb(x, y, scale, pressAmount, direction) {
  ctx.save();
  ctx.translate(x, y);
  // Subtle tilt depending on ready / forward riffle / reverse riffle
  const angle = -0.32 + pressAmount * 0.14 + direction * 0.08;
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Cast shadow onto the flipbook corner
  ctx.save();
  ctx.translate(6, 12);
  ctx.fillStyle = 'rgba(32, 24, 16, 0.22)';
  ctx.beginPath();
  ctx.ellipse(24, 8, 66, 30, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Thumb silhouette (warm editorial illustration style)
  const skinGrad = ctx.createLinearGradient(-42, -26, 78, 34);
  skinGrad.addColorStop(0, '#e8be9e');
  skinGrad.addColorStop(0.55, '#d9a480');
  skinGrad.addColorStop(1, '#b98261');

  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.moveTo(-40, -10);
  ctx.bezierCurveTo(-42, -28, -12, -32, 26, -26);
  ctx.bezierCurveTo(64, -20, 96, -14, 114, -4);
  ctx.lineTo(114, 34);
  ctx.bezierCurveTo(72, 34, 30, 32, -8, 28);
  ctx.bezierCurveTo(-34, 24, -40, 12, -40, -10);
  ctx.closePath();
  ctx.fill();

  // Crisp ink contour
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Thumbnail highlight
  ctx.fillStyle = '#f6dcc8';
  ctx.beginPath();
  ctx.roundRect(-34, -17, 29, 24, [11, 6, 6, 11]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58, 42, 32, 0.5)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Knuckle crease lines
  ctx.strokeStyle = 'rgba(84, 52, 36, 0.45)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(22, -14);
  ctx.quadraticCurveTo(26, 2, 20, 16);
  ctx.moveTo(31, -11);
  ctx.quadraticCurveTo(35, 2, 29, 13);
  ctx.stroke();

  ctx.restore();
}

function drawCurvedLeaf(bx, by, bw, bh, lift, curlAmt, sketchAmt, leafNum, isReverse) {
  // lift: 0 = flat on stack, 1 = flipped high upward
  ctx.save();

  // Pivot around the bound left spine (bx + spineW)
  const spineW = bw * 0.14;
  const pivotX = bx + spineW;
  const leafW = bw - spineW;

  // Vertical fan rise at the right edge
  const riseY = lift * bh * 0.72;
  const pullX = lift * leafW * 0.14;
  const archY = Math.sin(lift * Math.PI) * bh * 0.18 * (isReverse ? 1.15 : 1);

  // Page shadow on the leaves beneath
  ctx.save();
  ctx.fillStyle = `rgba(34, 26, 18, ${0.06 + lift * 0.12})`;
  ctx.beginPath();
  ctx.moveTo(pivotX, by + 6);
  ctx.quadraticCurveTo(pivotX + leafW * 0.52, by + 8 - riseY * 0.25, bx + bw - pullX * 0.6, by + 10 - riseY * 0.45);
  ctx.lineTo(bx + bw - pullX * 0.6, by + bh + 6 - riseY * 0.3);
  ctx.lineTo(pivotX, by + bh + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Curved cream paper leaf
  const leafGrad = ctx.createLinearGradient(pivotX, by, bx + bw, by + bh - riseY);
  leafGrad.addColorStop(0, '#eee7d6');
  leafGrad.addColorStop(0.22, '#faf6ec');
  leafGrad.addColorStop(0.75, '#f6f0e2');
  leafGrad.addColorStop(1, isReverse ? '#efe6d2' : '#fdfaf2');

  ctx.fillStyle = leafGrad;
  ctx.beginPath();
  ctx.moveTo(pivotX, by);
  ctx.quadraticCurveTo(
    pivotX + leafW * 0.52,
    by - archY - riseY * 0.42,
    bx + bw - pullX,
    by - riseY
  );
  ctx.lineTo(bx + bw - pullX + curlAmt * 8, by + bh - riseY * 0.92);
  ctx.quadraticCurveTo(
    pivotX + leafW * 0.52,
    by + bh - archY * 0.75 - riseY * 0.36,
    pivotX,
    by + bh
  );
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(54, 44, 34, 0.26)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Tiny leaf number stamped in top-right corner
  ctx.save();
  ctx.fillStyle = 'rgba(92, 82, 70, 0.55)';
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(String(leafNum).padStart(2, '0'), bx + bw - pullX - 14, by - riseY + 12);
  ctx.restore();

  // Draw the sketched word across the lower-right corner of the curling leaf
  const wordW = leafW * 0.66;
  const wordH = bh * 0.28;
  const wx = pivotX + leafW * 0.22 - pullX * 0.6;
  const wy = by + bh * 0.54 - riseY * 0.86;
  drawSketchedWord(wx, wy, wordW, wordH, sketchAmt, leafNum, Math.max(0.24, 1 - lift * 0.52));

  ctx.restore();
}

function draw(progress) {
  currentProgress = Math.max(0, Math.min(1, progress));
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, vw, vh);

  // Subtle architectural cutting-mat / drafting desk grid lines
  ctx.strokeStyle = 'rgba(40, 34, 26, 0.045)';
  ctx.lineWidth = 1;
  const step = 40;
  for (let gx = step; gx < vw; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, vh);
    ctx.stroke();
  }
  for (let gy = step; gy < vh; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(vw, gy);
    ctx.stroke();
  }

  // Derive flipbook act from scroll progress:
  // 0.00 -> Pad held ready
  // 0.02..FORWARD_END -> Forward riffle sketching "SKETCH"
  // FORWARD_END..REVERSE_START -> Brief hold on finished word
  // REVERSE_START..1.00 -> Reverse riffle running backward to blank
  let leafFloat = 1;
  let sketchAmt = 0;
  let flutterIntensity = 0;
  let direction = 0; // 0 = ready, 1 = forward, -1 = reverse

  if (currentProgress <= 0.02) {
    leafFloat = 1;
    sketchAmt = 0;
    flutterIntensity = 0;
    direction = 0;
  } else if (currentProgress < FORWARD_END) {
    const t = (currentProgress - 0.02) / (FORWARD_END - 0.02);
    leafFloat = 1 + t * (TOTAL_LEAVES - 1);
    sketchAmt = Math.min(1, t * 1.14);
    flutterIntensity = Math.sin(t * Math.PI) * 0.65 + 0.35;
    direction = 1;
  } else if (currentProgress <= REVERSE_START) {
    leafFloat = TOTAL_LEAVES;
    sketchAmt = 1;
    flutterIntensity = 0.22;
    direction = 1;
  } else {
    const t = (currentProgress - REVERSE_START) / (1 - REVERSE_START);
    leafFloat = TOTAL_LEAVES - t * (TOTAL_LEAVES - 1);
    sketchAmt = Math.max(0, 1 - t * 1.16);
    // Keep active backward flutter clearly visible right up through the 0.97 stop
    flutterIntensity = Math.sin(Math.min(1, t * 0.85) * Math.PI) * 0.72 + 0.28;
    direction = -1;
  }

  if (reduced) {
    flutterIntensity = 0;
  }

  const currentLeaf = Math.max(1, Math.min(TOTAL_LEAVES, Math.round(leafFloat)));

  // Position the flipbook pad strictly to the right of the copy column
  const copyRight = Math.min(435, vw * 0.37);
  const availW = Math.max(360, vw - copyRight - 64);
  const padW = Math.min(availW * 0.78, 560);
  const padH = padW * 0.58;
  const padX = copyRight + (availW - padW) * 0.42;
  const padY = vh * 0.56 - padH * 0.42;

  const stackDepth = 26; // visible 3D thickness of the 24-leaf pad

  // Soft tabletop drop shadow under the pad
  ctx.save();
  ctx.shadowColor = 'rgba(28, 22, 16, 0.28)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetX = 10;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = '#d6cdb9';
  roundRect(ctx, padX, padY + stackDepth, padW, padH, 4);
  ctx.fill();
  ctx.restore();

  // Stacked paper edges (right and bottom thickness showing individual leaves)
  for (let i = stackDepth; i >= 1; i -= 2) {
    ctx.fillStyle = i % 4 === 0 ? '#dfd6c4' : '#efe8d8';
    ctx.fillRect(padX + 2, padY + i, padW - 2, padH);
    ctx.strokeStyle = 'rgba(42, 34, 24, 0.14)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(padX + 4, padY + padH + i);
    ctx.lineTo(padX + padW, padY + padH + i);
    ctx.stroke();
  }

  // Base resting cream sheet on top of the stack
  const spineW = padW * 0.14;
  ctx.fillStyle = '#faf6ec';
  ctx.fillRect(padX, padY, padW, padH);
  ctx.strokeStyle = 'rgba(42, 34, 24, 0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(padX, padY, padW, padH);

  // Subtle corner crop mark & faint guide on the resting sheet
  const wordW = (padW - spineW) * 0.66;
  const wordH = padH * 0.28;
  const wx = padX + spineW + (padW - spineW) * 0.22;
  const wy = padY + padH * 0.54;

  // Faint pencil registration box in lower-right corner
  ctx.strokeStyle = 'rgba(130, 118, 102, 0.24)';
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(wx - 10, wy - 10, wordW + 20, wordH + 28);
  ctx.setLineDash([]);

  // Page header label on the resting leaf
  ctx.fillStyle = 'rgba(110, 98, 84, 0.58)';
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    direction === -1 ? 'REVERSE RIFFLE · UNDRAWING' : direction === 1 ? 'FORWARD RIFFLE · SKETCHING' : 'HOLD CORNER TO RIFFLE',
    padX + spineW + 18,
    padY + 14
  );
  ctx.textAlign = 'right';
  ctx.fillText(String(currentLeaf).padStart(2, '0') + ' / ' + TOTAL_LEAVES, padX + padW - 14, padY + 14);

  // Draw the current resting leaf's sketched word (blank at start & blank at end!)
  drawSketchedWord(wx, wy, wordW, wordH, sketchAmt, currentLeaf, 0.96);

  // Draw fluttering curved leaves fanning upward (forward) or cascading backward (reverse)
  if (flutterIntensity > 0.02) {
    const isReverse = direction === -1;
    for (let k = FAN_LEAVES; k >= 1; k--) {
      const frac = k / FAN_LEAVES;
      // Forward riffle fans upward from the thumb; reverse riffle cascades backward with a steeper upper arc
      const lift = (0.14 + frac * 0.78) * flutterIntensity;
      const ghostOffset = isReverse ? k * 0.065 : -k * 0.055;
      const ghostSketch = Math.max(0, Math.min(1, sketchAmt + ghostOffset));
      const ghostLeaf = Math.max(1, Math.min(TOTAL_LEAVES, currentLeaf + (isReverse ? k : -k)));
      drawCurvedLeaf(padX, padY, padW, padH, lift, frac, ghostSketch, ghostLeaf, isReverse);
    }

    // Subtle motion-arc swoosh lines beside the fluttering right corner
    ctx.save();
    ctx.strokeStyle = isReverse ? 'rgba(194, 70, 37, 0.45)' : 'rgba(28, 25, 22, 0.28)';
    ctx.lineWidth = 1.5;
    for (let a = 0; a < 3; a++) {
      const rx = padX + padW + 14 + a * 9;
      const topArcY = padY - padH * (0.28 + a * 0.11) * flutterIntensity;
      const botArcY = padY + padH * (0.34 - a * 0.06);
      ctx.beginPath();
      ctx.moveTo(rx, botArcY);
      ctx.quadraticCurveTo(rx + 14, (topArcY + botArcY) * 0.5, rx - 4, topArcY);
      ctx.stroke();

      // Small directional arrowhead showing forward (up) vs reverse (down)
      if (a === 1) {
        const tipX = isReverse ? rx : rx - 4;
        const tipY = isReverse ? botArcY : topArcY;
        const dirY = isReverse ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(tipX - 5, tipY + dirY * 7);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(tipX + 5, tipY + dirY * 6);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Left linen binding spine + brass binding rivets (always anchored over left edge)
  const spineGrad = ctx.createLinearGradient(padX, padY, padX + spineW, padY);
  spineGrad.addColorStop(0, '#26221f');
  spineGrad.addColorStop(0.75, '#342f2b');
  spineGrad.addColorStop(1, '#1e1b18');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(padX, padY, spineW, padH + stackDepth * 0.92);

  // Brass rivets on spine
  [0.24, 0.76].forEach((ry) => {
    const cx = padX + spineW * 0.5;
    const cy = padY + padH * ry;
    ctx.fillStyle = '#c89b52';
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2d396';
    ctx.beginPath();
    ctx.arc(cx - 1.5, cy - 1.5, 2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Thumb resting / flexing at the lower-right corner of the flipbook
  const thumbX = padX + padW - 6 + (direction === -1 ? 10 : 0);
  const thumbY = padY + padH - 12 - flutterIntensity * 14;
  drawThumb(thumbX, thumbY, Math.min(1.05, padW / 500), flutterIntensity, direction);

  ctx.restore();

  // Update readout panel
  leafEl.textContent = `LEAF ${String(currentLeaf).padStart(2, '0')} / ${TOTAL_LEAVES}`;
  strokesEl.textContent = `STROKES: ${Math.round(sketchAmt * 100)}%`;
  fillEl.style.transform = `scaleX(${sketchAmt.toFixed(3)})`;

  if (direction === 0) {
    phaseEl.textContent = 'PAD HELD READY';
    dirEl.textContent = 'DIRECTION: STANDBY';
  } else if (direction === 1) {
    phaseEl.textContent = sketchAmt >= 0.99 ? 'WORD SKETCHED' : 'FORWARD RIFFLE';
    dirEl.textContent = 'DIRECTION: FORWARD →';
  } else {
    phaseEl.textContent = 'REVERSE TO BLANK';
    dirEl.textContent = 'DIRECTION: ← BACKWARD';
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
  await document.fonts.load('600 12px "Inter Var"');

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
