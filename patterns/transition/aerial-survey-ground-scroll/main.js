import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

const canvas = document.getElementById('farmlandCanvas');
const ctx = canvas.getContext('2d');
const plate014 = document.getElementById('plate014');
const plate015 = document.getElementById('plate015');
const shutterTop = document.getElementById('shutterTop');
const shutterBot = document.getElementById('shutterBot');
const shutterFlash = document.getElementById('shutterFlash');
const midSlitBadge = document.getElementById('midSlitBadge');
const drumStrip = document.getElementById('drumStrip');
const statusText = document.getElementById('statusText');
const statusPip = document.getElementById('statusPip');
const coordsText = document.getElementById('coordsText');
const flightLabel = document.getElementById('flightLabel');
const fiducialTicks = document.getElementById('fiducialTicks');
const sprocketsL = document.getElementById('sprocketsL');
const sprocketsR = document.getElementById('sprocketsR');

// Populate film perforation sprocket holes along left & right edges
for (let i = 0; i < 12; i++) {
  const l = document.createElement('div');
  l.className = 'sprocket-hole';
  sprocketsL.appendChild(l);
  const r = document.createElement('div');
  r.className = 'sprocket-hole';
  sprocketsR.appendChild(r);
}

// Populate fine fiducial ruler ticks along gate top & bottom margins
for (let x = 80; x <= 1088; x += 28) {
  const tall = x % 112 === 0;
  const h = tall ? 12 : 6;
  const tTop = document.createElementNS(SVG_NS, 'line');
  tTop.setAttribute('x1', x);
  tTop.setAttribute('y1', 0);
  tTop.setAttribute('x2', x);
  tTop.setAttribute('y2', h);
  fiducialTicks.appendChild(tTop);

  const tBot = document.createElementNS(SVG_NS, 'line');
  tBot.setAttribute('x1', x);
  tBot.setAttribute('y1', 632 - h);
  tBot.setAttribute('x2', x);
  tBot.setAttribute('y2', 632);
  fiducialTicks.appendChild(tBot);
}

// Build offscreen top-down aerial farmland tile ONCE so scrolling is instant
const TILE_W = 1168;
const TILE_H = 1280;
const farmTile = document.createElement('canvas');
farmTile.width = TILE_W;
farmTile.height = TILE_H;
const fctx = farmTile.getContext('2d');

function drawFarmlandTile() {
  fctx.fillStyle = '#536243';
  fctx.fillRect(0, 0, TILE_W, TILE_H);

  // Patchwork agricultural parcels (authentic aerial hues)
  const parcels = [
    [0, 0, 260, 240, '#6c7c4e', 14, 0],
    [264, 0, 280, 210, '#a88d56', 10, Math.PI / 2],
    [548, 0, 320, 260, '#3e4d33', 16, 0],
    [872, 0, 296, 230, '#8d7146', 12, Math.PI / 2],

    [0, 246, 220, 260, '#9e824d', 12, Math.PI / 2],
    [226, 216, 318, 290, '#4f643e', 10, 0],
    [548, 266, 260, 238, '#bfa161', 12, 0],
    [814, 236, 354, 268, '#5f7349', 14, Math.PI / 2],

    [0, 512, 310, 260, '#435237', 12, 0],
    [316, 512, 270, 240, '#b5995d', 10, Math.PI / 2],
    [592, 510, 290, 280, '#6c7d50', 14, 0],
    [888, 510, 280, 270, '#7c6540', 12, Math.PI / 2],

    [0, 778, 250, 252, '#a38953', 12, Math.PI / 2],
    [256, 758, 330, 272, '#5a6e44', 10, 0],
    [592, 796, 280, 244, '#445338', 12, 0],
    [878, 786, 290, 254, '#b89a5c', 12, Math.PI / 2],

    [0, 1036, 260, 244, '#6c7c4e', 14, 0],
    [264, 1036, 280, 244, '#a88d56', 10, Math.PI / 2],
    [548, 1046, 320, 234, '#3e4d33', 16, 0],
    [872, 1046, 296, 234, '#8d7146', 12, Math.PI / 2],
  ];

  parcels.forEach(([x, y, w, h, color, step, rot]) => {
    fctx.save();
    fctx.fillStyle = color;
    fctx.fillRect(x, y, w, h);

    // Subtle tractor plow furrow lines inside each field
    fctx.beginPath();
    fctx.rect(x + 2, y + 2, w - 4, h - 4);
    fctx.clip();
    fctx.strokeStyle = 'rgba(28, 32, 20, 0.22)';
    fctx.lineWidth = 2;
    if (rot === 0) {
      for (let ly = y; ly < y + h; ly += step) {
        fctx.beginPath();
        fctx.moveTo(x, ly);
        fctx.lineTo(x + w, ly);
        fctx.stroke();
      }
    } else {
      for (let lx = x; lx < x + w; lx += step) {
        fctx.beginPath();
        fctx.moveTo(lx, y);
        fctx.lineTo(lx, y + h);
        fctx.stroke();
      }
    }

    // Crisp parcel boundary hedge/ditch
    fctx.restore();
    fctx.strokeStyle = '#2d3724';
    fctx.lineWidth = 4;
    fctx.strokeRect(x, y, w, h);
  });

  // Center-pivot circular irrigation fields (iconic aerial survey motif!)
  const pivots = [
    { cx: 386, cy: 360, r: 112, fill: '#6e8c4c' },
    { cx: 990, cy: 368, r: 102, fill: '#869e56' },
    { cx: 734, cy: 648, r: 108, fill: '#79954f' },
    { cx: 422, cy: 894, r: 116, fill: '#6a8648' },
  ];
  pivots.forEach((pv) => {
    fctx.fillStyle = '#334028';
    fctx.beginPath();
    fctx.arc(pv.cx, pv.cy, pv.r + 3, 0, Math.PI * 2);
    fctx.fill();

    fctx.fillStyle = pv.fill;
    fctx.beginPath();
    fctx.arc(pv.cx, pv.cy, pv.r, 0, Math.PI * 2);
    fctx.fill();

    // Concentric sprinkler track rings
    fctx.strokeStyle = 'rgba(32, 42, 22, 0.22)';
    fctx.lineWidth = 1.5;
    for (let rr = 24; rr < pv.r; rr += 24) {
      fctx.beginPath();
      fctx.arc(pv.cx, pv.cy, rr, 0, Math.PI * 2);
      fctx.stroke();
    }
    // Pivot arm line
    fctx.strokeStyle = 'rgba(235, 228, 200, 0.65)';
    fctx.lineWidth = 2;
    fctx.beginPath();
    fctx.moveTo(pv.cx, pv.cy);
    fctx.lineTo(pv.cx + pv.r * 0.85, pv.cy - pv.r * 0.42);
    fctx.stroke();
  });

  // Winding creek ribbon with sandy banks
  fctx.save();
  fctx.lineCap = 'round';
  fctx.beginPath();
  fctx.moveTo(156, 0);
  fctx.bezierCurveTo(212, 280, 96, 480, 178, 720);
  fctx.bezierCurveTo(240, 920, 128, 1080, 156, TILE_H);
  fctx.strokeStyle = '#9c8a66';
  fctx.lineWidth = 30;
  fctx.stroke();
  fctx.strokeStyle = '#385769';
  fctx.lineWidth = 18;
  fctx.stroke();
  fctx.strokeStyle = 'rgba(182, 214, 228, 0.35)';
  fctx.lineWidth = 3;
  fctx.stroke();
  fctx.restore();

  // Straight pale gravel farm access roads
  fctx.strokeStyle = '#cbbca0';
  fctx.lineWidth = 6;
  fctx.beginPath();
  fctx.moveTo(0, 510);
  fctx.lineTo(TILE_W, 510);
  fctx.moveTo(548, 0);
  fctx.lineTo(548, TILE_H);
  fctx.stroke();

  // Dark olive shelterbelt tree clusters
  const groves = [
    [250, 210], [268, 224], [286, 212],
    [820, 502], [842, 496], [860, 510],
    [562, 764], [580, 774], [568, 792],
  ];
  groves.forEach(([tx, ty]) => {
    fctx.fillStyle = 'rgba(14, 18, 10, 0.48)';
    fctx.beginPath();
    fctx.arc(tx + 5, ty + 5, 11, 0, Math.PI * 2);
    fctx.fill();
    fctx.fillStyle = '#2d3f22';
    fctx.beginPath();
    fctx.arc(tx, ty, 11, 0, Math.PI * 2);
    fctx.fill();
  });

  // Whitewashed barn roofs with crisp directional shadows
  const barns = [
    [562, 474, 34, 18],
    [522, 526, 20, 28],
    [564, 980, 32, 16],
  ];
  barns.forEach(([bx, by, bw, bh]) => {
    fctx.fillStyle = 'rgba(14, 16, 10, 0.5)';
    fctx.fillRect(bx + 6, by + 6, bw, bh);
    fctx.fillStyle = '#e8e0cf';
    fctx.fillRect(bx, by, bw, bh);
    fctx.strokeStyle = '#6c5f4e';
    fctx.lineWidth = 1.5;
    fctx.strokeRect(bx, by, bw, bh);
    fctx.beginPath();
    fctx.moveTo(bx, by + bh / 2);
    fctx.lineTo(bx + bw, by + bh / 2);
    fctx.stroke();
  });
}

drawFarmlandTile();

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
}

resizeCanvas();

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const range = (p, a, b) => smooth(clamp01((p - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;

function drawScrollingFarm(scrollPx) {
  const w = canvas.width;
  const h = canvas.height;
  const scale = w / TILE_W;
  const scaledTileH = TILE_H * scale;
  const offset = ((scrollPx % scaledTileH) + scaledTileH) % scaledTileH;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(farmTile, 0, offset - scaledTileH, w, scaledTileH);
  ctx.drawImage(farmTile, 0, offset, w, scaledTileH);
  if (offset + h > scaledTileH) {
    ctx.drawImage(farmTile, 0, offset + scaledTileH, w, scaledTileH);
  }
}

function render(p) {
  const c = clamp01(p);

  // Farmland ground scrolls continuously downward beneath the nadir camera
  // Offset so iconic irrigation circles, river bend & parcels show clearly inside p=0.50 slit
  drawScrollingFarm(330 + c * 880);

  // Plate advance:
  // 0.00 - 0.14 : Plate 014 locked cleanly in frame
  // 0.14 - 0.86 : Plate 014 scrolls out top (-138%), Plate 015 enters bottom (+138% -> 0%),
  //               leaving a wide luminous farmland corridor visible right through p=0.50!
  // 0.86 - 1.00 : Plate 015 locked cleanly in frame
  const adv = range(c, 0.10, 0.90);
  const outY = -adv * 145; // %
  const inY = (1 - adv) * 145; // %
  plate014.style.transform = `translate3d(0, ${outY.toFixed(2)}%, 0)`;
  plate015.style.transform = `translate3d(0, ${inY.toFixed(2)}%, 0)`;

  // Focal-plane shutter slices partially inward during mid-flight leaving generous sunlit farmland slit
  const shutterWave = Math.sin(clamp01((c - 0.18) / 0.64) * Math.PI);
  const bladeTravel = lerp(-102, -58, shutterWave); // Leaves wide bright farmland strip + irrigation pivots visible
  shutterTop.style.transform = `translate3d(0, ${bladeTravel.toFixed(2)}%, 0)`;
  shutterBot.style.transform = `translate3d(0, ${(-bladeTravel).toFixed(2)}%, 0)`;

  // Crisp flash glow near center exposure
  const flash = Math.pow(shutterWave, 2.2) * 0.55;
  shutterFlash.style.opacity = flash.toFixed(3);
  midSlitBadge.style.opacity = range(shutterWave, 0.52, 0.92).toFixed(3);

  // Mechanical counter drum rolls smoothly from 014 -> 015
  const drumT = range(c, 0.36, 0.68);
  drumStrip.style.transform = `translate3d(0, ${(-drumT * 16).toFixed(2)}px, 0)`;

  // Telemetry readouts
  const latMin = lerp(18, 24, adv).toFixed(0).padStart(2, '0');
  coordsText.textContent = `42°${latMin}'N · 008°12'W`;

  if (c < 0.22) {
    statusText.textContent = 'GATE LOCKED · PLATE 014';
    statusPip.style.background = '#44d48c';
    flightLabel.textContent = 'STRIP 04 · HOLD';
  } else if (c < 0.78) {
    statusText.textContent = 'SHUTTER FIRE · ADVANCING';
    statusPip.style.background = '#f3a63b';
    flightLabel.textContent = 'STRIP 04 · EXPOSE';
  } else {
    statusText.textContent = 'GATE LOCKED · PLATE 015';
    statusPip.style.background = '#44d48c';
    flightLabel.textContent = 'STRIP 05 · LOCKED';
  }
}

render(0);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reducedMotion) {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => render(self.progress >= 0.65 ? 1 : self.progress >= 0.28 ? 0.5 : 0),
  });
} else {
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
  resizeCanvas();
  render(proxy.p);
  ScrollTrigger.refresh();
});
