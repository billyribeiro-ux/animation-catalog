import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.6,
  rollerTempC: 132,
  idleTempC: 118,
  startY: 44,
  endY: 446,
  nipY: 287,
  feedTravelPx: 402,
};

const el = {
  cardPouchGroup: document.getElementById('cardPouchGroup'),
  pouchFlapsGroup: document.getElementById('pouchFlapsGroup'),
  flapTopLeft: document.getElementById('flapTopLeft'),
  flapTopRight: document.getElementById('flapTopRight'),
  pouchOpenLip: document.getElementById('pouchOpenLip'),
  milkyOverlayTop: document.getElementById('milkyOverlayTop'),
  clearRimBottom: document.getElementById('clearRimBottom'),
  cardGlassSheen: document.getElementById('cardGlassSheen'),
  cardShadow: document.getElementById('cardShadow'),
  lanyardGroup: document.getElementById('lanyardGroup'),
  trimShavings: document.getElementById('trimShavings'),
  trimLeft: document.getElementById('trimLeft'),
  trimRight: document.getElementById('trimRight'),
  nipHeatGlow: document.getElementById('nipHeatGlow'),
  heaterCoreTop: document.getElementById('heaterCoreTop'),
  heaterCoreBot: document.getElementById('heaterCoreBot'),
  rollerTopStreaks: document.getElementById('rollerTopStreaks'),
  rollerBotStreaks: document.getElementById('rollerBotStreaks'),
  gearLeft: document.getElementById('gearLeft'),
  gearRight: document.getElementById('gearRight'),
  machineLed: document.getElementById('machineLed'),
  machineTemp: document.getElementById('machineTemp'),
  openPouchChip: document.getElementById('openPouchChip'),
  sealedBadgeChip: document.getElementById('sealedBadgeChip'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  railFill: document.getElementById('railFill'),
  lbl0: document.getElementById('lbl0'),
  lbl1: document.getElementById('lbl1'),
  lbl2: document.getElementById('lbl2'),
  tempVal: document.getElementById('tempVal'),
  feedVal: document.getElementById('feedVal'),
  clarityVal: document.getElementById('clarityVal'),
  canvas: document.getElementById('fxCanvas'),
};

const ctx = el.canvas.getContext('2d');
const CW = 740;
const CH = 620;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function render(p) {
  const t = clamp(p, 0, 1);

  // Badge vertical travel: 54 (open above) -> 228 (exact mid-rollers at t=0.5) -> 456 (free drop below)
  const cardY = lerp(CONFIG.startY, CONFIG.endY, t);
  const swingDeg = smooth(0.84, 1, t) * -3.5;

  // Compute how much of the 118px-tall card has passed BELOW the roller nip (y = 287)
  // At t=0: cardY=54..172 -> sealedFrac = 0
  // At t=0.5: cardY=255? Wait: lerp(54, 456, 0.5) = 255 -> 255..373 (nip at 287 splits card 32px above / 86px below)
  // Let's fine-tune cardY curve using smooth piece so t=0.5 puts card EXACTLY 50/50 at 228..346!
  let yPos;
  if (t <= 0.5) {
    yPos = lerp(CONFIG.startY, 219, t * 2);
  } else {
    yPos = lerp(219, CONFIG.endY, (t - 0.5) * 2);
  }
  const sealedFrac = clamp((yPos + 136 - CONFIG.nipY) / 136, 0, 1);

  // Active roller heating envelope peaks mid-pass
  const heatPeak = smooth(0.18, 0.42, t) * (1 - smooth(0.68, 0.92, t));
  const rollerTemp = Math.round(lerp(CONFIG.idleTempC, CONFIG.rollerTempC, heatPeak));

  // UI chrome updates
  el.railFill.style.width = `${(t * 100).toFixed(1)}%`;
  el.lbl0.classList.toggle('active', t < 0.30);
  el.lbl1.classList.toggle('active', t >= 0.30 && t < 0.76);
  el.lbl2.classList.toggle('active', t >= 0.76);

  if (t < 0.28) {
    el.statusText.textContent = 'Open Pouch · Infeed';
    el.statusDot.style.background = '#dce7f7';
  } else if (t < 0.78) {
    el.statusText.textContent = 'Sealing · Heated Nip';
    el.statusDot.style.background = '#ff9a3c';
  } else {
    el.statusText.textContent = 'Sealed & Lanyard Ready';
    el.statusDot.style.background = '#36d399';
  }

  el.tempVal.textContent = String(rollerTemp);
  el.machineTemp.textContent = String(rollerTemp);
  el.feedVal.textContent = String(Math.round(t * 100));
  el.clarityVal.textContent = String(Math.round(lerp(24, 99, sealedFrac)));

  // Move card & pouch group (pivots slightly from top slot once free on lanyard!)
  el.cardPouchGroup.setAttribute(
    'transform',
    `translate(0, ${yPos.toFixed(1)}) rotate(${swingDeg.toFixed(2)}, 370, 8)`
  );

  // Milky unheated overlay shrinks upward so ONLY the un-laminated top portion stays frosted!
  const unsealedHeight = Math.max(0, 152 * (1 - sealedFrac));
  el.milkyOverlayTop.setAttribute('height', unsealedHeight.toFixed(1));
  el.milkyOverlayTop.setAttribute('opacity', (0.64 * (1 - smooth(0.86, 0.98, sealedFrac))).toFixed(3));

  // Open milky pouch flaps flatten & disappear once trimmed through rollers
  const pouchRem = 1 - smooth(0.55, 0.85, t);
  el.pouchFlapsGroup.setAttribute('opacity', pouchRem.toFixed(3));
  const flare = 1 - smooth(0.05, 0.38, t);
  el.flapTopLeft.setAttribute('opacity', flare.toFixed(2));
  el.flapTopRight.setAttribute('opacity', flare.toFixed(2));
  el.pouchOpenLip.setAttribute('opacity', flare.toFixed(2));

  // Glossy crisp clear border & bright diagonal sheen sweep across the laminated surface!
  el.clearRimBottom.setAttribute('opacity', smooth(0.32, 0.72, sealedFrac).toFixed(3));
  const sheenShift = lerp(-120, 72, smooth(0.35, 1.0, t));
  el.cardGlassSheen.setAttribute('opacity', smooth(0.28, 0.65, sealedFrac).toFixed(3));
  el.cardGlassSheen.setAttribute('transform', `translate(${sheenShift.toFixed(1)}, 0)`);

  // Drop shadow appears once badge exits into free air
  el.cardShadow.setAttribute('opacity', smooth(0.74, 0.96, t).toFixed(3));

  // Trimmed plastic edge shavings drift cleanly out at left & right of rollers
  const shaveOp = smooth(0.68, 0.86, t) * (1 - smooth(0.95, 1.0, t) * 0.15);
  const shaveDrop = smooth(0.68, 1.0, t) * 34;
  el.trimShavings.setAttribute('opacity', shaveOp.toFixed(3));
  el.trimLeft.setAttribute('transform', `translate(${(-shaveDrop * 0.65).toFixed(1)}, ${shaveDrop.toFixed(1)}) rotate(${(-shaveDrop * 0.8).toFixed(1)}, 242, 392)`);
  el.trimRight.setAttribute('transform', `translate(${(shaveDrop * 0.65).toFixed(1)}, ${shaveDrop.toFixed(1)}) rotate(${(shaveDrop * 0.8).toFixed(1)}, 498, 392)`);

  // Woven coral lanyard unfolds & suspends finished badge once clear of rollers
  const lanyardOp = smooth(0.70, 0.90, t);
  el.lanyardGroup.setAttribute('opacity', lanyardOp.toFixed(3));
  el.lanyardGroup.setAttribute(
    'transform',
    `translate(370, ${yPos.toFixed(1)}) rotate(${swingDeg.toFixed(2)}, 0, 8)`
  );

  // Heated roller quartz glow, specular rotation streaks & end-cap gear spin
  el.nipHeatGlow.setAttribute('opacity', lerp(0.28, 0.92, heatPeak).toFixed(3));
  el.heaterCoreTop.setAttribute('opacity', lerp(0.32, 0.96, heatPeak).toFixed(3));
  el.heaterCoreBot.setAttribute('opacity', lerp(0.32, 0.96, heatPeak).toFixed(3));
  el.machineLed.setAttribute('fill', t > 0.78 ? '#36d399' : '#ff9a3c');

  const gearAngle = t * 720;
  el.gearLeft.setAttribute('transform', `translate(187, 287) rotate(${gearAngle.toFixed(1)})`);
  el.gearRight.setAttribute('transform', `translate(553, 287) rotate(${(-gearAngle).toFixed(1)})`);

  // Subtle horizontal specular roll shimmer on chrome cylinders
  const streakOffset = Math.sin(t * Math.PI * 6) * 3.5;
  el.rollerTopStreaks.setAttribute('transform', `translate(0, ${streakOffset.toFixed(1)})`);
  el.rollerBotStreaks.setAttribute('transform', `translate(0, ${(-streakOffset).toFixed(1)})`);

  // Status callout chips swap cleanly between Stop 0 & Stop 2
  el.openPouchChip.setAttribute('opacity', (1 - smooth(0.18, 0.34, t)).toFixed(3));
  el.sealedBadgeChip.setAttribute('opacity', smooth(0.76, 0.94, t).toFixed(3));

  // === Canvas atmospheric thermal shimmer & glossy glint sparks ===
  ctx.clearRect(0, 0, CW, CH);

  // Heat waves shimmering right above the chrome roller nip during active lamination
  if (heatPeak > 0.05) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 178, 92, ${(heatPeak * 0.42).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const bx = 250 + i * 48;
      const wave = Math.sin(t * 24 + i * 1.4) * 5;
      ctx.beginPath();
      ctx.moveTo(bx, 240);
      ctx.bezierCurveTo(bx + wave, 224, bx - wave, 208, bx + wave * 0.4, 192);
      ctx.stroke();
    }

    // Crisp roller nip horizontal fusion light beam
    const beam = ctx.createLinearGradient(206, 287, 534, 287);
    beam.addColorStop(0, 'rgba(255,154,60,0)');
    beam.addColorStop(0.2, `rgba(255,180,96,${(heatPeak * 0.78).toFixed(2)})`);
    beam.addColorStop(0.5, `rgba(255,244,218,${(heatPeak * 0.9).toFixed(2)})`);
    beam.addColorStop(0.8, `rgba(255,180,96,${(heatPeak * 0.78).toFixed(2)})`);
    beam.addColorStop(1, 'rgba(255,154,60,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(206, 284, 328, 6);
    ctx.restore();
  }

  // Crisp 4-point glass star glint on the sealed badge corner (clear of all text!)
  const glintVis = smooth(0.46, 0.65, t);
  if (glintVis > 0.04) {
    const gx = 456;
    const gy = yPos + 8;
    const r = lerp(5, 14, smooth(0.75, 0.98, t));
    ctx.save();
    ctx.translate(gx, gy);
    ctx.globalAlpha = glintVis * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
    ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
    ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
    ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
    ctx.fill();
    ctx.restore();
  }
}

const proxy = { progress: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  render(1);
} else {
  render(0);
  gsap.to(proxy, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: () => render(proxy.progress),
  });
}

window.addEventListener('resize', () => {
  render(proxy.progress);
});
