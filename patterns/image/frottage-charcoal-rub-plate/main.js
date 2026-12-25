import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const STROKE_ANGLE = -18;
const PASS_COUNT = 26;
const SCRUB = 0.6;

const PLATE_W = 860;
const PLATE_H = 540;

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 1. Build carved stone bas-relief height map (bright = raised ridge catching graphite, dark = carved valley)
function buildReliefHeightmap() {
  const c = document.createElement('canvas');
  c.width = PLATE_W;
  c.height = PLATE_H;
  const ctx = c.getContext('2d');
  const cx = PLATE_W * 0.5;
  const cy = PLATE_H * 0.49;

  // Slightly raised stone field baseline (mid-tone so broad stick picks up light stone tooth everywhere)
  ctx.fillStyle = '#363636';
  ctx.fillRect(0, 0, PLATE_W, PLATE_H);

  // Outer stepped architectural stone molding frame
  ctx.fillStyle = '#dadada';
  ctx.fillRect(28, 28, PLATE_W - 56, PLATE_H - 56);
  ctx.fillStyle = '#222';
  ctx.fillRect(50, 50, PLATE_W - 100, PLATE_H - 100);
  ctx.fillStyle = '#ececec';
  ctx.fillRect(62, 62, PLATE_W - 124, PLATE_H - 124);
  ctx.fillStyle = '#2b2b2b';
  ctx.fillRect(76, 76, PLATE_W - 152, PLATE_H - 152);

  // Subtle vertical carved fluting along left & right pilasters
  const drawPilaster = (px) => {
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(px, 90, 88, PLATE_H - 180);
    for (let i = 0; i < 4; i++) {
      const fx = px + 11 + i * 19;
      ctx.fillStyle = '#1d1d1d';
      ctx.fillRect(fx, 114, 9, PLATE_H - 228);
      ctx.fillStyle = '#f2f2f2';
      ctx.fillRect(fx + 9, 114, 8, PLATE_H - 228);
    }
    // Capital & base blocks
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(px - 6, 90, 100, 18);
    ctx.fillRect(px - 6, PLATE_H - 108, 100, 18);
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(px - 4, 108, 96, 6);
    ctx.fillRect(px - 4, PLATE_H - 114, 96, 6);
  };
  drawPilaster(94);
  drawPilaster(PLATE_W - 182);

  // Corner rosette bosses
  const corners = [
    [52, 52],
    [PLATE_W - 52, 52],
    [52, PLATE_H - 52],
    [PLATE_W - 52, PLATE_H - 52],
  ];
  for (const [rx, ry] of corners) {
    ctx.fillStyle = '#1d1d1d';
    ctx.beginPath();
    ctx.arc(rx, ry, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0f0f0';
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(rx + Math.cos(a) * 10, ry + Math.sin(a) * 10, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Recessed central sanctuary tablet
  ctx.fillStyle = '#242424';
  ctx.fillRect(204, 96, PLATE_W - 408, PLATE_H - 192);
  ctx.strokeStyle = '#e5e5e5';
  ctx.lineWidth = 6;
  ctx.strokeRect(212, 104, PLATE_W - 424, PLATE_H - 208);

  // Central carved sunburst medallion
  const outerR = 148;
  ctx.fillStyle = '#e9e9e9';
  ctx.beginPath();
  ctx.arc(cx, cy - 12, outerR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(cx, cy - 12, outerR - 14, 0, Math.PI * 2);
  ctx.fill();

  // Radiating sculptural sunburst rays (alternating crisp raised wedges)
  const rays = 24;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    const spread = (Math.PI / rays) * 0.72;
    const tipR = i % 2 === 0 ? outerR - 17 : outerR - 40;
    ctx.fillStyle = i % 2 === 0 ? '#f6f6f6' : '#c6c6c6';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - spread * 0.34) * 52, cy - 12 + Math.sin(a - spread * 0.34) * 52);
    ctx.lineTo(cx + Math.cos(a - spread * 0.62) * tipR, cy - 12 + Math.sin(a - spread * 0.62) * tipR);
    ctx.lineTo(cx + Math.cos(a + spread * 0.62) * tipR, cy - 12 + Math.sin(a + spread * 0.62) * tipR);
    ctx.lineTo(cx + Math.cos(a + spread * 0.34) * 52, cy - 12 + Math.sin(a + spread * 0.34) * 52);
    ctx.closePath();
    ctx.fill();
  }

  // Carved inner bezel ring + compass face
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(cx, cy - 12, 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8f8f8';
  ctx.beginPath();
  ctx.arc(cx, cy - 12, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#262626';
  ctx.beginPath();
  ctx.arc(cx, cy - 12, 26, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted 4-point star inside boss
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 22 : 8;
    const x = cx + Math.cos(a) * r;
    const y = cy - 12 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // Embossed classical plaque inscription at base
  ctx.fillStyle = '#1e1e1e';
  ctx.fillRect(256, PLATE_H - 134, PLATE_W - 512, 34);
  ctx.fillStyle = '#f3f3f3';
  ctx.font = '700 22px "Lora Var", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S O L I S  ·  M C M X X I V', cx, PLATE_H - 117);

  // Fine chiselled stone pitting across relief surface so graphite catches organic tooth
  const img = ctx.getImageData(0, 0, PLATE_W, PLATE_H);
  const rand = seededRand(9011);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = img.data[i];
    const chisel = (rand() - 0.5) * 42;
    const nv = Math.max(8, Math.min(255, v + chisel));
    img.data[i] = nv;
    img.data[i + 1] = nv;
    img.data[i + 2] = nv;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// 2. Build laid rag paper texture with subtle horizontal chain/wire lines & warm cotton tooth
function buildPaperCanvas() {
  const c = document.createElement('canvas');
  c.width = PLATE_W;
  c.height = PLATE_H;
  const ctx = c.getContext('2d');

  // Cream cotton rag base
  const g = ctx.createLinearGradient(0, 0, PLATE_W, PLATE_H);
  g.addColorStop(0, '#f0e9da');
  g.addColorStop(0.55, '#e8e0cf');
  g.addColorStop(1, '#dfd6c3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PLATE_W, PLATE_H);

  // Fine laid horizontal wire lines
  for (let y = 0; y < PLATE_H; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(90, 78, 58, 0.045)' : 'rgba(255, 252, 244, 0.08)';
    ctx.fillRect(0, y, PLATE_W, 1);
  }
  // Vertical chain lines
  for (let x = 32; x < PLATE_W; x += 64) {
    ctx.fillStyle = 'rgba(72, 62, 46, 0.05)';
    ctx.fillRect(x, 0, 1.5, PLATE_H);
  }

  // Organic cotton pulp grain
  const img = ctx.getImageData(0, 0, PLATE_W, PLATE_H);
  const rand = seededRand(1337);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * 14;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// 3. Pre-bake the full developed charcoal rubbing canvas (relief × diagonal side-of-stick streaks × laid tooth)
function buildCharcoalLayer(reliefCanvas) {
  const c = document.createElement('canvas');
  c.width = PLATE_W;
  c.height = PLATE_H;
  const ctx = c.getContext('2d');

  // Read relief heightmap
  const rctx = reliefCanvas.getContext('2d');
  const rData = rctx.getImageData(0, 0, PLATE_W, PLATE_H).data;

  // Generate directional side-of-stick streak field offscreen
  const streakCanvas = document.createElement('canvas');
  streakCanvas.width = PLATE_W;
  streakCanvas.height = PLATE_H;
  const sctx = streakCanvas.getContext('2d');
  sctx.fillStyle = '#000';
  sctx.fillRect(0, 0, PLATE_W, PLATE_H);

  sctx.save();
  sctx.translate(PLATE_W / 2, PLATE_H / 2);
  sctx.rotate((STROKE_ANGLE * Math.PI) / 180);
  const rand = seededRand(4049);
  for (let i = 0; i < 620; i++) {
    const sy = (rand() - 0.5) * (PLATE_H * 1.65);
    const sh = 1.2 + rand() * 7.5;
    const sx = (rand() - 0.5) * (PLATE_W * 1.6);
    const sw = 180 + rand() * 680;
    const lum = 135 + Math.floor(rand() * 120);
    const alpha = 0.25 + rand() * 0.58;
    sctx.fillStyle = `rgba(${lum},${lum},${lum},${alpha})`;
    sctx.fillRect(sx - sw / 2, sy, sw, sh);
  }
  sctx.restore();
  const sData = sctx.getImageData(0, 0, PLATE_W, PLATE_H).data;

  // Composite velvety warm-charcoal ink weighted by height × side-of-stick streak × laid paper wire tooth
  const out = ctx.createImageData(PLATE_W, PLATE_H);
  for (let y = 0; y < PLATE_H; y++) {
    const wireTooth = y % 3 === 0 ? 1.08 : 0.9;
    const rowOff = y * PLATE_W * 4;
    for (let x = 0; x < PLATE_W; x++) {
      const idx = rowOff + x * 4;
      const height = rData[idx] / 255;
      const streak = sData[idx] / 255;

      // Raised areas pick up rich velvety charcoal; recessed areas stay mostly bright cream paper
      const raised = Math.pow(Math.max(0, (height - 0.14) / 0.86), 0.78);
      const grain = 0.42 + streak * 0.72;
      let ink = raised * grain * wireTooth;

      // Slight dusty graphite edge kiss even in mid valleys
      ink += streak * height * 0.16;
      // Soft falloff near raw paper margin (18px untouched border)
      const edgeD = Math.min(x, PLATE_W - 1 - x, y, PLATE_H - 1 - y);
      const edgeFade = Math.max(0, Math.min(1, (edgeD - 8) / 22));
      ink = Math.min(1, ink * edgeFade);

      // Warm deep graphite charcoal RGB (#24211f)
      out.data[idx] = 32;
      out.data[idx + 1] = 29;
      out.data[idx + 2] = 27;
      out.data[idx + 3] = Math.round(ink * 238);
    }
  }
  ctx.putImageData(out, 0, 0);
  return c;
}

// Generate deterministic zig-zag diagonal side-of-stick stroke bands across sheet
function buildStrokeMaskBands() {
  const bands = [];
  const rand = seededRand(8821);
  for (let i = 0; i < PASS_COUNT; i++) {
    const t = i / (PASS_COUNT - 1);
    bands.push({
      yNorm: -0.06 + t * 1.12,
      jitter: (rand() - 0.5) * 0.035,
      dir: i % 2 === 0 ? 1 : -1,
      thick: 54 + rand() * 34,
      slantOffset: (rand() - 0.5) * 0.04,
    });
  }
  return bands;
}

// Build dust specks scattered across the sheet
function buildDustSpecks() {
  const rand = seededRand(7723);
  const list = [];
  for (let i = 0; i < 160; i++) {
    list.push({
      x: rand() * PLATE_W,
      y: rand() * PLATE_H,
      r: 0.6 + rand() * 2.1,
      a: 0.25 + rand() * 0.55,
      tAppear: rand(),
    });
  }
  return list;
}

const board = document.getElementById('board');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

let reliefCanvas = buildReliefHeightmap();
const paperCanvas = buildPaperCanvas();
let charcoalCanvas = buildCharcoalLayer(reliefCanvas);
const strokeBands = buildStrokeMaskBands();
const dustSpecks = buildDustSpecks();

// Offscreen reveal composite canvas
const revealMask = document.createElement('canvas');
revealMask.width = PLATE_W;
revealMask.height = PLATE_H;
const mctx = revealMask.getContext('2d');

const workCanvas = document.createElement('canvas');
workCanvas.width = PLATE_W;
workCanvas.height = PLATE_H;
const wctx = workCanvas.getContext('2d');

const valStage = document.getElementById('val-stage');
const valCov = document.getElementById('val-cov');
const valPass = document.getElementById('val-pass');
const barFill = document.getElementById('bar-fill');

const proxy = { p: 0 };

function drawCharcoalStick(context, x, y, angleDeg, contactShadow) {
  context.save();
  context.translate(x, y);
  context.rotate((angleDeg * Math.PI) / 180);

  // Soft cast shadow onto paper/table
  context.fillStyle = contactShadow ? 'rgba(18, 14, 10, 0.34)' : 'rgba(10, 8, 6, 0.48)';
  context.beginPath();
  context.roundRect(-52, -7 + 6, 108, 22, 4);
  context.fill();

  // Compressed square vine charcoal block body
  const bodyGrad = context.createLinearGradient(-56, -12, 56, 14);
  bodyGrad.addColorStop(0, '#141312');
  bodyGrad.addColorStop(0.35, '#2b2826');
  bodyGrad.addColorStop(0.6, '#1a1817');
  bodyGrad.addColorStop(1, '#3a3531');
  context.fillStyle = bodyGrad;
  context.beginPath();
  context.roundRect(-54, -11, 108, 22, 3);
  context.fill();

  // Subtle dusty top bevel facet
  context.fillStyle = 'rgba(210, 204, 194, 0.18)';
  context.fillRect(-50, -9, 98, 4);

  // Paper grip sleeve near one end
  context.fillStyle = '#c8bca6';
  context.fillRect(20, -11.5, 22, 23);
  context.fillStyle = '#6f6452';
  context.fillRect(26, -11.5, 2, 23);

  context.restore();
}

function updateRevealComposite(p) {
  // 1. Draw diagonal feathered stroke mask up to progress p
  mctx.clearRect(0, 0, PLATE_W, PLATE_H);
  let activeTipX = 64;
  let activeTipY = 48;

  if (p > 0.002) {
    const exactPass = p * PASS_COUNT;
    const fullCount = Math.min(PASS_COUNT, Math.ceil(exactPass));

    mctx.save();
    for (let i = 0; i < fullCount; i++) {
      const b = strokeBands[i];
      const localT = Math.max(0, Math.min(1, exactPass - i));
      const baseY = b.yNorm * PLATE_H + b.jitter * PLATE_H;
      const startX = b.dir > 0 ? -70 : PLATE_W + 70;
      const endX = b.dir > 0 ? PLATE_W + 70 : -70;
      const curX = startX + (endX - startX) * localT;
      const curY = baseY + (curX - PLATE_W / 2) * Math.tan((STROKE_ANGLE * Math.PI) / 180) * 0.28;
      const startY = baseY + (startX - PLATE_W / 2) * Math.tan((STROKE_ANGLE * Math.PI) / 180) * 0.28;

      if (i === fullCount - 1) {
        activeTipX = Math.max(46, Math.min(PLATE_W - 46, curX));
        activeTipY = Math.max(46, Math.min(PLATE_H - 46, curY));
      }

      // Draw feathered dry-brush side-of-stick pass with 3 sub-bristles for unmistakable jagged stroke edge
      mctx.lineCap = 'round';
      for (let sub = -1; sub <= 1; sub++) {
        const off = sub * (b.thick * 0.28);
        const trim = sub === 0 ? 1 : 0.94;
        const tipX = startX + (curX - startX) * trim;
        const tipY = startY + (curY - startY) * trim;
        mctx.strokeStyle = sub === 0 ? 'rgba(0,0,0,0.96)' : 'rgba(0,0,0,0.58)';
        mctx.lineWidth = b.thick * (sub === 0 ? 0.95 : 0.54);
        mctx.beginPath();
        mctx.moveTo(startX, startY + off);
        mctx.lineTo(tipX, tipY + off);
        mctx.stroke();
      }
    }
    mctx.restore();
  }

  // 2. Mask the charcoal rubbing texture by our swept diagonal strokes
  wctx.clearRect(0, 0, PLATE_W, PLATE_H);
  wctx.globalCompositeOperation = 'source-over';
  wctx.drawImage(charcoalCanvas, 0, 0);
  wctx.globalCompositeOperation = 'destination-in';
  wctx.drawImage(revealMask, 0, 0);
  wctx.globalCompositeOperation = 'source-over';

  return { activeTipX, activeTipY };
}

function renderFrame() {
  const p = Math.max(0, Math.min(1, proxy.p));
  const w = board.clientWidth;
  const h = board.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  // Subtle wood/slate tabletop vignette
  const padX = Math.max(24, w * 0.055);
  const padY = Math.max(30, h * 0.085);
  const scale = Math.min((w - padX * 2) / PLATE_W, (h - padY * 2) / PLATE_H);
  const drawW = PLATE_W * scale;
  const drawH = PLATE_H * scale;
  const originX = (w - drawW) * 0.5;
  const originY = (h - drawH) * 0.5 - 6;

  // Faint carved stone slab edges peeking underneath the pinned rag paper
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(originX - 10, originY + 12, drawW + 28, drawH + 22);
  ctx.fillStyle = '#3b3732';
  ctx.fillRect(originX - 14, originY - 12, drawW + 28, drawH + 24);
  ctx.strokeStyle = 'rgba(218, 208, 192, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(originX - 14, originY - 12, drawW + 28, drawH + 24);
  ctx.restore();

  // Paper drop shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(originX + 6, originY + 8, drawW, drawH);
  ctx.restore();

  // Laid cotton rag paper sheet
  ctx.drawImage(paperCanvas, originX, originY, drawW, drawH);

  // Extremely faint ghost emboss of the carved relief pushing through blank sheet so user feels the stone beneath
  ctx.save();
  ctx.globalAlpha = 0.028;
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(reliefCanvas, originX, originY, drawW, drawH);
  ctx.restore();

  // Composite active charcoal rubbing strokes
  const { activeTipX, activeTipY } = updateRevealComposite(p);
  ctx.drawImage(workCanvas, originX, originY, drawW, drawH);

  // Scattered fine charcoal dust crumbs deposited as rubbing progresses
  if (p > 0.04) {
    ctx.fillStyle = '#262220';
    for (const d of dustSpecks) {
      if (d.tAppear > p) continue;
      ctx.globalAlpha = d.a * Math.min(1, (p - d.tAppear) * 4);
      ctx.beginPath();
      ctx.arc(originX + d.x * scale, originY + d.y * scale, d.r * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Archival drafting tape tabs holding top corners of the sheet flat
  const drawTape = (tx, ty, rotDeg) => {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate((rotDeg * Math.PI) / 180);
    ctx.fillStyle = 'rgba(218, 200, 162, 0.62)';
    ctx.fillRect(-34, -10, 68, 20);
    ctx.strokeStyle = 'rgba(130, 114, 84, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-34, -10, 68, 20);
    ctx.restore();
  };
  drawTape(originX + 16, originY + 8, -32);
  drawTape(originX + drawW - 16, originY + 8, 34);
  drawTape(originX + 16, originY + drawH - 8, 30);
  drawTape(originX + drawW - 16, originY + drawH - 8, -30);

  // Physical compressed charcoal stick: resting at top-left -> sweeping active edge -> set down below finished plate
  if (p < 0.03) {
    drawCharcoalStick(ctx, originX + 78 * scale, originY + 58 * scale, STROKE_ANGLE - 12, true);
  } else if (p < 0.96) {
    drawCharcoalStick(
      ctx,
      originX + activeTipX * scale,
      originY + activeTipY * scale,
      STROKE_ANGLE - 2 + Math.sin(p * PASS_COUNT * Math.PI) * 5,
      true
    );
  } else {
    drawCharcoalStick(ctx, originX + drawW - 110 * scale, originY + drawH + 34 * scale, -4, false);
  }

  ctx.restore();

  // Readouts
  const pct = Math.round(p * 100);
  const passNum = Math.round(p * PASS_COUNT);
  valCov.textContent = `${pct}%`;
  valPass.textContent = `${passNum} / ${PASS_COUNT}`;
  valStage.textContent = p < 0.14 ? 'Blank Sheet' : p < 0.88 ? 'Mid-Rub Strokes' : 'Developed Rubbing';
  barFill.style.width = `${pct}%`;
}

window.addEventListener('resize', renderFrame);
renderFrame();

if (document.fonts && document.fonts.load) {
  document.fonts.load('700 22px "Lora Var"').then(() => {
    reliefCanvas = buildReliefHeightmap();
    charcoalCanvas = buildCharcoalLayer(reliefCanvas);
    renderFrame();
  });
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduceMotion) {
  proxy.p = 1;
  renderFrame();
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
    onUpdate: renderFrame,
  });
}
