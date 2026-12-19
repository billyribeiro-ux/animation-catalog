/**
 * Slide whistle glissando. The cork plunger is dragged along the rod: the telescope
 * extends, the pitch glides up an exponential scale, a standing wave rides the tube with
 * a wavelength tied to the pitch, and a soft triangle-wave tone follows the drag. The
 * drawn pitch curve keeps the last few seconds of the pull; steep runs read as chirps,
 * gentle ones as swoops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PULL_MAX = 320; // pixels of cork travel from rest to the top note
const F_MIN = 247; // pitch at rest, hertz
const F_MAX = 988; // pitch at full pull, hertz
const FOLLOW = 9; // how fast the cork tracks the pointer
const HISTORY_S = 4; // seconds of pitch history in the drawn curve
const CHIRP_DT = 0.18; // a rise of CHIRP_DROP hertz within this many seconds reads as a chirp
const CHIRP_DROP = 150;
const SWOOP_MIN = 120; // smallest slope, hertz per second, that still reads as a swoop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = stage.querySelector('canvas');
const ctx = canvas.getContext('2d');
const elHz = document.querySelector('[data-hz]');
const elNote = document.querySelector('[data-note]');
const pl = document.querySelector('[data-plunger]');

let W = 0;
let H = 0;
let tubeX0 = 0;
let outerLen = 0;
let tubeR = 0;
let cY = 0;
let waveBase = 0;
let amp = 0;
let curveRect = { x: 0, y: 0, w: 0, h: 0 };
let handleCx = 0;

let dragging = false;
let dragStartX = 0;
let pullTarget = 0;
let disp = 0;
let fCur = F_MIN;
let lastT = null;
const samples = [];

const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function noteName(f) {
  const m = Math.round(69 + 12 * Math.log2(f / 440));
  return NOTE_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
}

function layout() {
  const box = stage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(420, box.width);
  H = Math.max(320, box.height);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  tubeR = clamp(H * 0.068, 40, 64);
  cY = H * 0.76;
  tubeX0 = Math.max(60, W * 0.115);
  outerLen = Math.min(W * 0.34, 470);
  waveBase = cY - tubeR - 30;
  amp = tubeR * 0.9;
  curveRect = { x: W * 0.47, y: 52, w: W - W * 0.47 - 56, h: 176 };
  pl.style.left = `${tubeX0 + outerLen + 100}px`;
  pl.style.top = `${cY}px`;
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), r);
}

function drawInstrument() {
  const p = disp / PULL_MAX;
  const tubeEnd = tubeX0 + outerLen;
  const innerEnd = tubeEnd + 10 + p * PULL_MAX + 46;
  handleCx = innerEnd + 44;

  // mouthpiece
  ctx.fillStyle = '#3f3226';
  roundRect(tubeX0 - 36, cY - tubeR * 1.15, 44, tubeR * 2.3, 10);
  ctx.fill();
  ctx.fillStyle = '#14181d';
  ctx.beginPath();
  ctx.ellipse(tubeX0 - 14, cY - tubeR * 0.45, 7, 4.5, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // standing wave above the tube
  const wx0 = tubeX0 + 14;
  const wx1 = Math.min(innerEnd - 6, W - 30);
  const cycles = 3 + 7 * p;
  const n = Math.max(48, Math.floor((wx1 - wx0) / 6));
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const fu = i / n;
    const x = wx0 + (wx1 - wx0) * fu;
    const y = waveBase - amp * Math.sin(fu * cycles * Math.PI * 2) * Math.sin(Math.PI * fu);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255, 178, 77, 0.16)';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = '#ffcf8a';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // outer tube
  const g = ctx.createLinearGradient(0, cY - tubeR, 0, cY + tubeR);
  g.addColorStop(0, '#7d5a20');
  g.addColorStop(0.32, '#f0ca7c');
  g.addColorStop(0.55, '#c9963f');
  g.addColorStop(1, '#6d4d1a');
  roundRect(tubeX0, cY - tubeR, outerLen, tubeR * 2, 12);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 20, 8, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  [0.24, 0.52, 0.8].forEach((fr) => {
    ctx.fillStyle = 'rgba(80, 55, 15, 0.75)';
    ctx.fillRect(tubeX0 + outerLen * fr - 4, cY - tubeR + 2, 8, tubeR * 2 - 4);
  });

  // inner telescope, sliding out as the cork is pulled
  const ig = ctx.createLinearGradient(0, cY - tubeR * 0.78, 0, cY + tubeR * 0.78);
  ig.addColorStop(0, '#9a7228');
  ig.addColorStop(0.4, '#f6d489');
  ig.addColorStop(1, '#7d5a20');
  roundRect(tubeEnd - 10, cY - tubeR * 0.78, innerEnd - tubeEnd + 10, tubeR * 1.56, 8);
  ctx.fillStyle = ig;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 20, 8, 0.5)';
  ctx.stroke();

  // cork handle
  const hg = ctx.createLinearGradient(0, cY - tubeR * 0.95, 0, cY + tubeR * 0.95);
  hg.addColorStop(0, '#c6935c');
  hg.addColorStop(0.5, '#b5814f');
  hg.addColorStop(1, '#8f6238');
  roundRect(handleCx - 44, cY - tubeR * 0.95, 88, tubeR * 1.9, 20);
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 35, 15, 0.55)';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 55, 25, 0.5)';
  ctx.lineWidth = 2;
  [-24, 0, 24].forEach((ox) => {
    ctx.beginPath();
    ctx.moveTo(handleCx + ox, cY - tubeR * 0.8);
    ctx.lineTo(handleCx + ox, cY + tubeR * 0.8);
    ctx.stroke();
  });
  ctx.fillStyle = '#a06f42';
  roundRect(handleCx + 30, cY - tubeR * 0.8, 18, tubeR * 1.6, 8);
  ctx.fill();

  // pull affordance, fading once the cork moves
  if (disp < 36) {
    const a = 1 - disp / 36;
    ctx.strokeStyle = `rgba(200, 208, 218, ${0.7 * a})`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(handleCx + 74, cY);
    ctx.lineTo(handleCx + 124, cY);
    ctx.moveTo(handleCx + 112, cY - 9);
    ctx.lineTo(handleCx + 124, cY);
    ctx.lineTo(handleCx + 112, cY + 9);
    ctx.stroke();
    ctx.font = '600 13px "Inter Var"';
    ctx.fillStyle = `rgba(200, 208, 218, ${0.8 * a})`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('PULL', handleCx + 74, cY - 16);
  }
}

function drawCurveCard(now) {
  const r = curveRect;
  roundRect(r.x, r.y, r.w, r.h, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = '600 11px "Inter Var"';
  ctx.fillStyle = '#8d97a5';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('PITCH · LAST 4 SECONDS', r.x + 16, r.y + 24);

  const yTop = r.y + 40;
  const yBot = r.y + r.h - 20;
  const fToY = (f) => yBot - (yBot - yTop) * ((clamp(f, 200, 1060) - 200) / 860);
  const xToT = (t) => r.x + 14 + (r.w - 28) * (1 - (now - t) / HISTORY_S);

  [440, 660, 880].forEach((fv) => {
    const yy = fToY(fv);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(r.x + 14, yy);
    ctx.lineTo(r.x + r.w - 58, yy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#66707d';
    ctx.font = '500 10px "Inter Var"';
    ctx.textAlign = 'right';
    ctx.fillText(`${fv} Hz`, r.x + r.w - 12, yy + 3);
  });

  const by = fToY(F_MIN);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(r.x + 14, by);
  ctx.lineTo(r.x + r.w - 14, by);
  ctx.stroke();

  if (samples.length > 1) {
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1];
      const b = samples[i];
      const dt = Math.max(0.001, b.t - a.t);
      const slope = (b.f - a.f) / dt;
      let col = '#ffb24d';
      if (Math.abs(slope) >= CHIRP_DROP / CHIRP_DT) col = '#ff6a4d';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(clamp(xToT(a.t), r.x + 8, r.x + r.w - 8), fToY(a.f));
      ctx.lineTo(clamp(xToT(b.t), r.x + 8, r.x + r.w - 8), fToY(b.f));
      ctx.stroke();
    }
    // label the long enough runs of one kind of pull
    let run = null;
    const runs = [];
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1];
      const b = samples[i];
      const dt = Math.max(0.001, b.t - a.t);
      const slope = (b.f - a.f) / dt;
      let cls = null;
      if (Math.abs(b.f - a.f) >= 2) {
        if (Math.abs(slope) >= CHIRP_DROP / CHIRP_DT) cls = 'chirp';
        else if (Math.abs(slope) >= SWOOP_MIN) cls = 'swoop';
      }
      if (cls && run && run.cls === cls) {
        run.end = i;
        run.t1 = b.t;
      } else {
        if (run) runs.push(run);
        run = cls ? { cls, start: i - 1, end: i, t0: a.t, t1: b.t } : null;
      }
    }
    if (run) runs.push(run);
    ctx.font = '600 11px "Inter Var"';
    ctx.textAlign = 'center';
    runs.forEach((rn) => {
      const x0 = xToT(rn.t0);
      const x1 = xToT(rn.t1);
      if (rn.t1 - rn.t0 < 0.1 || x1 - x0 < 70) return;
      const mx = (x0 + x1) / 2;
      const mf = (samples[rn.start].f + samples[rn.end].f) / 2;
      ctx.fillStyle = rn.cls === 'chirp' ? '#ff8a70' : '#ffc46a';
      ctx.fillText(rn.cls.toUpperCase(), clamp(mx, r.x + 30, r.x + r.w - 30), fToY(mf) - 12);
    });
  }
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  drawCurveCard(now);
  drawInstrument();
}

let ac = null;
let osc = null;
let gain = null;
function audioOn() {
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ac = ac || new Ctor();
    osc = osc || ac.createOscillator();
    gain = gain || ac.createGain();
    osc.type = 'triangle';
    osc.frequency.value = fCur;
    gain.gain.setTargetAtTime(0.045, ac.currentTime, 0.03);
    if (!osc._wired) {
      osc.connect(gain);
      gain.connect(ac.destination);
      osc._wired = true;
      osc.start();
    }
  } catch (err) {
    /* audio is a garnish; never let it break the page */
  }
}
function audioOff() {
  try {
    if (gain && ac) gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.08);
  } catch (err) {
    /* ignore */
  }
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, now - (lastT ?? now));
  lastT = now;
  disp += (pullTarget - disp) * Math.min(1, dt * FOLLOW);
  if (Math.abs(pullTarget - disp) < 0.15) disp = pullTarget;
  fCur = F_MIN * (F_MAX / F_MIN) ** (disp / PULL_MAX);

  const last = samples[samples.length - 1];
  if (!last || now - last.t >= 0.1 || Math.abs(fCur - last.f) >= 2) samples.push({ t: now, f: fCur });
  while (samples.length && samples[0].t < now - HISTORY_S) samples.shift();

  draw(now);
  const hz = String(Math.round(fCur));
  if (elHz.textContent !== hz) elHz.textContent = hz;
  const nn = noteName(fCur);
  if (elNote.textContent !== nn) elNote.textContent = nn;
  if (osc && ac) {
    try {
      osc.frequency.setTargetAtTime(fCur, ac.currentTime, 0.02);
    } catch (err) {
      /* ignore */
    }
  }
  requestAnimationFrame(frame);
}

pl.addEventListener('pointerdown', (e) => {
  dragging = true;
  dragStartX = e.clientX;
  pl.setPointerCapture(e.pointerId);
  audioOn();
});
pl.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  pullTarget = clamp(e.clientX - dragStartX, 0, PULL_MAX);
});
const release = () => {
  if (!dragging) return;
  dragging = false;
  pullTarget = 0;
  audioOff();
};
pl.addEventListener('pointerup', release);
pl.addEventListener('pointercancel', release);

document.fonts.load('600 11px "Inter Var"').catch(() => {}).then(() => {
  new ResizeObserver(layout).observe(stage);
  layout();
  requestAnimationFrame(frame);
});
