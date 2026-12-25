import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Knobs
const SCRUB = 0.6;
const DOT_CELL = 5;

const guides = document.getElementById('guides');
const masthead = document.getElementById('masthead');
const dateBand = document.getElementById('date-band');
const doubleRule = document.getElementById('double-rule');
const leadKicker = document.getElementById('lead-kicker');
const leadHeadline = document.getElementById('lead-headline');
const leadDeck = document.getElementById('lead-deck');
const colRules = Array.from(document.querySelectorAll('.col-rule'));
const copyCols = Array.from(document.querySelectorAll('.copy-col'));
const plateSlot = document.getElementById('plate-slot');
const plateGhost = document.getElementById('plate-ghost');
const halftoneCanvas = document.getElementById('halftone-canvas');
const folio = document.getElementById('sheet-folio');
const phaseLabel = document.getElementById('phase-label');
const stagePct = document.getElementById('stage-pct');
const progressFill = document.getElementById('progress-fill');

// Procedurally paint an 85-LPI monochrome halftone engraving of a steel arch bridge
function drawHalftoneBridge(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ox = off.getContext('2d');

  // Sky luminance gradient (darker dramatic horizon band behind arch)
  const sky = ox.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, '#c8c8c8');
  sky.addColorStop(0.55, '#efefef');
  sky.addColorStop(1, '#d6d6d6');
  ox.fillStyle = sky;
  ox.fillRect(0, 0, w, h * 0.72);

  // Soft low morning sun disk behind the arch crown
  const sun = ox.createRadialGradient(w * 0.52, h * 0.48, 8, w * 0.52, h * 0.48, 125);
  sun.addColorStop(0, '#ffffff');
  sun.addColorStop(0.5, '#f4f4f4');
  sun.addColorStop(1, 'rgba(220,220,220,0)');
  ox.fillStyle = sun;
  ox.fillRect(0, 0, w, h * 0.72);

  // Distant harbor hills silhouette
  ox.fillStyle = '#999999';
  ox.beginPath();
  ox.moveTo(0, h * 0.72);
  ox.lineTo(0, h * 0.62);
  ox.quadraticCurveTo(w * 0.16, h * 0.54, w * 0.34, h * 0.64);
  ox.quadraticCurveTo(w * 0.62, h * 0.57, w * 0.85, h * 0.60);
  ox.lineTo(w, h * 0.56);
  ox.lineTo(w, h * 0.72);
  ox.closePath();
  ox.fill();

  // Water surface gradient + rippled reflections
  const water = ox.createLinearGradient(0, h * 0.72, 0, h);
  water.addColorStop(0, '#5a5a5a');
  water.addColorStop(0.28, '#7a7a7a');
  water.addColorStop(1, '#262626');
  ox.fillStyle = water;
  ox.fillRect(0, h * 0.72, w, h * 0.28);

  // Light water sheen ribbons
  ox.fillStyle = 'rgba(240,240,240,0.42)';
  for (let i = 0; i < 16; i++) {
    const ry = h * 0.74 + i * 3.8;
    const rw = 160 - i * 4;
    ox.fillRect(w * 0.52 - rw / 2 + Math.sin(i * 1.9) * 18, ry, rw, 1.8);
  }

  // Masonry stone piers flanking the arch
  ox.fillStyle = '#1b1b1b';
  ox.fillRect(62, h * 0.42, 40, h * 0.34);
  ox.fillRect(w - 102, h * 0.42, 40, h * 0.34);
  ox.fillStyle = '#3d3d3d';
  ox.fillRect(58, h * 0.42, 48, 8);
  ox.fillRect(w - 106, h * 0.42, 48, 8);

  // Twin steel arch ribs
  ox.strokeStyle = '#141414';
  ox.lineWidth = 10;
  ox.beginPath();
  ox.moveTo(82, h * 0.72);
  ox.quadraticCurveTo(w * 0.5, -18, w - 82, h * 0.72);
  ox.stroke();

  ox.lineWidth = 4.5;
  ox.beginPath();
  ox.moveTo(82, h * 0.72);
  ox.quadraticCurveTo(w * 0.5, 8, w - 82, h * 0.72);
  ox.stroke();

  // Horizontal main deck roadway
  ox.fillStyle = '#111111';
  ox.fillRect(0, h * 0.555, w, 9);

  // Vertical hanger cables & diagonal cross-truss inside arch
  ox.strokeStyle = '#1c1c1c';
  ox.lineWidth = 1.8;
  for (let x = 112; x <= w - 112; x += 22) {
    const u = (x - 82) / (w - 164);
    const archY = (1 - u) * (1 - u) * (h * 0.72) + 2 * (1 - u) * u * (-18) + u * u * (h * 0.72);
    const topY = Math.min(archY, h * 0.555);
    const botY = Math.max(archY, h * 0.555);
    ox.beginPath();
    ox.moveTo(x, topY);
    ox.lineTo(x, botY + 3);
    ox.stroke();
  }

  // Approach deck trestles
  for (let x = 14; x < 62; x += 16) {
    ox.fillStyle = '#222222';
    ox.fillRect(x, h * 0.56, 3, h * 0.16);
    ox.fillRect(w - x - 3, h * 0.56, 3, h * 0.16);
  }

  // Reflected arch shadow in harbor water
  ox.strokeStyle = 'rgba(10,10,10,0.55)';
  ox.lineWidth = 8;
  ox.beginPath();
  ox.moveTo(82, h * 0.74);
  ox.quadraticCurveTo(w * 0.5, h * 1.15, w - 82, h * 0.74);
  ox.stroke();

  // Sample offscreen luminance & draw crisp 45-deg halftone dot screen
  const img = ox.getImageData(0, 0, w, h).data;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ece5d4';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#181613';

  const maxR = DOT_CELL * 0.56;
  const rows = Math.ceil(h / DOT_CELL);
  const cols = Math.ceil(w / DOT_CELL);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = Math.min(w - 1, Math.floor(c * DOT_CELL + (r % 2 ? DOT_CELL * 0.5 : 0)));
      const cy = Math.min(h - 1, Math.floor(r * DOT_CELL + DOT_CELL * 0.5));
      const idx = (cy * w + cx) * 4;
      const lum = (img[idx] * 0.299 + img[idx + 1] * 0.587 + img[idx + 2] * 0.114) / 255;
      const rad = (1 - lum) * maxR;
      if (rad > 0.55) {
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

drawHalftoneBridge(halftoneCanvas);

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function smooth(t) {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}
function easeOutCubic(t) {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Choreography across p in [0, 1]:
// 0.00 : Empty ruled newsprint grid (blue-pencil guides visible, no copy/plate)
// 0.08 - 0.30 : Masthead & date band lock in, double rule expands
// 0.18 - 0.44 : Column vertical hairline rules snap downward sequentially
// 0.34 - 0.62 : Lead headline drops huge into position, kicker & deck settle (p=0.50 catches headline landing!)
// 0.58 - 0.86 : Body copy floods columns 1..6 sequentially via crisp top-down clip reveal
// 0.74 - 0.98 : Halftone arch-bridge engraving plate slots smoothly into columns 3-6
function render(rawP) {
  const p = clamp01(rawP);
  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;
  stagePct.textContent = `${Math.round(p * 100)}%`;

  // Blue-pencil layout guides fade cleanly as real ink lands
  const guideOp = 1 - smooth((p - 0.08) / 0.36);
  guides.style.opacity = guideOp.toFixed(3);

  // Masthead lands
  const mastT = easeOutCubic((p - 0.06) / 0.22);
  masthead.style.opacity = mastT.toFixed(3);
  masthead.style.transform = `translate3d(0, ${lerp(-24, 0, mastT).toFixed(1)}px, 0)`;

  const dateT = easeOutCubic((p - 0.14) / 0.18);
  dateBand.style.opacity = dateT.toFixed(3);
  dateBand.style.transform = `translate3d(0, ${lerp(-10, 0, dateT).toFixed(1)}px, 0)`;

  const ruleExpand = easeOutCubic((p - 0.12) / 0.24);
  doubleRule.style.transform = `scaleX(${ruleExpand.toFixed(3)})`;
  doubleRule.style.opacity = ruleExpand.toFixed(3);

  // Vertical column hairline rules snap in downward
  colRules.forEach((rule, i) => {
    const start = 0.16 + i * 0.035;
    const rt = easeOutCubic((p - start) / 0.22);
    rule.style.setProperty('--rule-scale', rt.toFixed(3));
  });

  // Lead headline drops huge into its slot (mid-landing right around p = 0.50!)
  const kickT = easeOutCubic((p - 0.30) / 0.16);
  leadKicker.style.opacity = kickT.toFixed(3);
  leadKicker.style.transform = `translate3d(0, ${lerp(-10, 0, kickT).toFixed(1)}px, 0)`;

  const headT = easeOutCubic((p - 0.34) / 0.26);
  leadHeadline.style.opacity = clamp01(headT * 1.4).toFixed(3);
  const headScale = lerp(1.12, 1.0, headT);
  const headY = lerp(-26, 0, headT);
  leadHeadline.style.transform = `translate3d(0, ${headY.toFixed(1)}px, 0) scale(${headScale.toFixed(3)})`;

  const deckT = easeOutCubic((p - 0.44) / 0.20);
  leadDeck.style.opacity = deckT.toFixed(3);
  leadDeck.style.transform = `translate3d(0, ${lerp(12, 0, deckT).toFixed(1)}px, 0)`;

  // Body copy floods columns 1..6 sequentially
  copyCols.forEach((col, i) => {
    const start = 0.56 + i * 0.042;
    const ct = easeOutCubic((p - start) / 0.18);
    const bottomInset = (1 - ct) * 100;
    col.style.opacity = clamp01(ct * 1.8).toFixed(3);
    col.style.clipPath = `inset(0% 0% ${bottomInset.toFixed(1)}% 0%)`;
  });

  // Halftone plate slots last into cols 3-6
  const plateT = easeOutCubic((p - 0.72) / 0.24);
  const frameShow = easeOutCubic((p - 0.38) / 0.20);
  plateSlot.style.opacity = Math.max(frameShow * 0.45, plateT).toFixed(3);
  halftoneCanvas.style.opacity = plateT.toFixed(3);
  halftoneCanvas.style.transform = `scale(${lerp(1.06, 1.0, plateT).toFixed(3)})`;
  plateGhost.style.opacity = ((1 - plateT) * frameShow).toFixed(3);

  const folioT = easeOutCubic((p - 0.80) / 0.18);
  folio.style.opacity = folioT.toFixed(3);

  // Pressroom phase indicator
  if (p < 0.16) {
    phaseLabel.textContent = '01 · Empty Ruled Grid';
  } else if (p < 0.38) {
    phaseLabel.textContent = '02 · Masthead & Column Rules';
  } else if (p < 0.62) {
    phaseLabel.textContent = '03 · Headlines Landing';
  } else if (p < 0.82) {
    phaseLabel.textContent = '04 · Body Copy Flooding';
  } else {
    phaseLabel.textContent = '05 · Halftone Plate Locked';
  }
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduceMotion) {
  render(1);
} else {
  render(0);
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
