import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const viewerCanvas = document.getElementById('viewerCanvas');
const vctx = viewerCanvas.getContext('2d');
const graphBay = document.getElementById('graphBay');
const wireSvg = document.getElementById('wireSvg');

const stageChip = document.getElementById('stageChip');
const linksChip = document.getElementById('linksChip');
const viewerMode = document.getElementById('viewerMode');
const viewerTag = document.getElementById('viewerTag');
const viewerMeta = document.getElementById('viewerMeta');
const scrollHint = document.getElementById('scrollHint');

const nodes = {
  source: document.querySelector('.node[data-id="source"]'),
  grade: document.querySelector('.node[data-id="grade"]'),
  mask: document.querySelector('.node[data-id="mask"]'),
  blur: document.querySelector('.node[data-id="blur"]'),
  output: document.querySelector('.node[data-id="output"]'),
};

const inspectorRows = Array.from(document.querySelectorAll('.inspector-row'));
const valGrade = document.getElementById('valGrade');
const valMask = document.getElementById('valMask');
const valBlur = document.getElementById('valBlur');
const valOut = document.getElementById('valOut');

const footGrade = document.getElementById('footGrade');
const footMask = document.getElementById('footMask');
const footBlur = document.getElementById('footBlur');
const footOutput = document.getElementById('footOutput');

const thumbCanvases = {
  source: document.getElementById('thumbSource'),
  grade: document.getElementById('thumbGrade'),
  mask: document.getElementById('thumbMask'),
  blur: document.getElementById('thumbBlur'),
  output: document.getElementById('thumbOutput'),
};

const packets = [
  document.getElementById('pkt0'),
  document.getElementById('pkt1'),
  document.getElementById('pkt2'),
  document.getElementById('pkt3'),
];

const WIRE_COLORS = ['#f2c18d', '#ff5a1f', '#b9d6f2', '#5be0c2'];
const WIRE_PAIRS = [
  ['outSource', 'inGrade'],
  ['outGrade', 'inMask'],
  ['outMask', 'inBlur'],
  ['outBlur', 'inOutput'],
];

// Cable progress windows mapped across 0..1 scroll progress:
// At p = 0.00 -> 0 cables wired (bare source)
// At p = 0.50 -> cable 0 = 1.0, cable 1 = 1.0, cable 2 = 0.42 (half-built graph!)
// At p = 1.00 -> all 4 cables = 1.0 (finished comp)
const CABLE_WINDOWS = [
  [0.04, 0.23],
  [0.24, 0.43],
  [0.45, 0.66],
  [0.68, 0.89],
];

const W = 640;
const H = 400;
const stages = {};
let ready = false;
let svgEls = [];
const proxy = { p: 0 };

function makeOffscreen(w = W, h = H) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

function smooth(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function buildStages(img) {
  // 1. Source (raw ungraded plate)
  const srcC = makeOffscreen();
  const sctx = srcC.getContext('2d');
  sctx.drawImage(img, 0, 0, W, H);
  stages.source = srcC;

  // 2. Grade (dramatic teal shadows + fiery amber highlights + S-curve contrast)
  const gradeC = makeOffscreen();
  const gctx = gradeC.getContext('2d');
  gctx.drawImage(srcC, 0, 0);
  const gData = gctx.getImageData(0, 0, W, H);
  const d = gData.data;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] / 255;
    let g = d[i + 1] / 255;
    let b = d[i + 2] / 255;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    // S-curve contrast
    const sc = (x) => clamp((x - 0.5) * 1.38 + 0.5 + Math.sin(x * Math.PI) * 0.04);
    r = sc(r);
    g = sc(g);
    b = sc(b);

    // Split tone: deeper cool indigo-teal shadows, rich burnt-amber highlights
    const hi = smooth(0.32, 0.92, luma);
    const sh = 1.0 - smooth(0.05, 0.66, luma);

    r = clamp(r * (0.64 + hi * 0.54) - sh * 0.16 + hi * 0.07);
    g = clamp(g * (0.80 + hi * 0.16) + sh * 0.05 - (1 - hi) * 0.09);
    b = clamp(b * (1.02 - hi * 0.52) + sh * 0.22);

    // Vivid saturation boost
    const nl = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = clamp(nl + (r - nl) * 1.32);
    g = clamp(nl + (g - nl) * 1.24);
    b = clamp(nl + (b - nl) * 1.28);

    d[i] = Math.round(r * 255);
    d[i + 1] = Math.round(g * 255);
    d[i + 2] = Math.round(b * 255);
  }
  gctx.putImageData(gData, 0, 0);
  stages.grade = gradeC;

  // 3a. Mask Matte (crisp B&W radial iris focused on the sun & upper ridge)
  const matteC = makeOffscreen();
  const mctx = matteC.getContext('2d');
  mctx.fillStyle = '#08090c';
  mctx.fillRect(0, 0, W, H);
  const mg = mctx.createRadialGradient(W * 0.64, H * 0.34, W * 0.07, W * 0.56, H * 0.44, W * 0.46);
  mg.addColorStop(0.0, '#ffffff');
  mg.addColorStop(0.38, '#f0f4f8');
  mg.addColorStop(0.68, '#4a5568');
  mg.addColorStop(1.0, '#050608');
  mctx.fillStyle = mg;
  mctx.fillRect(0, 0, W, H);
  stages.matte = matteC;

  // 3b. Graded + Masked viewer frame (deep vignette outside iris, sun/ridge sculpted)
  const maskedC = makeOffscreen();
  const msctx = maskedC.getContext('2d');
  msctx.drawImage(gradeC, 0, 0);
  msctx.save();
  const vg = msctx.createRadialGradient(W * 0.64, H * 0.34, W * 0.14, W * 0.56, H * 0.46, W * 0.52);
  vg.addColorStop(0.0, 'rgba(255, 224, 150, 0.16)');
  vg.addColorStop(0.42, 'rgba(6, 12, 22, 0.0)');
  vg.addColorStop(0.75, 'rgba(5, 8, 16, 0.68)');
  vg.addColorStop(1.0, 'rgba(3, 4, 8, 0.90)');
  msctx.fillStyle = vg;
  msctx.fillRect(0, 0, W, H);
  msctx.restore();
  stages.masked = maskedC;

  // 4. Blur node preview (soft optical blur + glow)
  const blurC = makeOffscreen();
  const bctx = blurC.getContext('2d');
  bctx.save();
  bctx.filter = 'blur(9px)';
  bctx.drawImage(maskedC, -10, -10, W + 20, H + 20);
  bctx.restore();
  stages.blur = blurC;

  // 5. Final Comp (masked grade + shallow tilt-shift blur + warm golden sun bloom + subtle grain)
  const compC = makeOffscreen();
  const cctx = compC.getContext('2d');
  // Base softly blurred plate
  cctx.save();
  cctx.filter = 'blur(5px)';
  cctx.drawImage(maskedC, -6, -6, W + 12, H + 12);
  cctx.restore();

  // Sharp focus band around mid ridge & sun composited via soft alpha mask canvas
  const focusC = makeOffscreen();
  const fctx = focusC.getContext('2d');
  fctx.drawImage(maskedC, 0, 0);
  fctx.globalCompositeOperation = 'destination-in';
  const fg = fctx.createRadialGradient(W * 0.62, H * 0.36, W * 0.1, W * 0.58, H * 0.42, W * 0.43);
  fg.addColorStop(0, 'rgba(255,255,255,1)');
  fg.addColorStop(0.55, 'rgba(255,255,255,0.92)');
  fg.addColorStop(1, 'rgba(255,255,255,0)');
  fctx.fillStyle = fg;
  fctx.fillRect(0, 0, W, H);
  cctx.drawImage(focusC, 0, 0);

  // Cinematic amber sun bloom / halation
  cctx.save();
  cctx.globalCompositeOperation = 'screen';
  const sunGlow = cctx.createRadialGradient(W * 0.642, H * 0.305, 8, W * 0.642, H * 0.305, W * 0.36);
  sunGlow.addColorStop(0.0, 'rgba(255, 244, 210, 0.92)');
  sunGlow.addColorStop(0.16, 'rgba(255, 168, 86, 0.58)');
  sunGlow.addColorStop(0.45, 'rgba(255, 90, 31, 0.24)');
  sunGlow.addColorStop(1.0, 'rgba(255, 90, 31, 0.0)');
  cctx.fillStyle = sunGlow;
  cctx.fillRect(0, 0, W, H);

  // Anamorphic horizontal streak across the sun
  const streak = cctx.createLinearGradient(0, H * 0.305, W, H * 0.305);
  streak.addColorStop(0.0, 'rgba(255, 160, 90, 0)');
  streak.addColorStop(0.42, 'rgba(255, 178, 110, 0.05)');
  streak.addColorStop(0.64, 'rgba(255, 236, 190, 0.42)');
  streak.addColorStop(0.84, 'rgba(255, 150, 75, 0.06)');
  streak.addColorStop(1.0, 'rgba(255, 150, 75, 0)');
  cctx.fillStyle = streak;
  cctx.fillRect(0, H * 0.275, W, H * 0.06);
  cctx.restore();

  // Subtle rim tint + dark studio vignette
  const edgeV = cctx.createRadialGradient(W * 0.56, H * 0.42, W * 0.2, W * 0.5, H * 0.5, W * 0.66);
  edgeV.addColorStop(0, 'rgba(0,0,0,0)');
  edgeV.addColorStop(1, 'rgba(4, 7, 14, 0.52)');
  cctx.fillStyle = edgeV;
  cctx.fillRect(0, 0, W, H);

  // Subtle 1px photographic film grain (no blocky squares)
  const compImg = cctx.getImageData(0, 0, W, H);
  const cd = compImg.data;
  let seed = 1337;
  for (let i = 0; i < cd.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const grain = ((seed / 2147483647) - 0.5) * 14;
    cd[i] = clamp(cd[i] + grain, 0, 255);
    cd[i + 1] = clamp(cd[i + 1] + grain, 0, 255);
    cd[i + 2] = clamp(cd[i + 2] + grain, 0, 255);
  }
  cctx.putImageData(compImg, 0, 0);
  stages.comp = compC;

  // Draw cable packet canvases once
  const pktSrcs = [stages.source, stages.grade, stages.matte, stages.blur];
  packets.forEach((pkt, i) => {
    const pc = pkt.querySelector('canvas');
    const pctx = pc.getContext('2d');
    pctx.drawImage(pktSrcs[i], 0, 0, pc.width, pc.height);
  });

  // Always show Source node thumbnail
  drawThumb(thumbCanvases.source, stages.source, 1);
}

function drawThumb(canvas, imgCanvas, amt) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#090a0d';
  ctx.fillRect(0, 0, w, h);
  if (amt > 0.02) {
    ctx.globalAlpha = amt;
    ctx.drawImage(imgCanvas, 0, 0, w, h);
    ctx.globalAlpha = 1;
  } else {
    // Subtle dark standby cross lines
    ctx.strokeStyle = 'rgba(244,241,234,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, h);
    ctx.moveTo(w, 0);
    ctx.lineTo(0, h);
    ctx.stroke();
  }
}

function buildWires() {
  const bayRect = graphBay.getBoundingClientRect();
  wireSvg.setAttribute('viewBox', `0 0 ${bayRect.width} ${bayRect.height}`);
  wireSvg.innerHTML = '';
  svgEls = [];

  WIRE_PAIRS.forEach(([fromId, toId], i) => {
    const fromEl = document.getElementById(fromId);
    const toEl = document.getElementById(toId);
    const fr = fromEl.getBoundingClientRect();
    const tr = toEl.getBoundingClientRect();

    const x1 = fr.left + fr.width / 2 - bayRect.left;
    const y1 = fr.top + fr.height / 2 - bayRect.top;
    const x2 = tr.left + tr.width / 2 - bayRect.left;
    const y2 = tr.top + tr.height / 2 - bayRect.top;
    const dx = Math.max(40, (x2 - x1) * 0.52);

    const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    const ns = 'http://www.w3.org/2000/svg';

    const ghost = document.createElementNS(ns, 'path');
    ghost.setAttribute('d', d);
    ghost.setAttribute('fill', 'none');
    ghost.setAttribute('stroke', 'rgba(244, 241, 234, 0.14)');
    ghost.setAttribute('stroke-width', '2');
    ghost.setAttribute('stroke-dasharray', '5 6');
    wireSvg.appendChild(ghost);

    const glow = document.createElementNS(ns, 'path');
    glow.setAttribute('d', d);
    glow.setAttribute('fill', 'none');
    glow.setAttribute('stroke', WIRE_COLORS[i]);
    glow.setAttribute('stroke-width', '7');
    glow.setAttribute('stroke-linecap', 'round');
    glow.setAttribute('opacity', '0.16');
    wireSvg.appendChild(glow);

    const solid = document.createElementNS(ns, 'path');
    solid.setAttribute('d', d);
    solid.setAttribute('fill', 'none');
    solid.setAttribute('stroke', WIRE_COLORS[i]);
    solid.setAttribute('stroke-width', '2.5');
    solid.setAttribute('stroke-linecap', 'round');
    wireSvg.appendChild(solid);

    const tip = document.createElementNS(ns, 'circle');
    tip.setAttribute('r', '4.5');
    tip.setAttribute('fill', '#fff');
    tip.setAttribute('stroke', WIRE_COLORS[i]);
    tip.setAttribute('stroke-width', '2');
    tip.setAttribute('opacity', '0');
    wireSvg.appendChild(tip);

    const len = solid.getTotalLength();
    solid.style.strokeDasharray = `${len}`;
    glow.style.strokeDasharray = `${len}`;
    svgEls.push({ solid, glow, tip, len });
  });
}

function drawCover(ctx, src, w, h, alpha = 1) {
  if (alpha <= 0.001) return;
  const sr = src.width / src.height;
  const dr = w / h;
  let sx = 0, sy = 0, sw = src.width, sh = src.height;
  if (dr > sr) {
    sh = src.width / dr;
    sy = (src.height - sh) * 0.45;
  } else {
    sw = src.height * dr;
    sx = (src.width - sw) * 0.5;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
  ctx.restore();
}

function drawMaskOverlay(ctx, w, h, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Matte guide ellipse matching the sun/ridge radial mask
  const cx = w * 0.64;
  const cy = h * 0.34;
  const rx = w * 0.27;
  const ry = h * 0.34;

  // Outer feather dashed ring
  ctx.strokeStyle = 'rgba(185, 214, 242, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.24, ry * 1.22, -0.06, 0, Math.PI * 2);
  ctx.stroke();

  // Inner sharp matte ring
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(185, 214, 242, 0.92)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.72, ry * 0.72, -0.06, 0, Math.PI * 2);
  ctx.stroke();

  // Center crosshair at sun focal point
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy);
  ctx.lineTo(cx + 10, cy);
  ctx.moveTo(cx, cy - 10);
  ctx.lineTo(cx, cy + 10);
  ctx.stroke();

  // Small crisp drafting label directly inside the matte boundary
  ctx.fillStyle = 'rgba(10, 14, 22, 0.82)';
  ctx.font = '600 9.5px "Inter Var", sans-serif';
  const labelText = 'IRIS MATTE · FEATHER 0.68';
  const tw = ctx.measureText(labelText).width;
  const lx = cx - rx * 0.72 - 12;
  const ly = cy - ry * 0.72 - 20;
  ctx.fillRect(lx, ly, tw + 16, 20);
  ctx.strokeStyle = 'rgba(185, 214, 242, 0.6)';
  ctx.strokeRect(lx, ly, tw + 16, 20);
  ctx.fillStyle = '#d7e9fc';
  ctx.fillText(labelText, lx + 8, ly + 13.5);

  ctx.restore();
}

function render(p) {
  if (!ready) return;

  const cables = CABLE_WINDOWS.map(([a, b]) => smooth(a, b, p));
  const gradeOn = smooth(0.20, 0.25, p);
  const maskOn = smooth(0.40, 0.45, p);
  const blurOn = smooth(0.63, 0.68, p);
  const compOn = smooth(0.86, 0.92, p);

  const linkCount = cables.filter((v) => v >= 0.96).length;

  // 1. Update SVG cables & live thumbnail packets
  svgEls.forEach((el, i) => {
    const c = cables[i];
    const offset = el.len * (1 - c);
    el.solid.style.strokeDashoffset = `${offset}`;
    el.glow.style.strokeDashoffset = `${offset}`;

    if (c > 0.01 && c < 0.99) {
      const pt = el.solid.getPointAtLength(el.len * c);
      el.tip.setAttribute('cx', pt.x.toFixed(1));
      el.tip.setAttribute('cy', pt.y.toFixed(1));
      el.tip.setAttribute('opacity', '1');
    } else {
      el.tip.setAttribute('opacity', '0');
    }

    const pkt = packets[i];
    if (c > 0.14) {
      const posFrac = c < 0.96 ? Math.min(c, 0.5) : 0.5;
      const pt = el.solid.getPointAtLength(el.len * posFrac);
      const scale = 0.72 + Math.min(c / 0.4, 1) * 0.28;
      pkt.style.left = `${pt.x.toFixed(1)}px`;
      pkt.style.top = `${pt.y.toFixed(1)}px`;
      pkt.style.opacity = `${clamp((c - 0.12) / 0.22)}`;
      pkt.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
    } else {
      pkt.style.opacity = '0';
    }
  });

  // 2. Toggle node active state & thumbnails
  const toggleNode = (el, portId, on, thumbEl, imgC, footEl, labelOn, labelOff) => {
    el.classList.toggle('active', on > 0.5);
    el.classList.toggle('inactive', on <= 0.5);
    const port = document.getElementById(portId);
    if (port) port.classList.toggle('lit', on > 0.5);
    drawThumb(thumbEl, imgC, on);
    if (footEl) footEl.textContent = on > 0.5 ? labelOn : labelOff;
  };

  toggleNode(nodes.grade, 'inGrade', gradeOn, thumbCanvases.grade, stages.grade, footGrade, '+1.4 EV', 'Unwired');
  toggleNode(nodes.mask, 'inMask', maskOn, thumbCanvases.mask, stages.matte, footMask, 'Alpha 68%', 'Unwired');
  toggleNode(nodes.blur, 'inBlur', blurOn, thumbCanvases.blur, stages.blur, footBlur, '9.0 px', 'Unwired');
  toggleNode(nodes.output, 'inOutput', compOn, thumbCanvases.output, stages.comp, footOutput, 'Live', 'Idle');

  // 3. Update left inspector rows
  const rowStates = [
    [true, '#f2c18d', null, ''],
    [gradeOn > 0.5, '#ff5a1f', valGrade, gradeOn > 0.5 ? 'TEAL / AMB' : 'BYPASS'],
    [maskOn > 0.5, '#b9d6f2', valMask, maskOn > 0.5 ? 'IRIS ON' : 'BYPASS'],
    [blurOn > 0.5, '#5be0c2', valBlur, blurOn > 0.5 ? 'DOF 2.0' : 'BYPASS'],
    [compOn > 0.5, '#e9f5c8', valOut, compOn > 0.5 ? 'RENDERED' : 'STANDBY'],
  ];
  rowStates.forEach(([on, col, valEl, text], idx) => {
    const row = inspectorRows[idx];
    row.classList.toggle('on', on);
    const sw = row.querySelector('.swatch');
    if (on) {
      sw.style.background = col;
      sw.style.boxShadow = `0 0 8px ${col}`;
    } else {
      sw.style.background = '#3a3f4a';
      sw.style.boxShadow = 'none';
    }
    if (valEl) valEl.textContent = text;
  });

  // 4. Render big Viewer A canvas
  const vw = viewerCanvas.width;
  const vh = viewerCanvas.height;
  vctx.clearRect(0, 0, vw, vh);
  drawCover(vctx, stages.source, vw, vh, 1);
  drawCover(vctx, stages.grade, vw, vh, gradeOn * (1 - maskOn));
  drawCover(vctx, stages.masked, vw, vh, maskOn * (1 - compOn));
  drawCover(vctx, stages.comp, vw, vh, compOn);

  // Show drafting iris matte overlay while Mask is wired and before final Comp finishes
  const overlayAlpha = maskOn * (1 - smooth(0.76, 0.90, p));
  drawMaskOverlay(vctx, vw, vh, overlayAlpha);

  // Subtle cinema scope bars slide in as final comp completes
  if (compOn > 0.02) {
    const barH = Math.round(compOn * 20);
    vctx.fillStyle = '#050608';
    vctx.fillRect(0, 0, vw, barH);
    vctx.fillRect(0, vh - barH, vw, barH);
  }

  // 5. Update status badges & captions
  linksChip.textContent = `${linkCount} / 4 Links`;
  scrollHint.style.opacity = `${1 - smooth(0.05, 0.25, p)}`;

  if (compOn > 0.75) {
    stageChip.textContent = '03 / Finished Comp';
    viewerMode.textContent = 'COMP · FINAL RENDER';
    viewerTag.textContent = 'Master Output · Cinema Grade + Bloom';
    viewerMeta.textContent = 'EV +1.4 · MATTE LOCKED · DOF F/2.0';
  } else if (maskOn > 0.5) {
    stageChip.textContent = '02 / Half-Built Graph';
    viewerMode.textContent = 'GRADE + IRIS MASK';
    viewerTag.textContent = 'Live Preview · Mask Isolating Sun Ridge';
    viewerMeta.textContent = 'EV +1.4 · MATTE ACTIVE · DOF OFF';
  } else if (gradeOn > 0.5) {
    stageChip.textContent = '02 / Grade Wired';
    viewerMode.textContent = 'GRADE PASS';
    viewerTag.textContent = 'Color Pass · Split Tone Active';
    viewerMeta.textContent = 'EV +1.4 · MATTE OFF · DOF OFF';
  } else {
    stageChip.textContent = '01 / Bare Source';
    viewerMode.textContent = 'RAW / UNGRADED';
    viewerTag.textContent = 'Input Plate · Neutral';
    viewerMeta.textContent = 'EV 0.0 · MATTE OFF · DOF OFF';
  }
}

function resizeViewer() {
  const rect = viewerCanvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  viewerCanvas.width = Math.max(320, Math.round(rect.width * dpr));
  viewerCanvas.height = Math.max(180, Math.round(rect.height * dpr));
  buildWires();
  render(proxy.p);
}

const img = new Image();
img.onload = () => {
  buildStages(img);
  ready = true;
  resizeViewer();

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    proxy.p = 1;
    render(1);
    return;
  }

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
};
img.src = '/assets/depth-color.jpg';

window.addEventListener('resize', resizeViewer);
