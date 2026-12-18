/**
 * ADR dub loop. The picture loop plays in silence while the actor mouths the line; at the
 * cue the session arms with a three-beep countdown; then the new take lays in as a waveform
 * driven by the same speech envelope as the lip-flap, so picture and audio visibly lock.
 * Everything on the canvas is a pure function of the loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.2; // seconds of the whole session loop
const CUE_AT = 3.2; // second the cue arms and the beeps start
const DUB_AT = 4.8; // second the take starts laying in
const WAVE_SETTLE = 0.9; // seconds the waveform takes to rise and settle
const CUE_MARK = 0.38; // position of cue 42 along the audio strip
const BEEP_GAP = 0.42; // seconds between countdown beeps
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
const audioEl = document.querySelector('[data-audio]');
const tcEl = document.querySelector('[data-tc]');
const recEl = document.querySelector('[data-rec]');
const subEl = document.querySelector('[data-sub]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
let W = 1;
let H = 1;
let bg = null;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0d12');
  bg.addColorStop(0.55, '#12151c');
  bg.addColorStop(1, '#0a0c10');
}
window.addEventListener('resize', layout);
layout();

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// One performance: this envelope drives the lip-flap and the laid-in waveform alike.
function talk(t) {
  const a = Math.sin(t * 7.1) + 0.6 * Math.sin(t * 3.3 + 1.7) + 0.35 * Math.sin(t * 12.9 + 0.5);
  const breath = Math.sin(t * 0.9 + 2.4) > -0.8 ? 1 : 0.3;
  return clamp01(0.42 + 0.4 * a) * breath;
}

function smoothPath(pts) {
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
}

// The actor in profile, rim-lit against the studio dark; the jaw drops with the envelope.
function drawActor(t) {
  const cx = W * 0.585;
  const top = H * 0.1;
  const hw = H * 0.36;
  const hh = H * 0.52;
  const X = (u) => cx - hw / 2 + u * hw;
  const Y = (v) => top + v * hh;
  const gap = talk(t) * hh * 0.05;
  const upV = 0.5 - (gap * 0.7) / hh;
  const loV = 0.55 + gap / hh;

  const glow = ctx.createRadialGradient(cx, top + hh * 0.42, hh * 0.12, cx, top + hh * 0.42, hh * 1.35);
  glow.addColorStop(0, 'rgba(255,186,130,0.14)');
  glow.addColorStop(1, 'rgba(255,186,130,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const fill = ctx.createLinearGradient(0, top, 0, top + hh * 1.2);
  fill.addColorStop(0, '#1d232e');
  fill.addColorStop(1, '#12151c');
  ctx.beginPath();
  smoothPath([
    [X(0.42), Y(-0.02)],
    [X(0.13), Y(0.15)],
    [X(0.1), Y(0.26)],
    [X(0.07), Y(0.34)],
    [X(0.02), Y(0.41)],
    [X(0.11), Y(0.455)],
    [X(0.1), Y(upV)],
    [X(0.3), Y(0.545)],
    [X(0.11), Y(loV)],
    [X(0.16), Y(0.63)],
    [X(0.35), Y(0.71)],
    [X(0.42), Y(0.82)],
    [X(0.3), Y(1.22)],
    [X(1.3), Y(1.22)],
    [X(1.18), Y(0.72)],
    [X(0.88), Y(0.52)],
    [X(0.9), Y(0.18)],
  ]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  if (gap > 1.2) {
    ctx.beginPath();
    ctx.moveTo(X(0.11), Y(upV));
    ctx.quadraticCurveTo(X(0.22), Y(0.545), X(0.3), Y(0.545));
    ctx.lineTo(X(0.11), Y(loV));
    ctx.closePath();
    ctx.fillStyle = '#57201d';
    ctx.fill();
  }

  ctx.beginPath();
  smoothPath([
    [X(0.13), Y(0.15)],
    [X(0.1), Y(0.26)],
    [X(0.07), Y(0.34)],
    [X(0.02), Y(0.41)],
    [X(0.11), Y(0.455)],
    [X(0.1), Y(upV)],
    [X(0.11), Y(loV)],
    [X(0.16), Y(0.63)],
    [X(0.35), Y(0.71)],
    [X(0.42), Y(0.82)],
  ]);
  ctx.strokeStyle = 'rgba(255,171,110,0.26)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,183,122,0.9)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(150,170,200,0.4)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(X(0.24), Y(0.27));
  ctx.lineTo(X(0.34), Y(0.278));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,140,170,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(X(0.56), Y(0.42), hh * 0.05, -0.6, 1.9);
  ctx.stroke();
}

// Film-frame guide ticks around the picture area.
function drawFrameTicks() {
  const m = W * 0.035;
  const top = H * 0.085;
  const bot = H * 0.645;
  const len = 16;
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (const [x, y, sx, sy] of [[m, top, 1, 1], [W - m, top, -1, 1], [m, bot, 1, -1], [W - m, bot, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x + sx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * len);
    ctx.stroke();
  }
}

// The audio strip: flat and silent, then the take lays in and settles.
function drawStrip(t) {
  const x0 = W * 0.06;
  const x1 = W * 0.94;
  const y0 = H * 0.7;
  const sh = H * 0.085;
  const cy = y0 + sh / 2;
  ctx.beginPath();
  ctx.roundRect(x0, y0, x1 - x0, sh, 8);
  ctx.fillStyle = 'rgba(15,19,26,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0, y0, x1 - x0, sh, 8);
  ctx.clip();

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  for (let i = 1; i < 20; i++) ctx.fillRect(x0 + ((x1 - x0) * i) / 20, y0 + sh - 7, 1, 5);

  if (t >= DUB_AT) {
    const n = 76;
    const bw = (x1 - x0) / n;
    ctx.fillStyle = 'rgba(87,227,137,0.92)';
    for (let i = 0; i < n; i++) {
      const rise = clamp01((t - DUB_AT - (i * WAVE_SETTLE * 0.6) / n) / (WAVE_SETTLE * 0.35));
      const bh = Math.max(1, talk(i * 0.117 + 1.35) * sh * 0.82 * rise);
      ctx.fillRect(x0 + i * bw + 1.5, cy - bh / 2, bw - 3, bh);
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x0, cy - 0.5, x1 - x0, 1);
  }

  const mx = x0 + (x1 - x0) * CUE_MARK;
  const armed = t >= CUE_AT && t < DUB_AT;
  if (armed) {
    // Cue armed: a lit band across the cue's span with a bold in-point and a flag marker.
    const bw = (x1 - x0) * 0.16;
    const pulse = 0.5 + 0.5 * Math.sin((t - CUE_AT) * 9);
    const band = ctx.createLinearGradient(mx, 0, mx + bw, 0);
    band.addColorStop(0, `rgba(255,84,73,${0.28 + 0.14 * pulse})`);
    band.addColorStop(1, 'rgba(255,84,73,0.05)');
    ctx.fillStyle = band;
    ctx.fillRect(mx, y0 + 3, bw, sh - 6);
    ctx.fillStyle = '#ff5449';
    ctx.fillRect(mx - 2, y0 + 3, 4, sh - 6);
    ctx.font = `700 ${Math.round(H * 0.02)}px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb0a6';
    ctx.fillText('CUE 42', mx + 16, cy + 6);
  } else {
    ctx.fillStyle = t >= CUE_AT ? '#ff5449' : 'rgba(255,179,92,0.75)';
    ctx.fillRect(mx - 1.5, y0 + 4, 3, sh - 8);
    ctx.font = `600 ${Math.round(H * 0.014)}px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('42', mx + 8, y0 + sh - 9);
  }

  const px = x0 + (x1 - x0) * ((t % LOOP) / LOOP);
  ctx.fillStyle = '#ffb35c';
  ctx.fillRect(px - 1, y0 + 2, 2, sh - 4);

  ctx.restore();

  // Large cue flag marker rides above the strip, clear of the clip.
  if (armed) {
    ctx.fillStyle = '#ff5449';
    ctx.beginPath();
    ctx.moveTo(mx - 10, y0 - 28);
    ctx.lineTo(mx + 10, y0 - 28);
    ctx.lineTo(mx, y0 - 6);
    ctx.closePath();
    ctx.fill();
  }

  // Countdown beeps ride above the strip as clearly sized lit discs.
  if (armed) {
    for (let k = 0; k < 3; k++) {
      const bt = CUE_AT + k * BEEP_GAP;
      const dx = mx + 96 + k * 36;
      const dy = y0 - 14;
      ctx.beginPath();
      ctx.arc(dx, dy, 10, 0, Math.PI * 2);
      if (t >= bt + 0.3) {
        ctx.fillStyle = 'rgba(255,84,73,0.42)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,84,73,0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (t >= bt) {
        ctx.save();
        ctx.shadowColor = 'rgba(255,84,73,0.9)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#ff5449';
        ctx.fill();
        ctx.restore();
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle = '#ffb35c';
  ctx.beginPath();
  ctx.moveTo(px - 5, y0 - 8);
  ctx.lineTo(px + 5, y0 - 8);
  ctx.lineTo(px, y0 - 1);
  ctx.closePath();
  ctx.fill();
}

const PHASES = [
  { chip: 'LOOP — SILENCE', cls: '', audio: 'AUDIO · NONE', sub: '' },
  { chip: 'CUE 42 — ARMED', cls: 'cue', audio: 'AUDIO · ARMING', sub: 'hot' },
  { chip: 'TAKE 03 — SYNC LOCKED', cls: 'dub', audio: 'TAKE 03 · LIVE', sub: 'live' },
];
let phaseIdx = -1;

function setPhase(i) {
  if (i === phaseIdx) return;
  phaseIdx = i;
  chipEl.textContent = PHASES[i].chip;
  chipEl.className = `chip ${PHASES[i].cls}`;
  audioEl.textContent = PHASES[i].audio;
  subEl.className = `subtitle ${PHASES[i].sub}`;
}

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  const t = ((now - t0) / 1000) % LOOP;
  setPhase(t < CUE_AT ? 0 : t < DUB_AT ? 1 : 2);
  const frames = Math.floor(t * 24);
  tcEl.textContent = `00:00:${String(Math.floor(t) % 60).padStart(2, '0')}:${String(frames % 24).padStart(2, '0')}`;
  recEl.style.opacity = phaseIdx === 0 ? '0.15' : String(0.45 + 0.5 * Math.abs(Math.sin(t * 5)));

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawActor(t);
  drawFrameTicks();
  drawStrip(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
