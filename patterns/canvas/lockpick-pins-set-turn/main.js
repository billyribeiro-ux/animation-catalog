/**
 * Cutaway pin-tumbler lock, picked open on a clock. A tension wrench torques the plug; a
 * hook pick travels along the keyway and lifts each pin stack until the key pin's top rides
 * the shear line and the driver pin flicks above it, one pin at a time; once all five are
 * set the plug swings its final degrees, the cam slides the bolt out of the strike, and the
 * whole mechanism resets. Pure function of the clock, looping.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SET_AT = 0.95;   // seconds when the first pin sets
const SET_STEP = 0.55; // seconds between one pin setting and the next
const TURN = 0.42;     // seconds for the freed plug to swing its final degrees
const FINAL_TURN = 26; // degrees the freed plug rotates to throw the bolt
const BOLT_DUR = 0.62; // seconds the bolt takes to throw
const RESET_AT = 5.8;  // seconds when the mechanism resets
const LOOP = 7.4;      // seconds for pick, open, reset
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const rad = (d) => (d * Math.PI) / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const HK = [24, 18, 30, 20, 26]; // key-pin lengths, left to right
const CH_DEPTH = 34; // plug chamber depth below the shear line
const DRIVER_H = 36; // driver pin height
const BORE_OUT = 80; // housing bore length above the shear line
const KW = rad(33); // keyway mouth direction, world angle

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const G = {};

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const u = Math.min(1.5, Math.max(0.62, Math.min(w / 1280, h / 720)));
  G.w = w;
  G.h = h;
  G.u = u;
  G.C = { x: w * 0.63, y: h * 0.47 };
  G.Rp = 195 * u;
  G.halfW = G.Rp + 116 * u;
  G.halfH = G.Rp + 126 * u;
  G.brass = ctx.createLinearGradient(G.C.x - G.Rp, 0, G.C.x + G.Rp, 0);
  G.brass.addColorStop(0, '#e0b35a');
  G.brass.addColorStop(0.5, '#c2913a');
  G.brass.addColorStop(1, '#8f6a22');
  G.steel = ctx.createLinearGradient(G.C.x - G.Rp, 0, G.C.x + G.Rp, 0);
  G.steel.addColorStop(0, '#ccd3da');
  G.steel.addColorStop(0.5, '#aeb6bf');
  G.steel.addColorStop(1, '#828b95');
  G.plugFill = ctx.createRadialGradient(G.C.x - G.Rp * 0.3, G.C.y - G.Rp * 0.3, G.Rp * 0.15, G.C.x, G.C.y, G.Rp);
  G.plugFill.addColorStop(0, '#3a4552');
  G.plugFill.addColorStop(1, '#28313c');
}

function pinAngle(j) {
  return rad(-132 + 21 * j); // world angle of pin stack j (0 = leftmost)
}

function setMoment(j) {
  return SET_AT + (4 - j) * SET_STEP; // picked right to left
}

// radial lift of pin stack j at time t (0 .. 42 - HK[j])
function liftOf(j, t) {
  const s = setMoment(j);
  const Lmax = 42 - HK[j];
  if (t < s - 0.3) return 0;
  if (t < s) return Lmax * easeOutQuad((t - (s - 0.3)) / 0.3);
  const ds = RESET_AT + 0.45 + (4 - j) * 0.06;
  if (t >= ds && t < RESET_AT + 1.6) return Lmax * (1 - easeOutQuad(clamp01((t - ds) / 0.22)));
  if (t >= RESET_AT + 1.6) return 0;
  return Lmax;
}

function plugAngle(t) {
  let th = 0;
  if (t > 0.5) th += 1.3 * easeOutCubic(clamp01((t - 0.5) / 0.25));
  const full = 1.3 + 5 * 1.15;
  for (let i = 0; i < 5; i++) {
    const s = SET_AT + i * SET_STEP;
    if (t > s) th += 1.15 * easeOutCubic(clamp01((t - s) / 0.18));
  }
  if (t >= TURN_AT && t < RESET_AT) {
    th = full + (FINAL_TURN - full) * easeOutCubic(clamp01((t - (SET_AT + 4 * SET_STEP + 0.11)) / TURN));
  } else if (t >= RESET_AT) {
    th = FINAL_TURN * (1 - easeInOutCubic(clamp01((t - RESET_AT) / 0.4)));
  }
  return th;
}

const TURN_AT = SET_AT + 4 * SET_STEP + 0.11;
const BOLT_AT = TURN_AT + 0.22;

function pickTip(t) {
  const Rp = G.Rp;
  const base = Rp - 46;
  const aPin = (i) => rad(-48 - i * 21);
  if (t < 0.55) return { a: KW, r: Rp + 26 };
  if (t < 0.86) {
    const q = easeInOutCubic((t - 0.55) / 0.31);
    return { a: lerp(KW, aPin(0), q), r: lerp(Rp + 26, base, q) };
  }
  for (let i = 0; i < 5; i++) {
    const s = SET_AT + i * SET_STEP;
    if (t < s) {
      if (t >= s - 0.3) {
        const L = (42 - HK[4 - i]) * easeOutQuad((t - (s - 0.3)) / 0.3);
        return { a: aPin(i), r: base + L };
      }
      const prev = i === 0 ? 0.86 : SET_AT + (i - 1) * SET_STEP + 0.06;
      const q = easeInOutCubic(clamp01((t - prev) / (s - 0.3 - prev)));
      return { a: lerp(aPin(Math.max(0, i - 1)), aPin(i), q), r: base };
    }
  }
  if (t < RESET_AT) {
    const q = easeInOutCubic(clamp01((t - (SET_AT + 4 * SET_STEP + 0.06)) / 0.4));
    return { a: lerp(aPin(4), KW, q), r: lerp(base, Rp + 26, q) };
  }
  const q = easeInOutCubic(clamp01((t - (RESET_AT + 0.65)) / 0.45));
  return { a: KW, r: lerp(Rp + 26, Rp + 165, q) };
}

function drawSpring(rho0, rho1, u) {
  const coils = 6;
  ctx.strokeStyle = '#8a939c';
  ctx.lineWidth = 2.5 * u;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let c = 0; c <= coils * 2; c++) {
    const y = lerp(-rho0, -rho1, c / (coils * 2));
    const x = (c % 2 === 0 ? -9 : 9) * u;
    if (c === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function render(now) {
  const { w, h, u, C, Rp } = G;
  const t = now % LOOP;
  const th = rad(plugAngle(t));
  ctx.clearRect(0, 0, w, h);

  // housing face
  ctx.fillStyle = '#1a2028';
  ctx.strokeStyle = '#2e3944';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(C.x - G.halfW, C.y - G.halfH, G.halfW * 2, G.halfH * 2, 40 * u);
  ctx.fill();
  ctx.stroke();
  // corner screws
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x = C.x + sx * (G.halfW - 40 * u);
      const y = C.y + sy * (G.halfH - 40 * u);
      ctx.beginPath();
      ctx.arc(x, y, 11 * u, 0, TAU);
      ctx.fillStyle = '#232b34';
      ctx.fill();
      ctx.strokeStyle = '#39434e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 7 * u, y);
      ctx.lineTo(x + 7 * u, y);
      ctx.stroke();
    }
  }

  // radial bores (housing, fixed)
  for (let j = 0; j < 5; j++) {
    const a = pinAngle(j);
    ctx.save();
    ctx.translate(C.x, C.y);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.roundRect(-15 * u, -(Rp + BORE_OUT * u), 30 * u, BORE_OUT * u + 4 * u, 14 * u);
    ctx.fillStyle = '#12171d';
    ctx.fill();
    ctx.strokeStyle = '#2a333d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // plug group (rotates): disc, chambers, key pins, keyway
  ctx.save();
  ctx.translate(C.x, C.y);
  ctx.rotate(th);
  ctx.beginPath();
  ctx.arc(0, 0, Rp - 2 * u, 0, TAU);
  ctx.fillStyle = G.plugFill;
  ctx.fill();
  ctx.strokeStyle = '#4a5561';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let j = 0; j < 5; j++) {
    const a = pinAngle(j);
    ctx.save();
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.roundRect(-13 * u, -(Rp - 2 * u), 26 * u, CH_DEPTH * u, 4 * u);
    ctx.fillStyle = '#141a20';
    ctx.fill();
    const L = liftOf(j, t);
    const keyUp = Math.min(L, CH_DEPTH - HK[j]) * u;
    const keyLen = HK[j] * u + keyUp;
    const floor = Rp - 2 * u - CH_DEPTH * u;
    ctx.beginPath();
    ctx.roundRect(-12 * u, -(floor + keyLen), 24 * u, keyLen, 3 * u);
    ctx.fillStyle = G.brass;
    ctx.fill();
    ctx.strokeStyle = '#5e431a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  // keyway: centre circle + channel to the mouth
  ctx.save();
  ctx.rotate(KW);
  ctx.beginPath();
  ctx.roundRect(16 * u, -17 * u, Rp + 6 * u - 16 * u, 34 * u, 17 * u);
  ctx.fillStyle = '#10151a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,150,80,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, 24 * u, 0, TAU);
  ctx.fillStyle = '#10151a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,150,80,0.35)';
  ctx.stroke();
  ctx.restore();

  // shear line
  ctx.setLineDash([6 * u, 6 * u]);
  ctx.strokeStyle = 'rgba(240,244,248,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(C.x, C.y, Rp, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `500 ${11 * u}px "Inter Var"`;
  ctx.letterSpacing = `${2 * u}px`;
  ctx.fillStyle = 'rgba(240,244,248,0.55)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const slx = C.x - Rp * 0.72, sly = C.y + Rp * 0.74;
  ctx.fillText('SHEAR LINE', slx, sly);
  ctx.letterSpacing = '0px';
  ctx.strokeStyle = 'rgba(240,244,248,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(slx - 6 * u, sly);
  ctx.lineTo(C.x - Rp * 0.98, C.y + Rp * 0.2);
  ctx.stroke();

  // driver pins + springs (housing frame, drawn over the plug edge)
  for (let j = 0; j < 5; j++) {
    const a = pinAngle(j);
    const L = liftOf(j, t);
    const s = setMoment(j);
    const flick = t > s ? 5 * Math.exp(-(t - s) * 6) * Math.sin((t - s) * 28) : 0;
    const db = Rp - 2 * u - CH_DEPTH * u + HK[j] * u + L * u + flick * u;
    ctx.save();
    ctx.translate(C.x, C.y);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.roundRect(-12 * u, -db - DRIVER_H * u, 24 * u, DRIVER_H * u, 3 * u);
    ctx.fillStyle = G.steel;
    ctx.fill();
    ctx.strokeStyle = '#4d565e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawSpring(db + DRIVER_H * u, Rp + BORE_OUT * u - 4 * u, u);
    ctx.restore();
    // click flash when the pin sets
    const age = t - s;
    if (age > 0 && age < 0.55) {
      const p = age / 0.55;
      const fx = C.x + Math.cos(a) * (Rp + 12 * u);
      const fy = C.y + Math.sin(a) * (Rp + 12 * u);
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = '#ffc36b';
      ctx.lineWidth = 2.5 * u;
      for (let r2 = 0; r2 < 6; r2++) {
        const fa = rad(r2 * 60 + 30);
        ctx.beginPath();
        ctx.moveTo(fx + Math.cos(fa) * (8 + 16 * p) * u, fy + Math.sin(fa) * (8 + 16 * p) * u);
        ctx.lineTo(fx + Math.cos(fa) * (16 + 24 * p) * u, fy + Math.sin(fa) * (16 + 24 * p) * u);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // bolt: cam link, bar, track, strike jamb
  const boltT = t < RESET_AT
    ? easeOutCubic(clamp01((t - BOLT_AT) / BOLT_DUR))
    : 1 - easeInOutCubic(clamp01((t - RESET_AT) / 0.55));
  const by = C.y + Rp * 0.32;
  const bx = C.x + Rp + 12 * u + boltT * 54 * u;
  const cam = { x: C.x + Math.cos(rad(18) + th) * (Rp - 16 * u), y: C.y + Math.sin(rad(18) + th) * (Rp - 16 * u) };
  ctx.strokeStyle = '#96a0aa';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(cam.x, cam.y);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cam.x, cam.y, 13 * u, 0, TAU);
  ctx.fillStyle = '#96a0aa';
  ctx.fill();
  ctx.strokeStyle = '#39434e';
  ctx.stroke();
  ctx.fillStyle = '#12171d';
  ctx.fillRect(C.x + Rp + 90 * u, by - 26 * u, 56 * u, 52 * u);
  ctx.beginPath();
  ctx.roundRect(bx, by - 17 * u, 130 * u, 34 * u, 6 * u);
  ctx.fillStyle = G.steel;
  ctx.fill();
  ctx.strokeStyle = '#39434e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#39434e';
  ctx.fillRect(C.x + Rp + 218 * u, by - 70 * u, 16 * u, 140 * u);
  ctx.font = `500 ${11 * u}px "Inter Var"`;
  ctx.letterSpacing = `${2 * u}px`;
  ctx.fillStyle = 'rgba(240,244,248,0.55)';
  ctx.textAlign = 'left';
  ctx.fillText(boltT > 0.6 ? 'BOLT THROWN' : 'BOLT', bx + 34 * u, by - 30 * u);
  ctx.letterSpacing = '0px';

  // tension wrench
  const chA = KW + th;
  const wbl = { x: C.x + Math.cos(chA) * (Rp + 26 * u), y: C.y + Math.sin(chA) * (Rp + 26 * u) };
  ctx.save();
  ctx.translate(C.x, C.y);
  ctx.rotate(chA);
  ctx.beginPath();
  ctx.roundRect(18 * u, -6 * u, Rp + 8 * u, 12 * u, 6 * u);
  ctx.fillStyle = G.steel;
  ctx.fill();
  ctx.strokeStyle = '#39434e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#39434e';
  ctx.lineWidth = 16 * u;
  ctx.beginPath();
  ctx.moveTo(wbl.x, wbl.y);
  ctx.lineTo(wbl.x + Math.cos(chA) * 42 * u, wbl.y + Math.sin(chA) * 42 * u);
  ctx.lineTo(wbl.x + Math.cos(chA) * 42 * u, wbl.y + Math.sin(chA) * 42 * u + 64 * u);
  ctx.stroke();
  ctx.strokeStyle = G.steel;
  ctx.lineWidth = 11 * u;
  ctx.stroke();
  // pick shaft + tip
  const pk = pickTip(t);
  const tip = { x: C.x + Math.cos(pk.a) * pk.r, y: C.y + Math.sin(pk.a) * pk.r };
  const mouth = { x: C.x + Math.cos(chA) * (Rp + 8 * u), y: C.y + Math.sin(chA) * (Rp + 8 * u) };
  const mid = { x: C.x + Math.cos(chA) * 48 * u, y: C.y + Math.sin(chA) * 48 * u };
  const ctrl = { x: C.x + Math.cos(pk.a) * pk.r * 0.45, y: C.y + Math.sin(pk.a) * pk.r * 0.45 };
  ctx.strokeStyle = '#39434e';
  ctx.lineWidth = 12 * u;
  ctx.beginPath();
  ctx.moveTo(C.x + Rp * 1.72, C.y + Rp * 1.08);
  ctx.quadraticCurveTo(C.x + Rp * 1.4, C.y + Rp * 0.72, mouth.x, mouth.y);
  ctx.lineTo(mid.x, mid.y);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#cdd3da';
  ctx.lineWidth = 8 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 6 * u, 0, TAU);
  ctx.fillStyle = '#cdd3da';
  ctx.fill();
  ctx.lineCap = 'butt';

  // status lamp on the housing
  let g = clamp01((t - (TURN_AT + 0.2)) / 0.4);
  if (t >= RESET_AT) g *= 1 - clamp01((t - RESET_AT) / 0.4);
  const lx = C.x - Rp * 0.6, ly = C.y - Rp - 96 * u;
  ctx.beginPath();
  ctx.arc(lx, ly, 12 * u, 0, TAU);
  ctx.fillStyle = g > 0.5 ? '#61d97e' : '#e05252';
  ctx.fill();
  ctx.strokeStyle = '#39434e';
  ctx.lineWidth = 2;
  ctx.stroke();

  // status plate
  const s = [0, 1, 2, 3, 4].filter((i) => t > SET_AT + i * SET_STEP).length;
  let msg;
  let mc = '#c7d0da';
  if (t < 0.5) msg = 'LOCKED · SPRINGS SEATED';
  else if (t < TURN_AT) msg = `PINS ${s}/5 · LIFTING PIN ${5 - s}`;
  else if (t < RESET_AT) {
    msg = 'UNLOCKED · BOLT THROWN';
    mc = '#61d97e';
  } else msg = 'RESETTING · PIN STACKS DROPPING';
  const pw = 430 * u;
  const px = C.x - pw / 2;
  const py = Math.min(C.y + G.halfH + 14 * u, h - 62 * u);
  ctx.fillStyle = '#161b21';
  ctx.strokeStyle = 'rgba(240,244,248,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, 50 * u, 10 * u);
  ctx.fill();
  ctx.stroke();
  for (let j = 0; j < 5; j++) {
    const L = liftOf(j, t);
    const st = L <= 0.5 ? '#39424c' : L < 42 - HK[j] - 0.5 ? '#e8a13c' : '#61d97e';
    ctx.beginPath();
    ctx.arc(px + 26 * u + j * 22 * u, py + 25 * u, 7 * u, 0, TAU);
    ctx.fillStyle = st;
    ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.font = `600 ${14 * u}px "Inter Var"`;
  ctx.letterSpacing = `${1.5 * u}px`;
  ctx.fillStyle = mc;
  ctx.fillText(msg, px + 150 * u, py + 26 * u);
  ctx.letterSpacing = '0px';
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

await Promise.all([
  document.fonts.load('600 14px "Inter Var"'),
  document.fonts.load('500 11px "Inter Var"'),
]);
layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
