import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const WORD = 'AFTERGLOW';
const glowWord = document.getElementById('glow-word');
const wallDark = document.getElementById('wall-dark');
const floorDark = document.getElementById('floor-dark');
const floorReflection = document.getElementById('floor-reflection');
const daySpots = document.getElementById('day-spots');
const uvTube = document.getElementById('uv-tube');
const uvCone = document.getElementById('uv-cone');
const uvLed = document.getElementById('uv-led');
const lampStatus = document.getElementById('lamp-status');
const ghostVarnish = document.getElementById('ghost-varnish');
const uvRevealMask = document.getElementById('uv-reveal-mask');
const muralSub = document.getElementById('mural-sub');
const chipLeft = document.getElementById('chip-left');
const chipRight = document.getElementById('chip-right');
const placard = document.getElementById('placard');
const placardTitle = document.getElementById('placard-title');
const placardBody = document.getElementById('placard-body');
const spectrum = document.getElementById('spectrum');
const valDay = document.getElementById('val-day');
const barDay = document.getElementById('bar-day');
const valUv = document.getElementById('val-uv');
const barUv = document.getElementById('bar-uv');
const valEm = document.getElementById('val-em');
const paintCanvas = document.getElementById('paint-canvas');
const pCtx = paintCanvas.getContext('2d');

const letterEls = WORD.split('').map((ch, i) => {
  const span = document.createElement('span');
  // Alternate painterly magenta & acid-green rhythm across the word
  const isGreen = i === 1 || i === 4 || i === 5 || i === 8;
  span.className = isGreen ? 'glow-letter green' : 'glow-letter';
  span.textContent = ch;
  glowWord.appendChild(span);
  return { el: span, isGreen, idx: i };
});

// Pre-seeded brush strokes & perimeter phosphor splatters (behind letters, never blocking text)
const strokes = [
  { x: 0.08, y: 0.25, w: 0.34, h: 0.055, color: '#ff1eb8', alpha: 0.22 },
  { x: 0.48, y: 0.21, w: 0.44, h: 0.048, color: '#38ff8c', alpha: 0.20 },
  { x: 0.14, y: 0.78, w: 0.38, h: 0.05, color: '#38ff8c', alpha: 0.22 },
  { x: 0.56, y: 0.79, w: 0.32, h: 0.046, color: '#ff1eb8', alpha: 0.24 },
];

const specks = Array.from({ length: 42 }, (_, i) => {
  const s1 = Math.sin(i * 19.31 + 1.2) * 43758.5453;
  const s2 = Math.sin(i * 41.73 + 3.7) * 29483.1243;
  const s3 = Math.sin(i * 7.91 + 9.1) * 15842.9876;
  const fx = s1 - Math.floor(s1);
  // Keep specks around top/bottom/side margins so letterforms stay razor crisp
  const edgeY = (i % 2 === 0 ? 0.06 + (s2 - Math.floor(s2)) * 0.18 : 0.78 + (s2 - Math.floor(s2)) * 0.16);
  return {
    x: 0.03 + fx * 0.94,
    y: edgeY,
    r: 1.5 + (s3 - Math.floor(s3)) * 3.8,
    green: i % 2 === 0,
  };
});

function resizePaintCanvas() {
  const rect = paintCanvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = Math.max(320, Math.round(rect.width));
  const h = Math.max(160, Math.round(rect.height));
  paintCanvas.width = Math.round(w * dpr);
  paintCanvas.height = Math.round(h * dpr);
  pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawPaintLayer(w, h);
}

function drawPaintLayer(w, h) {
  // Keep specks inside visible height and around margins
  pCtx.clearRect(0, 0, w, h);

  // Soft ambient dual-pigment UV wall bloom as wide horizontal ellipses (fade to 0 well inside canvas bounds)
  pCtx.save();
  pCtx.translate(w * 0.34, h * 0.50);
  pCtx.scale(1, 0.42);
  const gMag = pCtx.createRadialGradient(0, 0, 12, 0, 0, w * 0.24);
  gMag.addColorStop(0, 'rgba(255, 30, 184, 0.38)');
  gMag.addColorStop(0.55, 'rgba(255, 30, 184, 0.10)');
  gMag.addColorStop(1, 'rgba(255, 30, 184, 0)');
  pCtx.fillStyle = gMag;
  pCtx.fillRect(-w * 0.26, -w * 0.26, w * 0.52, w * 0.52);
  pCtx.restore();

  pCtx.save();
  pCtx.translate(w * 0.66, h * 0.50);
  pCtx.scale(1, 0.42);
  const gGrn = pCtx.createRadialGradient(0, 0, 12, 0, 0, w * 0.24);
  gGrn.addColorStop(0, 'rgba(56, 255, 140, 0.34)');
  gGrn.addColorStop(0.55, 'rgba(56, 255, 140, 0.10)');
  gGrn.addColorStop(1, 'rgba(56, 255, 140, 0)');
  pCtx.fillStyle = gGrn;
  pCtx.fillRect(-w * 0.26, -w * 0.26, w * 0.52, w * 0.52);
  pCtx.restore();

  // Horizontal dry-brush fluorescent swipes flanking above and below the word
  strokes.forEach((st) => {
    pCtx.save();
    pCtx.globalAlpha = st.alpha;
    pCtx.fillStyle = st.color;
    const x = w * 0.11 + st.x * (w * 0.78);
    const y = h * 0.18 + st.y * (h * 0.64);
    const sw = st.w * (w * 0.78);
    const sh = st.h * (h * 0.64);
    pCtx.beginPath();
    pCtx.roundRect(x, y, sw, sh, sh * 0.5);
    pCtx.fill();
    pCtx.restore();
  });

  // Perimeter micro splatters
  specks.forEach((sp) => {
    pCtx.fillStyle = sp.green ? 'rgba(56, 255, 140, 0.78)' : 'rgba(255, 30, 184, 0.78)';
    pCtx.beginPath();
    pCtx.arc(w * 0.11 + sp.x * (w * 0.78), h * 0.18 + sp.y * (h * 0.64), sp.r, 0, Math.PI * 2);
    pCtx.fill();
  });
}

function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));

  // Story envelope:
  // 0.00 - 0.14: Blank daylight gallery wall
  // 0.14 - 0.38: Room blacks out; UV tube snaps on
  // 0.30 - 0.62: UV flood sweeps left→right igniting magenta & acid-green paint
  // 0.62 - 0.80: Full blazing fluorescent word (stop 2 at 0.72)
  // 0.80 - 1.00: Daylight washes back and erases wall back to blank plaster

  const blackoutIn = smooth(0.12, 0.34, clamped);
  const blackoutOut = smooth(0.80, 0.98, clamped);
  const dark = blackoutIn * (1 - blackoutOut);

  const uvIn = smooth(0.24, 0.58, clamped);
  const uvOut = smooth(0.79, 0.95, clamped);
  const uvPower = uvIn * (1 - uvOut);

  const sweepIn = smooth(0.28, 0.62, clamped);
  const sweepOut = smooth(0.80, 0.95, clamped);
  const revealPct = sweepIn * 100 * (1 - sweepOut);

  // Room lighting layers
  wallDark.style.opacity = dark.toFixed(3);
  floorDark.style.opacity = dark.toFixed(3);
  daySpots.style.opacity = (1 - dark * 0.96).toFixed(3);
  ghostVarnish.style.opacity = (1 - dark * 0.95).toFixed(3);

  // Overhead UV-A tube ignition
  if (uvPower > 0.04) {
    uvTube.style.background = `linear-gradient(90deg, #b694ff, #efe6ff 50%, #9b6cff)`;
    uvTube.style.boxShadow =
      `0 0 ${(14 + uvPower * 24).toFixed(0)}px rgba(152, 92, 255, ${(0.55 + uvPower * 0.45).toFixed(2)}), ` +
      `0 0 ${(32 + uvPower * 58).toFixed(0)}px rgba(110, 56, 255, ${(0.4 + uvPower * 0.45).toFixed(2)})`;
  } else {
    uvTube.style.background = '#3a344c';
    uvTube.style.boxShadow = 'none';
  }

  uvCone.style.opacity = (uvPower * 0.92).toFixed(3);
  floorReflection.style.opacity = (uvPower * 0.95).toFixed(3);

  // Feathered horizontal UV sweep mask across mural & text (eliminates hard rectangular clip edge)
  const featherStart = Math.max(0, revealPct - 6);
  const featherEnd = Math.min(100, revealPct + 10);
  if (revealPct >= 99) {
    uvRevealMask.style.webkitMaskImage = 'none';
    uvRevealMask.style.maskImage = 'none';
  } else {
    const grad = `linear-gradient(90deg, #000 0%, #000 ${featherStart.toFixed(1)}%, transparent ${featherEnd.toFixed(1)}%)`;
    uvRevealMask.style.webkitMaskImage = grad;
    uvRevealMask.style.maskImage = grad;
  }
  uvRevealMask.style.opacity = uvPower > 0.02 ? '1' : '0';

  // Per-letter fluorescent bloom & ignition flicker right at sweep wavefront
  const sweepPos = sweepIn * WORD.length;
  letterEls.forEach(({ el, isGreen, idx }) => {
    const dist = sweepPos - idx;
    const ignited = Math.max(0, Math.min(1, dist * 1.6)) * (1 - sweepOut);
    const bloom = 12 + ignited * 34;
    const core = isGreen ? 'rgba(56, 255, 140, 0.95)' : 'rgba(255, 30, 184, 0.95)';
    const outer = isGreen ? 'rgba(56, 255, 140, 0.55)' : 'rgba(255, 30, 184, 0.55)';
    el.style.opacity = (0.12 + ignited * 0.88).toFixed(3);
    el.style.color = isGreen ? '#5dff9f' : '#ff47c6';
    el.style.textShadow =
      ignited > 0.1
        ? `0 0 ${Math.round(bloom * 0.35)}px ${core}, 0 0 ${Math.round(bloom)}px ${outer}`
        : 'none';
    el.style.transform = `translateY(${((1 - ignited) * 6).toFixed(1)}px)`;
  });

  muralSub.style.opacity = smooth(0.55, 0.70, clamped) * (1 - sweepOut);

  // Adapt gallery UI chips & wall placard between daylight and UV darkroom modes
  const isDarkUi = dark > 0.45;
  const chipBg = isDarkUi ? 'rgba(18, 12, 34, 0.86)' : 'rgba(246, 243, 236, 0.82)';
  const chipBorder = isDarkUi ? 'rgba(168, 128, 255, 0.36)' : 'rgba(28, 26, 22, 0.18)';
  const chipInk = isDarkUi ? '#f2edff' : '#1c1a16';

  [chipLeft, chipRight].forEach((el) => {
    el.style.background = chipBg;
    el.style.borderColor = chipBorder;
    el.style.color = chipInk;
  });

  placard.style.background = isDarkUi ? 'rgba(14, 10, 26, 0.82)' : 'rgba(248, 246, 240, 0.88)';
  placard.style.borderColor = chipBorder;
  placard.style.color = chipInk;
  placardBody.style.color = isDarkUi ? 'rgba(232, 224, 255, 0.78)' : 'rgba(28, 26, 22, 0.72)';

  spectrum.style.background = isDarkUi ? 'rgba(14, 10, 26, 0.82)' : 'rgba(248, 246, 240, 0.84)';
  spectrum.style.borderColor = chipBorder;
  spectrum.style.color = chipInk;

  // Dynamic status copy
  const dayPct = Math.round((1 - dark) * 100);
  const uvPct = Math.round(uvPower * 100);
  valDay.textContent = `${dayPct}%`;
  barDay.style.width = `${dayPct}%`;
  valUv.textContent = `${uvPct}%`;
  barUv.style.width = `${uvPct}%`;

  if (uvPower > 0.82) {
    uvLed.style.background = '#38ff8c';
    uvLed.style.boxShadow = '0 0 10px #38ff8c';
    lampStatus.textContent = 'UV Flood · 365 nm Active';
    placardTitle.textContent = 'Afterglow (Excited)';
    valEm.textContent = '520 / 618 nm';
    valEm.style.color = '#ff47c6';
  } else if (uvPower > 0.12) {
    uvLed.style.background = '#a774ff';
    uvLed.style.boxShadow = '0 0 10px #a774ff';
    lampStatus.textContent = clamped < 0.75 ? 'Blacklight Snap · Igniting' : 'Daylight Returning';
    placardTitle.textContent = 'Fluorescence Sweep';
    valEm.textContent = clamped < 0.75 ? 'Rising' : 'Fading';
    valEm.style.color = '#a774ff';
  } else {
    uvLed.style.background = '#b9a98e';
    uvLed.style.boxShadow = 'none';
    lampStatus.textContent = 'Daylight · 5200K';
    placardTitle.textContent = 'Untitled (Plaster)';
    valEm.textContent = 'Blank';
    valEm.style.color = '';
  }
}

resizePaintCanvas();
render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.72);
} else {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => {
  resizePaintCanvas();
  render(reduced ? 0.72 : ScrollTrigger.getAll()[0]?.progress ?? 0);
});
