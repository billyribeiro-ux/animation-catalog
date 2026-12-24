/**
 * C-Stand Grip Rig.
 *
 * Dragging right across the studio stage telescopes the black C-stand riser, clamps the chrome
 * gobo head knuckle, and swings the 40" arm and 24×36 solid black flag overhead into the key
 * light, casting a true geometric shadow across the hero photograph on the set below.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_SPAN = 300; // horizontal drag distance in px to complete the full rig
const LERP_SPEED = 0.34; // smoothing factor while dragging (1 = instant)
const MIN_RISER_M = 1.12; // collapsed riser height readout in meters
const MAX_RISER_M = 2.44; // full overhead riser height readout in meters
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-rig]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const riserEl = document.querySelector('[data-riser]');
const knuckleEl = document.querySelector('[data-knuckle]');
const cutEl = document.querySelector('[data-cut]');
const fillEl = document.querySelector('[data-fill]');
const stepEls = [
  document.querySelector('[data-step="0"]'),
  document.querySelector('[data-step="1"]'),
  document.querySelector('[data-step="2"]'),
];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const heroImg = new Image();
let heroReady = false;
heroImg.src = '/assets/depth-color.jpg';
heroImg.onload = () => {
  heroReady = true;
  draw();
};

let width = 1180;
let height = 540;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

let targetProgress = 0;
let progress = 0;
let dragging = false;
let dragStartX = 0;
let dragStartProgress = 0;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function drawStudioBackdrop() {
  // Studio wall & cyc floor
  const wallGrad = ctx.createLinearGradient(0, 0, 0, height);
  wallGrad.addColorStop(0, '#16181e');
  wallGrad.addColorStop(0.76, '#12141a');
  wallGrad.addColorStop(1, '#090a0d');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle floor plane line
  const floorY = height * 0.86;
  ctx.fillStyle = '#0c0d11';
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(width, floorY);
  ctx.stroke();

  // Overhead studio lighting grid truss silhouette
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(width, 22);
  ctx.stroke();
}

function drawHeroSet(flagCut) {
  const photoW = Math.min(670, width * 0.56);
  const photoH = Math.min(350, height * 0.64);
  const photoX = width - photoW - Math.max(44, width * 0.05);
  const photoY = height * 0.88 - photoH - 14;

  // Studio stand frame behind hero photo
  ctx.save();
  ctx.fillStyle = '#090a0d';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 16;
  ctx.fillRect(photoX - 10, photoY - 10, photoW + 20, photoH + 20);
  ctx.restore();

  // Clip to hero photograph
  ctx.save();
  ctx.beginPath();
  ctx.rect(photoX, photoY, photoW, photoH);
  ctx.clip();

  if (heroReady && heroImg.naturalWidth > 0) {
    const imgAspect = heroImg.naturalWidth / heroImg.naturalHeight;
    const boxAspect = photoW / photoH;
    let dw = photoW;
    let dh = photoH;
    let ox = photoX;
    let oy = photoY;
    if (imgAspect > boxAspect) {
      dw = photoH * imgAspect;
      ox = photoX + (photoW - dw) * 0.5;
    } else {
      dh = photoW / imgAspect;
      oy = photoY + (photoH - dh) * 0.5;
    }
    ctx.drawImage(heroImg, ox, oy, dw, dh);
  } else {
    const fallback = ctx.createLinearGradient(photoX, photoY, photoX, photoY + photoH);
    fallback.addColorStop(0, '#5a6b7c');
    fallback.addColorStop(1, '#262d35');
    ctx.fillStyle = fallback;
    ctx.fillRect(photoX, photoY, photoW, photoH);
  }

  // Warm tungsten key light pool from upper-left onto the hero photo
  const keyGrad = ctx.createRadialGradient(
    photoX + photoW * 0.25,
    photoY + photoH * 0.15,
    20,
    photoX + photoW * 0.45,
    photoY + photoH * 0.45,
    photoW * 0.95
  );
  keyGrad.addColorStop(0, 'rgba(255, 224, 174, 0.34)');
  keyGrad.addColorStop(0.55, 'rgba(255, 206, 146, 0.12)');
  keyGrad.addColorStop(1, 'rgba(10, 12, 18, 0.16)');
  ctx.fillStyle = keyGrad;
  ctx.fillRect(photoX, photoY, photoW, photoH);

  // True projected flag shadow falling diagonally across the hero photo
  if (flagCut > 0.01) {
    const reachY = photoY + photoH * (0.06 + flagCut * 0.72);
    const reachX = photoX + photoW * (0.14 + flagCut * 0.92);

    ctx.save();
    const shadowGrad = ctx.createLinearGradient(
      photoX + photoW * 0.1,
      photoY,
      reachX,
      reachY + 70
    );
    shadowGrad.addColorStop(0, `rgba(6, 7, 11, ${(0.84 * Math.min(1, flagCut * 1.35)).toFixed(3)})`);
    shadowGrad.addColorStop(0.76, `rgba(7, 8, 13, ${(0.76 * Math.min(1, flagCut * 1.25)).toFixed(3)})`);
    shadowGrad.addColorStop(1, 'rgba(7, 8, 13, 0)');

    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.moveTo(photoX - 10, photoY - 10);
    ctx.lineTo(photoX + photoW + 10, photoY - 10);
    ctx.lineTo(photoX + photoW + 10, photoY + photoH * (0.04 + flagCut * 0.56));
    ctx.lineTo(photoX - 10, photoY + photoH * (0.14 + flagCut * 0.76));
    ctx.closePath();
    ctx.fill();

    // Soft feathered penumbra strip along the cut line
    const cutYLeft = photoY + photoH * (0.14 + flagCut * 0.76);
    const cutYRight = photoY + photoH * (0.04 + flagCut * 0.56);
    ctx.strokeStyle = `rgba(8, 10, 16, ${(0.32 * flagCut).toFixed(3)})`;
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(photoX - 10, cutYLeft);
    ctx.lineTo(photoX + photoW + 10, cutYRight);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // Crisp frame border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(photoX, photoY, photoW, photoH);

  // Subtle key light beam from upper-left Fresnel lamp (positioned clear of the C-stand)
  const lampX = Math.max(76, photoX - 340);
  const lampY = 48;
  const beamGrad = ctx.createLinearGradient(lampX, lampY, photoX + photoW * 0.55, photoY + photoH * 0.75);
  beamGrad.addColorStop(0, 'rgba(255, 224, 174, 0.24)');
  beamGrad.addColorStop(0.55, 'rgba(255, 214, 156, 0.06)');
  beamGrad.addColorStop(1, 'rgba(255, 214, 156, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(lampX, lampY);
  ctx.lineTo(photoX + photoW, photoY);
  ctx.lineTo(photoX + photoW * 0.85, photoY + photoH);
  ctx.lineTo(photoX - 10, photoY + photoH * 0.78);
  ctx.closePath();
  ctx.fill();

  // Fresnel lamp fixture head at upper-left
  ctx.save();
  ctx.translate(lampX, lampY);
  ctx.rotate(0.32);
  ctx.fillStyle = '#20242d';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-22, -14, 40, 28, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe5b8';
  ctx.fillRect(16, -10, 5, 20);
  ctx.restore();

  return { photoX, photoY, photoW, photoH };
}

function drawCStand(p, photoBox) {
  const floorY = height * 0.88;
  const standX = Math.max(195, photoBox.photoX - 165);

  // Stage 1: Riser telescopes from 0.0 -> 0.75
  const riserT = smoothstep(0.0, 0.75, p);
  // Stage 2: Gobo knuckle clamps from 0.45 -> 0.90
  const clampT = smoothstep(0.42, 0.90, p);
  // Stage 3: Grip arm & black flag swing overhead from 0.18 -> 1.0
  const armT = smoothstep(0.18, 1.0, p);

  // Staggered 3-leg black C-stand turtle base (with subtle metallic edge contrast)
  ctx.save();
  ctx.lineCap = 'round';

  // Rear leg (highest collar)
  ctx.strokeStyle = '#2c313d';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(standX, floorY - 54);
  ctx.lineTo(standX - 72, floorY - 54);
  ctx.lineTo(standX - 88, floorY - 2);
  ctx.stroke();

  // Middle leg
  ctx.strokeStyle = '#20242e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(standX, floorY - 36);
  ctx.lineTo(standX + 70, floorY - 36);
  ctx.lineTo(standX + 86, floorY - 2);
  ctx.stroke();

  // Front leg
  ctx.strokeStyle = '#151820';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(standX, floorY - 20);
  ctx.lineTo(standX - 34, floorY - 20);
  ctx.lineTo(standX - 46, floorY + 6);
  ctx.stroke();

  // Rubber feet highlights
  ctx.fillStyle = '#383e4c';
  [
    [standX - 88, floorY - 2],
    [standX + 86, floorY - 2],
    [standX - 46, floorY + 6],
  ].forEach(([fx, fy]) => {
    ctx.beginPath();
    ctx.ellipse(fx, fy, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Outer black column (fixed height)
  const outerTopY = floorY - 172;
  const colGrad = ctx.createLinearGradient(standX - 8, 0, standX + 8, 0);
  colGrad.addColorStop(0, '#12151b');
  colGrad.addColorStop(0.38, '#383e4d');
  colGrad.addColorStop(0.76, '#181c24');
  colGrad.addColorStop(1, '#0b0d12');
  ctx.fillStyle = colGrad;
  ctx.fillRect(standX - 7, outerTopY, 14, floorY - outerTopY - 12);

  // Collar 1 + locking T-knob
  ctx.fillStyle = '#2c313d';
  ctx.fillRect(standX - 11, outerTopY - 6, 22, 14);
  ctx.fillStyle = '#d9dfe8';
  ctx.fillRect(standX - 24, outerTopY - 2, 13, 5);

  // Telescoping Inner Riser 1
  const riser1Ext = 20 + riserT * 88;
  const riser1TopY = outerTopY - riser1Ext;
  ctx.fillStyle = colGrad;
  ctx.fillRect(standX - 5, riser1TopY, 10, outerTopY - riser1TopY);

  // Collar 2 + locking T-knob
  ctx.fillStyle = '#2c313d';
  ctx.fillRect(standX - 9, riser1TopY - 5, 18, 12);
  ctx.fillStyle = '#d9dfe8';
  ctx.fillRect(standX + 9, riser1TopY - 1, 12, 4);

  // Telescoping Inner Riser 2 (top baby pin; stays comfortably inside top edge at full extension)
  const riser2Ext = 18 + riserT * 84;
  const headY = Math.max(72, riser1TopY - riser2Ext);
  const innerGrad = ctx.createLinearGradient(standX - 4, 0, standX + 4, 0);
  innerGrad.addColorStop(0, '#161a22');
  innerGrad.addColorStop(0.45, '#4c5466');
  innerGrad.addColorStop(1, '#12151c');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(standX - 3.5, headY, 7, riser1TopY - headY);

  // 40" Extension Arm pivoting from the chrome gobo head
  // At p=0: arm rests down-left (+126°), keeping flag 100% inside stage;
  // At p=0.5: arm swings across (+46°);
  // At p=1.0: arm locks overhead horizontally (+1°), seating flag directly above the hero photo!
  const armAngle = (126 - armT * 125) * (Math.PI / 180);
  const armLen = Math.min(245, Math.max(175, photoBox.photoX - standX + 85));
  const tipX = standX + Math.cos(armAngle) * armLen;
  const tipY = headY + Math.sin(armAngle) * armLen;

  // Arm rod (brushed steel)
  ctx.strokeStyle = '#bcc4d2';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(standX - Math.cos(armAngle) * 30, headY - Math.sin(armAngle) * 30);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Matte black 24×36 solid flag mounted at the arm tip
  ctx.save();
  ctx.translate(tipX, tipY);
  const flagTilt = (26 - armT * 22) * (Math.PI / 180);
  ctx.rotate(flagTilt);

  const flagW = 166;
  const flagH = 56;

  // Flag steel frame & duvetyne fabric
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#090a0d';
  ctx.strokeStyle = '#3a404e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-20, -flagH * 0.5, flagW, flagH, 3);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Subtle duvetyne woven sheen
  const fabricGrad = ctx.createLinearGradient(-20, -flagH * 0.5, flagW - 20, flagH * 0.5);
  fabricGrad.addColorStop(0, 'rgba(255, 255, 255, 0.1)');
  fabricGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.01)');
  fabricGrad.addColorStop(1, 'rgba(255, 255, 255, 0.06)');
  ctx.fillStyle = fabricGrad;
  ctx.fillRect(-18, -flagH * 0.5 + 2, flagW - 4, flagH - 4);

  // Grip-department 24×36 solid amber tape & label on flag corner
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-12, -flagH * 0.5 + 8, 20, 6);
  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(242, 239, 232, 0.75)';
  ctx.fillText('24×36 SOLID', 16, -flagH * 0.5 + 14);
  ctx.restore();

  // Chrome Gobo Head & Knuckle (clamps visually as clampT goes 0 -> 1)
  ctx.save();
  ctx.translate(standX, headY);

  const chromeGrad = ctx.createRadialGradient(-5, -5, 2, 0, 0, 20);
  chromeGrad.addColorStop(0, '#ffffff');
  chromeGrad.addColorStop(0.45, '#cfd6e2');
  chromeGrad.addColorStop(0.85, '#778091');
  chromeGrad.addColorStop(1, '#3b414d');
  ctx.fillStyle = chromeGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#181b22';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Knuckle clamping jaw gap (closes tight as clampT -> 1)
  const jawGap = (1 - clampT) * 5;
  ctx.fillStyle = '#15171c';
  ctx.fillRect(-17, -1.5 - jawGap * 0.5, 34, 3 + jawGap);

  // Chrome T-handle rotating 135° to lock the knuckle
  ctx.rotate((-45 + clampT * 135) * (Math.PI / 180));
  ctx.fillStyle = '#eef2f8';
  ctx.strokeStyle = '#3a404d';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-24, -4, 48, 8, 4);
  ctx.fill();
  ctx.stroke();

  // Center amber lock indicator dot when clamped
  ctx.fillStyle = clampT > 0.85 ? '#f59e0b' : '#2a2f3a';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();

  return { riserT, clampT, armT };
}

function updateReadouts(p, riserT, clampT, flagCut) {
  const heightM = MIN_RISER_M + (MAX_RISER_M - MIN_RISER_M) * riserT;
  riserEl.textContent = `${heightM.toFixed(2)} m`;

  const deg = Math.round(clampT * 135);
  if (clampT > 0.88) {
    knuckleEl.textContent = `LOCKED · ${deg}°`;
    knuckleEl.classList.add('is-locked');
  } else if (clampT > 0.15) {
    knuckleEl.textContent = `CLAMPING · ${deg}°`;
    knuckleEl.classList.remove('is-locked');
  } else {
    knuckleEl.textContent = `LOOSE · ${deg}°`;
    knuckleEl.classList.remove('is-locked');
  }

  cutEl.textContent = `${Math.round(flagCut * 68)}%`;
  cutEl.classList.toggle('is-locked', flagCut > 0.7);
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;

  const activeIndex = p < 0.25 ? 0 : p < 0.82 ? 1 : 2;
  stepEls.forEach((el, idx) => {
    el.classList.toggle('is-active', idx === activeIndex);
  });
}

function draw() {
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  drawStudioBackdrop();

  // Shadow begins falling once the flag swings into the overhead light path
  const flagCut = smoothstep(0.32, 0.98, progress);
  const photoBox = drawHeroSet(flagCut);
  const { riserT, clampT } = drawCStand(progress, photoBox);

  ctx.restore();
  updateReadouts(progress, riserT, clampT, flagCut);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const rect = stage.getBoundingClientRect();
  width = Math.max(320, Math.round(rect.width));
  height = Math.max(240, Math.round(rect.height));
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw();
}

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  dragStartX = event.clientX;
  dragStartProgress = targetProgress;
  stage.setPointerCapture(event.pointerId);
});

stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const dx = event.clientX - dragStartX;
  targetProgress = clamp(dragStartProgress + dx / DRAG_SPAN, 0, 1);
  if (reduced) {
    progress = targetProgress;
    draw();
  }
});

function endDrag(event) {
  if (!dragging) return;
  dragging = false;
  if (stage.hasPointerCapture(event.pointerId)) {
    stage.releasePointerCapture(event.pointerId);
  }
}

stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

function tick() {
  if (!reduced) {
    const diff = targetProgress - progress;
    if (Math.abs(diff) > 0.0005) {
      progress += diff * LERP_SPEED;
      draw();
    }
  }
  requestAnimationFrame(tick);
}

window.addEventListener('resize', resize);
document.fonts.ready.then(() => {
  resize();
  requestAnimationFrame(tick);
});
