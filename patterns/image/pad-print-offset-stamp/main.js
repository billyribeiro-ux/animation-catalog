/**
 * Pad Print Offset Stamp.
 *
 * Interactive workshop pad-printing press. At rest the sky-blue silicone pad is pressed
 * down on the inked steel cliché plate. Clicking the trigger lifts the pad carrying the
 * emblem face-down on its curved belly, swings it across the gantry rail, presses softly
 * onto the curved cream mug to wrap the image true around the cylinder, and lifts clear.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_DURATION = 0.36; // seconds to lift off the inked cliché plate
const SWING_DURATION = 0.72; // seconds to carry the image across the gantry
const STRIKE_DURATION = 0.22; // seconds to press and wrap onto the curved mug
const RELEASE_DURATION = 0.2; // seconds to retract clear after printing
const PAD_SQUASH = 0.28; // silicone compression ratio when pressing down
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const btn = document.querySelector('[data-stamp]');
const statusEl = document.querySelector('[data-status]');
const stepEls = [...document.querySelectorAll('[data-step]')];

// Offscreen crisp emblem logo artwork (rendered once, then mapped onto plate, pad belly & mug)
const LOGO_SIZE = 240;
const logoCanvas = document.createElement('canvas');
logoCanvas.width = LOGO_SIZE;
logoCanvas.height = LOGO_SIZE;
const lctx = logoCanvas.getContext('2d');

function buildEmblemArtwork() {
  const c = LOGO_SIZE * 0.5;
  lctx.clearRect(0, 0, LOGO_SIZE, LOGO_SIZE);

  // Outer cobalt crest ring
  lctx.beginPath();
  lctx.arc(c, c, 98, 0, Math.PI * 2);
  lctx.fillStyle = '#1d4473';
  lctx.fill();

  // Cream inner ring
  lctx.beginPath();
  lctx.arc(c, c, 84, 0, Math.PI * 2);
  lctx.strokeStyle = '#f6f0e2';
  lctx.lineWidth = 4;
  lctx.stroke();

  // Terracotta geometric sun & mountain arch (rich high-contrast photo-badge mark)
  lctx.save();
  lctx.beginPath();
  lctx.arc(c, c, 76, 0, Math.PI * 2);
  lctx.clip();

  // Sky gradient inside badge
  const sky = lctx.createLinearGradient(0, c - 76, 0, c + 76);
  sky.addColorStop(0, '#2a5f96');
  sky.addColorStop(0.55, '#5995c4');
  sky.addColorStop(0.56, '#d15636');
  sky.addColorStop(1, '#9c341a');
  lctx.fillStyle = sky;
  lctx.fillRect(0, 0, LOGO_SIZE, LOGO_SIZE);

  // Bright cream sun disc
  lctx.beginPath();
  lctx.arc(c, c - 14, 30, 0, Math.PI * 2);
  lctx.fillStyle = '#f8e7c4';
  lctx.fill();

  // Stylized coastal horizon & kiln arch waves
  lctx.beginPath();
  lctx.moveTo(0, c + 12);
  lctx.lineTo(c - 26, c - 8);
  lctx.lineTo(c + 8, c + 24);
  lctx.lineTo(c + 44, c - 16);
  lctx.lineTo(LOGO_SIZE, c + 16);
  lctx.lineTo(LOGO_SIZE, LOGO_SIZE);
  lctx.lineTo(0, LOGO_SIZE);
  lctx.closePath();
  lctx.fillStyle = '#1b2b40';
  lctx.fill();

  // Three horizontal cream wave stripes
  lctx.fillStyle = '#f6f0e2';
  lctx.fillRect(c - 64, c + 26, 128, 7);
  lctx.fillRect(c - 48, c + 40, 96, 6);
  lctx.fillRect(c - 30, c + 53, 60, 5);
  lctx.restore();

  // Crisp typographic stamp header inside top ring
  lctx.fillStyle = '#f6f0e2';
  lctx.font = '700 17px "Inter Var", sans-serif';
  lctx.textAlign = 'center';
  lctx.textBaseline = 'middle';
  lctx.fillText('KILN · 04', c, c - 52);
}

// Machine kinematics state (0 = pad pressed down on inked plate)
const machine = {
  x: 0, // 0 = over cliché plate (left), 1 = over curved mug (right)
  y: 1, // 0 = lifted travel height, 1 = pressed down onto surface
  squash: 1, // 0 = full teardrop dome, 1 = compressed against plate or mug
  padInk: 0, // 0 = clean silicone, 1 = full logo carried face-down on belly
  plateInk: 1, // 1 = freshly inked plate, 0.25 = depleted after pickup
  mugInk: 0, // 0 = blank cream mug, 1 = logo wrapped true onto curve
  swingTilt: 0, // subtle silicone inertia tilt while swinging across
  stageIndex: 0, // 0 = pickup, 1 = swing, 2 = printed
};

let width = 880;
let height = 590;
let dpr = 1;
let cycleTl = null;

function setStageUI(idx) {
  machine.stageIndex = idx;
  stepEls.forEach((el, i) => el.classList.toggle('active', i === idx));
  if (idx === 0) statusEl.textContent = '01 · Pad on Cliché';
  else if (idx === 1) statusEl.textContent = '02 · Mid-Swing Transfer';
  else statusEl.textContent = '03 · Mug Printed';
}

function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(320, Math.round(rect.width));
  height = Math.max(240, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw();
}

/**
 * Draw the logo wrapped onto the curved cream mug cylinder using vertical slices
 * with cosine foreshortening and subtle downward cylindrical smile curve.
 */
function drawWrappedMugLogo(cx, cy, radiusX, logoW, logoH, alpha) {
  if (alpha <= 0.01) return;
  const slices = 28;
  const maxTheta = 0.72; // angular span across front face of mug

  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < slices; i++) {
    const u0 = i / slices;
    const u1 = (i + 1) / slices;
    const th0 = (u0 - 0.5) * 2 * maxTheta;
    const th1 = (u1 - 0.5) * 2 * maxTheta;
    const thMid = (th0 + th1) * 0.5;

    const x0 = cx + Math.sin(th0) * radiusX;
    const x1 = cx + Math.sin(th1) * radiusX;
    const sliceW = Math.max(1.2, x1 - x0 + 0.6);

    // Slight downward curvature as the cylinder wraps toward the sides
    const curveDrop = (1 - Math.cos(thMid)) * 16;
    const scaleY = 0.94 + Math.cos(thMid) * 0.06;
    const sh = logoH * scaleY;

    ctx.drawImage(
      logoCanvas,
      u0 * LOGO_SIZE,
      0,
      (u1 - u0) * LOGO_SIZE,
      LOGO_SIZE,
      x0,
      cy - sh * 0.5 + curveDrop,
      sliceW,
      sh
    );

    // Subtle cylindrical shading over the edges of the ink
    const edgeShade = Math.max(0, 1 - Math.cos(thMid)) * 0.36;
    if (edgeShade > 0.01) {
      ctx.fillStyle = `rgba(38, 32, 24, ${edgeShade * alpha})`;
      ctx.fillRect(x0, cy - sh * 0.5 + curveDrop, sliceW, sh);
    }
  }
  ctx.restore();
}

/**
 * Draw the silicone pad (sky blue) and, when inked, the logo carried face-down on its belly.
 */
function drawSiliconePad(px, topY, padW, padH, squashAmt, inkAmt, tilt) {
  const s = squashAmt * PAD_SQUASH;
  const curW = padW * (1 + s * 0.42);
  const curH = padH * (1 - s * 0.34);

  ctx.save();
  ctx.translate(px, topY);
  ctx.rotate(tilt);

  // Aluminum mounting backing plate
  ctx.fillStyle = '#798494';
  ctx.fillRect(-padW * 0.56, -14, padW * 1.12, 16);
  ctx.fillStyle = '#aeb7c4';
  ctx.fillRect(-padW * 0.56, -14, padW * 1.12, 4);

  // Sculpted teardrop / domed silicone pad profile
  const buildPadPath = () => {
    ctx.beginPath();
    ctx.moveTo(-padW * 0.5, 2);
    ctx.bezierCurveTo(
      -curW * 0.58, curH * 0.42,
      -curW * 0.48, curH * (0.94 + s * 0.08),
      0, curH
    );
    ctx.bezierCurveTo(
      curW * 0.48, curH * (0.94 + s * 0.08),
      curW * 0.58, curH * 0.42,
      padW * 0.5, 2
    );
    ctx.closePath();
  };

  // Sky-blue silicone radial/linear shading
  const grad = ctx.createLinearGradient(-curW * 0.5, 0, curW * 0.5, curH);
  grad.addColorStop(0, '#72c2f7');
  grad.addColorStop(0.32, '#44a3e6');
  grad.addColorStop(0.75, '#2b82c4');
  grad.addColorStop(1, '#1f649c');

  buildPadPath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Soft glossy highlight on left shoulder of silicone
  ctx.save();
  buildPadPath();
  ctx.clip();

  ctx.beginPath();
  ctx.ellipse(-curW * 0.22, curH * 0.34, curW * 0.14, curH * 0.26, -0.25, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(220, 244, 255, 0.38)';
  ctx.fill();

  // Face-down logo carried on the rounded belly of the silicone pad!
  if (inkAmt > 0.02) {
    ctx.save();
    ctx.globalAlpha = inkAmt;
    // Perspective-foreshortened & slightly curved onto the lower belly
    const bellyY = curH * 0.72;
    const bellyW = curW * 0.68;
    const bellyH = curH * 0.38;
    ctx.translate(0, bellyY);
    // Flip vertically so it reads face-down / mirrored on the pad underside
    ctx.scale(1, -0.62);
    ctx.drawImage(logoCanvas, -bellyW * 0.5, -bellyH * 0.78, bellyW, bellyH * 1.56);
    ctx.restore();

    // Rim sheen across the inked belly so it looks adhered to the curved silicone
    const sheen = ctx.createLinearGradient(-curW * 0.4, curH * 0.65, curW * 0.4, curH * 0.95);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
    sheen.addColorStop(1, 'rgba(15, 42, 70, 0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-curW * 0.6, curH * 0.52, curW * 1.2, curH * 0.52);
  }

  ctx.restore();

  buildPadPath();
  ctx.strokeStyle = 'rgba(18, 62, 102, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

function draw() {
  ctx.save();
  ctx.scale(dpr, dpr);

  // Machine-grey workshop backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#d8dde5');
  bg.addColorStop(0.76, '#c7ced8');
  bg.addColorStop(0.765, '#adb6c3');
  bg.addColorStop(1, '#98a2b1');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle machine-shop grid lines on backplate
  ctx.strokeStyle = 'rgba(42, 52, 68, 0.06)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < width; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height * 0.76);
    ctx.stroke();
  }

  const plateX = width * 0.25;
  const mugX = width * 0.74;
  const bedY = height * 0.84;
  const railY = height * 0.1;

  // --- Top Gantry Rail (Brushed steel linear actuator) ---
  ctx.fillStyle = '#535d6c';
  ctx.fillRect(42, railY - 14, width - 84, 28);
  ctx.fillStyle = '#8b95a5';
  ctx.fillRect(42, railY - 8, width - 84, 10);
  ctx.fillStyle = '#c5cdd8';
  ctx.fillRect(42, railY - 6, width - 84, 3);

  // End-stop gantry stanchions
  ctx.fillStyle = '#47505e';
  ctx.fillRect(36, railY - 22, 18, bedY - railY + 26);
  ctx.fillRect(width - 54, railY - 22, 18, bedY - railY + 26);
  ctx.fillStyle = '#687385';
  ctx.fillRect(40, railY - 22, 5, bedY - railY + 26);
  ctx.fillRect(width - 50, railY - 22, 5, bedY - railY + 26);

  // Millimeter ruler ticks along the gantry
  ctx.strokeStyle = 'rgba(240, 245, 250, 0.45)';
  ctx.lineWidth = 1;
  for (let tx = plateX; tx <= mugX; tx += (mugX - plateX) / 16) {
    ctx.beginPath();
    ctx.moveTo(tx, railY + 6);
    ctx.lineTo(tx, railY + 13);
    ctx.stroke();
  }

  // --- Cast-iron Machine Bed ---
  ctx.fillStyle = '#464f5d';
  ctx.fillRect(32, bedY, width - 64, 32);
  ctx.fillStyle = '#626d7e';
  ctx.fillRect(32, bedY, width - 64, 5);

  // --- Left Station: Inked Steel Cliché Plate ---
  const plateW = 210;
  const plateH = 30;
  const plateTop = bedY - plateH;

  // Platen base
  ctx.fillStyle = '#5e6878';
  ctx.fillRect(plateX - plateW * 0.56, plateTop + 8, plateW * 1.12, plateH - 8);
  // Perspective top face of steel cliché plate
  ctx.beginPath();
  ctx.moveTo(plateX - plateW * 0.5, plateTop + 8);
  ctx.lineTo(plateX - plateW * 0.44, plateTop - 24);
  ctx.lineTo(plateX + plateW * 0.44, plateTop - 24);
  ctx.lineTo(plateX + plateW * 0.5, plateTop + 8);
  ctx.closePath();
  const steelGrad = ctx.createLinearGradient(plateX - plateW * 0.5, plateTop - 24, plateX + plateW * 0.5, plateTop + 8);
  steelGrad.addColorStop(0, '#b9c2ce');
  steelGrad.addColorStop(0.5, '#d5dce5');
  steelGrad.addColorStop(1, '#9ea8b6');
  ctx.fillStyle = steelGrad;
  ctx.fill();
  ctx.strokeStyle = '#535d6c';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Etched logo artwork sitting in the steel cliché plate (foreshortened perspective)
  ctx.save();
  ctx.translate(plateX, plateTop - 8);
  ctx.scale(1, 0.24);
  ctx.globalAlpha = 0.25 + 0.75 * machine.plateInk;
  ctx.drawImage(logoCanvas, -56, -56, 112, 112);
  ctx.restore();

  // Station label on bed
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.fillStyle = '#d8dee8';
  ctx.textAlign = 'center';
  ctx.fillText('STA. 01 · INKED CLICHÉ PLATE', plateX, bedY + 20);

  // --- Right Station: Curved Cream Ceramic Mug in Fixture ---
  const mugW = 192;
  const mugH = 186;
  const mugRadiusX = mugW * 0.5;
  const mugBottomY = bedY - 22;
  const mugTopY = mugBottomY - mugH;

  // Machined cradle jig under mug
  ctx.fillStyle = '#363e4a';
  ctx.fillRect(mugX - mugRadiusX - 18, bedY - 24, mugW + 36, 24);
  ctx.fillStyle = '#556070';
  ctx.fillRect(mugX - mugRadiusX - 14, bedY - 24, mugW + 28, 5);

  // Ceramic D-handle on right side of mug
  ctx.save();
  ctx.beginPath();
  ctx.arc(mugX + mugRadiusX - 2, mugTopY + mugH * 0.5, 48, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.strokeStyle = '#e7dec9';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#f8f3e8';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.restore();

  // Curved cream mug cylinder body
  const mugGrad = ctx.createLinearGradient(mugX - mugRadiusX, 0, mugX + mugRadiusX, 0);
  mugGrad.addColorStop(0, '#cfc4ae');
  mugGrad.addColorStop(0.18, '#eee6d6');
  mugGrad.addColorStop(0.42, '#faf6ec');
  mugGrad.addColorStop(0.74, '#ede4d2');
  mugGrad.addColorStop(1, '#c3b79f');

  ctx.beginPath();
  ctx.moveTo(mugX - mugRadiusX, mugTopY + 14);
  ctx.lineTo(mugX - mugRadiusX, mugBottomY - 12);
  ctx.quadraticCurveTo(mugX, mugBottomY + 14, mugX + mugRadiusX, mugBottomY - 12);
  ctx.lineTo(mugX + mugRadiusX, mugTopY + 14);
  ctx.closePath();
  ctx.fillStyle = mugGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(78, 68, 54, 0.25)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Mug top rim ellipse & glazed interior
  ctx.beginPath();
  ctx.ellipse(mugX, mugTopY + 14, mugRadiusX, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f8f3e8';
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 82, 66, 0.26)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(mugX, mugTopY + 14, mugRadiusX - 9, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d7ccb7';
  ctx.fill();

  // Printed emblem wrapped true around the mug curve
  drawWrappedMugLogo(mugX, mugTopY + mugH * 0.54, mugRadiusX * 0.96, 124, 124, machine.mugInk);

  // Vertical ceramic glaze specular highlight passing cleanly over the printed mug
  const glaze = ctx.createLinearGradient(mugX - mugRadiusX * 0.42, 0, mugX - mugRadiusX * 0.14, 0);
  glaze.addColorStop(0, 'rgba(255, 255, 255, 0)');
  glaze.addColorStop(0.5, 'rgba(255, 255, 255, 0.34)');
  glaze.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glaze;
  ctx.fillRect(mugX - mugRadiusX * 0.44, mugTopY + 26, mugRadiusX * 0.34, mugH - 36);

  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.fillStyle = '#d8dee8';
  ctx.textAlign = 'center';
  ctx.fillText('STA. 02 · CURVED MUG FIXTURE', mugX, bedY + 20);

  // --- Moving Carriage & Pneumatic Piston + Sky-Blue Silicone Pad ---
  const carriageX = plateX + (mugX - plateX) * machine.x;

  // Compute press bottom contact height depending on station (plate vs mug top-front curve)
  const padW = 140;
  const padH = 128;
  const travelTopY = railY + 46;
  const plateContactTopY = plateTop - padH * (1 - PAD_SQUASH * 0.34) - 2;
  const mugContactTopY = mugTopY + mugH * 0.52 - padH * (1 - PAD_SQUASH * 0.34) + 18;
  const pressTargetY = plateContactTopY + (mugContactTopY - plateContactTopY) * machine.x;
  const padTopY = travelTopY + (pressTargetY - travelTopY) * machine.y;

  // Pneumatic actuator rod connecting carriage to silicone pad backing plate
  ctx.fillStyle = '#7c8798';
  ctx.fillRect(carriageX - 10, railY + 16, 20, Math.max(20, padTopY - railY - 26));
  ctx.fillStyle = '#cfd7e2';
  ctx.fillRect(carriageX - 5, railY + 16, 6, Math.max(20, padTopY - railY - 26));

  // Linear carriage head on gantry rail
  ctx.fillStyle = '#2d3542';
  ctx.fillRect(carriageX - 44, railY - 26, 88, 52);
  ctx.fillStyle = '#4c5769';
  ctx.fillRect(carriageX - 38, railY - 20, 76, 12);
  // Indicator LED on carriage
  ctx.beginPath();
  ctx.arc(carriageX + 24, railY + 10, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = machine.stageIndex === 2 ? '#42c97b' : '#49a6e8';
  ctx.fill();

  // Draw the sky-blue silicone pad with its belly artwork
  drawSiliconePad(carriageX, padTopY, padW, padH, machine.squash, machine.padInk, machine.swingTilt);

  ctx.restore();
}

function resetToPlate() {
  if (cycleTl) cycleTl.kill();
  machine.x = 0;
  machine.y = 1;
  machine.squash = 1;
  machine.padInk = 0;
  machine.plateInk = 1;
  machine.mugInk = 0;
  machine.swingTilt = 0;
  setStageUI(0);
  draw();
}

function runStampCycle() {
  if (reduced) {
    machine.x = 1;
    machine.y = 0;
    machine.squash = 0;
    machine.padInk = 0;
    machine.plateInk = 0.28;
    machine.mugInk = 1;
    machine.swingTilt = 0;
    setStageUI(2);
    draw();
    return;
  }

  resetToPlate();

  cycleTl = gsap.timeline({ onUpdate: draw });

  // Phase 1: Lift off inked cliché plate carrying the whole emblem face-down on its belly (0.00 -> 0.34s)
  cycleTl
    .to(machine, {
      y: 0,
      squash: 0,
      padInk: 1,
      plateInk: 0.28,
      duration: LIFT_DURATION,
      ease: 'power2.out',
      onStart: () => setStageUI(0),
    }, 0)

    // Phase 2: Swing across the gantry rail with the image face-down on its belly (0.34 -> 0.96s)
    // Capture 1 (~0.75-0.85s) lands squarely mid-swing!
    .to(machine, {
      x: 1,
      duration: SWING_DURATION,
      ease: 'power1.inOut',
      onStart: () => setStageUI(1),
    }, LIFT_DURATION)
    .to(machine, {
      swingTilt: -0.09,
      duration: SWING_DURATION * 0.45,
      ease: 'power2.out',
    }, LIFT_DURATION)
    .to(machine, {
      swingTilt: 0,
      duration: SWING_DURATION * 0.55,
      ease: 'power2.inOut',
    }, LIFT_DURATION + SWING_DURATION * 0.45)

    // Phase 3: Soft strike onto the curved cream mug & wrap the image true (0.96 -> 1.20s)
    .to(machine, {
      y: 1,
      squash: 1,
      duration: STRIKE_DURATION,
      ease: 'power2.inOut',
    }, LIFT_DURATION + SWING_DURATION)
    .to(machine, {
      mugInk: 1,
      padInk: 0,
      duration: 0.12,
      ease: 'power1.out',
    }, LIFT_DURATION + SWING_DURATION + STRIKE_DURATION * 0.55)

    // Phase 4: Retract pad cleanly above the printed mug (1.20 -> 1.42s)
    // Capture 2 (~1.55-1.65s) shows the settled printed mug with clean pad lifted clear!
    .to(machine, {
      y: 0,
      squash: 0,
      duration: RELEASE_DURATION,
      ease: 'power2.out',
      onStart: () => setStageUI(2),
    }, LIFT_DURATION + SWING_DURATION + STRIKE_DURATION);
}

btn.addEventListener('click', runStampCycle);
window.addEventListener('resize', resize);

buildEmblemArtwork();
resize();
document.fonts.ready.then(() => {
  buildEmblemArtwork();
  draw();
});
