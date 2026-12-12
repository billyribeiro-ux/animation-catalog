/**
 * Hydraulic jump in a shallow flume, seen from above. A brass jet hits the plate, a thin
 * supercritical sheet races outward, then leaps into a stationary frothing ring: the ring
 * front migrates inward, stands, and thickens into a foam annulus while a dye ribbon from
 * a syringe winds around it. Every frame is a pure function of one clock in seconds.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 18.0; // seconds: jet on, sheet, jump forms, foam, drain, restart
const SHEET_FULL_AT = 5.5; // second the glassy sheet reaches the rim
const JUMP_FORMS_AT = 5.8; // second the ring front rises
const JUMP_RADIUS = 252; // standing radius of the jump ring in px
const FOAM_AT = 9.5; // second the ring turns to froth
const SPOKES = 22;
const BUBBLES = 240;
const PATCHES = 60;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const VW = 1280;
const VH = 720;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const CX = 830;
const CY = 375;
const RIM = 312;
const ANG0 = 2.6; // syringe angle
const DN = 44; // dye ribbon samples

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const phaseEl = document.querySelector('[data-phase]');
const stepEls = [...document.querySelectorAll('[data-step]')];

let seed = 90707;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const sstep = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);

// Foam bubbles circulating in the ring.
const bubA = new Float32Array(BUBBLES);
const bubJit = new Float32Array(BUBBLES);
const bubS = new Float32Array(BUBBLES);
const bubW = new Float32Array(BUBBLES);
const bubPh = new Float32Array(BUBBLES);
for (let i = 0; i < BUBBLES; i++) {
  bubA[i] = rnd() * TAU;
  bubJit[i] = -8 + rnd() * 22;
  bubS[i] = 1.4 + rnd() * 2.8;
  bubW[i] = (rnd() < 0.5 ? -1 : 1) * (0.12 + rnd() * 0.38);
  bubPh[i] = rnd() * TAU;
}

// Foam patches drifting out beyond the ring.
const patA = new Float32Array(PATCHES);
const patPh = new Float32Array(PATCHES);
const patS = new Float32Array(PATCHES);
for (let i = 0; i < PATCHES; i++) {
  patA[i] = rnd() * TAU;
  patPh[i] = rnd() * 16;
  patS[i] = 14 + rnd() * 18;
}

// Supercritical spokes racing outward under the sheet.
const spokeA = new Float32Array(SPOKES);
for (let i = 0; i < SPOKES; i++) spokeA[i] = i * (TAU / SPOKES) + (rnd() - 0.5) * 0.2;

// Brushed-plate arcs and bench scratches, static dressing.
const arcR = [];
for (let i = 0; i < 18; i++) arcR.push(30 + rnd() * 275);
const scratch = [];
for (let i = 0; i < 22; i++) {
  scratch.push({
    x: rnd() * VW,
    y: rnd() * VH,
    len: 40 + rnd() * 160,
    ang: rnd() * TAU,
  });
}

// Dye ribbon: one continuous line that starts at the jet's impact at the centre,
// spirals outward with the sheet, then winds along the jump ring.
const DYE = 'rgba(134, 226, 155, ';
const pathR = new Float32Array(DN);
const pathTh = new Float32Array(DN);
const wrapIdx = [];
for (let k = 0; k < DN; k++) {
  const u = (k + 1) / DN;
  if (u < 0.34) {
    const v = sstep(0, 1, u / 0.34);
    pathR[k] = 10 + 240 * v;
    pathTh[k] = 5.6 + 3.1 * (u / 0.34);
  } else {
    pathR[k] = 252 + 6 * Math.sin((u - 0.34) * 20);
    pathTh[k] = 8.7 + 4.0 * ((u - 0.34) / 0.66);
    if (u > 0.36 && u < 0.98) wrapIdx.push(k);
  }
}
const dyeX = new Float32Array(DN);
const dyeY = new Float32Array(DN);

// Impingement cluster orbiting the stagnation point.
const impA = new Float32Array(26);
const impR = new Float32Array(26);
const impS = new Float32Array(26);
for (let i = 0; i < 26; i++) {
  impA[i] = rnd() * TAU;
  impR[i] = 4 + rnd() * 16;
  impS[i] = 1.4 + rnd() * 1.8;
}

// Soft blob sprite for foam patches, drawn once.
const blob = document.createElement('canvas');
blob.width = 128;
blob.height = 128;
{
  const b = blob.getContext('2d');
  const g = b.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(240, 250, 250, 0.85)');
  g.addColorStop(0.6, 'rgba(240, 250, 250, 0.3)');
  g.addColorStop(1, 'rgba(240, 250, 250, 0)');
  b.fillStyle = g;
  b.fillRect(0, 0, 128, 128);
}

const PHASES = ['glassy sheet', 'standing jump', 'foam ring', 'drain-down'];
const DASH_SPECS = [[18, 26], [10, 34], [26, 12]];

let scale = 1;
let offX = 0;
let offY = 0;
let plateGrad = null;
let vigGrad = null;

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  scale = Math.max(w / VW, h / VH);
  offX = (w - VW * scale) / 2;
  offY = (h - VH * scale) / 2;
  plateGrad = ctx.createRadialGradient(CX - 60, CY - 60, 40, CX, CY, RIM + 20);
  plateGrad.addColorStop(0, '#98a1a4');
  plateGrad.addColorStop(1, '#6e777b');
  vigGrad = ctx.createRadialGradient(700, 380, 260, 700, 380, 980);
  vigGrad.addColorStop(0, 'rgba(10, 12, 10, 0)');
  vigGrad.addColorStop(1, 'rgba(10, 12, 10, 0.5)');
}

let t0 = -1;
let lastDom = -1;
let lastPhase = -2;

function render(nowMs) {
  if (t0 < 0) t0 = nowMs;
  const t = ((nowMs - t0) / 1000) % LOOP;

  // Stage functions of the clock.
  let R;
  if (t < 0.7) R = 0;
  else if (t < SHEET_FULL_AT) R = 40 + 255 * easeOutCubic((t - 0.7) / (SHEET_FULL_AT - 0.7));
  else if (t < 16.8) R = 295;
  else R = 295 * (1 - sstep(16.8, LOOP, t));
  let jrRaw = 0;
  if (t >= JUMP_FORMS_AT) {
    jrRaw = t < 8.2 ? 282 + (JUMP_RADIUS - 282) * sstep(JUMP_FORMS_AT, 8.2, t) : JUMP_RADIUS + 3 * Math.sin(t * 0.5);
  }
  let jr = jrRaw > 0 ? Math.min(jrRaw, R - 14) : 0;
  if (jr < 26) jr = 0;
  const ringA = sstep(JUMP_FORMS_AT, 6.6, t) * (1 - sstep(16.8, 17.6, t));
  const deep = sstep(6.0, 9.0, t) * (1 - sstep(16.8, LOOP, t));
  const foam = sstep(FOAM_AT, 12.0, t) * (1 - sstep(16.6, 17.6, t));
  const jetA = sstep(0.5, 0.9, t) * (1 - sstep(16.8, 17.5, t));
  const dyeA = 1 - sstep(16.9, 17.7, t);
  const uMax = sstep(1.0, 4.6, t) * (0.96 + 0.04 * Math.sin(t * 0.35));

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#232824';
  ctx.fillRect(0, 0, canvas.width / DPR, canvas.height / DPR);
  ctx.setTransform(DPR * scale, 0, 0, DPR * scale, DPR * offX, DPR * offY);

  // Bench scratches.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  for (const s of scratch) {
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + Math.cos(s.ang) * s.len, s.y + Math.sin(s.ang) * s.len);
    ctx.stroke();
  }

  // Plate shadow, plate, brushed arcs, rim and lip.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(CX + 12, CY + 18, RIM + 10, RIM + 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.arc(CX, CY, RIM, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (const r of arcR) {
    ctx.beginPath();
    ctx.arc(CX, CY, r, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c2cbcd';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(CX, CY, RIM, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(24, 32, 34, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CX, CY, RIM - 16, 0, TAU);
  ctx.stroke();

  // Deep subcritical water outside the jump.
  if (deep > 0.02) {
    ctx.globalAlpha = 0.85 * deep;
    ctx.fillStyle = '#24545e';
    ctx.beginPath();
    ctx.arc(CX, CY, RIM - 18, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // The glassy supercritical sheet.
  const rEff = jr > 0 ? Math.min(R, jr - 6) : R;
  if (rEff > 2) {
    ctx.fillStyle = 'rgba(172, 204, 210, 0.5)';
    ctx.beginPath();
    ctx.arc(CX, CY, rEff, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.beginPath();
    ctx.arc(CX, CY, rEff * 0.55, 0, TAU);
    ctx.fill();
    ctx.setLineDash([14, 22]);
    ctx.lineDashOffset = -t * 230;
    ctx.strokeStyle = 'rgba(235, 248, 250, 0.13)';
    ctx.lineWidth = 2;
    for (let i = 0; i < SPOKES; i++) {
      const a = spokeA[i] + t * 0.05;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * 36, CY + Math.sin(a) * 36);
      ctx.lineTo(CX + Math.cos(a) * (rEff - 8), CY + Math.sin(a) * (rEff - 8));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(240, 250, 250, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CX, CY, rEff, 0, TAU);
    ctx.stroke();
  }

  // Ripples racing out toward the standing front.
  if (jr > 0 && t < 11) {
    ctx.strokeStyle = 'rgba(235, 248, 250, 0.9)';
    ctx.lineWidth = 1.5;
    const gate = sstep(JUMP_FORMS_AT, 6.6, t) * (1 - sstep(10.2, 11, t));
    for (let k = 0; k < 3; k++) {
      const u = ((t * 34 + k * 31) % 66) / 66;
      const r = jr - 92 + 66 * u;
      if (r < 30) continue;
      ctx.globalAlpha = 0.18 * (1 - u) * gate;
      ctx.beginPath();
      ctx.arc(CX, CY, r, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // The standing jump: bright halo, step shadow, solid crest, tumbling dash arcs.
  if (jr > 0) {
    ctx.globalAlpha = 0.22 * ringA;
    ctx.strokeStyle = '#f4fcfc';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(CX, CY, jr, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.75 * ringA;
    ctx.strokeStyle = 'rgba(10, 24, 28, 0.95)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(CX, CY, Math.max(4, jr - 7), 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.97 * ringA;
    ctx.strokeStyle = '#f4fcfc';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(CX, CY, jr, 0, TAU);
    ctx.stroke();
    const frothMix = 0.55 + 0.45 * foam;
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = [0.7, 0.48, 0.32][k] * ringA * frothMix;
      ctx.setLineDash(DASH_SPECS[k]);
      ctx.lineDashOffset = (k % 2 === 0 ? -1 : 1) * t * (34 + k * 6);
      ctx.lineWidth = [3.5, 3, 2.5][k];
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(CX, CY, jr + 7 + k * 6, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // Foam patches drifting outward.
  if (foam > 0.02 && jr > 0) {
    for (let i = 0; i < PATCHES; i++) {
      const rad = jr + 6 + ((t * 9 + patPh[i]) % 16);
      const a = patA[i] + t * 0.12;
      const s = patS[i];
      ctx.globalAlpha = 0.16 * foam;
      ctx.drawImage(blob, CX + Math.cos(a) * rad - s, CY + Math.sin(a) * rad - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;
  }

  // Foam bubbles circulating in the ring.
  if (foam > 0.02 && jr > 0) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < BUBBLES; i++) {
      const a = bubA[i] + t * bubW[i];
      const rad = jr + bubJit[i] * (0.45 + 0.55 * (0.5 + 0.5 * foam));
      const a2 = 0.38 + 0.5 * Math.abs(Math.sin(t * 1.7 + bubPh[i]));
      ctx.globalAlpha = foam * a2;
      ctx.beginPath();
      ctx.arc(CX + Math.cos(a) * rad, CY + Math.sin(a) * rad, bubS[i], 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Dye ribbon: a continuous green line from the impact at the centre, out to the
  // ring, then wound along it; the syringe needle feeds it where it crosses.
  if (dyeA > 0.02) {
    let last = -1;
    for (let k = 0; k < DN; k++) {
      const u = (k + 1) / DN;
      if (u > uMax) break;
      let r = pathR[k];
      const th = pathTh[k];
      if (jr === 0) r = Math.min(r, Math.max(rEff - 6, 24));
      dyeX[k] = CX + Math.cos(th) * r;
      dyeY[k] = CY + Math.sin(th) * r;
      last = k;
    }
    if (last > 1) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = DYE + 0.16 * dyeA + ')';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(dyeX[0], dyeY[0]);
      for (let k = 1; k <= last; k++) ctx.lineTo(dyeX[k], dyeY[k]);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(14, 38, 36, ' + 0.32 * dyeA + ')';
      ctx.lineWidth = 4.4;
      ctx.stroke();
      ctx.strokeStyle = DYE + 0.92 * dyeA + ')';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // Dye entrained into the froth where the ribbon wraps the ring.
      if (foam > 0.05) {
        ctx.fillStyle = '#a5efb4';
        for (let w = 0; w < wrapIdx.length; w += 2) {
          const k = wrapIdx[w];
          if (k > last) break;
          ctx.globalAlpha = foam * 0.9 * (0.5 + 0.5 * Math.sin(t * 2 + w));
          ctx.beginPath();
          ctx.arc(dyeX[k], dyeY[k], 2.6, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      // Entry bead at the jet impact, where the ribbon starts.
      ctx.fillStyle = DYE + 0.95 * dyeA + ')';
      ctx.beginPath();
      ctx.arc(dyeX[0], dyeY[0], 3.6, 0, TAU);
      ctx.fill();
    }
  }

  // Impingement cluster at the stagnation point.
  if (jetA > 0.02) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      const a = impA[i] + t * impS[i];
      const r = impR[i] * (0.8 + 0.3 * Math.sin(t * 2.7 + i));
      ctx.globalAlpha = jetA * (0.3 + 0.5 * Math.abs(Math.sin(t * 1.9 + i * 1.7)));
      ctx.beginPath();
      ctx.arc(CX + Math.cos(a) * r, CY + Math.sin(a) * r, 1.6 + (i % 3) * 0.7, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = jetA;
    ctx.beginPath();
    ctx.arc(CX, CY, 10, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Jet column from the spout down to the plate.
  if (jetA > 0.02) {
    ctx.globalAlpha = 0.3 * jetA;
    ctx.fillStyle = '#dff4f8';
    ctx.beginPath();
    ctx.moveTo(858, 318);
    ctx.lineTo(874, 306);
    ctx.lineTo(840, 372);
    ctx.lineTo(828, 366);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.5 * jetA;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = -t * 260;
    ctx.beginPath();
    ctx.moveTo(866, 312);
    ctx.lineTo(833, 369);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // Brass tap arm, nozzle and valve.
  ctx.fillStyle = '#9c7644';
  ctx.beginPath();
  ctx.moveTo(1140, -18);
  ctx.lineTo(1180, 18);
  ctx.lineTo(875, 321);
  ctx.lineTo(857, 303);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 194, 135, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(1140, -18);
  ctx.lineTo(857, 303);
  ctx.stroke();
  ctx.fillStyle = '#303538';
  ctx.beginPath();
  ctx.ellipse(866, 312, 10, 6, 0.8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#d9b36b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(1096, 64, 15, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#d9b36b';
  ctx.beginPath();
  ctx.arc(1096, 64, 4, 0, TAU);
  ctx.fill();

  // Dye syringe at the lower left: barrel, plunger and a needle that enters the
  // pan, feeding the green ribbon where it winds along the jump ring.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#39424a';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(466, 574);
  ctx.lineTo(560, 529);
  ctx.stroke();
  ctx.strokeStyle = '#c9d2d4';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(466, 574);
  ctx.lineTo(560, 529);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(134, 226, 155, 0.95)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(546, 536);
  ctx.lineTo(478, 570);
  ctx.stroke();
  ctx.strokeStyle = '#39424a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(466, 574);
  ctx.lineTo(444, 585);
  ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(448, 593);
  ctx.lineTo(440, 577);
  ctx.stroke();
  ctx.strokeStyle = '#cfd6d8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(560, 529);
  ctx.lineTo(598, 513);
  ctx.stroke();
  // Drop at the needle tip and a feeder line into the ribbon on the ring.
  ctx.fillStyle = DYE + 0.95 * dyeA + ')';
  ctx.beginPath();
  ctx.arc(598, 513, 3.4, 0, TAU);
  ctx.fill();
  const feederA = sstep(0.4, 0.48, uMax) * dyeA;
  if (feederA > 0.02) {
    ctx.globalAlpha = feederA;
    ctx.strokeStyle = DYE + '0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(598, 513);
    ctx.lineTo(612, 507);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Vignette.
  ctx.fillStyle = vigGrad;
  ctx.fillRect(-200, -200, VW + 400, VH + 400);

  // Stage chip and clock.
  if (nowMs - lastDom > 120) {
    lastDom = nowMs;
    const idx = t < JUMP_FORMS_AT ? 0 : t < FOAM_AT ? 1 : t < 16.6 ? 2 : 3;
    if (idx !== lastPhase) {
      lastPhase = idx;
      phaseEl.textContent = PHASES[idx];
      stepEls.forEach((el, i) => el.classList.toggle('active', i === Math.min(idx, 2)));
    }
    clockEl.textContent = t.toFixed(1).padStart(4, '0') + ' s';
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
