/**
 * Chronophotography, multi-exposure. A runner crosses a printed plate while shutter pulses fix
 * one ink silhouette per exposure: a four-frame stride study on plate I, then — after the plate
 * advances — a twelve-image cadence sheet on plate II, ticked on a chronograph ruler. Every
 * frame is a pure function of the clock, so the page warms up, loops and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 13.0; // seconds for the full plate sequence
const FADE_AT = 12.2; // the plate fades out just before the loop restarts
const STUDY_T0 = 0.75; // first shutter pulse of the stride study
const STUDY_N = 4; // exposures in the stride study
const STUDY_I = 1.1; // seconds between study pulses
const STUDY_X0 = 24.2; // %W of the runner's hip when the clock is at zero
const STUDY_V = 8.2; // %W per second during the study pass
const STUDY_H = 0.44; // study figure height, fraction of frame height
const BREAK_AT = 5.5; // the plate advances from study to cadence
const BREAK_END = 5.8;
const CAD_T0 = 5.8; // first cadence pulse
const CAD_N = 12; // exposures in the cadence pass
const CAD_I = 0.24; // seconds between cadence pulses
const CAD_X0 = 12; // %W where the cadence pass starts
const CAD_V = 28.7; // %W per second during the cadence pass
const CAD_H = 0.38; // cadence figure height, fraction of frame height
const STAND_AT = 8.44; // when the twelfth pulse has fired and the runner slows to a stand
const GHOST_INK = 0.45; // opacity of each fixed silhouette
const STRIDE_STUDY = 16; // %W per stride during the study (sets the leg frequency)
const STRIDE_CAD = 7; // %W per stride during the cadence
const INK = '#262215';
const PAPER = '#e5e1d0';
const RED = '#b3341f';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageOut = document.querySelector('[data-stage]');
const countOut = document.querySelector('[data-count]');
let W = 2;
let H = 2;

function layout() {
  const hero = document.querySelector('.hero');
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

new ResizeObserver(layout).observe(document.querySelector('.hero'));
layout();
document.fonts.load('600 13px "Inter Var"').catch(() => {});

const TAU = Math.PI * 2;
const STUDY_F = STUDY_V / STRIDE_STUDY;
const CAD_F = CAD_V / STRIDE_CAD;

const studyPulses = Array.from({ length: STUDY_N }, (_, k) => {
  const t = STUDY_T0 + k * STUDY_I;
  return { t, x: STUDY_X0 + STUDY_V * t, ph: TAU * STUDY_F * t };
});
const cadPulses = Array.from({ length: CAD_N }, (_, k) => {
  const t = CAD_T0 + k * CAD_I;
  return { t, x: CAD_X0 + CAD_V * (t - CAD_T0), ph: TAU * CAD_F * (t - CAD_T0) };
});

function drawRunner(x, feetY, h, ph, alpha, stand, sway) {
  const s = h / 100;
  const legU = 30 * s;
  const legL = 28 * s;
  const torso = 33 * s;
  const armU = 21 * s;
  const armL = 19 * s;
  const headR = 6.8 * s;
  const bob = stand ? 0 : 2.6 * s * Math.sin(2 * ph);
  const hipX = x;
  const hipY = feetY - 53 * s - bob;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // ground shadow
  ctx.globalAlpha *= 0.3;
  ctx.beginPath();
  ctx.ellipse(x, feetY + 2 * s, 19 * s, 3.6 * s, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha /= 0.3;

  // legs
  for (let k = 0; k < 2; k++) {
    let th;
    let kn;
    if (stand) {
      th = k ? 0.07 + 0.02 * Math.sin(sway) : -0.07;
      kn = 0.12;
    } else {
      const p = ph + k * Math.PI;
      th = 0.85 * Math.sin(p) - 0.25;
      kn = 0.25 + 1.15 * Math.max(0, Math.sin(p - 1.05));
    }
    const kx = hipX + Math.sin(th) * legU;
    const ky = hipY + Math.cos(th) * legU;
    const sa = th - kn;
    const fx = kx + Math.sin(sa) * legL;
    const fy = ky + Math.cos(sa) * legL;
    ctx.lineWidth = 10.5 * s;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kx, ky);
    ctx.stroke();
    ctx.lineWidth = 8 * s;
    ctx.beginPath();
    ctx.moveTo(kx, ky);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  }

  // torso and head
  const lean = stand ? 0.06 : 0.3 + 0.04 * Math.sin(2 * ph);
  const sx = hipX + Math.sin(lean) * torso;
  const sy = hipY - Math.cos(lean) * torso;
  ctx.lineWidth = 11.5 * s;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(sx, sy);
  ctx.stroke();
  const hx = sx + Math.sin(lean) * 8 * s;
  const hy = sy - Math.cos(lean) * 8 * s - headR * 0.4;
  ctx.beginPath();
  ctx.arc(hx, hy, headR, 0, TAU);
  ctx.fill();

  // arms, opposite phase to the legs
  for (let k = 0; k < 2; k++) {
    let aa;
    let fa;
    if (stand) {
      aa = (k ? 0.16 : -0.12) + 0.05 * Math.sin(sway);
      fa = aa + 0.5;
    } else {
      const ap = ph + k * Math.PI + Math.PI;
      aa = 0.7 * Math.sin(ap) + 0.15;
      fa = aa + 1.5;
    }
    const ex = sx + Math.sin(aa) * armU;
    const ey = sy + Math.cos(aa) * armU;
    const hx2 = ex + Math.sin(fa) * armL;
    const hy2 = ey + Math.cos(fa) * armL;
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(hx2, hy2);
    ctx.stroke();
  }
  ctx.restore();
}

function furniture(t) {
  const fx0 = 0.03 * W;
  const fy0 = 0.34 * H;
  const fx1 = 0.97 * W;
  const fy1 = 0.95 * H;
  const unit = Math.max(0.8, Math.min(1.3, H / 720));
  ctx.save();
  // plate frame: heavy outer rule, fine inner rule
  ctx.strokeStyle = 'rgba(38, 34, 21, 0.6)';
  ctx.lineWidth = 3;
  ctx.strokeRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  ctx.strokeStyle = 'rgba(38, 34, 21, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(fx0 + 6, fy0 + 6, fx1 - fx0 - 12, fy1 - fy0 - 12);

  // ruled field at the cadence exposures
  ctx.strokeStyle = 'rgba(38, 34, 21, 0.13)';
  ctx.lineWidth = 1;
  for (const p of cadPulses) {
    const x = (p.x / 100) * W;
    ctx.beginPath();
    ctx.moveTo(x, fy0 + 0.05 * H);
    ctx.lineTo(x, 0.888 * H);
    ctx.stroke();
  }

  // solid header band inside the plate, with the plate title
  const bandH = 0.045 * H;
  ctx.fillStyle = INK;
  ctx.fillRect(fx0, fy0, fx1 - fx0, bandH);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PAPER;
  ctx.font = `600 ${Math.round(13 * unit)}px "Inter Var", Inter, sans-serif`;
  ctx.fillText('CHRONOPHOTOGRAPHIE', fx0 + 14, fy0 + bandH / 2 + 1);
  if (W > 900) {
    const advancing = t >= BREAK_AT && t < BREAK_END;
    const info = advancing
      ? 'ADVANCING PLATE'
      : t < BREAK_AT
        ? 'PLATE I · STRIDE STUDY · FOUR EXPOSURES · SHUTTER 1.1 s'
        : 'PLATE II · CADENCE SHEET · TWELVE EXPOSURES · SHUTTER 0.24 s';
    ctx.font = `500 ${Math.round(11 * unit)}px "Inter Var", Inter, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(info, fx1 - 14, fy0 + bandH / 2 + 1);
  }

  // registration crosses with inked tabs
  const crossY = fy0 + bandH + 16;
  ctx.strokeStyle = 'rgba(38, 34, 21, 0.45)';
  ctx.lineWidth = 1.2;
  for (const [cx, cy] of [[fx0 + 16, crossY], [fx1 - 16, crossY], [fx0 + 16, fy1 - 16], [fx1 - 16, fy1 - 16]]) {
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy);
    ctx.lineTo(cx + 5, cy);
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx, cy + 5);
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  for (const [cx, cy] of [[fx0 + 16, crossY], [fx1 - 16, crossY], [fx0 + 16, fy1 - 16], [fx1 - 16, fy1 - 16]]) {
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
  }

  // chronograph ruler on its printed backing strip
  const baseY = 0.905 * H;
  ctx.fillStyle = 'rgba(38, 34, 21, 0.2)';
  ctx.fillRect(0.05 * W, baseY - 0.02 * H, 0.9 * W, 0.034 * H);
  ctx.strokeStyle = 'rgba(38, 34, 21, 0.45)';
  ctx.beginPath();
  ctx.moveTo(0.05 * W, baseY);
  ctx.lineTo(0.95 * W, baseY);
  ctx.stroke();
  const ticks = t < BREAK_END ? studyPulses : cadPulses;
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2;
  for (const p of ticks) {
    if (p.t > t) break;
    const x = (p.x / 100) * W;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, baseY - 0.02 * H);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(38, 34, 21, 0.6)';
  ctx.font = `500 ${Math.round(11 * unit)}px "Inter Var", Inter, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('CHRONOGRAPH', 0.95 * W - 8, baseY - 7);
  ctx.restore();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  const fade = t > FADE_AT ? Math.max(0, 1 - (t - FADE_AT) / (LOOP - FADE_AT)) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  furniture(t);

  const feetY = 0.84 * H;
  const studyAlpha = t < BREAK_AT ? 1 : t < BREAK_END ? 1 - (t - BREAK_AT) / (BREAK_END - BREAK_AT) : 0;
  for (const p of studyPulses) {
    if (p.t > t) break;
    drawRunner((p.x / 100) * W, feetY, H * STUDY_H, p.ph, GHOST_INK * studyAlpha, false, t);
  }
  for (const p of cadPulses) {
    if (p.t > t) break;
    drawRunner((p.x / 100) * W, feetY, H * CAD_H, p.ph, GHOST_INK, false, t);
  }

  // live runner
  if (t < BREAK_AT || t >= BREAK_END) {
    let x;
    let ph;
    let h;
    let stand = false;
    if (t < BREAK_AT) {
      x = ((STUDY_X0 + STUDY_V * t) / 100) * W;
      ph = TAU * STUDY_F * t;
      h = H * STUDY_H;
    } else {
      const tc = t - CAD_T0;
      ph = TAU * CAD_F * tc;
      h = H * CAD_H;
      if (t >= STAND_AT) {
        stand = true;
        x = ((88.5 + 1.5 * Math.min(1, (t - STAND_AT) / 0.34)) / 100) * W;
      } else {
        x = Math.min(CAD_X0 + CAD_V * tc, 88.5) / 100 * W;
      }
    }
    drawRunner(x, feetY, h, ph, 0.95, stand, t);
  }

  // shutter flash ring at the freshest pulse
  const fresh = [...studyPulses, ...cadPulses].filter((p) => t >= p.t && t - p.t < 0.14);
  for (const p of fresh) {
    const h = p.t < BREAK_AT ? H * STUDY_H : H * CAD_H;
    ctx.save();
    ctx.globalAlpha = fade * 0.6 * (1 - (t - p.t) / 0.14);
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc((p.x / 100) * W, feetY - h * 0.53, 0.045 * H, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // readout derived from the drawn exposures
  const advancing = t >= BREAK_AT && t < BREAK_END;
  if (advancing) {
    stageOut.textContent = 'Advancing';
    countOut.textContent = '—';
  } else if (t < BREAK_AT) {
    const n = studyPulses.filter((p) => p.t <= t).length;
    stageOut.textContent = 'Plate I';
    countOut.textContent = `${n}/${STUDY_N}`;
  } else {
    const n = cadPulses.filter((p) => p.t <= t).length;
    stageOut.textContent = n === CAD_N ? 'Plate II · fixed' : 'Plate II';
    countOut.textContent = `${n}/${CAD_N}`;
  }
}

function frame(nowMs) {
  draw((nowMs / 1000) % LOOP);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
