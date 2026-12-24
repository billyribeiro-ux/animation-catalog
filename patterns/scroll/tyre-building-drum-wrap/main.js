/**
 * Tyre building drum wrap.
 *
 * Scroll builds a green tyre on a segmented building drum:
 * - 0%: first amber rubber carcass ply is half wound onto the drum
 * - 50%: carcass ply complete, shoulder beads seated, steel belt package on, black tread band
 *        with its single lime marking arriving from the feeder
 * - 100%: drum segments collapse inward and the finished green tyre rests on the factory floor
 *         beside the collapsed drum
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the building drum lags behind scroll
const DRUM_WIDTH_RATIO = 0.48; // drum width relative to viewport width (~half frame wide)
const DRUM_SEGMENTS = 8; // radial collapsible steel segments
const COLLAPSE_RATIO = 0.66; // drum radius factor once collapsed for release
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pliesEl = document.querySelector('[data-plies]');
const stepEl = document.querySelector('[data-step]');
const pipEls = [...document.querySelectorAll('[data-pip]')];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

let width = 0;
let height = 0;
let dpr = 1;

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(320, rect.width || window.innerWidth);
  height = Math.max(200, rect.height || window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(state.progress);
}

function drawFactoryBackdrop(floorY) {
  // Factory grey bay wall
  const wall = ctx.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, '#dde1e5');
  wall.addColorStop(0.75, '#d2d6db');
  wall.addColorStop(1, '#c4c9cf');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, floorY);

  // Architectural wall panel seams
  ctx.strokeStyle = 'rgba(92, 100, 110, 0.14)';
  ctx.lineWidth = 1;
  const bayW = width / 6;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * bayW, 0);
    ctx.lineTo(i * bayW, floorY);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, floorY - height * 0.22);
  ctx.lineTo(width, floorY - height * 0.22);
  ctx.stroke();

  // Concrete factory floor
  const floor = ctx.createLinearGradient(0, floorY, 0, height);
  floor.addColorStop(0, '#b5bbc2');
  floor.addColorStop(0.3, '#a7aeb6');
  floor.addColorStop(1, '#949ca5');
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, width, height - floorY);

  ctx.strokeStyle = 'rgba(54, 60, 68, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(width, floorY);
  ctx.stroke();
}

function drawCylindricalBand(x, cy, w, r, topCol, midCol, botCol) {
  const grad = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  grad.addColorStop(0, topCol);
  grad.addColorStop(0.32, midCol);
  grad.addColorStop(0.68, topCol);
  grad.addColorStop(1, botCol);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, cy - r, w, r * 2, Math.min(10, w * 0.12));
  ctx.fill();
}

function drawGreenTyreOnFloor(cx, floorY, tyreW, outerR, appear) {
  if (appear <= 0.01) return;
  const cy = floorY - outerR;
  const innerR = outerR * 0.52;

  ctx.save();
  ctx.globalAlpha = clamp(appear * 1.4, 0, 1);

  // Floor contact shadow
  ctx.fillStyle = 'rgba(20, 24, 28, 0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, floorY + 3, outerR * 0.92, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back rim depth (3/4 oblique view of finished green tyre standing on the floor)
  const depthX = tyreW * 0.36;
  ctx.fillStyle = '#14171a';
  ctx.beginPath();
  ctx.ellipse(cx + depthX, cy, outerR * 0.72, outerR, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wide black rubber tread crown connecting front and back faces
  const treadGrad = ctx.createLinearGradient(0, cy - outerR, 0, cy + outerR);
  treadGrad.addColorStop(0, '#2e333a');
  treadGrad.addColorStop(0.28, '#3f464f');
  treadGrad.addColorStop(0.65, '#1d2025');
  treadGrad.addColorStop(1, '#101215');
  ctx.fillStyle = treadGrad;
  ctx.fillRect(cx, cy - outerR, depthX, outerR * 2);

  // Front sidewall (rubber black with shoulder bevel)
  const sideGrad = ctx.createRadialGradient(cx - outerR * 0.15, cy - outerR * 0.2, innerR * 0.7, cx, cy, outerR);
  sideGrad.addColorStop(0, '#2c3138');
  sideGrad.addColorStop(0.68, '#1b1e23');
  sideGrad.addColorStop(1, '#121417');
  ctx.fillStyle = sideGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, outerR * 0.72, outerR, 0, 0, Math.PI * 2);
  ctx.fill();

  // The ONE crisp lime factory marking stripe running cleanly along the visible outer tread crown
  ctx.strokeStyle = '#9be82c';
  ctx.lineWidth = 7;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.ellipse(cx + depthX * 0.56, cy, outerR * 0.72, outerR - 3, 0, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.stroke();

  // Molded sidewall shoulder ring
  ctx.strokeStyle = 'rgba(110, 118, 128, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, outerR * 0.56, outerR * 0.78, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Hollow bead opening showing amber inner carcass liner inside
  ctx.fillStyle = '#a86918';
  ctx.beginPath();
  ctx.ellipse(cx + 5, cy, innerR * 0.68, innerR, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#c4c9cf';
  ctx.beginPath();
  ctx.ellipse(cx - 5, cy, innerR * 0.58, innerR * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Seated bead lip ring
  ctx.strokeStyle = '#363b42';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(cx, cy, innerR * 0.7, innerR, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function draw(progress) {
  const p = clamp(progress, 0, 1);

  // Stage progress fractions:
  // p = 0.00 -> ply1 = 0.50 (first ply half wound!)
  // p = 0.50 -> ply1 = 1.00, beads = 1.00, belts = 1.00, treadArrive = 0.38 (tread arriving!)
  // p = 1.00 -> treadWrap = 1.00, collapse = 1.00, release = 1.00 (green tyre on floor beside collapsed drum!)
  const ply1 = clamp(0.5 + smoothstep(0.0, 0.24, p) * 0.5, 0.5, 1);
  const beads = smoothstep(0.18, 0.36, p);
  const belts = smoothstep(0.3, 0.48, p);
  const treadArrive = smoothstep(0.42, 0.74, p);
  const collapse = smoothstep(0.74, 0.88, p);
  const release = smoothstep(0.84, 0.99, p);

  // Update ply counter readout
  const plyCount = ply1 + beads + belts + smoothstep(0.54, 0.74, p);
  const displayPlies = plyCount >= 3.95 ? '4 / 4' : `${plyCount.toFixed(1)} / 4`;
  pliesEl.textContent = displayPlies;
  pipEls[0].style.transform = `scaleX(${ply1.toFixed(3)})`;
  pipEls[1].style.transform = `scaleX(${beads.toFixed(3)})`;
  pipEls[2].style.transform = `scaleX(${belts.toFixed(3)})`;
  pipEls[3].style.transform = `scaleX(${smoothstep(0.48, 0.74, p).toFixed(3)})`;

  if (p < 0.24) {
    stepEl.textContent = 'Ply 1 winding';
  } else if (p < 0.44) {
    stepEl.textContent = 'Beads & belts on';
  } else if (p < 0.74) {
    stepEl.textContent = 'Tread arriving';
  } else {
    stepEl.textContent = 'Released to floor';
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  const floorY = height * 0.855;
  drawFactoryBackdrop(floorY);

  // Machine & drum layout (drum ~half the frame wide)
  const drumW = width * DRUM_WIDTH_RATIO;
  const drumLeft = width * 0.165;
  const drumRight = drumLeft + drumW;
  const drumCenterX = drumLeft + drumW * 0.5;
  const drumCenterY = height * 0.575;
  const baseR = Math.min(114, height * 0.162);
  const currentDrumR = baseR * (1 - collapse * (1 - COLLAPSE_RATIO));

  // --- 1. Heavy Steel Headstock & Spindle Pedestal (left) ---
  const stockW = width * 0.105;
  const stockX = drumLeft - stockW - 22;
  ctx.fillStyle = '#4c535b';
  ctx.fillRect(stockX, drumCenterY - baseR * 1.05, stockW, floorY - (drumCenterY - baseR * 1.05));
  ctx.fillStyle = '#626a73';
  ctx.fillRect(stockX + 8, drumCenterY - baseR * 0.92, stockW - 16, baseR * 1.84);
  ctx.strokeStyle = '#363c43';
  ctx.lineWidth = 2;
  ctx.strokeRect(stockX, drumCenterY - baseR * 1.05, stockW, floorY - (drumCenterY - baseR * 1.05));

  // Main rotating horizontal drive shaft extending through the drum
  const shaftR = 22;
  drawCylindricalBand(stockX + stockW, drumCenterY, drumW + 42, shaftR, '#666e77', '#9aa3ad', '#3f454d');

  // --- 2. Segmented Collapsible Building Drum ---
  // Floor shadow beneath drum
  ctx.fillStyle = 'rgba(24, 28, 34, 0.2)';
  ctx.beginPath();
  ctx.ellipse(drumCenterX, floorY + 4, drumW * 0.48, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Exposed radial linkage struts visible when drum collapses inward
  if (collapse > 0.05) {
    ctx.strokeStyle = '#495058';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const sx = drumLeft + drumW * (0.15 + i * 0.23);
      ctx.beginPath();
      ctx.moveTo(sx, drumCenterY - shaftR);
      ctx.lineTo(sx, drumCenterY - currentDrumR);
      ctx.moveTo(sx, drumCenterY + shaftR);
      ctx.lineTo(sx, drumCenterY + currentDrumR);
      ctx.stroke();
    }
  }

  // Steel drum cylinder body
  drawCylindricalBand(drumLeft, drumCenterY, drumW, currentDrumR, '#6d757e', '#9ba3ac', '#464d55');

  // Horizontal collapsible segment seams along drum face
  const seamGap = 1.5 + collapse * 5.5;
  ctx.fillStyle = '#2d3238';
  for (let s = 1; s < DRUM_SEGMENTS; s++) {
    const frac = s / DRUM_SEGMENTS;
    const sy = drumCenterY - currentDrumR + frac * currentDrumR * 2;
    ctx.fillRect(drumLeft + 4, sy - seamGap * 0.5, drumW - 8, seamGap);
  }

  // Drum end flanges
  ctx.fillStyle = '#505760';
  ctx.fillRect(drumLeft - 6, drumCenterY - currentDrumR - 4, 10, currentDrumR * 2 + 8);
  ctx.fillRect(drumRight - 4, drumCenterY - currentDrumR - 4, 10, currentDrumR * 2 + 8);

  // --- 3. Tyre Assembly on the Drum (slides off to the right as drum collapses) ---
  const onDrumAlpha = 1 - smoothstep(0.86, 0.96, p);
  const slideX = release * (width * 0.25);
  const tyreR = baseR + 10;

  if (onDrumAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = onDrumAlpha;
    ctx.translate(slideX, 0);

    // Layer 1: Amber Rubber Carcass Ply (starts half wound across the drum at p = 0)
    const plyMargin = 26;
    const fullPlyW = drumW - plyMargin * 2;
    const woundW = fullPlyW * ply1;
    const plyLeft = drumLeft + plyMargin;
    const plyR = baseR + 5;

    drawCylindricalBand(plyLeft, drumCenterY, woundW, plyR, '#d68a27', '#f0b14f', '#9c5d11');

    // Diagonal bias/radial cord texture on amber ply
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(plyLeft, drumCenterY - plyR, woundW, plyR * 2, 6);
    ctx.clip();
    ctx.strokeStyle = 'rgba(116, 66, 8, 0.34)';
    ctx.lineWidth = 1.4;
    for (let cx = plyLeft - plyR * 2; cx < plyLeft + woundW + plyR * 2; cx += 14) {
      ctx.beginPath();
      ctx.moveTo(cx, drumCenterY - plyR);
      ctx.lineTo(cx + plyR * 0.7, drumCenterY + plyR);
      ctx.stroke();
    }
    ctx.restore();

    // Amber ply feeding sheet from lower servicer tray while winding (visible at Stop 0!)
    if (ply1 < 0.99) {
      const feedEdgeX = plyLeft + woundW;
      const trayY = floorY - 16;
      const trayLeft = feedEdgeX - 30;
      ctx.fillStyle = '#d98f2c';
      ctx.beginPath();
      ctx.moveTo(feedEdgeX - 18, drumCenterY + plyR - 2);
      ctx.lineTo(feedEdgeX, drumCenterY + plyR - 2);
      ctx.lineTo(trayLeft + 150, trayY);
      ctx.lineTo(trayLeft + 46, trayY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9b5c0f';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Guide roller for amber ply sheet
      ctx.fillStyle = '#4e555e';
      ctx.beginPath();
      ctx.arc(feedEdgeX + 26, drumCenterY + plyR + 36, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b949e';
      ctx.beginPath();
      ctx.arc(feedEdgeX + 26, drumCenterY + plyR + 36, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layer 2: Bead Rings seated at each shoulder
    if (beads > 0.01) {
      const beadOffset = (1 - beads) * 44;
      const beadW = 18;
      const beadR = baseR + 13;
      const leftBeadX = plyLeft + 10 - beadOffset;
      const rightBeadX = drumRight - plyMargin - 10 - beadW + beadOffset;

      drawCylindricalBand(leftBeadX, drumCenterY, beadW, beadR, '#262b31', '#454d56', '#111417');
      drawCylindricalBand(rightBeadX, drumCenterY, beadW, beadR, '#262b31', '#454d56', '#111417');

      // Steel bead wire core highlight
      ctx.strokeStyle = 'rgba(205, 146, 58, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftBeadX + beadW * 0.5, drumCenterY - beadR + 6);
      ctx.lineTo(leftBeadX + beadW * 0.5, drumCenterY + beadR - 6);
      ctx.moveTo(rightBeadX + beadW * 0.5, drumCenterY - beadR + 6);
      ctx.lineTo(rightBeadX + beadW * 0.5, drumCenterY + beadR - 6);
      ctx.stroke();
    }

    // Layer 3: Steel Belt Package wrapped across the crown
    if (belts > 0.01) {
      const beltFullW = fullPlyW * 0.72;
      const beltLeft = drumCenterX - beltFullW * 0.5;
      const beltR = baseR + 11;
      const beltW = beltFullW * belts;

      drawCylindricalBand(beltLeft, drumCenterY, beltW, beltR, '#2a2f36', '#424952', '#171a1e');

      // Cross-belt steel cord hatch
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(beltLeft, drumCenterY - beltR, beltW, beltR * 2, 5);
      ctx.clip();
      ctx.strokeStyle = 'rgba(154, 166, 178, 0.24)';
      ctx.lineWidth = 1.2;
      for (let bx = beltLeft - beltR; bx < beltLeft + beltW + beltR; bx += 12) {
        ctx.beginPath();
        ctx.moveTo(bx, drumCenterY - beltR);
        ctx.lineTo(bx + beltR * 0.5, drumCenterY + beltR);
        ctx.moveTo(bx + beltR * 0.5, drumCenterY - beltR);
        ctx.lineTo(bx, drumCenterY + beltR);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Layer 4: Black Rubber Tread Band (arriving at Stop 1, wrapped on by p = 0.74)
    if (treadArrive > 0.01) {
      const treadFullW = fullPlyW * 0.78;
      const treadLeft = drumCenterX - treadFullW * 0.5;
      const treadR = baseR + 19;
      const wrapFrac = smoothstep(0.46, 0.74, p);

      if (wrapFrac > 0.01) {
        // Tread wraps onto the crown from the right toward the left
        const wrappedW = treadFullW * wrapFrac;
        const wrappedX = treadLeft + treadFullW - wrappedW;
        drawCylindricalBand(wrappedX, drumCenterY, wrappedW, treadR, '#1b1e23', '#313740', '#0e1013');

        // Circumferential tread ribs
        ctx.strokeStyle = 'rgba(92, 100, 110, 0.35)';
        ctx.lineWidth = 1.6;
        for (let r = -2; r <= 2; r++) {
          const ry = drumCenterY + r * (treadR * 0.32);
          ctx.beginPath();
          ctx.moveTo(wrappedX + 4, ry);
          ctx.lineTo(wrappedX + wrappedW - 4, ry);
          ctx.stroke();
        }

        // The ONE lime factory marking stripe once tread wraps past center
        if (wrapFrac > 0.48) {
          ctx.fillStyle = '#9be82c';
          ctx.fillRect(drumCenterX - 4, drumCenterY - treadR + 2, 8, treadR * 2 - 4);
        }
      }

      // Arriving tread band ribbon feeding in from upper-right conveyor (clearly visible at Stop 1!)
      if (wrapFrac < 0.96) {
        const contactX = treadLeft + treadFullW * (1 - wrapFrac * 0.75);
        const conveyorEndX = width * 0.93;
        const conveyorY = drumCenterY - treadR - 72;

        // Conveyor bed
        ctx.fillStyle = '#5e6670';
        ctx.beginPath();
        ctx.moveTo(contactX + 70, conveyorY + 22);
        ctx.lineTo(conveyorEndX, conveyorY - 12);
        ctx.lineTo(conveyorEndX, conveyorY + 4);
        ctx.lineTo(contactX + 70, conveyorY + 38);
        ctx.closePath();
        ctx.fill();

        // Rubber tread band gliding down onto the drum
        ctx.fillStyle = '#1c2025';
        ctx.beginPath();
        ctx.moveTo(contactX, drumCenterY - treadR + 2);
        ctx.quadraticCurveTo(contactX + 42, conveyorY + 12, conveyorEndX - 10, conveyorY - 20);
        ctx.lineTo(conveyorEndX - 10, conveyorY - 4);
        ctx.quadraticCurveTo(contactX + 48, conveyorY + 28, contactX + 18, drumCenterY - treadR + 12);
        ctx.closePath();
        ctx.fill();

        // The ONE lime marking stripe riding flush on the arriving rubber tread band
        if (wrapFrac <= 0.48) {
          const t = clamp(0.38 - wrapFrac * 0.65, 0.08, 0.45);
          const p0x = contactX;
          const p0y = drumCenterY - treadR + 7;
          const p1x = contactX + 45;
          const p1y = conveyorY + 20;
          const p2x = conveyorEndX - 10;
          const p2y = conveyorY - 12;
          const omt = 1 - t;
          const mx = omt * omt * p0x + 2 * omt * t * p1x + t * t * p2x;
          const my = omt * omt * p0y + 2 * omt * t * p1y + t * t * p2y;
          const tx = 2 * omt * (p1x - p0x) + 2 * t * (p2x - p1x);
          const ty = 2 * omt * (p1y - p0y) + 2 * t * (p2y - p1y);
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(Math.atan2(ty, tx));
          ctx.fillStyle = '#9be82c';
          ctx.fillRect(-5, -8, 10, 16);
          ctx.restore();
        }
      }
    }

    ctx.restore();
  }

  // --- 4. Finished Green Tyre on the Factory Floor beside the Collapsed Drum ---
  const floorTyreCenterX = width * 0.815;
  const floorTyreR = Math.min(132, height * 0.188);
  const floorTyreW = 148;
  drawGreenTyreOnFloor(floorTyreCenterX, floorY, floorTyreW, floorTyreR, release);

  ctx.restore();
}

const state = { progress: 0 };

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => draw(state.progress),
});

window.addEventListener('resize', resize);
resize();
