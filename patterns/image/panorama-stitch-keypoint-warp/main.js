/**
 * Panorama stitch. Two crops of one procedural dusk sea sit as separate frames with a
 * handheld offset; keypoint markers tick as they pair across the seam, the right frame
 * warps onto the left through a feathered blend, and the composite hands off to a single
 * merged plate. Everything on the canvas is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the stitch lags behind the scroll
const TRACK_VH = 340; // height of the scroll track, in viewport heights
const TILT = -2.4; // degrees the right frame is tilted before it registers
const OFFSET = { x: 438, y: 60 }; // display offset of the right frame before it registers
const FEATHER = 130; // width of the feathered blend across the seam, in stage px
const STAGE_W = 1240; // logical stage the canvas maps onto
const STAGE_H = 470;
const FRAME_W = 470; // displayed size of one frame
const FRAME_H = 330;
const SHIFT = 360; // source shift between the two frames
const PAIR_STARTS = [0.05, 0.1, 0.15, 0.2, 0.25]; // scroll points where each pair ticks
// ---------------------------------------------------------------------------------------------

const CREAM = 'rgba(236, 228, 212, 0.55)';
const AMBER = '#d99a4e';

// Keypoints, in source coordinates — each sits on a drawn feature inside the overlap.
const KPTS = [
  { x: 560, y: 452 },
  { x: 660, y: 516 },
  { x: 768, y: 446 },
  { x: 820, y: 492 },
  { x: 700, y: 208 },
];

const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// --- The wide scene, drawn once -----------------------------------------------------------------
function gull(g, x, y) {
  g.strokeStyle = 'rgba(30, 24, 20, 0.85)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x - 5, y, 5, Math.PI * 1.15, Math.PI * 1.85);
  g.arc(x + 5, y, 5, Math.PI * 1.15, Math.PI * 1.85);
  g.stroke();
}

function boat(g, tipX, tipY, s) {
  g.save();
  g.translate(tipX, tipY);
  g.scale(s, s);
  g.fillStyle = '#e6d9bd';
  g.beginPath();
  g.moveTo(0, -2);
  g.lineTo(14, 26);
  g.lineTo(0, 26);
  g.closePath();
  g.fill();
  g.strokeStyle = '#17110b';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, 34);
  g.stroke();
  g.fillStyle = '#17110b';
  g.beginPath();
  g.moveTo(-20, 36);
  g.quadraticCurveTo(0, 50, 20, 36);
  g.lineTo(13, 41);
  g.quadraticCurveTo(0, 48, -13, 41);
  g.closePath();
  g.fill();
  g.restore();
}

function buoy(g, x, y) {
  g.fillStyle = '#1a130d';
  g.beginPath();
  g.moveTo(x, y - 10);
  g.lineTo(x + 7, y + 6);
  g.lineTo(x - 7, y + 6);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(247, 219, 168, 0.9)';
  g.beginPath();
  g.arc(x, y - 12, 2.5, 0, Math.PI * 2);
  g.fill();
}

function whitecap(g, x, y) {
  g.fillStyle = 'rgba(240, 228, 205, 0.75)';
  g.beginPath();
  g.ellipse(x, y, 16, 4, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(x - 14, y + 5, 9, 3, 0, 0, Math.PI * 2);
  g.fill();
}

function buildScene() {
  const HORIZON = 300;
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 620;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#222b43');
  sky.addColorStop(0.55, '#5c4a44');
  sky.addColorStop(1, '#c99e66');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1600, HORIZON);
  const glow = g.createRadialGradient(1060, 238, 4, 1060, 238, 130);
  glow.addColorStop(0, 'rgba(250, 224, 170, 0.5)');
  glow.addColorStop(1, 'rgba(250, 224, 170, 0)');
  g.fillStyle = glow;
  g.fillRect(930, 108, 260, 260);
  g.fillStyle = '#f7dca6';
  g.beginPath();
  g.arc(1060, 238, 26, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(240, 220, 190, 0.09)';
  [
    [240, 120, 200, 10],
    [520, 84, 260, 8],
    [1240, 150, 220, 9],
  ].forEach(([x, y, w, h]) => {
    g.beginPath();
    g.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
    g.fill();
  });
  gull(g, 700, 208);
  gull(g, 520, 178);
  gull(g, 880, 186);
  g.fillStyle = 'rgba(250, 224, 170, 0.95)';
  g.fillRect(0, HORIZON - 1, 1600, 2);
  const sea = g.createLinearGradient(0, HORIZON, 0, 620);
  sea.addColorStop(0, '#8a6a4c');
  sea.addColorStop(0.4, '#4a4340');
  sea.addColorStop(1, '#18262b');
  g.fillStyle = sea;
  g.fillRect(0, HORIZON + 1, 1600, 620 - HORIZON - 1);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 56; i++) {
    const y = HORIZON + 8 + rnd() * 290;
    const spread = 14 + (y - HORIZON) * 0.75;
    const x = 1060 + (rnd() - 0.5) * spread;
    const w = 12 + rnd() * 84;
    g.fillStyle = `rgba(247, 219, 168, ${(0.05 + rnd() * 0.14).toFixed(3)})`;
    g.fillRect(x - w / 2, y, w, 2);
  }
  boat(g, 560, 452, 1);
  boat(g, 768, 446, 0.85);
  buoy(g, 820, 492);
  whitecap(g, 660, 516);
  return c;
}

const scene = buildScene();

// --- Geometry -----------------------------------------------------------------------------------
const SRC = { ax: 40, bx: 400, ay: 16, w: 800, h: 560 };
const UNION_SRC = { x: 40, y: 16, w: 800 + SHIFT, h: 560 };
const A0 = { x: 60, y: 40, w: FRAME_W, h: FRAME_H };
const K = FRAME_W / SRC.w;
const BAL = { x: A0.x + SHIFT * K, y: A0.y, w: FRAME_W, h: FRAME_H };
const B0 = { x: BAL.x + OFFSET.x, y: BAL.y + OFFSET.y, w: FRAME_W, h: FRAME_H };
const UAL = { x: A0.x, y: A0.y, w: FRAME_W + SHIFT * K, h: FRAME_H };
const UFINAL = { x: (STAGE_W - 911) / 2, y: 12, w: 911, h: 440 };

function projA(pt) {
  return [A0.x + (pt.x - SRC.ax) * K, A0.y + (pt.y - SRC.ay) * K];
}
function projB(pt, rect, tilt) {
  const lx = (pt.x - SRC.bx) * K;
  const ly = (pt.y - SRC.ay) * K;
  const a = (tilt * Math.PI) / 180;
  const dx = lx - rect.w / 2;
  const dy = ly - rect.h / 2;
  return [
    rect.x + rect.w / 2 + dx * Math.cos(a) - dy * Math.sin(a),
    rect.y + rect.h / 2 + dx * Math.sin(a) + dy * Math.cos(a),
  ];
}
function projU(pt, rect) {
  return [
    rect.x + ((pt.x - UNION_SRC.x) * rect.w) / UNION_SRC.w,
    rect.y + ((pt.y - UNION_SRC.y) * rect.h) / UNION_SRC.h,
  ];
}

// --- Stage --------------------------------------------------------------------------------------
const canvas = document.querySelector('[data-stage]');
const sctx = canvas.getContext('2d');
const elPair = document.querySelector('[data-read-pair]');
const elSeam = document.querySelector('[data-read-seam]');
const elPlate = document.querySelector('[data-read-plate]');
const track = document.querySelector('[data-track]');
track.style.height = `${TRACK_VH}vh`;
const state = { p: 0 };

let viewW = 1;
let viewH = 1;
let dpr = 1;
let scale = 1;
let offX = 0;
let offY = 0;

const grain = new Image();
let grainPat = null;
grain.addEventListener('load', () => {
  grainPat = sctx.createPattern(grain, 'repeat');
  render();
});
grain.src = '/assets/noise.png';

function layout() {
  const box = canvas.parentElement.getBoundingClientRect();
  viewW = Math.max(1, box.width);
  viewH = Math.max(1, box.height);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  scale = Math.min(viewW / STAGE_W, viewH / STAGE_H);
  offX = (viewW - STAGE_W * scale) / 2;
  offY = (viewH - STAGE_H * scale) / 2;
}

const temp = document.createElement('canvas');
temp.width = FRAME_W;
temp.height = FRAME_H;
const tctx = temp.getContext('2d');

function photoFinish(ctx, x, y, w, h) {
  const ga = ctx.globalAlpha;
  const vg = ctx.createRadialGradient(
    x + w / 2,
    y + h / 2,
    Math.min(w, h) * 0.35,
    x + w / 2,
    y + h / 2,
    Math.max(w, h) * 0.72,
  );
  vg.addColorStop(0, 'rgba(12, 9, 6, 0)');
  vg.addColorStop(1, 'rgba(12, 9, 6, 0.26)');
  ctx.fillStyle = vg;
  ctx.fillRect(x, y, w, h);
  if (grainPat) {
    ctx.globalAlpha = ga * 0.05;
    ctx.fillStyle = grainPat;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = ga;
  }
}

function cornerTicks(ctx, r) {
  const s = 10;
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 1.4;
  [
    [r.x, r.y, 1, 1],
    [r.x + r.w, r.y, -1, 1],
    [r.x, r.y + r.h, 1, -1],
    [r.x + r.w, r.y + r.h, -1, -1],
  ].forEach(([x, y, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(x + sx * s, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * s);
    ctx.stroke();
  });
}

function chip(ctx, label, x, y, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '600 10px Inter, sans-serif';
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = 'rgba(18, 15, 11, 0.78)';
  ctx.fillRect(x, y, w, 20);
  ctx.strokeStyle = 'rgba(236, 228, 212, 0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 19);
  ctx.fillStyle = '#ece4d4';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + 10.5);
  ctx.restore();
}

function marker(pt, tick) {
  const [x, y] = pt;
  sctx.save();
  if (tick > 0.5) {
    sctx.fillStyle = AMBER;
    sctx.beginPath();
    sctx.arc(x, y, 3.2, 0, Math.PI * 2);
    sctx.fill();
  }
  sctx.strokeStyle = tick > 0.5 ? 'rgba(217, 154, 78, 0.95)' : 'rgba(236, 228, 212, 0.85)';
  sctx.lineWidth = 1.4;
  if (tick <= 0.5) sctx.setLineDash([3, 3]);
  sctx.beginPath();
  sctx.arc(x, y, 7, 0, Math.PI * 2);
  sctx.stroke();
  sctx.setLineDash([]);
  sctx.restore();
}

function benchMarks(ctx) {
  ctx.strokeStyle = 'rgba(236, 228, 212, 0.28)';
  ctx.lineWidth = 1;
  const m = 14;
  [
    [m, m],
    [STAGE_W - m, m],
    [m, STAGE_H - m],
    [STAGE_W - m, STAGE_H - m],
  ].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x + 7, y);
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x, y + 7);
    ctx.stroke();
  });
  const y = STAGE_H - 6;
  ctx.beginPath();
  for (let x = 40; x <= STAGE_W - 40; x += 40) {
    const len = (x - 40) % 200 === 0 ? 8 : 4;
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - len);
  }
  ctx.stroke();
}

function render() {
  const p = state.p;
  const ctx = sctx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
  benchMarks(ctx);
  const alignW = sstep(0.3, 0.62, p);
  const mergeW = sstep(0.66, 0.93, p);
  const fadeW = Math.min(1, mergeW / 0.25);
  const rectB = { x: lerp(B0.x, BAL.x, alignW), y: lerp(B0.y, BAL.y, alignW), w: FRAME_W, h: FRAME_H };
  const tilt = TILT * (1 - alignW);
  const feather = FEATHER * (1 - alignW);

  // Frame A, fading out as the merged plate takes over.
  ctx.save();
  ctx.globalAlpha = 1 - fadeW;
  ctx.beginPath();
  ctx.rect(A0.x, A0.y, A0.w, A0.h);
  ctx.clip();
  ctx.drawImage(scene, SRC.ax, SRC.ay, SRC.w, SRC.h, A0.x, A0.y, A0.w, A0.h);
  photoFinish(ctx, A0.x, A0.y, A0.w, A0.h);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 1 - fadeW;
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 1;
  ctx.strokeRect(A0.x + 0.5, A0.y + 0.5, A0.w - 1, A0.h - 1);
  cornerTicks(ctx, A0);
  ctx.restore();
  chip(ctx, 'FRAME A', A0.x + 10, A0.y + 10, 1 - fadeW);

  // Frame B, feathered on its left edge where it will meet A.
  if (mergeW < 1) {
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, FRAME_W, FRAME_H);
    tctx.drawImage(scene, SRC.bx, SRC.ay, SRC.w, SRC.h, 0, 0, FRAME_W, FRAME_H);
    if (feather > 1) {
      tctx.globalCompositeOperation = 'destination-out';
      const grad = tctx.createLinearGradient(0, 0, feather, 0);
      grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      tctx.fillStyle = grad;
      tctx.fillRect(0, 0, feather, FRAME_H);
      tctx.globalCompositeOperation = 'source-over';
    }
    ctx.save();
    ctx.globalAlpha = 1 - fadeW;
    ctx.translate(rectB.x + rectB.w / 2, rectB.y + rectB.h / 2);
    ctx.rotate((tilt * Math.PI) / 180);
    ctx.drawImage(temp, -rectB.w / 2, -rectB.h / 2, rectB.w, rectB.h);
    photoFinish(ctx, -rectB.w / 2, -rectB.h / 2, rectB.w, rectB.h);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 1;
    ctx.strokeRect(-rectB.w / 2 + 0.5, -rectB.h / 2 + 0.5, rectB.w - 1, rectB.h - 1);
    cornerTicks(ctx, { x: -rectB.w / 2, y: -rectB.h / 2, w: rectB.w, h: rectB.h });
    ctx.restore();
    chip(ctx, 'FRAME B', rectB.x + 10, rectB.y + 10, (1 - fadeW) * 0.95);
    // The seam guide at B's leading edge.
    if (alignW > 0.02 && alignW < 0.98) {
      ctx.save();
      ctx.globalAlpha = (1 - alignW) * 0.55;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(rectB.x + 0.5, rectB.y + 4);
      ctx.lineTo(rectB.x + 0.5, rectB.y + rectB.h - 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // The merged plate hands off from the frame pair.
  if (mergeW > 0) {
    const ur = {
      x: lerp(UAL.x, UFINAL.x, mergeW),
      y: lerp(UAL.y, UFINAL.y, mergeW),
      w: lerp(UAL.w, UFINAL.w, mergeW),
      h: lerp(UAL.h, UFINAL.h, mergeW),
    };
    ctx.save();
    ctx.globalAlpha = fadeW;
    ctx.beginPath();
    ctx.rect(ur.x, ur.y, ur.w, ur.h);
    ctx.clip();
    ctx.drawImage(scene, UNION_SRC.x, UNION_SRC.y, UNION_SRC.w, UNION_SRC.h, ur.x, ur.y, ur.w, ur.h);
    photoFinish(ctx, ur.x, ur.y, ur.w, ur.h);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = fadeW;
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 1;
    ctx.strokeRect(ur.x + 0.5, ur.y + 0.5, ur.w - 1, ur.h - 1);
    cornerTicks(ctx, ur);
    ctx.restore();
    chip(ctx, 'PANORAMA — ONE PLATE', ur.x + 10, ur.y + 10, fadeW);
    // Resolved keypoint ticks on the stitched plate, fading with the handoff.
    if (alignW > 0.5 && fadeW < 1) {
      ctx.save();
      ctx.globalAlpha = alignW * (1 - fadeW) * 0.9;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1.4;
      KPTS.forEach((pt) => {
        const [x, y] = projU(pt, ur);
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x, y + 6);
        ctx.stroke();
        ctx.fillStyle = AMBER;
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
  }

  // Keypoint markers and the pairing leaders.
  if (mergeW < 1) {
    let paired = 0;
    KPTS.forEach((pt, i) => {
      const tick = sstep(PAIR_STARTS[i], PAIR_STARTS[i] + 0.05, p);
      if (tick > 0.5) paired += 1;
      const a = projA(pt);
      const b = projB(pt, rectB, tilt);
      const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (dist > 3 && tick > 0) {
        ctx.save();
        ctx.globalAlpha = 0.85 * tick;
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      marker(a, tick);
      marker(b, tick);
    });
    elPair.textContent = `${paired} / ${KPTS.length}`;
  }
  elSeam.textContent = alignW < 0.02 ? 'OPEN' : alignW > 0.98 ? 'CLOSED' : `${Math.round((1 - alignW) * 100)}%`;
  elPlate.textContent = mergeW < 0.5 ? '2 frames' : '1 plate';
}

layout();
render();
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: render });
window.addEventListener('resize', () => {
  layout();
  render();
});
document.fonts.ready.then(() => render());
