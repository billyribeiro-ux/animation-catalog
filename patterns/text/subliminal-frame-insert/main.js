/**
 * Subliminal frame insert.
 *
 * A print runs through a projector gate drawn on canvas. The film moves with real
 * intermittent motion — a quick jump between frames, then a hold — and every frame
 * lands with fresh sprocket jitter. Once each pass, one frame on the gate is swapped
 * for the insert: bleached stock carrying a single giant word. The edge-print counter
 * burned into the footage and the readout chip always name the same frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 3600; // ms — one pass of the reel through the gate
const FRAME_MS = 450; // ms — one film frame sits on the gate this long
const PASS_FRAMES = 8; // frames on the reel per pass
const FLASH_INDEX = 4; // the frame of a pass that carries the insert
const WORD = 'LEAVE'; // what the insert frame says
const BASE_FRAME = 440; // edge-print counter at the head of a pass
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-canvas]');
const ctx = stage.getContext('2d');
const frameReadout = document.querySelector('[data-frame]');
const stateReadout = document.querySelector('[data-state]');
const chip = document.querySelector('[data-chip]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let U = 1;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  stage.width = Math.round(W * DPR);
  stage.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.65, Math.min(1.25, Math.min(W / 1280, H / 720)));
}

const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const easeOutCubic = (p) => 1 - (1 - p) ** 3;

function drawFrameContent(x0, y0, x1, y1, idx, flashing) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0, y1 - y0);
  ctx.clip();
  const w = x1 - x0;
  const h = y1 - y0;

  if (flashing) {
    // The insert: bleached stock, one giant word, double border.
    ctx.fillStyle = '#ece5d2';
    ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = 'rgba(25, 16, 8, 0.07)';
    ctx.beginPath();
    ctx.moveTo(x0 + w * 0.55, y0);
    ctx.lineTo(x0 + w * 0.8, y0);
    ctx.lineTo(x0 + w * 0.45, y1);
    ctx.lineTo(x0 + w * 0.2, y1);
    ctx.closePath();
    ctx.fill();
    ctx.font = '900 100px "Mona Sans Var", "Inter Var", sans-serif';
    const word100 = ctx.measureText(WORD).width || 1;
    const size = Math.min(((w * 0.9) / word100) * 100, h * 0.6);
    ctx.font = `900 ${Math.round(size)}px "Mona Sans Var", "Inter Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1a1008';
    ctx.fillText(WORD, x0 + w / 2, y0 + h / 2 + size * 0.04);
    ctx.strokeStyle = '#1a1008';
    ctx.lineWidth = 3 * U;
    ctx.strokeRect(x0 + 8 * U, y0 + 8 * U, w - 16 * U, h - 16 * U);
    ctx.lineWidth = 1.2 * U;
    ctx.strokeRect(x0 + 16 * U, y0 + 16 * U, w - 32 * U, h - 32 * U);
  } else {
    // Night-drive footage: one stage further on every frame of the pass.
    const sky = ctx.createLinearGradient(0, y0, 0, y0 + h * 0.68);
    sky.addColorStop(0, '#1e283d');
    sky.addColorStop(1, '#0d1220');
    ctx.fillStyle = sky;
    ctx.fillRect(x0, y0, w, h * 0.68);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = `rgba(235, 240, 250, ${(0.2 + hash(idx * 3.1 + i * 7.7) * 0.5).toFixed(2)})`;
      ctx.fillRect(x0 + hash(idx * 7.3 + i * 2.9) * w, y0 + hash(idx * 2.1 + i * 5.3) * h * 0.4, 2, 2);
    }
    const moonX = x0 + w * 0.76;
    const moonY = y0 + h * 0.26;
    const glow = ctx.createRadialGradient(moonX, moonY, 2, moonX, moonY, h * 0.3);
    glow.addColorStop(0, 'rgba(226, 232, 242, 0.5)');
    glow.addColorStop(1, 'rgba(226, 232, 242, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = '#e2e8f2';
    ctx.beginPath();
    ctx.arc(moonX, moonY, h * 0.09, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0b0e16';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + h * 0.68);
    ctx.quadraticCurveTo(x0 + w * 0.3, y0 + h * 0.52, x0 + w * 0.62, y0 + h * 0.66);
    ctx.quadraticCurveTo(x0 + w * 0.85, y0 + h * 0.76, x0 + w, y0 + h * 0.62);
    ctx.lineTo(x0 + w, y0 + h);
    ctx.lineTo(x0, y0 + h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#161920';
    ctx.fillRect(x0, y0 + h * 0.68, w, h * 0.32);
    ctx.strokeStyle = 'rgba(230, 226, 205, 0.35)';
    ctx.lineWidth = 2.5 * U;
    ctx.setLineDash([16 * U, 14 * U]);
    ctx.lineDashOffset = -idx * 30;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + h * 0.9);
    ctx.lineTo(x0 + w, y0 + h * 0.84);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 3; i++) {
      const px = x0 + (((i * 210 - idx * 74) % w) + w) % w;
      ctx.strokeStyle = '#0a0c11';
      ctx.lineWidth = 4 * U;
      ctx.beginPath();
      ctx.moveTo(px, y0 + h * 0.3);
      ctx.lineTo(px, y0 + h * 0.68);
      ctx.stroke();
      ctx.lineWidth = 3 * U;
      ctx.beginPath();
      ctx.moveTo(px - 14 * U, y0 + h * 0.34);
      ctx.lineTo(px + 14 * U, y0 + h * 0.34);
      ctx.stroke();
    }

    const cx = x0 + 30 * U + idx * ((w - 170 * U) / (PASS_FRAMES - 1));
    const cy = y0 + h * 0.8;
    ctx.fillStyle = 'rgba(255, 226, 160, 0.16)';
    ctx.beginPath();
    ctx.moveTo(cx + 46 * U, cy - 10 * U);
    ctx.lineTo(cx + 150 * U, cy - 2 * U);
    ctx.lineTo(cx + 150 * U, cy + 14 * U);
    ctx.lineTo(cx + 46 * U, cy + 6 * U);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#06080d';
    ctx.beginPath();
    ctx.roundRect(cx - 50 * U, cy - 20 * U, 100 * U, 22 * U, 9 * U);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(cx - 32 * U, cy - 36 * U, 46 * U, 20 * U, 7 * U);
    ctx.fill();
    ctx.fillStyle = '#141821';
    ctx.beginPath();
    ctx.arc(cx - 28 * U, cy + 2 * U, 10 * U, 0, Math.PI * 2);
    ctx.arc(cx + 28 * U, cy + 2 * U, 10 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffeec2';
    ctx.beginPath();
    ctx.arc(cx + 48 * U, cy - 8 * U, 4 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a3c';
    ctx.fillRect(cx - 52 * U, cy - 16 * U, 5 * U, 6 * U);

    ctx.font = `600 ${Math.round(11 * U)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(240, 234, 216, 0.85)';
    ctx.fillText(`TC ${String(BASE_FRAME + idx).padStart(4, '0')}`, x1 - 12 * U, y1 - 10 * U);
  }

  // Grain and the odd scratch, seeded per frame so stills are honest.
  for (let i = 0; i < 110; i++) {
    const dark = hash(i * 3.7 + idx * 11.9) > 0.5;
    ctx.fillStyle = dark ? 'rgba(10, 8, 4, 0.18)' : 'rgba(255, 250, 235, 0.09)';
    ctx.fillRect(x0 + hash(idx * 13.3 + i * 1.7) * w, y0 + hash(idx * 5.9 + i * 4.1) * h, 1.6 * U, 1.6 * U);
  }
  if (hash(idx * 3.3) > 0.72) {
    ctx.fillStyle = 'rgba(20, 14, 8, 0.2)';
    ctx.fillRect(x0 + hash(idx * 9.7) * w, y0, 1.5 * U, h);
  }
  const vig = ctx.createRadialGradient(x0 + w / 2, y0 + h / 2, Math.min(w, h) * 0.35, x0 + w / 2, y0 + h / 2, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(x0, y0, w, h);
  ctx.restore();
}

function render(t) {
  const idx = Math.floor(t / FRAME_MS) % PASS_FRAMES;
  const local = (t % FRAME_MS) / FRAME_MS;
  const jump = local < 0.28 ? easeOutCubic(local / 0.28) : 1;
  const flashing = idx === FLASH_INDEX;

  const room = ctx.createLinearGradient(0, 0, 0, H);
  room.addColorStop(0, '#141007');
  room.addColorStop(0.6, '#0d0a06');
  room.addColorStop(1, '#080603');
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, W, H);

  const sx = W * 0.4;
  const sx2 = W * 0.94;
  const stripH = Math.min(H * 0.44, 330 * U);
  const sy = H * 0.31;
  const sy2 = sy + stripH;
  const margin = stripH * 0.185;
  const wx0 = sx + 84 * U;
  const wx1 = sx2 - 20 * U;
  const wy0 = sy + margin;
  const wy1 = sy2 - margin;

  const dy = (hash(idx) - 0.5) * 6 * U;
  const dx = (hash(idx + 41.3) - 0.5) * 4 * U;

  // Table under the projector.
  ctx.fillStyle = '#120d08';
  ctx.fillRect(0, H * 0.86, W, H * 0.14);
  ctx.fillStyle = 'rgba(255, 214, 150, 0.06)';
  ctx.fillRect(0, H * 0.86, W, 1);

  // Projector beam.
  ctx.beginPath();
  ctx.moveTo(W * 0.075, H * 0.75);
  ctx.lineTo(wx0 + dx, wy0 + dy);
  ctx.lineTo(wx0 + dx, wy1 + dy);
  ctx.closePath();
  ctx.fillStyle = `rgba(255, 212, 148, ${flashing && local < 0.7 ? 0.14 : 0.05})`;
  ctx.fill();

  // The strip, with sprocket jitter on every landed frame.
  ctx.save();
  ctx.translate(dx, dy);
  ctx.fillStyle = '#1a1712';
  ctx.fillRect(sx, sy, sx2 - sx, stripH);
  const sheen = ctx.createLinearGradient(0, sy, 0, sy2);
  sheen.addColorStop(0, 'rgba(255, 240, 210, 0.1)');
  sheen.addColorStop(0.5, 'rgba(255, 240, 210, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(sx, sy, sx2 - sx, stripH);

  // Perforations: the film jumps four pitches per frame, then holds.
  const pitch = 30 * U;
  const shift = 4 * pitch * (idx + jump);
  const span = sx2 - sx;
  const holes = Math.ceil(span / pitch) + 2;
  ctx.fillStyle = '#d9d0ba';
  for (let row = 0; row < 2; row++) {
    const cy = row === 0 ? sy + margin * 0.48 : sy2 - margin * 0.48;
    for (let k = 0; k < holes; k++) {
      const x = sx + 12 * U + ((((k * pitch - shift) % span) + span) % span);
      if (x > sx2 - 34 * U) continue;
      ctx.beginPath();
      ctx.roundRect(x, cy - 8 * U, 21 * U, 16 * U, 4 * U);
      ctx.fill();
    }
  }
  ctx.font = `600 ${Math.round(10 * U)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = 'rgba(214, 200, 160, 0.75)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('P-31', sx + 14 * U, sy + margin + 14 * U);
  ctx.fillText('5219', sx + 14 * U, sy2 - margin - 14 * U);

  // Frame window and gate brackets.
  ctx.fillStyle = '#000';
  ctx.fillRect(wx0 - 5 * U, wy0 - 5 * U, wx1 - wx0 + 10 * U, wy1 - wy0 + 10 * U);
  drawFrameContent(wx0, wy0, wx1, wy1, idx, flashing);
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.4)';
  ctx.lineWidth = 2;
  const b = 12 * U;
  [
    [wx0 - 12 * U, wy0 - 12 * U, 1, 1],
    [wx1 + 12 * U, wy0 - 12 * U, -1, 1],
    [wx0 - 12 * U, wy1 + 12 * U, 1, -1],
    [wx1 + 12 * U, wy1 + 12 * U, -1, -1],
  ].forEach(([x, y, mx, my]) => {
    ctx.beginPath();
    ctx.moveTo(x + mx * b, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + my * b);
    ctx.stroke();
  });
  ctx.restore();

  // Projector pop as the insert lands.
  if (flashing && local < 0.7) {
    ctx.fillStyle = `rgba(255, 243, 210, ${(0.12 * (1 - local / 0.7)).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }

  frameReadout.textContent = String(BASE_FRAME + idx).padStart(4, '0');
  stateReadout.textContent = flashing ? 'INSERT FRAME' : 'CLEAN PASS';
  chip.classList.toggle('hot', flashing);
}

new ResizeObserver(layout).observe(stage);
layout();

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  render((now - t0) % LOOP);
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  layout();
  render(700); // a composed clean frame on the gate before the loop starts
  requestAnimationFrame(frame);
});
