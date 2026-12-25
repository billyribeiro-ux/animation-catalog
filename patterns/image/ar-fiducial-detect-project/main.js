import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PERSPECTIVE = 1100;
const CARD_W = 440;
const CARD_H = 296;
const HALF_W = CARD_W / 2;
const HALF_H = CARD_H / 2;
const DEG = Math.PI / 180;

const el = {
  world: document.getElementById('world'),
  deskCanvas: document.getElementById('deskCanvas'),
  markerGlyph: document.getElementById('markerGlyph'),
  scanBar: document.getElementById('scanBar'),
  plateShadow: document.getElementById('plateShadow'),
  plateAnchor: document.getElementById('plateAnchor'),
  plateGridOv: document.getElementById('plateGridOv'),
  plateRim: document.getElementById('plateRim'),
  fullbleedPlate: document.getElementById('fullbleedPlate'),
  fullbleedImg: document.getElementById('fullbleedImg'),
  hudSvg: document.getElementById('hudSvg'),
  scanReticle: document.getElementById('scanReticle'),
  beamGroup: document.getElementById('beamGroup'),
  triadGroup: document.getElementById('triadGroup'),
  bracketGroup: document.getElementById('bracketGroup'),
  labelGroup: document.getElementById('labelGroup'),
  hudDot: document.getElementById('hudDot'),
  valMarker: document.getElementById('valMarker'),
  valPose: document.getElementById('valPose'),
  valConf: document.getElementById('valConf'),
  valElev: document.getElementById('valElev'),
  valScale: document.getElementById('valScale'),
  plateLabel: document.getElementById('plateLabel'),
  plateDesc: document.getElementById('plateDesc'),
  stateText: document.getElementById('stateText'),
  progressFill: document.getElementById('progressFill'),
};

function clamp(v, a = 0, b = 1) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/* Draw procedural walnut wood desk texture once to canvas (zero external assets) */
function drawWoodDesk() {
  const canvas = el.deskCanvas;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#4f3523';
  ctx.fillRect(0, 0, w, h);

  // Horizontal walnut planks
  const plankCount = 7;
  const plankH = h / plankCount;
  const plankTones = ['#583b27', '#4a3120', '#5e402b', '#4e3422', '#553925', '#462e1e', '#5a3d29'];

  for (let i = 0; i < plankCount; i++) {
    const py = i * plankH;
    const grad = ctx.createLinearGradient(0, py, w, py + plankH);
    grad.addColorStop(0, plankTones[i % plankTones.length]);
    grad.addColorStop(0.5, '#62432d');
    grad.addColorStop(1, '#3f291a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, py, w, plankH);

    // Subtle organic wood grain fibers
    const seed = (i + 1) * 37.13;
    for (let g = 0; g < 62; g++) {
      const gy = py + (g / 62) * plankH;
      const dark = g % 3 === 0;
      ctx.strokeStyle = dark
        ? `rgba(28, 15, 8, ${0.14 + (Math.sin(g * 1.9 + seed) * 0.08 + 0.08)})`
        : `rgba(138, 96, 62, ${0.07 + (Math.cos(g * 2.3 + seed) * 0.05 + 0.05)})`;
      ctx.lineWidth = dark ? 1.2 + (g % 2) * 0.8 : 0.9;
      ctx.beginPath();
      const freq = 0.0022 + (g % 5) * 0.0005;
      const amp = 2.5 + (g % 4) * 2.2;
      const knotX = ((i * 397 + 280) % (w - 300)) + 150;
      const knotY = py + plankH * (0.35 + ((i * 19) % 30) / 100);
      for (let x = 0; x <= w; x += 24) {
        const dx = x - knotX;
        const dy = gy - knotY;
        const dist = Math.hypot(dx * 0.35, dy);
        const knotWarp = Math.exp(-dist * dist * 0.0006) * Math.sign(dy || 1) * 14;
        const wave = Math.sin(x * freq + seed + g * 0.45) * amp + knotWarp;
        if (x === 0) ctx.moveTo(x, gy + wave);
        else ctx.lineTo(x, gy + wave);
      }
      ctx.stroke();
    }

    // Subtle plank seam
    ctx.fillStyle = 'rgba(18, 10, 5, 0.55)';
    ctx.fillRect(0, py, w, 2);
    ctx.fillStyle = 'rgba(205, 165, 120, 0.08)';
    ctx.fillRect(0, py + 2, w, 1);
  }

  // Fine surface pores & matte sheen specks
  ctx.fillStyle = 'rgba(20, 10, 4, 0.14)';
  for (let i = 0; i < 2400; i++) {
    const px = ((i * 997) % w);
    const py = ((i * 613) % h);
    const lw = 8 + (i % 24);
    ctx.fillRect(px, py, lw, 1);
  }
}

/* Crisp 7×7 AprilTag 36h11-inspired binary fiducial matrix */
function buildFiducialSvg() {
  const bits = [
    [1, 1, 1, 1, 1, 1, 1],
    [1, 0, 1, 1, 0, 1, 1],
    [1, 1, 0, 1, 0, 0, 1],
    [1, 0, 0, 1, 1, 0, 1],
    [1, 1, 1, 0, 1, 0, 1],
    [1, 0, 1, 0, 0, 1, 1],
    [1, 1, 1, 1, 1, 1, 1],
  ];
  const ns = 'http://www.w3.org/2000/svg';
  const frag = document.createDocumentFragment();
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      if (bits[r][c] === 1) {
        const rect = document.createElementNS(ns, 'rect');
        rect.setAttribute('x', c);
        rect.setAttribute('y', r);
        rect.setAttribute('width', '1');
        rect.setAttribute('height', '1');
        rect.setAttribute('fill', '#161311');
        frag.appendChild(rect);
      }
    }
  }
  el.markerGlyph.appendChild(frag);
}

/* Exact CSS-matching 3D transform projection: translate3d(tx,ty,tz) rotateX rotateY rotateZ scale */
function projectPoint(lx, ly, lz, t, vw, vh) {
  let x = lx * t.sx;
  let y = ly * t.sy;
  let z = lz;

  // rotateZ
  const cz = Math.cos(t.rz * DEG);
  const sz = Math.sin(t.rz * DEG);
  let x1 = x * cz - y * sz;
  let y1 = x * sz + y * cz;
  let z1 = z;

  // rotateY
  const cy = Math.cos(t.ry * DEG);
  const sy = Math.sin(t.ry * DEG);
  let x2 = x1 * cy + z1 * sy;
  let y2 = y1;
  let z2 = -x1 * sy + z1 * cy;

  // rotateX
  const cx = Math.cos(t.rx * DEG);
  const sx = Math.sin(t.rx * DEG);
  let x3 = x2;
  let y3 = y2 * cx - z2 * sx;
  let z3 = y2 * sx + z2 * cx;

  // translate
  x3 += t.tx;
  y3 += t.ty;
  z3 += t.tz;

  const denom = Math.max(80, PERSPECTIVE - z3);
  const f = PERSPECTIVE / denom;
  return {
    x: vw * 0.5 + x3 * f,
    y: vh * 0.5 + y3 * f,
    z: z3,
  };
}

function makeSvg(tag, attrs = {}) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

drawWoodDesk();
buildFiducialSvg();

const proxy = { p: 0 };

function render(p) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  el.hudSvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);

  // Stage phases:
  // 0.00 -> 0.25: scanning paper glyph on angled walnut desk
  // 0.25 -> 0.62: corner brackets snap tight, projection lifts off card along +Z
  // 0.62 -> 1.00: plate tilts flat to camera and expands to full-bleed viewport
  const lockT = smooth(0.10, 0.42, p);
  const liftT = smooth(0.24, 0.68, p);
  const peelT = smooth(0.58, 0.96, p);
  const bleedT = smooth(0.76, 0.98, p);

  // Desk & marker world camera pose
  const deskPose = {
    tx: lerp(18, -8, smooth(0, 0.55, p)),
    ty: lerp(18, 42, smooth(0, 0.6, p)) + peelT * 60,
    tz: lerp(-60, 80, smooth(0, 0.6, p)) - peelT * 260,
    rx: lerp(46, 36, smooth(0, 0.55, p)) * (1 - peelT * 0.4),
    ry: lerp(-8, 6, smooth(0, 0.6, p)),
    rz: lerp(-13, -4, smooth(0, 0.55, p)),
    sx: 1,
    sy: 1,
  };

  el.world.style.transform =
    `translate3d(${deskPose.tx.toFixed(2)}px, ${deskPose.ty.toFixed(2)}px, ${deskPose.tz.toFixed(2)}px) ` +
    `rotateX(${deskPose.rx.toFixed(2)}deg) rotateY(${deskPose.ry.toFixed(2)}deg) rotateZ(${deskPose.rz.toFixed(2)}deg)`;

  // Scan bar sweeping across the marker card in early phase
  const scanActive = p < 0.36 ? 1 - smooth(0.24, 0.36, p) : 0;
  el.scanBar.style.opacity = (scanActive * 0.95).toFixed(3);
  el.scanBar.style.top = `${((p / 0.34) % 1) * 96}%`;

  // Exact scale needed so the 440x296 plate covers the entire viewport at p=1
  const fullScale = Math.max(vw / CARD_W, vh / CARD_H) * 1.03;

  // Floating plate pose: starts locked flush onto the marker card, lifts up in Z, then flattens & scales full-bleed
  const plateZLocal = lerp(2, 138, liftT);
  const platePose = {
    tx: lerp(deskPose.tx, 0, peelT),
    ty: lerp(deskPose.ty, 0, peelT),
    tz: lerp(deskPose.tz, 0, peelT),
    rx: lerp(deskPose.rx, 0, peelT),
    ry: lerp(deskPose.ry, 0, peelT),
    rz: lerp(deskPose.rz, 0, peelT),
    sx: lerp(1, fullScale, peelT),
    sy: lerp(1, fullScale, peelT),
  };

  // Visibility of projected plate (hidden at p=0 so Stop 0 reads cleanly as bare glyph on wood)
  const plateOpacity = smooth(0.14, 0.34, p);
  el.plateAnchor.style.opacity = plateOpacity.toFixed(3);
  el.plateAnchor.style.transform =
    `translate3d(${platePose.tx.toFixed(2)}px, ${platePose.ty.toFixed(2)}px, ${platePose.tz.toFixed(2)}px) ` +
    `rotateX(${platePose.rx.toFixed(2)}deg) rotateY(${platePose.ry.toFixed(2)}deg) rotateZ(${platePose.rz.toFixed(2)}deg) ` +
    `translate3d(0, 0, ${(plateZLocal * (1 - peelT)).toFixed(2)}px) ` +
    `scale(${platePose.sx.toFixed(4)}, ${platePose.sy.toFixed(4)})`;

  el.plateGridOv.style.opacity = (Math.sin(clamp(liftT) * Math.PI) * 0.55).toFixed(3);
  el.plateRim.style.opacity = (plateOpacity * (1 - peelT)).toFixed(3);
  el.plateShadow.style.opacity = (plateOpacity * (1 - peelT) * 0.85).toFixed(3);
  el.plateShadow.style.transform =
    `translate3d(${(18 + liftT * 26).toFixed(1)}px, ${(24 + liftT * 34).toFixed(1)}px, 3px) scale(${(1 + liftT * 0.04).toFixed(3)})`;

  // Full-bleed razor-sharp plate fade at the end
  el.fullbleedPlate.style.opacity = bleedT.toFixed(3);
  el.fullbleedImg.style.transform = `scale(${lerp(1.06, 1.0, bleedT).toFixed(4)})`;

  // Compute exact 4 screen-space corners of marker card (z = 2) and hovering plate
  const cardCorners = [
    projectPoint(-HALF_W, -HALF_H, 2, deskPose, vw, vh),
    projectPoint(HALF_W, -HALF_H, 2, deskPose, vw, vh),
    projectPoint(HALF_W, HALF_H, 2, deskPose, vw, vh),
    projectPoint(-HALF_W, HALF_H, 2, deskPose, vw, vh),
  ];

  const plateCorners = [
    projectPoint(-HALF_W, -HALF_H, plateZLocal * (1 - peelT), platePose, vw, vh),
    projectPoint(HALF_W, -HALF_H, plateZLocal * (1 - peelT), platePose, vw, vh),
    projectPoint(HALF_W, HALF_H, plateZLocal * (1 - peelT), platePose, vw, vh),
    projectPoint(-HALF_W, HALF_H, plateZLocal * (1 - peelT), platePose, vw, vh),
  ];

  const hudAlpha = 1 - smooth(0.72, 0.90, p);

  // Clear SVG groups (fast, minimal elements)
  el.scanReticle.innerHTML = '';
  el.beamGroup.innerHTML = '';
  el.triadGroup.innerHTML = '';
  el.bracketGroup.innerHTML = '';
  el.labelGroup.innerHTML = '';

  // Faint scanning reticle frame in Stop 0
  if (p < 0.45) {
    const retAlpha = (1 - smooth(0.18, 0.45, p)) * 0.55;
    const rw = Math.min(540, vw * 0.44);
    const rh = Math.min(340, vh * 0.48);
    const rx0 = vw * 0.5 - rw * 0.5;
    const ry0 = vh * 0.5 - rh * 0.5;
    el.scanReticle.appendChild(makeSvg('rect', {
      x: rx0.toFixed(1),
      y: ry0.toFixed(1),
      width: rw.toFixed(1),
      height: rh.toFixed(1),
      fill: 'none',
      stroke: `rgba(245, 182, 66, ${retAlpha.toFixed(3)})`,
      'stroke-width': 1,
      'stroke-dasharray': '8 8',
    }));
    // Center crosshair
    el.scanReticle.appendChild(makeSvg('path', {
      d: `M ${(vw/2 - 14).toFixed(1)} ${(vh/2).toFixed(1)} H ${(vw/2 + 14).toFixed(1)} M ${(vw/2).toFixed(1)} ${(vh/2 - 14).toFixed(1)} V ${(vh/2 + 14).toFixed(1)}`,
      stroke: `rgba(245, 182, 66, ${(retAlpha * 0.9).toFixed(3)})`,
      'stroke-width': 1,
    }));
  }

  // Projection laser beams connecting marker corners to lifted plate corners
  if (hudAlpha > 0.02 && liftT > 0.04) {
    const beamAlpha = hudAlpha * clamp(liftT * 1.4) * (1 - smooth(0.68, 0.88, p)) * 0.72;
    for (let i = 0; i < 4; i++) {
      const a = cardCorners[i];
      const b = plateCorners[i];
      el.beamGroup.appendChild(makeSvg('line', {
        x1: a.x.toFixed(1),
        y1: a.y.toFixed(1),
        x2: b.x.toFixed(1),
        y2: b.y.toFixed(1),
        stroke: `rgba(255, 90, 31, ${beamAlpha.toFixed(3)})`,
        'stroke-width': 1.25,
        'stroke-dasharray': '5 4',
      }));
      el.beamGroup.appendChild(makeSvg('circle', {
        cx: a.x.toFixed(1),
        cy: a.y.toFixed(1),
        r: 3.2,
        fill: `rgba(67, 224, 198, ${(beamAlpha * 1.2).toFixed(3)})`,
      }));
    }

    // Subtle card baseline polygon so the locked marker stays outlined underneath
    const pts = cardCorners.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    el.beamGroup.appendChild(makeSvg('polygon', {
      points: pts,
      fill: 'none',
      stroke: `rgba(67, 224, 198, ${(beamAlpha * 0.55).toFixed(3)})`,
      'stroke-width': 1,
    }));
  }

  // Corner L-brackets snapping from loose search halo to tight locked plate corners
  if (hudAlpha > 0.02) {
    const expand = lerp(44, 8, lockT);
    const len = lerp(22, 28, lockT);
    const color = lockT > 0.45 ? '#ff5a1f' : '#f5b642';
    const targetCorners = liftT > 0.05 ? plateCorners : cardCorners;

    const cx = targetCorners.reduce((s, c) => s + c.x, 0) / 4;
    const cy = targetCorners.reduce((s, c) => s + c.y, 0) / 4;

    const shifted = targetCorners.map((c) => {
      const dx = c.x - cx;
      const dy = c.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      return { x: c.x + (dx / d) * expand, y: c.y + (dy / d) * expand, vx: dx / d, vy: dy / d };
    });

    for (let i = 0; i < 4; i++) {
      const prev = shifted[(i + 3) % 4];
      const curr = shifted[i];
      const next = shifted[(i + 1) % 4];

      const u1x = (prev.x - curr.x) / (Math.hypot(prev.x - curr.x, prev.y - curr.y) || 1);
      const u1y = (prev.y - curr.y) / (Math.hypot(prev.x - curr.x, prev.y - curr.y) || 1);
      const u2x = (next.x - curr.x) / (Math.hypot(next.x - curr.x, next.y - curr.y) || 1);
      const u2y = (next.y - curr.y) / (Math.hypot(next.x - curr.x, next.y - curr.y) || 1);

      const d = `M ${(curr.x + u1x * len).toFixed(1)} ${(curr.y + u1y * len).toFixed(1)} L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} L ${(curr.x + u2x * len).toFixed(1)} ${(curr.y + u2y * len).toFixed(1)}`;
      el.bracketGroup.appendChild(makeSvg('path', {
        d,
        fill: 'none',
        stroke: color,
        'stroke-width': lockT > 0.45 ? 2.4 : 1.75,
        'stroke-linecap': 'square',
        opacity: hudAlpha.toFixed(3),
      }));

      // Coordinate label placed cleanly outside each bracket
      if (lockT > 0.35 && hudAlpha > 0.15) {
        const lx = curr.x + curr.vx * 28;
        const ly = curr.y + curr.vy * 22;
        const anchor = curr.vx < -0.15 ? 'end' : curr.vx > 0.15 ? 'start' : 'middle';
        const pill = makeSvg('text', {
          x: lx.toFixed(1),
          y: ly.toFixed(1),
          'text-anchor': anchor,
          'dominant-baseline': 'middle',
          fill: '#f6f2e9',
          'font-family': "ui-monospace, 'SFMono-Regular', Menlo, monospace",
          'font-size': '10',
          'letter-spacing': '0.06em',
          opacity: (hudAlpha * smooth(0.35, 0.55, lockT)).toFixed(3),
        });
        pill.textContent = `P${i} ${Math.round(targetCorners[i].x)},${Math.round(targetCorners[i].y)}`;
        el.labelGroup.appendChild(pill);
      }
    }

    // RGB pose axis triad hovering at lower-left corner of locked plate
    if (lockT > 0.45 && liftT < 0.92 && hudAlpha > 0.1) {
      const origin = projectPoint(-HALF_W + 40, HALF_H - 36, plateZLocal * (1 - peelT) + 4, platePose, vw, vh);
      const axX = projectPoint(-HALF_W + 104, HALF_H - 36, plateZLocal * (1 - peelT) + 4, platePose, vw, vh);
      const axY = projectPoint(-HALF_W + 40, HALF_H - 100, plateZLocal * (1 - peelT) + 4, platePose, vw, vh);
      const axZ = projectPoint(-HALF_W + 40, HALF_H - 36, plateZLocal * (1 - peelT) + 74, platePose, vw, vh);
      const triadOp = (hudAlpha * (1 - peelT) * 0.95).toFixed(3);
      const axes = [
        { to: axX, color: '#ff5a1f', label: 'X' },
        { to: axY, color: '#43e0c6', label: 'Y' },
        { to: axZ, color: '#ffd166', label: 'Z' },
      ];
      for (const a of axes) {
        el.triadGroup.appendChild(makeSvg('line', {
          x1: origin.x.toFixed(1),
          y1: origin.y.toFixed(1),
          x2: a.to.x.toFixed(1),
          y2: a.to.y.toFixed(1),
          stroke: a.color,
          'stroke-width': 2.2,
          opacity: triadOp,
        }));
        const tNode = makeSvg('text', {
          x: (a.to.x + (a.to.x - origin.x) * 0.18).toFixed(1),
          y: (a.to.y + (a.to.y - origin.y) * 0.18).toFixed(1),
          fill: a.color,
          'font-family': "ui-monospace, 'SFMono-Regular', Menlo, monospace",
          'font-size': '10',
          'font-weight': '700',
          'text-anchor': 'middle',
          'dominant-baseline': 'middle',
          opacity: triadOp,
        });
        tNode.textContent = a.label;
        el.labelGroup.appendChild(tNode);
      }
      el.triadGroup.appendChild(makeSvg('circle', {
        cx: origin.x.toFixed(1),
        cy: origin.y.toFixed(1),
        r: 3.5,
        fill: '#ffffff',
        opacity: triadOp,
      }));
    }
  }

  // Telemetry HUD updates
  const conf = lerp(0.142, 0.996, clamp(lockT * 1.1));
  const elevMm = Math.round(lerp(0, 148, liftT) * (1 - peelT * 0.18));
  const scaleNow = lerp(1, fullScale, peelT);

  el.valPose.textContent = `RX ${Math.round(platePose.rx)}° · RZ ${Math.round(platePose.rz)}°`;
  el.valConf.textContent = conf.toFixed(3);
  el.valElev.textContent = bleedT > 0.65 ? 'FULL' : `${elevMm} MM`;
  el.valScale.textContent = `${scaleNow.toFixed(2)}×`;
  el.progressFill.style.width = `${(p * 100).toFixed(1)}%`;

  if (p < 0.24) {
    el.stateText.textContent = 'STATE: SCANNING';
    el.valMarker.textContent = 'SEARCH';
    el.valMarker.className = 'hud-v';
    el.valConf.className = 'hud-v';
    el.hudDot.style.background = '#f5b642';
    el.hudDot.style.boxShadow = '0 0 10px rgba(245,182,66,0.8)';
    el.plateLabel.textContent = 'Marker Glyph · Unbound';
    el.plateDesc.textContent = 'Awaiting four-corner planar lock on desk surface.';
  } else if (p < 0.74) {
    el.stateText.textContent = 'STATE: LOCKED';
    el.valMarker.textContent = '36H11 #042';
    el.valMarker.className = 'hud-v lock';
    el.valConf.className = 'hud-v signal';
    el.hudDot.style.background = '#ff5a1f';
    el.hudDot.style.boxShadow = '0 0 10px rgba(255,90,31,0.9)';
    el.plateLabel.textContent = 'Projected Plane · Lifted';
    el.plateDesc.textContent = 'Homography solved. Plate peeling off fiducial axis.';
  } else {
    el.stateText.textContent = 'STATE: FULL BLEED';
    el.valMarker.textContent = 'LOCK HELD';
    el.valMarker.className = 'hud-v lock';
    el.valConf.className = 'hud-v lock';
    el.hudDot.style.background = '#43e0c6';
    el.hudDot.style.boxShadow = '0 0 10px rgba(67,224,198,0.9)';
    el.plateLabel.textContent = 'Plate 042 — Terracotta Ridge';
    el.plateDesc.textContent = 'Unwrapped perpendicular to camera at full viewport bleed.';
  }
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(proxy.p);
    },
  });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => render(proxy.p));
