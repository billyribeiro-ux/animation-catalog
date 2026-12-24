import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const CRANK_TURNS = 1080;
const ROLL_DISTANCE = 155;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const els = {
  carGroup: document.getElementById('carGroup'),
  chassisBody: document.getElementById('chassisBody'),
  crankArm: document.getElementById('crankArm'),
  crankBlur: document.getElementById('crankBlur'),
  crankDriver: document.getElementById('crankDriver'),
  driverArm: document.getElementById('driverArm'),
  driverHand: document.getElementById('driverHand'),
  driverHead: document.getElementById('driverHead'),
  seatedDriver: document.getElementById('seatedDriver'),
  wheelRear: document.getElementById('wheelRear'),
  wheelFront: document.getElementById('wheelFront'),
  lampBeams: document.getElementById('lampBeams'),
  lampFlare: document.getElementById('lampFlare'),
  lampLens: document.getElementById('lampLens'),
  cowlGlow: document.getElementById('cowlGlow'),
  groundLightPool: document.getElementById('groundLightPool'),
  backfireBurst: document.getElementById('backfireBurst'),
  louverGlow: document.getElementById('louverGlow'),
  rollStreaks: document.getElementById('rollStreaks'),
  copy0: document.getElementById('copy0'),
  copy1: document.getElementById('copy1'),
  copy2: document.getElementById('copy2'),
  statusText: document.getElementById('statusText'),
  statusDot: document.getElementById('statusDot'),
  valPsi: document.getElementById('valPsi'),
  valRpm: document.getElementById('valRpm'),
  valGas: document.getElementById('valGas'),
  rulerFill: document.getElementById('rulerFill'),
  pctTag: document.getElementById('pctTag'),
  canvas: document.getElementById('smokeCanvas'),
};

const ctx = els.canvas.getContext('2d');
let cw = 1280;
let ch = 720;
let dpr = 1;

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = window.innerWidth;
  ch = window.innerHeight;
  els.canvas.width = Math.round(cw * dpr);
  els.canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Pre-baked offscreen smoke puff sprite (avoids per-particle radial gradient allocations)
const puffSprite = document.createElement('canvas');
puffSprite.width = 96;
puffSprite.height = 96;
{
  const pctx = puffSprite.getContext('2d');
  const g = pctx.createRadialGradient(48, 48, 4, 48, 48, 46);
  g.addColorStop(0, 'rgba(232, 222, 200, 0.72)');
  g.addColorStop(0.45, 'rgba(185, 170, 146, 0.34)');
  g.addColorStop(1, 'rgba(120, 108, 92, 0)');
  pctx.fillStyle = g;
  pctx.fillRect(0, 0, 96, 96);
}

const sootSprite = document.createElement('canvas');
sootSprite.width = 96;
sootSprite.height = 96;
{
  const sctx = sootSprite.getContext('2d');
  const g = sctx.createRadialGradient(48, 48, 4, 48, 48, 46);
  g.addColorStop(0, 'rgba(255, 172, 76, 0.78)');
  g.addColorStop(0.35, 'rgba(188, 76, 26, 0.44)');
  g.addColorStop(1, 'rgba(50, 28, 18, 0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, 96, 96);
}

// Deterministic puff layout from progress so programmatic scroll renders cleanly
const puffSeeds = Array.from({ length: 18 }, (_, i) => ({
  offset: i / 18,
  rise: 18 + (i * 29) % 42,
  drift: 70 + (i * 53) % 180,
  size: 28 + (i * 19) % 48,
  jitterY: ((i * 37) % 24) - 12,
}));

function mapViewToCanvas(vx, vy) {
  // SVG uses preserveAspectRatio="xMidYMid slice" with viewBox 1280x720
  const scale = Math.max(cw / 1280, ch / 720);
  const ox = (cw - 1280 * scale) * 0.5;
  const oy = (ch - 720 * scale) * 0.5;
  return { x: ox + vx * scale, y: oy + vy * scale, scale };
}

function drawSmoke(p) {
  ctx.clearRect(0, 0, cw, ch);
  // Tailpipe exit in viewBox coords follows carGroup translation
  const rollX = gsap.utils.clamp(0, 1, (p - 0.62) / 0.38) * ROLL_DISTANCE;
  const tail = mapViewToCanvas(240 + rollX + 34, 260 + 242);

  // Backfire fiery soot puffs near mid (0.30..0.70)
  const backfireAmt = p > 0.25 && p < 0.72 ? Math.sin(((p - 0.25) / 0.47) * Math.PI) : 0;
  if (backfireAmt > 0.02) {
    for (let i = 0; i < 8; i++) {
      const f = i / 8;
      const dist = (18 + f * 155) * tail.scale * (0.45 + 0.55 * backfireAmt);
      const sz = (36 + f * 78) * tail.scale;
      ctx.globalAlpha = backfireAmt * (1 - f * 0.65) * 0.75;
      ctx.drawImage(
        i < 3 ? sootSprite : puffSprite,
        tail.x - dist - sz * 0.5,
        tail.y - (f * 26 + Math.sin(i * 2.1) * 14) * tail.scale - sz * 0.5,
        sz,
        sz
      );
    }
  }

  // Steady white-cream exhaust chug trail during running / roll-off (0.62..1.0)
  const runAmt = gsap.utils.clamp(0, 1, (p - 0.58) / 0.32);
  if (runAmt > 0.02) {
    for (let i = 0; i < puffSeeds.length; i++) {
      const s = puffSeeds[i];
      const age = (s.offset + (p - 0.58) * 1.45) % 1;
      const px = tail.x - (age * (260 + s.drift * 0.45)) * tail.scale;
      const py = tail.y - (age * s.rise + s.jitterY * age) * tail.scale;
      const sz = (s.size + age * 82) * tail.scale;
      ctx.globalAlpha = runAmt * Math.sin(age * Math.PI) * 0.46;
      ctx.drawImage(puffSprite, px - sz * 0.5, py - sz * 0.5, sz, sz);
    }
  }

  // Subtle brass dust motes catching light when headlamps flare
  if (p > 0.7) {
    const beamAmt = (p - 0.7) / 0.3;
    ctx.fillStyle = '#fff5cf';
    for (let i = 0; i < 16; i++) {
      const mx = 805 + rollX + ((i * 61) % 300);
      const my = 320 + ((i * 43) % 185);
      const pt = mapViewToCanvas(mx, my);
      ctx.globalAlpha = beamAmt * (0.2 + ((i * 17) % 5) * 0.09);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, (1.4 + (i % 3) * 0.7) * pt.scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
}

const state = { p: 0 };

function applyProgress(p) {
  state.p = p;
  const clamped = gsap.utils.clamp(0, 1, p);

  // Copy transitions (3 distinct chapters)
  const c0 = gsap.utils.clamp(0, 1, 1 - (clamped - 0.18) / 0.14);
  const c1 = clamped < 0.5 ? gsap.utils.clamp(0, 1, (clamped - 0.28) / 0.14) : gsap.utils.clamp(0, 1, 1 - (clamped - 0.6) / 0.14);
  const c2 = gsap.utils.clamp(0, 1, (clamped - 0.68) / 0.16);
  gsap.set(els.copy0, { opacity: c0, y: (1 - c0) * -10 });
  gsap.set(els.copy1, { opacity: c1, y: (1 - c1) * 10 });
  gsap.set(els.copy2, { opacity: c2, y: (1 - c2) * 10 });

  // Crank blur & spin peaking at mid (0.45..0.58)
  const blurAmt = clamped < 0.52 ? gsap.utils.clamp(0, 1, (clamped - 0.12) / 0.28) : gsap.utils.clamp(0, 1, 1 - (clamped - 0.58) / 0.18);
  gsap.set(els.crankBlur, { opacity: blurAmt, rotation: clamped * CRANK_TURNS * 0.65, svgOrigin: '0 0' });
  gsap.set(els.crankArm, { rotation: clamped * CRANK_TURNS, opacity: 1 - blurAmt * 0.45, svgOrigin: '0 0' });

  // Backfire kick around 0.34..0.64 (peaks at 0.50!)
  const kick = clamped > 0.3 && clamped < 0.7 ? Math.sin(((clamped - 0.3) / 0.4) * Math.PI) : 0;
  gsap.set(els.backfireBurst, {
    opacity: kick * 0.96,
    scale: 0.45 + kick * 0.75,
    transformOrigin: '0 0',
  });
  gsap.set(els.louverGlow, { opacity: gsap.utils.clamp(0, 1, kick * 0.9 + (clamped - 0.65) * 1.4) });

  // Chassis shudders back/up slightly on backfire, then idles cleanly
  const rollP = gsap.utils.clamp(0, 1, (clamped - 0.62) / 0.38);
  const easedRoll = rollP * rollP * (3 - 2 * rollP);
  const rollX = easedRoll * ROLL_DISTANCE;
  const kickY = -kick * 6;
  const kickRot = -kick * 1.1;
  gsap.set(els.carGroup, { x: 240 + rollX, y: 260 });
  gsap.set(els.chassisBody, { y: kickY, rotation: kickRot, transformOrigin: '290 220' });

  // Artillery wheels rotate forward as car rolls off
  const wheelDeg = easedRoll * 260;
  gsap.set(els.wheelRear, { rotation: wheelDeg, svgOrigin: '0 0' });
  gsap.set(els.wheelFront, { rotation: wheelDeg, svgOrigin: '0 0' });

  // Standing driver: leans in at 0%, recoils back from kick at 50%, steps away/exits right for seated silhouette at 100%
  const exitP = gsap.utils.clamp(0, 1, (clamped - 0.62) / 0.22);
  const recoilX = kick * 42;
  const recoilRot = kick * 9;
  gsap.set(els.crankDriver, {
    x: 838 + recoilX + exitP * 90,
    y: 376 - kick * 8,
    rotation: recoilRot,
    opacity: 1 - exitP,
    transformOrigin: '14 176',
  });
  gsap.set(els.driverHead, { rotation: -kick * 14, transformOrigin: '0 10' });

  // Seated driver fades in cleanly inside the cockpit once engine catches
  gsap.set(els.seatedDriver, { opacity: gsap.utils.clamp(0, 1, (clamped - 0.66) / 0.18) });

  // Acetylene headlamps flare dramatically in Stage 3 (0.64..1.0)
  const flare = gsap.utils.clamp(0, 1, (clamped - 0.62) / 0.28);
  gsap.set(els.lampBeams, { opacity: flare });
  gsap.set(els.lampFlare, { opacity: flare * 0.96, scale: 0.4 + flare * 0.8, transformOrigin: '30 18' });
  gsap.set(els.lampLens, { fill: flare > 0.2 ? '#ffffff' : '#d9cca8', opacity: 0.55 + flare * 0.45 });
  gsap.set(els.cowlGlow, { opacity: 0.25 + flare * 0.75 });
  gsap.set(els.groundLightPool, { opacity: flare * 0.48, x: rollX * 0.65 });
  gsap.set(els.rollStreaks, { opacity: gsap.utils.clamp(0, 1, (clamped - 0.78) / 0.2) * 0.85 });

  // Status readout & HUD gauges
  if (clamped < 0.34) {
    els.statusText.textContent = '01 · Crank Engaged';
    els.statusDot.style.background = '#c9973b';
  } else if (clamped < 0.68) {
    els.statusText.textContent = '02 · Backfire Kick';
    els.statusDot.style.background = '#ff6b2b';
  } else {
    els.statusText.textContent = '03 · Engine Running';
    els.statusDot.style.background = '#fff3b8';
  }

  const psi = Math.round(18 + clamped * 54 + kick * 14);
  const rpm = clamped < 0.22 ? 0 : clamped < 0.64 ? Math.round(45 + ((clamped - 0.22) / 0.42) * 280) : Math.round(360 + (clamped - 0.64) * 980);
  els.valPsi.textContent = `${psi} PSI`;
  els.valRpm.textContent = `${rpm} RPM`;
  els.valGas.textContent = flare < 0.15 ? 'UNLIT' : flare < 0.65 ? 'IGNITING' : 'FULL FLARE';
  gsap.set(els.rulerFill, { scaleX: clamped });
  els.pctTag.textContent = `${Math.round(clamped * 100)}%`;

  drawSmoke(clamped);
}

resizeCanvas();
window.addEventListener('resize', () => {
  resizeCanvas();
  applyProgress(state.p);
});

if (reducedMotion) {
  applyProgress(1);
} else {
  applyProgress(0);
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyProgress(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
