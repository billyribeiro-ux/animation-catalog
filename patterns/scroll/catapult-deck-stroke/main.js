import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.55;

const deckSvg = document.querySelector('.deck-svg');
const heroSvg = document.querySelector('.hero-svg');
const jbdPanel = document.getElementById('jbdPanel');
const jbdStrut = document.getElementById('jbdStrut');
const jbdSplashPoly = document.getElementById('jbdSplashPoly');
const shuttleGroup = document.getElementById('shuttleGroup');
const jetGroup = document.getElementById('jetGroup');
const jetGhost = document.getElementById('jetGhost');
const landingGear = document.getElementById('landingGear');
const plumeOuter = document.getElementById('plumeOuter');
const plumeCore = document.getElementById('plumeCore');
const vaporCollar = document.getElementById('vaporCollar');
const speedLines = document.getElementById('speedLines');
const contrails = document.getElementById('contrails');
const contrailTop = document.getElementById('contrailTop');
const contrailBot = document.getElementById('contrailBot');

const mStroke = document.getElementById('mStroke');
const mSpeed = document.getElementById('mSpeed');
const mJbd = document.getElementById('mJbd');
const stageName = document.getElementById('stageName');
const stageDetail = document.getElementById('stageDetail');
const strokeFill = document.getElementById('strokeFill');
const ticks = Array.from(document.querySelectorAll('#ticks span'));

// Offscreen soft radial steam sprites (drawn once, blitted smoothly!)
function makeSteamSprite(r, g, b, innerAlpha) {
  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const grad = octx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${innerAlpha})`);
  grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${innerAlpha * 0.55})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  octx.fillStyle = grad;
  octx.fillRect(0, 0, size, size);
  return off;
}

const WHITE_STEAM = makeSteamSprite(240, 245, 248, 0.42);
const WARM_STEAM = makeSteamSprite(255, 214, 160, 0.34);

const canvas = document.querySelector('.fx-canvas');
const ctx = canvas.getContext('2d');
let cw = 1280;
let ch = 720;

function seeded(n) {
  const x = Math.sin(n * 173.3 + 53.1) * 43758.5453123;
  return x - Math.floor(x);
}

const STEAM_PUFFS = Array.from({ length: 54 }, (_, i) => ({
  u: i / 54,
  jitterX: (seeded(i + 1) - 0.5) * 38,
  rise: 18 + seeded(i + 201) * 110,
  rad: 38 + seeded(i + 401) * 74,
  warm: seeded(i + 601) > 0.72,
}));

const WHITE_CAPS = Array.from({ length: 34 }, (_, i) => ({
  x: seeded(i + 801) * 1280,
  y: 422 + Math.pow(seeded(i + 901), 1.35) * 204, // stay cleanly above bottom caption band
  len: 20 + seeded(i + 1001) * 62,
  alpha: 0.14 + seeded(i + 1101) * 0.3,
}));

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  canvas.style.width = `${cw}px`;
  canvas.style.height = `${ch}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function toScreenSlice(sx, sy) {
  const scale = Math.max(cw / 1280, ch / 720);
  const ox = (cw - 1280 * scale) / 2;
  const oy = (ch - 720 * scale) / 2;
  return { x: ox + sx * scale, y: oy + sy * scale, s: scale };
}

function blitSteam(sprite, sx, sy, rad, alpha) {
  if (alpha <= 0.01) return;
  const pt = toScreenSlice(sx, sy);
  const d = rad * 2 * pt.s;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(sprite, pt.x - d / 2, pt.y - d / 2, d, d);
}

function drawAtmosphere(p, shuttleX, strokeIntensity, launchP) {
  ctx.clearRect(0, 0, cw, ch);

  // Subtle North Atlantic ocean swell whitecaps (kept above caption band)
  ctx.lineCap = 'round';
  for (let i = 0; i < WHITE_CAPS.length; i++) {
    const wc = WHITE_CAPS[i];
    const x = ((wc.x - p * 48 * (0.4 + (wc.y - 408) / 260)) % 1340 + 1340) % 1340 - 30;
    const pt = toScreenSlice(x, wc.y);
    ctx.strokeStyle = `rgba(218, 228, 235, ${wc.alpha.toFixed(3)})`;
    ctx.lineWidth = (1.1 + ((wc.y - 408) / 260) * 1.3) * pt.s;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + wc.len * pt.s, pt.y);
    ctx.stroke();
  }

  // Soft billowing superheated steam haze along the deck track groove (behind hero jet!)
  const steamStart = 208;
  const steamEnd = Math.min(902, shuttleX + 24);
  const span = Math.max(40, steamEnd - steamStart);

  for (let i = 0; i < STEAM_PUFFS.length; i++) {
    const sp = STEAM_PUFFS[i];
    const sx = steamStart + sp.u * span + sp.jitterX * 0.4;
    if (sx < 185 || sx > 965) continue;

    const behindFactor = 1 - sp.u * 0.35;
    let rise = sp.rise * (0.28 + strokeIntensity * 0.92) * behindFactor;
    let alpha = (0.34 + strokeIntensity * 0.62) * (0.65 + (1 - sp.u) * 0.35);
    let r = sp.rad * (0.62 + strokeIntensity * 0.68);

    if (p > 0.72) {
      const fade = clamp((p - 0.72) / 0.28);
      rise *= lerp(1.0, 0.36, fade);
      alpha *= lerp(1.0, 0.48, fade);
      r *= lerp(1.0, 0.7, fade);
    }

    const sy = 482 - rise * 0.72 - Math.sin(sp.u * 12 + p * 10) * 8;
    const sprite = sp.warm && p < 0.32 ? WARM_STEAM : WHITE_STEAM;
    blitSteam(sprite, sx, sy, r, alpha);
  }

  // Swirling warm-to-white plume rising off the raised deflector face
  if (p < 0.56) {
    const defStrength = clamp(1 - p / 0.56);
    for (let i = 0; i < 14; i++) {
      const f = i / 14;
      const sx = 186 - f * 96 - p * 36;
      const sy = 468 - f * 155 - Math.sin(f * 5) * 10;
      const sprite = i < 5 ? WARM_STEAM : WHITE_STEAM;
      blitSteam(sprite, sx, sy, 36 + f * 58, defStrength * (0.72 - f * 0.4));
    }
  }

  // Lingering ocean breeze steam drift spilling past cantilevered bow lip
  if (launchP > 0.04) {
    for (let i = 0; i < 10; i++) {
      const f = i / 10;
      const sx = 898 + f * 128 * launchP;
      const sy = 482 - f * 26 + Math.sin(f * 5 + p * 8) * 6;
      blitSteam(WHITE_STEAM, sx, sy, 28 + f * 44, 0.62 * (1 - f * 0.8));
    }
  }

  ctx.globalAlpha = 1;
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInQuad(t) {
  return t * t;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function render(progress) {
  const p = clamp(progress);

  let jetX = 330;
  let jetY = 470;
  let jetRot = 1.5;
  let shuttleX = 382;
  let jbdAngle = 54;
  let strokeIntensity = 0.2;
  let launchP = 0;
  let gearOpacity = 1;
  let airspeed = 0;
  let strokeFt = 0;

  if (p < 0.14) {
    const k = p / 0.14;
    jetX = 330;
    jetY = 470;
    jetRot = lerp(1.6, 0.8, k);
    shuttleX = 382;
    jbdAngle = 54;
    strokeIntensity = lerp(0.18, 0.45, k);
    airspeed = Math.round(lerp(0, 12, k));
    strokeFt = 0;
  } else if (p < 0.68) {
    const k = (p - 0.14) / 0.54;
    const accel = 0.42 * k + 0.58 * easeInQuad(k);
    jetX = lerp(330, 902, accel);
    jetY = 470 - Math.sin(k * Math.PI) * 2.5;
    jetRot = lerp(0.8, -2.5, k);
    shuttleX = Math.min(896, jetX + 52);
    jbdAngle = 54;
    strokeIntensity = Math.sin(k * Math.PI) * 0.92 + 0.28;
    airspeed = Math.round(lerp(12, 148, accel));
    strokeFt = Math.round(lerp(0, 300, accel));
  } else {
    launchP = (p - 0.68) / 0.32;
    const e = easeInOut(launchP);
    jetX = lerp(902, 1098, e);
    jetY = lerp(470, 276, e);
    jetRot = lerp(-2.5, -17.5, e);
    shuttleX = 892;
    jbdAngle = lerp(54, 0, easeInOut(clamp((p - 0.72) / 0.24)));
    strokeIntensity = lerp(0.45, 0.08, e);
    gearOpacity = clamp(1 - launchP * 2.4);
    airspeed = Math.round(lerp(148, 174, e));
    strokeFt = 300;
  }

  const kickY = strokeIntensity > 0.65 ? Math.sin(p * 120) * 1.2 : 0;
  deckSvg.style.transform = `translate3d(0, ${kickY.toFixed(2)}px, 0)`;
  heroSvg.style.transform = `translate3d(0, ${kickY.toFixed(2)}px, 0)`;

  jbdPanel.setAttribute('transform', `rotate(${jbdAngle.toFixed(1)})`);
  const rad = (jbdAngle * Math.PI) / 180;
  jbdStrut.setAttribute('x2', (-56 * Math.cos(rad)).toFixed(1));
  jbdStrut.setAttribute('y2', (-56 * Math.sin(rad)).toFixed(1));
  jbdStrut.setAttribute('opacity', jbdAngle > 4 ? '1' : '0');
  jbdSplashPoly.setAttribute('opacity', clamp((1 - p / 0.62) * 0.78).toFixed(2));

  shuttleGroup.setAttribute('transform', `translate(${shuttleX.toFixed(1)}, 490)`);
  jetGroup.setAttribute(
    'transform',
    `translate(${jetX.toFixed(1)}, ${jetY.toFixed(1)}) rotate(${jetRot.toFixed(1)})`
  );
  landingGear.setAttribute('opacity', gearOpacity.toFixed(2));

  const plumeScaleX = lerp(0.85, 2.25, strokeIntensity);
  plumeOuter.setAttribute('rx', (58 * plumeScaleX).toFixed(1));
  plumeOuter.setAttribute('cx', (-88 - 52 * plumeScaleX).toFixed(1));
  plumeCore.setAttribute('rx', (30 * plumeScaleX).toFixed(1));
  plumeCore.setAttribute('cx', (-88 - 26 * plumeScaleX).toFixed(1));

  const streakOp = clamp(Math.sin(clamp((p - 0.16) / 0.54) * Math.PI) * 0.95);
  speedLines.setAttribute('opacity', (p > 0.16 && p < 0.7 ? streakOp : 0).toFixed(2));
  speedLines.setAttribute('transform', `translate(${lerp(-140, 290, clamp((p - 0.16) / 0.54)).toFixed(1)}, 0)`);
  jetGhost.setAttribute('opacity', (p > 0.22 && p < 0.68 ? streakOp * 0.75 : 0).toFixed(2));
  jetGhost.setAttribute(
    'transform',
    `translate(${(jetX - 88).toFixed(1)}, ${jetY.toFixed(1)}) rotate(${jetRot.toFixed(1)})`
  );
  vaporCollar.setAttribute('opacity', (p > 0.32 && p < 0.66 ? streakOp * 0.48 : 0).toFixed(2));

  const cOp = clamp((launchP - 0.08) * 1.6);
  contrails.setAttribute('opacity', cOp.toFixed(2));
  const tailX = jetX - 42;
  const tailY = jetY + 14;
  contrailTop.setAttribute('d', `M902 470 Q${lerp(902, tailX, 0.52).toFixed(0)} ${lerp(470, tailY, 0.38).toFixed(0)} ${tailX.toFixed(0)} ${tailY.toFixed(0)}`);
  contrailBot.setAttribute('d', `M898 476 Q${lerp(898, tailX, 0.5).toFixed(0)} ${lerp(476, tailY + 10, 0.38).toFixed(0)} ${(tailX + 4).toFixed(0)} ${(tailY + 9).toFixed(0)}`);

  mStroke.textContent = p >= 0.72 ? 'OFF DECK' : `${String(strokeFt).padStart(3, '0')} FT`;
  mSpeed.textContent = `${String(airspeed).padStart(3, '0')} KTS`;
  mJbd.textContent = jbdAngle < 4 ? '0° FLAT' : `${Math.round(jbdAngle)}° UP`;
  strokeFill.style.transform = `scaleX(${p.toFixed(4)})`;

  let phaseIdx = 0;
  if (p < 0.18) {
    phaseIdx = 0;
    stageName.textContent = '01 · Tensioned on the shuttle';
    stageDetail.textContent = 'Afterburners light against the raised armored deflector while pre-launch steam vents from the seam.';
  } else if (p < 0.66) {
    phaseIdx = 1;
    stageName.textContent = '02 · The two-second stroke';
    stageDetail.textContent = 'Superheated steam erupts out of the track groove as the jet streaks past four Gs toward the bow.';
  } else if (p < 0.84) {
    phaseIdx = 2;
    stageName.textContent = '03 · Bow release over open water';
    stageDetail.textContent = 'Gear tucks inside the belly as the empty shuttle hits the bow waterbrake and contrails bloom.';
  } else {
    phaseIdx = 3;
    stageName.textContent = '04 · Deflector flat, deck clear';
    stageDetail.textContent = 'The armored jet blast deflector folds flush with the flight deck while lingering steam drifts across the bow.';
  }
  ticks.forEach((t, idx) => t.classList.toggle('active', idx === phaseIdx));

  drawAtmosphere(p, shuttleX, strokeIntensity, launchP);
}

resizeCanvas();
window.addEventListener('resize', () => {
  resizeCanvas();
  render(state.p);
});

const state = { p: 0 };
render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.5);
} else {
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
  tl.to(state, {
    p: 1,
    duration: 1,
    ease: 'none',
    onUpdate: () => render(state.p),
  });
}
