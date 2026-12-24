import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const streamMain = document.getElementById('streamMain');
const streamUpper = document.getElementById('streamUpper');
const streamLower = document.getElementById('streamLower');
const streamDashes = document.getElementById('streamDashes');

const tempBasin = document.getElementById('tempBasin');
const tempCellar = document.getElementById('tempCellar');
const stageLabel = document.getElementById('stageLabel');
const progressFill = document.getElementById('progressFill');

const skyStop0 = document.getElementById('skyStop0');
const skyStop1 = document.getElementById('skyStop1');
const skyStop2 = document.getElementById('skyStop2');

const sunGlowStop0 = document.getElementById('sunStop0');
const shaftCoolWash = document.getElementById('shaftCoolWash');
const cellarCoolWash = document.getElementById('cellarCoolWash');
const coolingAtmosphere = document.getElementById('coolingAtmosphere');
const basinRipples = document.getElementById('basinRipples');
const waterGlints = document.getElementById('waterGlints');
const waterCaustics = document.getElementById('waterCaustics');
const evapMist = document.getElementById('evapMist');
const exhaustPlume = document.getElementById('exhaustPlume');
const coolBadgeArrow = document.getElementById('coolBadgeArrow');
const flagPennant = document.getElementById('flagPennant');
const cypressFoliage = document.getElementById('cypressFoliage');
const shrubLeaves = document.getElementById('shrubLeaves');

const rippleRings = Array.from(document.querySelectorAll('.ripple-ring'));
const hotStreams = Array.from(document.querySelectorAll('.stream-hot'));

function prepPath(path) {
  const len = path.getTotalLength();
  path.style.strokeDasharray = `${len}`;
  path.style.strokeDashoffset = `${len}`;
  return len;
}

const mainLen = prepPath(streamMain);
const upperLen = prepPath(streamUpper);
const lowerLen = prepPath(streamLower);
const dashLen = streamDashes.getTotalLength();

streamDashes.style.strokeDasharray = `${dashLen}`;
streamDashes.style.strokeDashoffset = `${dashLen}`;
streamDashes.style.opacity = '0';

hotStreams.forEach((p, idx) => {
  const len = p.getTotalLength();
  p.dataset.len = String(len);
  p.style.strokeDasharray = `${len}`;
  p.style.strokeDashoffset = `${len * (idx === 0 ? 0.52 : 0.72)}`;
});

const colorLerp = (hexA, hexB, t) => {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `rgb(${r}, ${g}, ${bl})`;
};

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function applyProgress(p) {
  const t = clamp01(p);

  // Subtle shift from hot ochre sky to cooler sunlit azure-ochre as house breathes
  skyStop0.setAttribute('stop-color', colorLerp('#d8cfa8', '#aaccd6', t));
  skyStop1.setAttribute('stop-color', colorLerp('#f0d4a4', '#dfeadb', t));
  skyStop2.setAttribute('stop-color', colorLerp('#d9a46b', '#ccb796', t));
  sunGlowStop0.setAttribute('stop-opacity', (0.94 - t * 0.24).toFixed(2));

  // Progress HUD
  progressFill.style.transform = `scaleX(${t.toFixed(4)})`;
  if (t < 0.32) {
    stageLabel.textContent = '01 · Sunlit Stillness';
  } else if (t < 0.74) {
    stageLabel.textContent = '02 · Shaft Descent';
  } else {
    stageLabel.textContent = '03 · Full Breath';
  }

  // Temperature readouts respond smoothly to breeze depth
  const basinC = Math.round(31 - t * 7);
  const cellarC = Math.round(28 - t * 9);
  tempBasin.textContent = `${basinC}°C`;
  tempCellar.textContent = `${cellarC}°C`;
  tempBasin.classList.toggle('cool', t > 0.42);

  // Hot incoming desert streams enter tower louvers immediately on scroll
  const hotT = clamp01(t / 0.38);
  hotStreams.forEach((el, idx) => {
    const len = Number(el.dataset.len);
    const startOffset = idx === 0 ? 0.52 : 0.72;
    const offset = len * startOffset * (1 - hotT);
    el.style.strokeDashoffset = `${offset}`;
  });

  // Main continuous streamlines draw down shaft -> across basin -> into cellar -> out exhaust
  const mainDraw = clamp01((t - 0.04) / 0.84);
  const upperDraw = clamp01((t - 0.1) / 0.84);
  const lowerDraw = clamp01((t - 0.16) / 0.82);

  streamMain.style.strokeDashoffset = `${mainLen * (1 - mainDraw)}`;
  streamUpper.style.strokeDashoffset = `${upperLen * (1 - upperDraw)}`;
  streamLower.style.strokeDashoffset = `${lowerLen * (1 - lowerDraw)}`;

  // Moving white breeze streaks strictly stay within the drawn streamline length!
  const dashOpacity = clamp01((t - 0.14) / 0.24);
  streamDashes.style.opacity = (dashOpacity * 0.9).toFixed(3);
  const segDraw = mainDraw * dashLen;
  if (segDraw > 24) {
    // Repeat dash pattern up to segDraw, then trail off with a huge gap so dashes never run ahead
    const patternUnit = 44;
    const count = Math.floor(segDraw / patternUnit);
    const parts = [];
    for (let i = 0; i < count; i++) parts.push('16', '28');
    const rem = segDraw - count * patternUnit;
    parts.push(`${Math.min(16, rem).toFixed(1)}`, `${dashLen}`);
    streamDashes.style.strokeDasharray = parts.join(' ');
    streamDashes.style.strokeDashoffset = '0';
  } else {
    streamDashes.style.strokeDasharray = `${dashLen}`;
    streamDashes.style.strokeDashoffset = `${dashLen}`;
  }

  // Cool turquoise atmosphere saturates shaft -> courtyard -> cellar
  shaftCoolWash.setAttribute('opacity', (clamp01((t - 0.16) / 0.42) * 0.34).toFixed(3));
  cellarCoolWash.setAttribute('opacity', (clamp01((t - 0.46) / 0.45) * 0.38).toFixed(3));
  coolingAtmosphere.setAttribute('opacity', (clamp01((t - 0.25) / 0.72) * 0.95).toFixed(3));

  // Courtyard basin ripples & glints intensify as air sweeps the surface
  const basinT = clamp01((t - 0.34) / 0.56);
  basinRipples.setAttribute('opacity', basinT.toFixed(3));
  waterGlints.setAttribute('opacity', clamp01((t - 0.58) / 0.38).toFixed(3));
  waterCaustics.setAttribute('opacity', (0.14 + basinT * 0.38).toFixed(3));
  evapMist.setAttribute('opacity', (clamp01((t - 0.42) / 0.52) * 0.88).toFixed(3));

  rippleRings.forEach((ring, i) => {
    const scale = 0.65 + basinT * (0.48 + (i % 2) * 0.24);
    ring.setAttribute('rx', (18 + scale * (10 + i * 3.5)).toFixed(1));
    ring.setAttribute('ry', (2.4 + scale * 2.1).toFixed(1));
  });

  // Left cellar exhaust plume & cool directional arrow
  const exhaustT = clamp01((t - 0.66) / 0.32);
  exhaustPlume.setAttribute('opacity', exhaustT.toFixed(3));
  exhaustPlume.setAttribute('transform', `translate(${(-exhaustT * 10).toFixed(1)}, 0)`);
  coolBadgeArrow.setAttribute('opacity', clamp01((t - 0.44) / 0.25).toFixed(3));

  // Physical foliage & roof pennant react to wind pressure from right -> left
  const swayDeg = -(t * 11.5);
  cypressFoliage.setAttribute('transform', `skewX(${swayDeg.toFixed(2)})`);
  shrubLeaves.setAttribute('transform', `skewX(${(swayDeg * 0.7).toFixed(2)})`);
  const flagTipX = -16 - t * 24;
  const flagTipY = -26 + Math.sin(t * Math.PI * 2) * 3;
  flagPennant.setAttribute('d', `M0 -30 L${flagTipX.toFixed(1)} ${flagTipY.toFixed(1)} L${(flagTipX * 0.3).toFixed(1)} -18 Z`);
}

if (REDUCED) {
  applyProgress(1);
} else {
  const state = { p: 0 };
  applyProgress(0);

  gsap.to(state, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyProgress(state.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
  });
}
