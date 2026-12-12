/**
 * Nipkow disc mechanical television.
 *
 * One revolution of the disc is one full 30-line scan. The pinhole currently passing the
 * reading lamp lets a bead of lamplight through, the ground glass is painted line by line
 * into a persistence buffer that decays between passes, and per-line flicker plus a slow
 * breath of the lamp keep the picture alive. Every frame is a pure function of one clock,
 * in seconds, made once from the frame callback's milliseconds.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DISC_REV = 4.5;      // seconds per revolution — one full 30-line scan of the glass
const LINES = 30;          // scanlines on the disc's spiral
const GLASS_COLS = 48;     // samples scanned across each line
const DECAY = 3.4;         // seconds for a scanned line to fade to 1/e before the next pass
const BREATH = 2.3;        // seconds per slow breath of the lamp
const FLICKER = 12.0;      // hertz of the per-line flicker
const HEAD_ANGLE = -0.98;  // radians — where the reading lamp sits, upper right
const SCAN_LEAD = 0.05;    // fraction of a revolution already scanned when the page opens
const SPIRAL_TURNS = 1.45; // turns the pinhole spiral wraps around the disc
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
const disc = { x: 0, y: 0, r: 0 };
const glass = { x: 0, y: 0, w: 0, h: 0 };

// The scanned subject: a small sunset scene with a figure on the ridge.
const SRC_W = 240;
const SRC_H = 180;
const source = document.createElement('canvas');
source.width = SRC_W;
source.height = SRC_H;
(function paintSource() {
  const g = source.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, SRC_H);
  sky.addColorStop(0, '#1c0c04');
  sky.addColorStop(0.52, '#5e2405');
  sky.addColorStop(0.78, '#d96a18');
  sky.addColorStop(1, '#3a1404');
  g.fillStyle = sky;
  g.fillRect(0, 0, SRC_W, SRC_H);
  const halo = g.createRadialGradient(152, 66, 2, 152, 66, 64);
  halo.addColorStop(0, 'rgba(255, 240, 200, 1)');
  halo.addColorStop(0.25, 'rgba(255, 176, 87, 0.85)');
  halo.addColorStop(1, 'rgba(255, 140, 40, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, SRC_W, SRC_H);
  g.fillStyle = '#ffe9bd';
  g.beginPath();
  g.arc(152, 66, 17, 0, TAU);
  g.fill();
  g.fillStyle = '#200a02';
  g.beginPath();
  g.moveTo(0, 118);
  g.lineTo(58, 96);
  g.lineTo(120, 116);
  g.lineTo(186, 92);
  g.lineTo(240, 112);
  g.lineTo(240, 180);
  g.lineTo(0, 180);
  g.closePath();
  g.fill();
  g.fillStyle = '#120501';
  g.beginPath();
  g.moveTo(0, 148);
  g.quadraticCurveTo(80, 128, 150, 150);
  g.quadraticCurveTo(200, 162, 240, 150);
  g.lineTo(240, 180);
  g.lineTo(0, 180);
  g.closePath();
  g.fill();
  g.fillStyle = '#0a0300';
  g.fillRect(126, 132, 4, 12);
  g.beginPath();
  g.arc(128, 130, 3, 0, TAU);
  g.fill();
})();

// Frosted-glass grain, painted once.
const frost = document.createElement('canvas');
frost.width = 160;
frost.height = 160;
(function paintFrost() {
  const f = frost.getContext('2d');
  const img = f.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 80 + Math.random() * 100;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  f.putImageData(img, 0, 0);
})();

const cols = GLASS_COLS;
const rows = LINES;
const persist = new Float32Array(cols * rows);
const sample = new Float32Array(cols * rows);
(function buildSample() {
  const data = source.getContext('2d').getImageData(0, 0, SRC_W, SRC_H).data;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sx = Math.min(SRC_W - 1, Math.floor(((c + 0.5) / cols) * SRC_W));
      const sy = Math.min(SRC_H - 1, Math.floor(((r + 0.5) / rows) * SRC_H));
      const k = (sy * SRC_W + sx) * 4;
      const lum = (0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2]) / 255;
      sample[r * cols + c] = Math.pow(lum, 0.85);
    }
  }
})();

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  disc.r = Math.min(H * 0.325, W * 0.22);
  disc.x = W * 0.335;
  disc.y = H * 0.655;
  glass.w = Math.min(W * 0.31, H * 0.56);
  glass.h = glass.w * 1.02;
  glass.x = W * 0.6;
  glass.y = H * 0.185;
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function pad2(v) {
  return String(v).padStart(2, '0');
}
function pad3(v) {
  return String(v).padStart(3, '0');
}

let lastMs = null;

function render(nowMs) {
  // The one clock: frame callbacks hand us milliseconds, divide by 1000 exactly once here.
  const t = nowMs / 1000;
  const dt = lastMs == null ? 0.016 : Math.min(0.1, (nowMs - lastMs) / 1000);
  lastMs = nowMs;

  const scanP = (SCAN_LEAD + t / DISC_REV) % 1;
  const line = Math.min(LINES - 1, Math.floor(scanP * LINES));
  const breath = 0.9 + 0.1 * Math.sin((t / BREATH) * TAU);
  const lampPulse = 0.85 + 0.15 * Math.sin(t * 5.3);

  // Decay old lines, then write the freshly scanned cells at full strength.
  const df = Math.exp(-dt / DECAY);
  for (let k = 0; k < persist.length; k++) persist[k] *= df;
  const covered = (scanP * LINES - line) * cols;
  const base = line * cols;
  for (let c = 0; c < cols; c++) {
    if (c <= covered) {
      const k = base + c;
      if (sample[k] > persist[k]) persist[k] = sample[k];
    }
  }

  // Room: warm dark walls, a lighter floor, a faint halo of lamplight.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#141009');
  bg.addColorStop(0.72, '#181209');
  bg.addColorStop(1, '#0d0a06');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const room = ctx.createRadialGradient(
    disc.x + disc.r * 0.6, disc.y - disc.r * 0.5, disc.r * 0.2,
    disc.x + disc.r * 0.6, disc.y - disc.r * 0.5, Math.max(W, H) * 0.75
  );
  room.addColorStop(0, 'rgba(255, 150, 60, 0.10)');
  room.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, W, H);

  const discAngle = HEAD_ANGLE + scanP * TAU;
  const cw = glass.w / cols;
  const ch = glass.h / rows;

  // ---- The Nipkow disc ----
  ctx.save();
  const shadow = ctx.createRadialGradient(disc.x, disc.y, disc.r * 0.2, disc.x, disc.y, disc.r * 1.05);
  shadow.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
  shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(disc.x, disc.y + disc.r * 0.12, disc.r * 1.12, disc.r * 1.02, 0, 0, TAU);
  ctx.fill();

  const body = ctx.createRadialGradient(
    disc.x - disc.r * 0.4, disc.y - disc.r * 0.45, disc.r * 0.1,
    disc.x, disc.y, disc.r
  );
  body.addColorStop(0, '#4d3f2f');
  body.addColorStop(0.55, '#2e251a');
  body.addColorStop(1, '#1a140d');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(disc.x, disc.y, disc.r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(150, 118, 74, 0.85)';
  ctx.beginPath();
  ctx.arc(disc.x, disc.y, disc.r - 1.5, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(200, 165, 110, 0.14)';
  for (const ringF of [0.96, 0.62, 0.42]) {
    ctx.beginPath();
    ctx.arc(disc.x, disc.y, disc.r * ringF, 0, TAU);
    ctx.stroke();
  }

  // The spiral of pinholes; the hole under the reading lamp glows with the light it lets through.
  for (let i = 0; i < LINES; i++) {
    const ang = discAngle + (i / LINES) * TAU * SPIRAL_TURNS;
    const rad = disc.r * (0.17 + 0.8 * (i / (LINES - 1)));
    const hx = disc.x + Math.cos(ang) * rad;
    const hy = disc.y + Math.sin(ang) * rad;
    const d = Math.atan2(Math.sin(ang - HEAD_ANGLE), Math.cos(ang - HEAD_ANGLE));
    const g = Math.exp(-0.5 * (d / 0.1) * (d / 0.1));
    ctx.fillStyle = '#0d0906';
    ctx.beginPath();
    ctx.arc(hx, hy, disc.r * 0.021, 0, TAU);
    ctx.fill();
    if (g > 0.04) {
      ctx.globalCompositeOperation = 'lighter';
      const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, disc.r * 0.16);
      hg.addColorStop(0, `rgba(255, 232, 180, ${0.9 * g})`);
      hg.addColorStop(0.35, `rgba(255, 170, 70, ${0.5 * g})`);
      hg.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(hx, hy, disc.r * 0.16, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = `rgba(255, 190, 110, ${0.1 + 0.8 * g})`;
    ctx.beginPath();
    ctx.arc(hx, hy, disc.r * 0.021 + 1, 0, TAU);
    ctx.stroke();
  }

  // Hub and bolt.
  ctx.fillStyle = '#241c12';
  ctx.beginPath();
  ctx.arc(disc.x, disc.y, disc.r * 0.12, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(170, 138, 90, 0.7)';
  ctx.beginPath();
  ctx.arc(disc.x, disc.y, disc.r * 0.12, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(120, 96, 60, 0.8)';
  ctx.beginPath();
  ctx.moveTo(disc.x - disc.r * 0.07, disc.y);
  ctx.lineTo(disc.x + disc.r * 0.07, disc.y);
  ctx.moveTo(disc.x, disc.y - disc.r * 0.07);
  ctx.lineTo(disc.x, disc.y + disc.r * 0.07);
  ctx.stroke();

  // The reading lamp, just past the rim at the head angle.
  const lx = disc.x + Math.cos(HEAD_ANGLE) * (disc.r + 30);
  const ly = disc.y + Math.sin(HEAD_ANGLE) * (disc.r + 30);
  ctx.globalCompositeOperation = 'lighter';
  const lamp = ctx.createRadialGradient(lx, ly, 0, lx, ly, 70);
  lamp.addColorStop(0, `rgba(255, 244, 214, ${0.95 * lampPulse})`);
  lamp.addColorStop(0.18, `rgba(255, 196, 110, ${0.7 * lampPulse})`);
  lamp.addColorStop(1, 'rgba(255, 150, 50, 0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(lx - 70, ly - 70, 140, 140);
  const spill = ctx.createRadialGradient(disc.x, disc.y, disc.r * 0.86, disc.x, disc.y, disc.r * 1.04);
  spill.addColorStop(0, 'rgba(255, 180, 90, 0)');
  spill.addColorStop(0.55, `rgba(255, 186, 100, ${0.28 * lampPulse})`);
  spill.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = spill;
  ctx.beginPath();
  ctx.arc(disc.x, disc.y, disc.r * 1.05, HEAD_ANGLE - 0.5, HEAD_ANGLE + 0.5);
  ctx.lineTo(disc.x, disc.y);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#1a130c';
  ctx.beginPath();
  ctx.arc(lx, ly, 9, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(190, 150, 96, 0.6)';
  ctx.beginPath();
  ctx.arc(lx, ly, 9, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // ---- The ground glass ----
  rr(glass.x, glass.y, glass.w, glass.h, 10);
  const pane = ctx.createLinearGradient(0, glass.y, 0, glass.y + glass.h);
  pane.addColorStop(0, '#1a1108');
  pane.addColorStop(1, '#120c06');
  ctx.fillStyle = pane;
  ctx.fill();
  ctx.save();
  rr(glass.x, glass.y, glass.w, glass.h, 10);
  ctx.clip();

  for (let r = 0; r < rows; r++) {
    const py = glass.y + (r + 0.14) * ch;
    for (let c = 0; c < cols; c++) {
      const v0 = persist[r * cols + c];
      if (v0 < 0.02) continue;
      const fl = 0.86 + 0.14 * Math.sin(t * FLICKER * TAU + r * 13.7 + c * 7.1);
      const v = v0 * fl * breath;
      if (v <= 0.02) continue;
      const R = 190 + 62 * Math.min(1, v * 1.2);
      const G = 58 + 150 * v;
      const B = 14 + 38 * v;
      ctx.fillStyle = `rgba(${R | 0},${G | 0},${B | 0},${Math.min(1, 0.25 + v)})`;
      ctx.fillRect(glass.x + c * cw, py, cw + 0.6, ch * 0.74);
    }
  }

  // The bead of light sweeping the current line.
  const spotX = glass.x + (scanP * LINES - line) * glass.w;
  const spotY = glass.y + (line + 0.5) * ch;
  ctx.globalCompositeOperation = 'lighter';
  const spot = ctx.createRadialGradient(spotX, spotY, 0, spotX, spotY, 34);
  spot.addColorStop(0, `rgba(255, 246, 220, ${0.9 * breath})`);
  spot.addColorStop(0.3, `rgba(255, 186, 100, ${0.55 * breath})`);
  spot.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(spotX - 34, spotY - 34, 68, 68);
  ctx.globalCompositeOperation = 'source-over';

  // Frost, reflection streak, inner vignette.
  ctx.globalAlpha = 0.05;
  const frostPat = ctx.createPattern(frost, 'repeat');
  ctx.fillStyle = frostPat;
  ctx.fillRect(glass.x, glass.y, glass.w, glass.h);
  ctx.globalAlpha = 1;
  const streak = ctx.createLinearGradient(glass.x + glass.w * 0.1, glass.y, glass.x + glass.w * 0.5, glass.y + glass.h);
  streak.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
  streak.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)');
  streak.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = streak;
  ctx.fillRect(glass.x, glass.y, glass.w, glass.h);
  const inner = ctx.createRadialGradient(
    glass.x + glass.w / 2, glass.y + glass.h / 2, Math.min(glass.w, glass.h) * 0.35,
    glass.x + glass.w / 2, glass.y + glass.h / 2, Math.max(glass.w, glass.h) * 0.72
  );
  inner.addColorStop(0, 'rgba(0, 0, 0, 0)');
  inner.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
  ctx.fillStyle = inner;
  ctx.fillRect(glass.x, glass.y, glass.w, glass.h);

  // Viewfinder HUD.
  ctx.font = `500 ${Math.round(11)}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(15, 8, 3, 0.7)';
  ctx.fillText(`LINE ${pad2(line + 1)}/30 · SWEEP ${pad3(Math.round(scanP * 100))}%`, glass.x + 15, glass.y + 26);
  ctx.fillStyle = 'rgba(255, 216, 160, 0.85)';
  ctx.fillText(`LINE ${pad2(line + 1)}/30 · SWEEP ${pad3(Math.round(scanP * 100))}%`, glass.x + 14, glass.y + 25);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(15, 8, 3, 0.7)';
  ctx.fillText('GROUND GLASS · 30-LINE PICTURE', glass.x + glass.w / 2 + 1, glass.y + glass.h - 15);
  ctx.fillStyle = 'rgba(255, 216, 160, 0.7)';
  ctx.fillText('GROUND GLASS · 30-LINE PICTURE', glass.x + glass.w / 2, glass.y + glass.h - 16);
  ctx.restore();

  rr(glass.x + 0.75, glass.y + 0.75, glass.w - 1.5, glass.h - 1.5, 9);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 178, 102, 0.32)';
  ctx.stroke();
  rr(glass.x + 8, glass.y + 8, glass.w - 16, glass.h - 16, 5);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255, 178, 102, 0.12)';
  ctx.stroke();

  // Disc caption, on the dark metal below the hub.
  ctx.textAlign = 'center';
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = 'rgba(255, 205, 150, 0.6)';
  ctx.fillText('NIPKOW DISC · 10 REV/MIN', disc.x, disc.y + disc.r * 0.4);
  const deg = Math.round(((discAngle % TAU + TAU) % TAU / TAU) * 360);
  ctx.fillStyle = 'rgba(255, 205, 150, 0.42)';
  ctx.fillText(`SPIRAL AT ${pad3(deg)}°`, disc.x, disc.y + disc.r * 0.4 + 17);

  // Room vignette.
  const vig = ctx.createRadialGradient(W * 0.45, H * 0.5, Math.min(W, H) * 0.3, W * 0.45, H * 0.5, Math.hypot(W, H) * 0.62);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(4, 2, 1, 0.6)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(stage);
layout();
render(performance.now());
requestAnimationFrame(frame);
