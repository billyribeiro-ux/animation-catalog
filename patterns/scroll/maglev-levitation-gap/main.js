/**
 * A maglev levitates as the page scrolls. At the top the train rests on its landing wheels
 * with the guideway cold; through the middle of the scroll the field coils glow under the
 * skirt, eddy-current arcs grip the beam and the train rises into a gap the readout tracks
 * in millimetres; at the end it passes a lit platform as a stretched, silent streak. Every
 * frame is a pure function of scroll progress, so each captured stop is a settled state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 600;
const LIFT_MM = 42;         // gap in millimetres shown at full levitation
const LIFT_WIN = [0.08, 0.5]; // scroll window of the rise
const COIL_WIN = [0.15, 0.5]; // scroll window over which the coils reach full glow
const STREAK_WIN = [0.68, 1]; // scroll window of the platform pass
const TOP_SPEED = 501;      // speed readout at the end of the pass
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gapOut = document.querySelector('[data-gap]');
const stateOut = document.querySelector('[data-state]');
const chip = document.querySelector('[data-chip]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1, H = 1;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const win = (p, a, b) => clamp01((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function mulberry(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const stars = [];
const towers = [];
const speedLines = [];
{
  const rnd = mulberry(7);
  for (let i = 0; i < 60; i++) stars.push([rnd(), rnd() * 0.42, 0.2 + rnd() * 0.3]);
  let x = -0.02;
  while (x < 1.02) {
    const w = 0.03 + rnd() * 0.05;
    const h = 0.08 + rnd() * 0.16;
    const wins = [];
    const n = 2 + Math.floor(rnd() * 4);
    for (let k = 0; k < n; k++) wins.push([0.15 + rnd() * 0.7, 0.15 + rnd() * 0.7]);
    towers.push([x, w, h, wins]);
    x += w + 0.005 + rnd() * 0.02;
  }
  for (let i = 0; i < 9; i++) speedLines.push([rnd(), 0.05 + rnd() * 0.18]);
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function trainBody(tail, nose, top, bot) {
  const m = bot - top;
  ctx.beginPath();
  ctx.moveTo(tail + 18, top + 6);
  ctx.bezierCurveTo(tail + m * 0.6, top - 4, nose - m * 1.1, top - 2, nose - 26, top + m * 0.28);
  ctx.quadraticCurveTo(nose - 2, top + m * 0.46, nose - 26, bot - m * 0.3);
  ctx.bezierCurveTo(nose - m * 1.1, bot + 2, tail + m * 0.6, bot + 4, tail + 26, bot - 2);
  ctx.quadraticCurveTo(tail, bot - 6, tail + 4, top + m * 0.5);
  ctx.quadraticCurveTo(tail + 6, top + 10, tail + 18, top + 6);
  ctx.closePath();
}

function draw(p) {
  ctx.clearRect(0, 0, W, H);

  const beamTop = H * 0.7;
  const beamH = H * 0.085;
  const bodyH = H * 0.145;
  const bodyLen = W * 0.44;
  const baseTail = W * 0.15;
  const liftPx = ease(win(p, LIFT_WIN[0], LIFT_WIN[1])) * H * 0.047;
  const gl = ease(win(p, COIL_WIN[0], COIL_WIN[1]));
  const sw = win(p, STREAK_WIN[0], STREAK_WIN[1]);

  // night sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0b111b');
  sky.addColorStop(0.55, '#182532');
  sky.addColorStop(1, '#0a0e15');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(207,226,238,1)';
  stars.forEach((s) => {
    ctx.globalAlpha = s[2];
    ctx.fillRect(s[0] * W, s[1] * H, 1.6, 1.6);
  });
  ctx.globalAlpha = 1;

  // skyline behind the guideway
  towers.forEach(([tx, tw, th, wins]) => {
    const top = beamTop - th * H;
    ctx.fillStyle = '#121a24';
    ctx.fillRect(tx * W, top, tw * W, th * H);
    ctx.fillStyle = 'rgba(216,181,106,1)';
    wins.forEach(([wx, wy]) => {
      ctx.globalAlpha = 0.35;
      ctx.fillRect((tx + wx * tw) * W, top + wy * th * H, 2.5, 2.5);
    });
    ctx.globalAlpha = 1;
  });

  const pw = ease(win(p, 0.35, 0.72));
  const px0 = W * 0.64;
  if (pw > 0) {
    ctx.globalAlpha = pw;
    // columns
    [0.7, 0.85, 0.94].forEach((fx) => {
      ctx.fillStyle = '#1a232d';
      ctx.fillRect(fx * W - 8, beamTop + beamH + 10, 16, H - beamTop - beamH);
      ctx.strokeStyle = '#2e3945';
      ctx.lineWidth = 1;
      ctx.strokeRect(fx * W - 8 + 0.5, beamTop + beamH + 10, 15, H - beamTop - beamH - 10);
    });
    // platform slab beside the guideway
    ctx.fillStyle = '#232d38';
    ctx.fillRect(px0, beamTop - 26, W - px0, beamH + 36);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(px0, beamTop - 26, W - px0, 3);
    // safety line
    ctx.fillStyle = 'rgba(217,161,60,0.95)';
    ctx.fillRect(px0 + 3, beamTop - 26, 4, beamH + 36);
    // canopy with lamps
    ctx.fillStyle = '#1d2630';
    ctx.fillRect(px0 + 16, H * 0.27, W - px0 - 60, 10);
    ctx.fillStyle = 'rgba(255,217,160,0.85)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(px0 + 40 + i * ((W - px0 - 110) / 5), H * 0.27 + 10, 8, 3);
    }
    // hanging sign
    const sx = W * 0.72, sy = H * 0.27 + 14, swd = 190, shg = 50;
    ctx.strokeStyle = '#3a4653';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + 30, sy - 4); ctx.lineTo(sx + 30, sy);
    ctx.moveTo(sx + swd - 30, sy - 4); ctx.lineTo(sx + swd - 30, sy);
    ctx.stroke();
    ctx.fillStyle = '#f2e9d8';
    rr(sx, sy, swd, shg, 3);
    ctx.fill();
    ctx.strokeStyle = '#b9a97f';
    ctx.lineWidth = 1;
    rr(sx + 0.5, sy + 0.5, swd - 1, shg - 1, 3);
    ctx.stroke();
    ctx.fillStyle = '#232a36';
    ctx.font = '700 18px "Inter Var"';
    ctx.textAlign = 'center';
    ctx.fillText('PLATFORM 2', sx + swd / 2, sy + 22);
    ctx.font = '500 9px "Inter Var"';
    ctx.letterSpacing = '3px';
    ctx.fillStyle = '#7c6f52';
    ctx.fillText('MAGLEV · LINE 07', sx + swd / 2 + 1, sy + 39);
    ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }

  // guideway beam
  const beam = ctx.createLinearGradient(0, beamTop, 0, beamTop + beamH);
  beam.addColorStop(0, '#3d4753');
  beam.addColorStop(1, '#242c36');
  ctx.fillStyle = beam;
  ctx.fillRect(0, beamTop, W, beamH);
  ctx.fillStyle = '#525f6d';
  ctx.fillRect(0, beamTop, W, 4);
  ctx.fillStyle = '#161d26';
  ctx.fillRect(0, beamTop + beamH * 0.35, W, beamH * 0.3);
  if (gl > 0) {
    ctx.fillStyle = `rgba(95,232,255,${0.22 * gl})`;
    ctx.fillRect(0, beamTop + beamH * 0.32, W, beamH * 0.36);
    ctx.fillStyle = `rgba(190,245,255,${0.45 * gl})`;
    ctx.fillRect(0, beamTop + beamH * 0.49, W, 2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, beamTop + beamH - 2, W, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, beamTop + beamH, W, 14);

  // glow pooled on the ground while the field grips
  if (gl > 0) {
    const midX = baseTail + bodyLen / 2;
    ctx.fillStyle = `rgba(95,200,255,${0.09 * gl})`;
    ctx.beginPath();
    ctx.ellipse(midX, beamTop + beamH + 20, bodyLen * 0.52, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // landing wheels: touching the beam at rest, folding away as it lifts
  const wA = 1 - ease(win(p, 0.12, 0.38));
  if (wA > 0) {
    const tail = baseTail;
    const wheelR = Math.max(7, H * 0.012);
    ctx.globalAlpha = wA;
    [0.22, 0.56].forEach((frac) => {
      const bx = tail + bodyLen * frac;
      const wy = beamTop - wheelR - liftPx;
      [bx - 15, bx + 15].forEach((wx) => {
        ctx.fillStyle = '#1a222c';
        ctx.beginPath(); ctx.arc(wx, wy, wheelR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#454f5b';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(wx, wy, wheelR, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#5c6875';
        ctx.beginPath(); ctx.arc(wx, wy, 2.5, 0, Math.PI * 2); ctx.fill();
      });
    });
    ctx.globalAlpha = 1;
  }

  // the train, stretched into a streak through the platform pass
  const tail = baseTail + sw * W * 0.05;
  const nose = tail + bodyLen * (1 + 0.55 * sw);
  const bodyBottom = beamTop - 18 - liftPx;
  const bodyTop = bodyBottom - bodyH;
  for (let k = 3; k >= 1; k--) {
    if (sw <= 0.02) break;
    ctx.globalAlpha = 0.12 * sw;
    ctx.fillStyle = '#9fb4c6';
    trainBody(tail - k * 38 * sw, nose - k * 38 * sw * 0.6, bodyTop, bodyBottom);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  const body = ctx.createLinearGradient(0, bodyTop, 0, bodyBottom);
  body.addColorStop(0, '#f0f4f8');
  body.addColorStop(1, '#bcc7d1');
  trainBody(tail, nose, bodyTop, bodyBottom);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = '#5c6875';
  ctx.lineWidth = 1;
  ctx.stroke();
  // roof rim light while levitating
  if (liftPx > 1) {
    ctx.fillStyle = `rgba(150,235,255,${0.55 * (liftPx / (H * 0.047))})`;
    ctx.fillRect(tail + 30, bodyTop + 3, nose - tail - 130, 2);
  }
  // skirt wrapping the beam
  ctx.fillStyle = '#2b3540';
  rr(tail + 16, bodyBottom - 10, nose - tail - 46, 16, 6);
  ctx.fill();
  // window band
  const bandY = bodyTop + bodyH * 0.24;
  const bandH = bodyH * 0.13;
  ctx.fillStyle = '#16222c';
  rr(tail + 46, bandY, nose - tail - 124, bandH, 4);
  ctx.fill();
  if (sw < 0.35) {
    ctx.fillStyle = 'rgba(255,217,160,0.85)';
    for (let i = 0; i < 9; i++) {
      ctx.fillRect(tail + 56 + i * ((nose - tail - 150) / 8), bandY + 3, 12, bandH - 6);
    }
  } else {
    ctx.fillStyle = `rgba(200,240,255,${0.5 * sw})`;
    ctx.fillRect(tail + 52, bandY + bandH / 2 - 1.5, nose - tail - 136, 3);
  }
  // windshield
  ctx.fillStyle = '#1d2c38';
  ctx.beginPath();
  ctx.moveTo(nose - 62, bandY - 2);
  ctx.quadraticCurveTo(nose - 34, bandY + bandH * 0.4, nose - 30, bandY + bandH * 0.7);
  ctx.lineTo(nose - 48, bandY + bandH);
  ctx.lineTo(nose - 62, bandY + bandH);
  ctx.closePath();
  ctx.fill();

  // field coils drawn as light under the skirt
  if (gl > 0) {
    const cA = tail + 34, cB = nose - 60;
    const segW = (cB - cA) / 9 - 6;
    for (let i = 0; i < 9; i++) {
      const cx = cA + i * ((cB - cA) / 9);
      ctx.fillStyle = `rgba(95,220,255,${0.1 * gl})`;
      rr(cx, bodyBottom - 6, segW, 22, 6); ctx.fill();
      ctx.fillStyle = `rgba(95,220,255,${0.28 * gl})`;
      rr(cx, bodyBottom - 2, segW, 14, 4); ctx.fill();
      ctx.fillStyle = `rgba(230,250,255,${0.75 * gl})`;
      rr(cx + 2, bodyBottom + 1, segW - 4, 5, 2); ctx.fill();
    }
  }

  // eddy-current arcs gripping through the gap
  const ed = ease(win(p, 0.3, 0.5)) * (1 - win(p, 0.62, 0.85));
  if (ed > 0) {
    ctx.strokeStyle = `rgba(120,235,255,${0.45 * ed})`;
    ctx.lineWidth = 1.5;
    const aA = tail + 40, aB = nose - 70;
    for (let i = 0; i < 12; i++) {
      const ax = aA + (i / 11) * (aB - aA);
      const ay = bodyBottom + 12 + liftPx * 0.5;
      const r = 5 + (i % 3) * 3;
      ctx.beginPath();
      if (i % 2) ctx.arc(ax, ay, r, Math.PI * 0.1, Math.PI * 0.9);
      else ctx.arc(ax, ay, r, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  }

  // speed lines behind the streak
  if (sw > 0.02) {
    ctx.strokeStyle = `rgba(159,180,196,${0.35 * sw})`;
    ctx.lineWidth = 2;
    speedLines.forEach(([fy, len]) => {
      const ly = bodyTop + fy * bodyH;
      const lx = tail - 20;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - (40 + len * 200), ly);
      ctx.stroke();
    });
  }
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp01(window.scrollY / max) : 0;
}

function tick() {
  const p = progress();
  draw(p);
  const lift = ease(win(p, LIFT_WIN[0], LIFT_WIN[1])) * LIFT_MM;
  const sw = win(p, STREAK_WIN[0], STREAK_WIN[1]);
  const speed = Math.round(ease(win(p, 0.55, 1)) * TOP_SPEED);
  gapOut.textContent = String(Math.round(lift)).padStart(3, '0');
  stateOut.textContent = p < 0.1
    ? 'Coils idle · resting on wheels'
    : (sw < 0.25 ? `Eddy lock · levitating · ${speed} km/h` : `Passing platform · ${speed} km/h`);
  chip.style.boxShadow = `0 0 ${Math.round(18 * ease(win(p, COIL_WIN[0], COIL_WIN[1])))}px rgba(95,232,255,${0.35 * ease(win(p, COIL_WIN[0], COIL_WIN[1]))})`;
  requestAnimationFrame(tick);
}

layout();
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.load) {
  ['700 18px "Inter Var"', '500 10px "Inter Var"'].forEach((f) => document.fonts.load(f));
}
requestAnimationFrame(tick);
