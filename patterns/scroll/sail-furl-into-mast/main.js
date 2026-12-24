/**
 * Sail furl into mast.
 *
 * Scroll furls a Bermuda mainsail into a hollow furling mast: the boom outhaul feeds the
 * off-white cloth forward toward the vertical mast slot, gathering it in sculpted vertical
 * folds as it disappears, while the foot draws in last leaving a low flap as the slot cover
 * closes. The sky chip computes the furled share directly from the sail polygon drawn.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the furling rig lags behind scroll
const FOLD_COUNT = 8; // vertical gathers beside the mast mid-furl
const MAX_BELLY = 0.11; // wind billow curve at full sail
const RESIDUAL_FLAP_W = 0.15; // low flap width along the boom when stowed
const RESIDUAL_FLAP_H = 0.14; // low flap height at the mast gooseneck when stowed
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const furledEl = document.querySelector('[data-furled]');
const stateEl = document.querySelector('[data-state]');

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

function drawSkyAndSea(horizonY, p) {
  // Crisp maritime sky (rich enough that the off-white sail reads clearly)
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#c2d8e2');
  sky.addColorStop(0.62, '#d6e6ec');
  sky.addColorStop(1, '#c3dce1');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizonY);

  // Faint distant cloud streak near horizon
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.ellipse(width * 0.25, horizonY - height * 0.11, width * 0.16, height * 0.022, 0, 0, Math.PI * 2);
  ctx.ellipse(width * 0.78, horizonY - height * 0.14, width * 0.15, height * 0.02, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deep teal sea
  const sea = ctx.createLinearGradient(0, horizonY, 0, height);
  sea.addColorStop(0, '#1e7785');
  sea.addColorStop(0.32, '#155d6a');
  sea.addColorStop(1, '#0c3b45');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Subtle sunlit teal swells (calmer as the sail furls)
  const windFactor = 1 - p * 0.55;
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 7; row++) {
    const wy = horizonY + 12 + row * ((height - horizonY - 16) / 7);
    const amp = (2.4 + row * 0.7) * (0.55 + 0.45 * windFactor);
    const phase = p * 5.2 + row * 1.3;
    ctx.strokeStyle = row % 2 === 0 ? 'rgba(138, 198, 206, 0.24)' : 'rgba(10, 44, 52, 0.3)';
    ctx.beginPath();
    for (let x = 0; x <= width; x += 28) {
      const y = wy + Math.sin(x * 0.018 + phase) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawMahoganyHull(mastX, waterlineY, boomLen, p) {
  const bowX = mastX - boomLen * 0.54;
  const sternX = mastX + boomLen * 0.94;
  const deckY = waterlineY - height * 0.068;
  const coachTopY = deckY - height * 0.028;

  // Hull shadow reflection in teal sea
  ctx.fillStyle = 'rgba(7, 32, 39, 0.48)';
  ctx.beginPath();
  ctx.moveTo(bowX + 16, waterlineY + 1);
  ctx.lineTo(sternX - 10, waterlineY + 1);
  ctx.quadraticCurveTo(mastX + boomLen * 0.2, waterlineY + 30, bowX + 16, waterlineY + 1);
  ctx.fill();

  // Varnished mahogany hull topsides
  const hullGrad = ctx.createLinearGradient(0, deckY, 0, waterlineY + 6);
  hullGrad.addColorStop(0, '#96431e');
  hullGrad.addColorStop(0.45, '#732e13');
  hullGrad.addColorStop(0.85, '#4e1d0b');
  hullGrad.addColorStop(1, '#331206');

  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(bowX, deckY - 6);
  ctx.quadraticCurveTo(mastX, deckY + 6, sternX, deckY - 2);
  ctx.lineTo(sternX - 14, waterlineY + 2);
  ctx.lineTo(bowX + 26, waterlineY + 2);
  ctx.quadraticCurveTo(bowX + 6, deckY + 18, bowX, deckY - 6);
  ctx.closePath();
  ctx.fill();

  // Varnish highlight plank along sheer
  ctx.strokeStyle = 'rgba(224, 152, 98, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bowX + 3, deckY - 3);
  ctx.quadraticCurveTo(mastX, deckY + 8, sternX - 2, deckY + 1);
  ctx.stroke();

  // Cream cove stripe just below sheer
  ctx.strokeStyle = 'rgba(245, 236, 214, 0.65)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(bowX + 10, deckY + 6);
  ctx.quadraticCurveTo(mastX, deckY + 16, sternX - 6, deckY + 9);
  ctx.stroke();

  // Varnished mahogany cabin trunk / coaming
  ctx.fillStyle = '#803516';
  ctx.beginPath();
  ctx.moveTo(mastX - 28, deckY + 2);
  ctx.lineTo(mastX - 12, coachTopY);
  ctx.lineTo(mastX + boomLen * 0.44, coachTopY + 2);
  ctx.lineTo(mastX + boomLen * 0.54, deckY + 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#b9693b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Brass cabin portholes
  ctx.fillStyle = '#173842';
  ctx.strokeStyle = '#d4a259';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const px = mastX + 24 + i * 44;
    const py = coachTopY + 11;
    ctx.beginPath();
    ctx.ellipse(px, py, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // White boot-top waterline and lively foam wake when drawing under full sail
  ctx.strokeStyle = 'rgba(244, 240, 228, 0.8)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(bowX + 24, waterlineY + 1);
  ctx.lineTo(sternX - 12, waterlineY + 1);
  ctx.stroke();

  const wakeStrength = 1 - smoothstep(0.15, 0.9, p);
  if (wakeStrength > 0.04) {
    ctx.strokeStyle = `rgba(236, 246, 247, ${0.72 * wakeStrength})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bowX + 18, waterlineY + 2);
    ctx.quadraticCurveTo(bowX - 12, waterlineY - 4 * wakeStrength, bowX - 28 * wakeStrength, waterlineY + 5);
    ctx.stroke();

    // Stern foam trail
    ctx.strokeStyle = `rgba(232, 244, 246, ${0.55 * wakeStrength})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sternX - 10, waterlineY + 3);
    ctx.quadraticCurveTo(sternX + 46, waterlineY + 6, sternX + 115 * wakeStrength, waterlineY + 10);
    ctx.stroke();
  }
}

function draw(progress) {
  const p = clamp(progress, 0, 1);

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  // Sail ~three quarters of the frame high (0.75 * height)
  const horizonY = height * 0.78;
  const waterlineY = height * 0.875;
  const boomY = height * 0.775;
  const sailH = height * 0.715; // ~71.5% sail luff + masthead fitting ≈ 75% of frame height
  const mastTopY = boomY - sailH;
  const mastX = width * 0.455;
  const boomLen = Math.min(485, width * 0.4);
  const boomEndX = mastX + boomLen;

  drawSkyAndSea(horizonY, p);

  // Standing rigging (forestay & backstay)
  ctx.strokeStyle = 'rgba(54, 72, 78, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(mastX, mastTopY + 6);
  ctx.lineTo(mastX - boomLen * 0.54, waterlineY - height * 0.072);
  ctx.moveTo(mastX, mastTopY + 6);
  ctx.lineTo(mastX + boomLen * 0.93, waterlineY - height * 0.07);
  ctx.stroke();

  // Spreaders on mast
  ctx.strokeStyle = '#7b878c';
  ctx.lineWidth = 2.5;
  const spreaderY = mastTopY + sailH * 0.44;
  ctx.beginPath();
  ctx.moveTo(mastX - 22, spreaderY);
  ctx.lineTo(mastX + 18, spreaderY);
  ctx.stroke();

  // --- Sail furling kinematics ---
  // In-mast furling: the luff stays high along the mast slot while the boom feeds cloth
  // horizontally into vertical gathers beside the mast; in the final quarter the upper cloth
  // finishes rolling in and the foot goes in last, leaving a low triangular flap at p = 1.
  const footRetract = smoothstep(0.0, 0.98, p);
  const headDrop = smoothstep(0.62, 0.98, p);

  const exposedFootFrac = 1 - footRetract * (1 - RESIDUAL_FLAP_W); // 1.0 -> ~0.50 at mid -> 0.15 at end
  const exposedHeadFrac = 1 - headDrop * (1 - RESIDUAL_FLAP_H); // 1.0 through mid -> 0.14 at end

  const sailBaseX = mastX + 8; // right edge of mast slot
  const clewX = sailBaseX + (boomLen - 16) * exposedFootFrac;
  const topVisibleY = boomY - sailH * exposedHeadFrac;
  const activeHeight = boomY - topVisibleY;

  // Compute exact visible sail area ratio vs full triangular sail area
  const fullArea = 0.5 * (boomLen - 16) * sailH;
  const currentArea = 0.5 * (clewX - sailBaseX) * activeHeight;
  const shareFurled = clamp(1 - currentArea / fullArea, 0, 1);

  furledEl.textContent = `${Math.round(shareFurled * 100)}%`;
  if (p < 0.14) {
    stateEl.textContent = 'Full sail';
  } else if (p < 0.86) {
    stateEl.textContent = 'Gathering folds';
  } else {
    stateEl.textContent = 'Cover closed';
  }

  // --- Draw Mainsail Cloth ---
  const windBelly = MAX_BELLY * (1 - smoothstep(0.0, 0.72, p));
  const foldIntensity = Math.sin(clamp(p / 0.96, 0, 1) * Math.PI); // peaks around p = 0.48
  const leechMidX = (sailBaseX + clewX) * 0.5 + (clewX - sailBaseX) * (0.09 + windBelly);
  const leechMidY = (topVisibleY + boomY) * 0.5 - activeHeight * 0.04;

  // Base off-white sail silhouette
  const sailGrad = ctx.createLinearGradient(sailBaseX, topVisibleY, clewX, boomY);
  sailGrad.addColorStop(0, '#fcf9f0');
  sailGrad.addColorStop(0.55, '#f4eee0');
  sailGrad.addColorStop(1, '#e4dcc7');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(sailBaseX, topVisibleY);
  // Subtle roach curve along the leech
  ctx.quadraticCurveTo(leechMidX, leechMidY, clewX, boomY - 4);
  // Foot along the boom (lifts slightly into a slack catenary as it furls)
  const footSlack = 9 * foldIntensity;
  ctx.quadraticCurveTo((sailBaseX + clewX) * 0.5, boomY - 4 - footSlack, sailBaseX, boomY - 4);
  ctx.closePath();
  ctx.fillStyle = sailGrad;
  ctx.fill();

  // Clip inside sail to render panel seams, vertical furling folds, and shadow creases
  ctx.clip();

  // Subtle horizontal sailmaker panel seams
  ctx.strokeStyle = 'rgba(162, 150, 128, 0.36)';
  ctx.lineWidth = 1;
  const panelStep = sailH / 9;
  for (let sy = boomY - panelStep; sy > topVisibleY; sy -= panelStep) {
    ctx.beginPath();
    ctx.moveTo(sailBaseX, sy);
    ctx.lineTo(clewX + 20, sy + 6);
    ctx.stroke();
  }

  // Vertical folds gathering beside the mast as the boom feeds cloth toward the slot
  const activeSpan = clewX - sailBaseX;
  if (foldIntensity > 0.03 && activeSpan > 12) {
    const folds = Math.max(4, Math.round(FOLD_COUNT * (0.5 + 0.5 * exposedFootFrac)));
    const gatherZone = Math.min(activeSpan * 0.85, 210);
    for (let f = 0; f < folds; f++) {
      const frac = f / folds;
      const fx = sailBaseX + frac * gatherZone;
      const fw = Math.max(9, (gatherZone / folds) * 0.95);
      const strength = (1 - frac * 0.55) * foldIntensity;

      const foldGrad = ctx.createLinearGradient(fx, 0, fx + fw, 0);
      foldGrad.addColorStop(0, `rgba(118, 108, 90, ${0.48 * strength})`);
      foldGrad.addColorStop(0.38, `rgba(255, 253, 248, ${0.58 * strength})`);
      foldGrad.addColorStop(0.75, `rgba(148, 138, 118, ${0.36 * strength})`);
      foldGrad.addColorStop(1, 'rgba(148, 138, 118, 0)');

      ctx.fillStyle = foldGrad;
      ctx.beginPath();
      ctx.moveTo(fx, topVisibleY - 10);
      ctx.quadraticCurveTo(fx + fw * 0.35, (topVisibleY + boomY) * 0.5, fx + fw * 0.15, boomY + 6);
      ctx.lineTo(fx + fw, boomY + 6);
      ctx.quadraticCurveTo(fx + fw * 1.1, (topVisibleY + boomY) * 0.5, fx + fw * 0.72, topVisibleY - 10);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Subtle dark shadow right along the mast luff entry
  const luffShadow = ctx.createLinearGradient(sailBaseX, 0, sailBaseX + 18, 0);
  luffShadow.addColorStop(0, 'rgba(38, 48, 52, 0.24)');
  luffShadow.addColorStop(1, 'rgba(38, 48, 52, 0)');
  ctx.fillStyle = luffShadow;
  ctx.fillRect(sailBaseX, topVisibleY, 18, activeHeight);

  // Corner reinforcement patch at the clew (visible even on the low residual flap!)
  ctx.fillStyle = 'rgba(196, 184, 160, 0.55)';
  ctx.beginPath();
  ctx.arc(clewX, boomY - 4, Math.min(26, Math.max(12, activeSpan * 0.22)), Math.PI, Math.PI * 1.6);
  ctx.lineTo(clewX, boomY - 4);
  ctx.closePath();
  ctx.fill();

  ctx.restore(); // end sail clip

  // Crisp sail leech & foot outline
  ctx.strokeStyle = 'rgba(110, 102, 88, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sailBaseX, topVisibleY);
  ctx.quadraticCurveTo(leechMidX, leechMidY, clewX, boomY - 4);
  ctx.quadraticCurveTo((sailBaseX + clewX) * 0.5, boomY - 4 - footSlack, sailBaseX, boomY - 4);
  ctx.stroke();

  // Outhaul line running along top of boom from clew car to boom end
  ctx.strokeStyle = '#7c3518';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(clewX, boomY - 3);
  ctx.lineTo(boomEndX - 6, boomY - 3);
  ctx.stroke();

  // Outhaul car sliding along boom
  ctx.fillStyle = '#2d373b';
  ctx.fillRect(clewX - 6, boomY - 7, 12, 7);

  // --- Varnished Mahogany & Anodized Boom ---
  const boomH = 11;
  const boomGrad = ctx.createLinearGradient(0, boomY, 0, boomY + boomH);
  boomGrad.addColorStop(0, '#a65127');
  boomGrad.addColorStop(0.5, '#732e13');
  boomGrad.addColorStop(1, '#471a0a');
  ctx.fillStyle = boomGrad;
  ctx.beginPath();
  ctx.roundRect(mastX + 5, boomY - 1, boomLen, boomH, 4);
  ctx.fill();
  ctx.strokeStyle = '#3b1507';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Gooseneck bracket & boom vang
  ctx.strokeStyle = '#5a666b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(mastX + 6, boomY + 42);
  ctx.lineTo(mastX + boomLen * 0.24, boomY + boomH - 1);
  ctx.stroke();

  // --- Hollow Furling Mast with Vertical Slot & Closing Cover ---
  const mastW = 16;
  const mastBottomY = waterlineY - height * 0.068;
  const mastGrad = ctx.createLinearGradient(mastX - mastW * 0.5, 0, mastX + mastW * 0.5, 0);
  mastGrad.addColorStop(0, '#cfd7da');
  mastGrad.addColorStop(0.45, '#aeb9bd');
  mastGrad.addColorStop(1, '#79858a');
  ctx.fillStyle = mastGrad;
  ctx.fillRect(mastX - mastW * 0.5, mastTopY, mastW, mastBottomY - mastTopY);

  // Dark vertical furling slot along the aft face of the mast
  const slotX = mastX + mastW * 0.5 - 3.5;
  const slotTop = mastTopY + 14;
  const slotBottom = boomY - 4;
  ctx.fillStyle = '#1b2428';
  ctx.fillRect(slotX, slotTop, 3.5, slotBottom - slotTop);

  // Slot cover closing downward over the mast slot above the remaining cloth
  const coverClose = smoothstep(0.64, 0.98, p);
  if (coverClose > 0.01) {
    const coverH = Math.max(0, (topVisibleY - slotTop) * coverClose);
    ctx.fillStyle = '#8b401e';
    ctx.fillRect(slotX - 0.5, slotTop, 4.5, coverH);
  }

  // Varnished mahogany mast collar & masthead cap
  ctx.fillStyle = '#6f2d13';
  ctx.fillRect(mastX - mastW * 0.72, mastBottomY - 14, mastW * 1.44, 16);
  ctx.fillStyle = '#4e5a5f';
  ctx.fillRect(mastX - mastW * 0.65, mastTopY - 5, mastW * 1.3, 8);

  // --- Varnished Mahogany Hull ---
  drawMahoganyHull(mastX, waterlineY, boomLen, p);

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
