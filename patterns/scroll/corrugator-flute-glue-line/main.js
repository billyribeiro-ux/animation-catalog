/**
 * Corrugator Flute & Glue Line.
 *
 * Full-width side elevation driven by a single scrubbed ScrollTrigger timeline:
 *  - 0.00 : Three kraft paper rolls on the left with the medium still flat before the fluted rolls.
 *  - 0.50 : Medium passes between meshing navy fluted rolls into a crisp wave with amber glue dots
 *           applied along its crests.
 *  - 1.00 : Top and bottom flat liners sandwich the glued wave into single-wall corrugated board,
 *           sliced by the rotary cutoff into finished sheets at the right end of the line.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.45; // seconds the corrugator line lags behind scroll
const FLUTE_PITCH_PX = 24; // horizontal wavelength of one flute in virtual pixels
const FLUTE_AMP_PX = 14; // half-height amplitude of the fluted medium wave
const SHEET_COUNT = 4; // finished corrugated board sheets cut at the end of the line
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const flutesEl = document.querySelector('[data-flutes]');
const stageEl = document.querySelector('[data-stage]');
const statusEl = document.querySelector('[data-status]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const VW = 1280;
const VH = 720;

// Machine geometry spanning the full frame width (x = 30 .. 1250)
const LINE_Y = 428;
const BED_Y = 626;
const FLUTE_NIP_X = 432;
const GLUE_ROLL_X = 602;
const COMBINE_X = 768;
const KNIFE_X = 1018;

// Scale: 1 metre of board corresponds to 2832 virtual pixels (standard C-flute ≈ 118 flutes/m)
const PX_PER_METRE = 2832;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

let width = 1280;
let height = 720;
let dpr = 1;
const state = { p: 0 };

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(state.p);
}

function drawGridAndBed() {
  // Subtle drafting mill background
  ctx.fillStyle = '#f3ede2';
  ctx.fillRect(0, 0, VW, VH);

  ctx.strokeStyle = 'rgba(24, 38, 62, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 40; x < VW; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 168);
    ctx.lineTo(x, BED_Y);
    ctx.stroke();
  }
  for (let y = 180; y < BED_Y; y += 48) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(VW - 28, y);
    ctx.stroke();
  }

  // Heavy navy machine bedplate running full width of the frame
  ctx.fillStyle = '#182740';
  ctx.fillRect(28, BED_Y, VW - 56, 22);
  ctx.fillStyle = '#334b72';
  ctx.fillRect(28, BED_Y, VW - 56, 4);

  // Station labels cleanly below the bedplate
  const labels = [
    [152, '01 · PAPER REELS'],
    [432, '02 · FLUTED ROLLS'],
    [602, '03 · AMBER GLUE'],
    [884, '04 · DOUBLE-BACKER'],
    [1130, '05 · CUT SHEETS'],
  ];
  ctx.fillStyle = '#4e5d73';
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  labels.forEach(([lx, text]) => ctx.fillText(text, lx, BED_Y + 42));
}

function drawKraftReel(cx, cy, r, rot, label, labelPos = 'top') {
  ctx.save();
  // Navy unwind A-stand leg down to bedplate
  ctx.strokeStyle = '#1f3252';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 24, BED_Y);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + 24, BED_Y);
  ctx.stroke();

  // Kraft paper reel body
  ctx.translate(cx, cy);
  ctx.fillStyle = '#c89a66';
  ctx.strokeStyle = '#7c532c';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Concentric paper wrap rings
  ctx.strokeStyle = 'rgba(116, 74, 34, 0.34)';
  ctx.lineWidth = 1.2;
  for (let rr = r - 10; rr > 22; rr -= 11) {
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Rotating core & tension spokes so reel unwind reads clearly
  ctx.rotate(rot);
  ctx.fillStyle = '#182740';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e7d8c1';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
    ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.stroke();
  }

  // Small brass chuck pin
  ctx.fillStyle = '#e59a24';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Reel tag placed cleanly clear of all A-stand legs
  ctx.fillStyle = '#5d4731';
  ctx.font = '600 10px "Inter Var", sans-serif';
  if (labelPos === 'right') {
    ctx.textAlign = 'left';
    ctx.fillText(label, cx + r + 14, cy - 16);
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy - r - 9);
  }
}

function drawFlutedRoll(cx, cy, r, teeth, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  // Toothed navy corrugating cylinder
  ctx.fillStyle = '#1c2f4d';
  ctx.strokeStyle = '#0e192b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  const steps = teeth * 2;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = i % 2 === 0 ? r + 6 : r - 5;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner metallic hub
  ctx.fillStyle = '#334d75';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#9db3d4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.35, 0);
  ctx.lineTo(r * 0.35, 0);
  ctx.moveTo(0, -r * 0.35);
  ctx.lineTo(0, r * 0.35);
  ctx.stroke();

  ctx.fillStyle = '#f3ede2';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSmoothRoll(cx, cy, r, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#22385c';
  ctx.strokeStyle = '#101c30';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.rotate(rot);
  ctx.strokeStyle = '#89a3c9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, 0);
  ctx.lineTo(r * 0.55, 0);
  ctx.stroke();

  ctx.fillStyle = '#d7e2f2';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGlueStation(rot, activeT) {
  ctx.save();
  // Machine stanchion to bedplate
  ctx.fillStyle = '#1c2f4d';
  ctx.fillRect(GLUE_ROLL_X - 42, LINE_Y + 58, 84, BED_Y - (LINE_Y + 58));

  // Amber glue bath tray
  ctx.fillStyle = '#182740';
  ctx.beginPath();
  ctx.roundRect(GLUE_ROLL_X - 58, LINE_Y + 34, 116, 46, [2, 2, 8, 8]);
  ctx.fill();

  // Luminous amber starch adhesive liquid
  const glueGrad = ctx.createLinearGradient(0, LINE_Y + 40, 0, LINE_Y + 74);
  glueGrad.addColorStop(0, '#f8be3a');
  glueGrad.addColorStop(1, '#cf7406');
  ctx.fillStyle = glueGrad;
  ctx.beginPath();
  ctx.roundRect(GLUE_ROLL_X - 50, LINE_Y + 42, 100, 32, [2, 2, 6, 6]);
  ctx.fill();

  // Navy glue applicator roller dipped into the amber bath, kissing the lower flute crests
  drawSmoothRoll(GLUE_ROLL_X, LINE_Y + 34, 22, rot);

  // Amber film sheen on top of applicator roller when active
  if (activeT > 0.05) {
    ctx.strokeStyle = `rgba(247, 181, 40, ${0.95 * activeT})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(GLUE_ROLL_X, LINE_Y + 34, 22, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
  }

  // Upper metering doctor roll
  drawSmoothRoll(GLUE_ROLL_X, LINE_Y - 38, 16, -rot);
  ctx.restore();
}

function drawDoubleBackerAndCutoff(p, rot) {
  ctx.save();
  // Upper & lower navy heating/combining platens (double-backer)
  ctx.fillStyle = '#1c2f4d';
  ctx.strokeStyle = '#0e192b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(COMBINE_X, LINE_Y - 56, 206, 30, 5);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(COMBINE_X, LINE_Y + 26, 206, 30, 5);
  ctx.fill();
  ctx.stroke();

  // Stanchions to bedplate
  ctx.fillStyle = '#182740';
  ctx.fillRect(COMBINE_X + 14, LINE_Y + 56, 18, BED_Y - (LINE_Y + 56));
  ctx.fillRect(COMBINE_X + 174, LINE_Y + 56, 18, BED_Y - (LINE_Y + 56));

  // Combining guide rollers
  drawSmoothRoll(COMBINE_X, LINE_Y - 41, 16, rot);
  drawSmoothRoll(COMBINE_X + 206, LINE_Y - 41, 16, rot);
  drawSmoothRoll(COMBINE_X, LINE_Y + 41, 16, -rot);
  drawSmoothRoll(COMBINE_X + 206, LINE_Y + 41, 16, -rot);

  // Rotary cutoff knife drums at KNIFE_X
  ctx.fillStyle = '#182740';
  ctx.fillRect(KNIFE_X - 10, LINE_Y + 48, 20, BED_Y - (LINE_Y + 48));

  const knifeRot = p * Math.PI * 8;
  drawSmoothRoll(KNIFE_X, LINE_Y - 36, 20, knifeRot);
  drawSmoothRoll(KNIFE_X, LINE_Y + 36, 20, -knifeRot);

  // Brass rotary cutoff blade tip
  ctx.save();
  ctx.translate(KNIFE_X, LINE_Y - 36);
  ctx.rotate(knifeRot);
  ctx.fillStyle = '#f2a829';
  ctx.fillRect(-3, 14, 6, 12);
  ctx.restore();

  // Delivery conveyor table at right end of line
  ctx.fillStyle = '#24385a';
  ctx.fillRect(KNIFE_X + 32, LINE_Y + 28, 198, 12);
  ctx.fillRect(KNIFE_X + 46, LINE_Y + 40, 12, BED_Y - (LINE_Y + 40));
  ctx.fillRect(KNIFE_X + 202, LINE_Y + 40, 12, BED_Y - (LINE_Y + 40));
  ctx.restore();
}

function drawPaperWebsAndSheets(p) {
  // Choreography:
  // p = 0.00 : Flat medium web extends from Reel 2 to the entrance of the fluted rolls (x = 400).
  //            Top & bottom liners wait threaded at their first guide rolls.
  // p = 0.50 : Medium has passed through the fluted rolls into a crisp wave up to COMBINE_X (768),
  //            with bright amber glue dots on every crest past GLUE_ROLL_X! Liners advance to COMBINE_X.
  // p = 1.00 : Full sandwiched corrugated board runs through the double-backer to KNIFE_X, and
  //            SHEET_COUNT crisp cut sheets sit stacked/spaced on the delivery table!

  const waveFrontX = lerp(388, KNIFE_X, smooth(0.05, 0.78, p));
  const linerProgress = smooth(0.18, 0.80, p);
  const linerEndX = lerp(295, KNIFE_X, linerProgress);
  const glueActive = smooth(0.32, 0.55, p);
  const sheetsT = smooth(0.74, 1.0, p);
  const phase = p * 18;

  // 1. Flat medium leaving middle reel (134, 428) up to fluted roll nip (432, 428)
  ctx.save();
  ctx.strokeStyle = '#b4824f';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(192, LINE_Y);
  ctx.lineTo(Math.min(waveFrontX, FLUTE_NIP_X), LINE_Y);
  ctx.stroke();

  // 2. Fluted medium wave emerging from fluted rolls (x = FLUTE_NIP_X .. waveFrontX)
  let flutesPerMetre = 0;
  if (waveFrontX > FLUTE_NIP_X + 6) {
    flutesPerMetre = Math.round(PX_PER_METRE / FLUTE_PITCH_PX);

    ctx.strokeStyle = '#a87440';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    const startX = FLUTE_NIP_X;
    const endX = waveFrontX;
    for (let x = startX; x <= endX; x += 2) {
      const env = clamp01((x - startX) / 18);
      const y = LINE_Y + Math.sin(((x - startX) / FLUTE_PITCH_PX) * Math.PI * 2 - phase) * FLUTE_AMP_PX * env;
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 3. Bright amber glue dots along the fluted crests (bottom crests from GLUE_ROLL_X onward,
    //    and top crests inside the combining section!)
    if (waveFrontX > GLUE_ROLL_X - 8) {
      const kMin = Math.ceil((GLUE_ROLL_X - startX) / FLUTE_PITCH_PX - 1);
      const kMax = Math.floor((endX - startX) / FLUTE_PITCH_PX + 1);
      for (let k = kMin; k <= kMax; k++) {
        // Bottom crest where sin(...) = +1
        const bx = startX + (k + 0.25 + phase / (Math.PI * 2)) * FLUTE_PITCH_PX;
        if (bx >= GLUE_ROLL_X - 4 && bx <= endX - 2) {
          ctx.fillStyle = '#e8920c';
          ctx.beginPath();
          ctx.arc(bx, LINE_Y + FLUTE_AMP_PX + 1, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffe394';
          ctx.beginPath();
          ctx.arc(bx - 1, LINE_Y + FLUTE_AMP_PX, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        // Top crest glue dot once approaching combining nip
        const tx = startX + (k + 0.75 + phase / (Math.PI * 2)) * FLUTE_PITCH_PX;
        if (tx >= GLUE_ROLL_X + 18 && tx <= endX - 2) {
          ctx.fillStyle = '#e8920c';
          ctx.beginPath();
          ctx.arc(tx, LINE_Y - FLUTE_AMP_PX - 1, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffe394';
          ctx.beginPath();
          ctx.arc(tx - 1, LINE_Y - FLUTE_AMP_PX - 2, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // 4. Top flat kraft liner: tangent off Top Reel (176, 210) over guide roller (298, 232) to COMBINE_X
  ctx.strokeStyle = '#c99964';
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(192, 213);
  ctx.lineTo(298, 220);
  if (linerEndX <= COMBINE_X) {
    const t = clamp01((linerEndX - 295) / (COMBINE_X - 295));
    ctx.lineTo(lerp(298, COMBINE_X - 18, t), lerp(220, 268, t));
  } else {
    ctx.lineTo(COMBINE_X - 28, 268);
    ctx.lineTo(COMBINE_X, LINE_Y - FLUTE_AMP_PX - 3);
    ctx.lineTo(linerEndX, LINE_Y - FLUTE_AMP_PX - 3);
  }
  ctx.stroke();

  // 5. Bottom flat kraft liner: tangent off Bottom Reel (176, 612) under guide roller (298, 572) to COMBINE_X
  ctx.strokeStyle = '#be8d58';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(194, 608);
  ctx.lineTo(298, 572);
  if (linerEndX <= COMBINE_X) {
    const t = clamp01((linerEndX - 295) / (COMBINE_X - 295));
    ctx.lineTo(lerp(298, COMBINE_X - 18, t), lerp(572, 534, t));
  } else {
    ctx.lineTo(COMBINE_X - 28, 534);
    ctx.lineTo(COMBINE_X, LINE_Y + FLUTE_AMP_PX + 3);
    ctx.lineTo(linerEndX, LINE_Y + FLUTE_AMP_PX + 3);
  }
  ctx.stroke();

  // 6. Finished corrugated board cut into discrete stacked sheets at the right end of the line
  if (sheetsT > 0.02) {
    const sheetW = 166;
    const sheetH = FLUTE_AMP_PX * 2 + 8;
    const baseX = KNIFE_X + 48;
    const baseY = LINE_Y + 24;

    for (let s = 0; s < SHEET_COUNT; s++) {
      const appear = smooth(s * 0.18, s * 0.18 + 0.38, sheetsT);
      if (appear <= 0.01) continue;

      const sx = lerp(KNIFE_X + 12, baseX + (s % 2) * 8, appear);
      const sy = baseY - (s + 1) * (sheetH + 6) + 6;

      ctx.save();
      ctx.globalAlpha = appear;

      // Sheet interior warm kraft backing
      ctx.fillStyle = '#e7d5bc';
      ctx.fillRect(sx, sy, sheetW, sheetH);

      // Top & bottom flat kraft liners of the cut sheet
      ctx.fillStyle = '#c89762';
      ctx.fillRect(sx, sy, sheetW, 4.5);
      ctx.fillRect(sx, sy + sheetH - 4.5, sheetW, 4.5);

      // Fluted wave visible in the cut cross-section of each sheet
      ctx.strokeStyle = '#9c6a38';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const midY = sy + sheetH * 0.5;
      for (let x = 3; x <= sheetW - 3; x += 2) {
        const wy = midY + Math.sin((x / FLUTE_PITCH_PX) * Math.PI * 2) * (FLUTE_AMP_PX - 3.5);
        if (x === 3) ctx.moveTo(sx + x, wy);
        else ctx.lineTo(sx + x, wy);
      }
      ctx.stroke();

      // Tiny amber glue dots binding the crests to the liners inside each cut sheet
      ctx.fillStyle = '#e8920c';
      for (let x = FLUTE_PITCH_PX * 0.25; x < sheetW - 4; x += FLUTE_PITCH_PX) {
        ctx.beginPath();
        ctx.arc(sx + x, midY + (FLUTE_AMP_PX - 3.5), 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let x = FLUTE_PITCH_PX * 0.75; x < sheetW - 4; x += FLUTE_PITCH_PX) {
        ctx.beginPath();
        ctx.arc(sx + x, midY - (FLUTE_AMP_PX - 3.5), 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp cut edges
      ctx.strokeStyle = '#6f4824';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx, sy, sheetW, sheetH);
      ctx.restore();
    }

    // Callout above the cut stack
    if (sheetsT > 0.5) {
      ctx.save();
      ctx.globalAlpha = smooth(0.5, 0.9, sheetsT);
      ctx.fillStyle = '#182740';
      ctx.font = '600 11px "Inter Var", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${SHEET_COUNT} FINISHED SHEETS CUT`, baseX + sheetW * 0.5, baseY - SHEET_COUNT * (sheetH + 6) - 10);
      ctx.restore();
    }
  }

  ctx.restore();
  return { flutesPerMetre, glueActive, sheetsT };
}

function updateReadouts(p, flutesPerMetre) {
  flutesEl.textContent = `${flutesPerMetre} / m`;

  if (p < 0.22) {
    stageEl.textContent = 'UNWIND';
    statusEl.textContent = 'Three kraft paper reels stand threaded at the unwind stands with the medium web still flat.';
  } else if (p < 0.72) {
    stageEl.textContent = 'FLUTE + GLUE';
    statusEl.textContent = 'Meshing navy rolls crimp the medium into a wave while the applicator dots amber glue along its ridges.';
  } else {
    stageEl.textContent = 'SHEETS CUT';
    statusEl.textContent = 'Top and bottom liners sandwich the glued wave into single-wall board, sliced into finished sheets at the cutoff.';
  }
}

function draw(p) {
  const clamped = clamp01(p);
  const rot = clamped * Math.PI * 7;

  ctx.save();
  ctx.scale(dpr, dpr);

  ctx.fillStyle = '#f3ede2';
  ctx.fillRect(0, 0, width, height);

  const scale = Math.min(width / VW, height / VH);
  const ox = (width - VW * scale) * 0.5;
  const oy = (height - VH * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawGridAndBed();

  // Three kraft paper reels on the left
  drawKraftReel(176, 266, 56, rot * 0.75, 'TOP LINER', 'top');
  drawKraftReel(132, LINE_Y, 60, rot, 'MEDIUM', 'top');
  drawKraftReel(176, 560, 52, rot * 0.75, 'BOTTOM LINER', 'right');

  // Guide rollers for top and bottom liners
  drawSmoothRoll(298, 232, 12, rot);
  drawSmoothRoll(298, 560, 12, -rot);

  // Fluted rolls stanchion
  ctx.fillStyle = '#182740';
  ctx.fillRect(FLUTE_NIP_X - 18, LINE_Y + 62, 36, BED_Y - (LINE_Y + 62));

  // Paper webs, fluted wave, amber glue dots & finished sheets
  const { flutesPerMetre, glueActive } = drawPaperWebsAndSheets(clamped);

  // Meshing navy fluted corrugating rolls (drawn over the nip so teeth visibly mesh)
  drawFlutedRoll(FLUTE_NIP_X, LINE_Y - 56, 48, 16, rot);
  drawFlutedRoll(FLUTE_NIP_X, LINE_Y + 56, 48, 16, -rot + Math.PI / 16);

  // Glue station, double-backer combining platens, and rotary cutoff
  drawGlueStation(rot, glueActive);
  drawDoubleBackerAndCutoff(clamped, rot);

  ctx.restore();
  updateReadouts(clamped, flutesPerMetre);
}

resize();

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
  onUpdate() {
    draw(state.p);
  },
});
tl.to(state, { p: 1 }, 0);

window.addEventListener('resize', resize);
