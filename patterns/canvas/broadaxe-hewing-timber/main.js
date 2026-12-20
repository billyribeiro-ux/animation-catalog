/**
 * Broadaxe hewing. A round log is hewn into a squared beam: score lines are struck
 * first, then broad strokes knock junks of wood flying until a flat face of axe facets
 * opens down the log with scarfed edges, and the axe settles against the finished
 * beam. The whole scene is a pure function of the loop clock, so it warms up, holds
 * its finished state and loops without kept state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 11.0;                      // seconds of the full cycle
const FADE = 0.8;                       // seconds of the fade back to the first frame
const SCORE_TIMES = [0.32, 0.58, 0.84]; // seconds of the scoring strokes
const SCORE_X = [-260, -60, 140];       // where each score line is struck
const HEW_TIMES = [1.62, 2.32, 3.02, 3.72, 4.42, 5.12]; // the broad strokes
const FINISH_AT = 5.62;                 // seconds of the light finishing stroke
const STRIKE_T = 0.14;                  // seconds of the downstroke
const RECOIL = 0.4;                     // seconds back up
const LEAN_AT = 6.02;                   // seconds when the axe starts to settle
const REST_AT = 6.35;                   // seconds when the axe rests on its lean
const SPAN_L = -330;                    // hewn span, in design units from the log centre
const STEP_W = 110;                     // width each stroke opens
const SPAN_R = 330;                     // right end of the hewn span
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const srand = (k) => {
  const x = Math.sin(k * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};

const STRIKES = [];
SCORE_TIMES.forEach((t, i) => STRIKES.push({ t, x: SCORE_X[i], top: true, seed: i }));
HEW_TIMES.forEach((t, i) => STRIKES.push({ t, x: SPAN_L + (i + 1) * STEP_W, top: false, seed: 10 + i }));
STRIKES.push({ t: FINISH_AT, x: SPAN_R, top: false, seed: 20, light: true });

const JUNKS = HEW_TIMES.map((t, i) => ({ t, x: SPAN_L + (i + 1) * STEP_W, seed: i }));
const CHIPS = [];
HEW_TIMES.forEach((t, i) => {
  for (let j = 0; j < 5; j++) CHIPS.push({ t: t + 0.03, x: SPAN_L + (i + 1) * STEP_W, seed: i * 7 + j });
});

function frontierAt(t) {
  let k = 0;
  for (const st of HEW_TIMES) if (t >= st + 0.02) k++;
  return SPAN_L + k * STEP_W;
}

function strokesAt(t) {
  let n = 0;
  for (const st of STRIKES) if (t >= st.t + 0.12) n++;
  return n;
}

function faceAt(t) {
  return clamp((frontierAt(t) - SPAN_L) / (SPAN_R - SPAN_L), 0, 1);
}

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const panel = document.querySelector('.copy');
const strokesEl = document.querySelector('[data-strokes]');
const faceEl = document.querySelector('[data-face]');

let W = 0;
let H = 0;
const S = { s: 1, cx: 0, cy: 0 };

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const box = panel.getBoundingClientRect();
  const side = W > 760;
  const fx0 = side ? box.right + 44 : 14;
  const fy0 = side ? 20 : box.bottom + 14;
  const fw = Math.max(120, W - fx0 - 20);
  const fh = Math.max(120, H - fy0 - 18);
  S.s = clamp(Math.min(fw / 880, fh / 650), 0.1, 1.1);
  S.cx = fx0 + fw / 2;
  S.cy = fy0 + fh * 0.64;
}

function roundRect(x, y, w, h, r) {
  const rr = Math.max(1, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w), Math.max(2, h), rr);
  ctx.fill();
  ctx.stroke();
}

function strokePts(pts, width, colour) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// Axe geometry: the grip pivots above and right of the contact point.
const PIVOT_OFF = 120;   // design px right of the contact
const PIVOT_UP = 240;    // design px above the contact
const EYE = 228;         // handle length to the axe eye
const EDGE = 268;        // handle length to the middle of the edge
const A_STRUCK = 2.034;  // handle angle at contact
const A_UP = 3.6;        // handle angle held raised
const A_REST = 1.45;     // handle angle leaning against the finished beam

function axeState(t, s, cx, topY, flatY) {
  for (const st of STRIKES) {
    if (t >= st.t - STRIKE_T && t <= st.t + RECOIL) {
      let f;
      if (t < st.t) {
        const p = (t - (st.t - STRIKE_T)) / STRIKE_T;
        f = 1 - p * p;
      } else {
        const q = (t - st.t) / RECOIL;
        f = q * q * (3 - 2 * q);
      }
      const cy = st.top ? topY : flatY;
      return { px: cx + (st.x + PIVOT_OFF) * s, py: cy - PIVOT_UP * s, a: A_STRUCK + (A_UP - A_STRUCK) * f, mode: 'swing', e: 0 };
    }
  }
  if (t < LEAN_AT) {
    let next = STRIKES[STRIKES.length - 1];
    for (const st of STRIKES) if (st.t > t) { next = st; break; }
    const cy = next.top ? topY : flatY;
    return { px: cx + (next.x + PIVOT_OFF) * s, py: cy - PIVOT_UP * s, a: A_UP, mode: 'swing', e: 0 };
  }
  const e = clamp((t - LEAN_AT) / (REST_AT - LEAN_AT), 0, 1);
  const ee = e * e * (3 - 2 * e);
  const fx = cx + (SPAN_R + PIVOT_OFF) * s;
  const fy = flatY - PIVOT_UP * s;
  const gx = cx + 358 * s;
  const gy = S.cy - 52 * s;
  return { px: fx + (gx - fx) * ee, py: fy + (gy - fy) * ee, a: A_UP + (A_REST - A_UP) * ee, mode: 'lean', e: ee };
}

function drawAxe(pose, s) {
  const dx = Math.cos(pose.a);
  const dy = Math.sin(pose.a);
  const ex = pose.px + EYE * s * dx;
  const ey = pose.py + EYE * s * dy;
  strokePts([[pose.px, pose.py], [ex, ey]], 12 * s, '#8a5c34');
  strokePts([[pose.px, pose.py], [pose.px + 48 * s * dx, pose.py + 48 * s * dy]], 14 * s, '#5d3a20');
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(pose.a);
  ctx.fillStyle = '#4d5560';
  ctx.fillRect(-15 * s, -9 * s, 15 * s, 18 * s);
  ctx.beginPath();
  ctx.moveTo(0, -12 * s);
  ctx.lineTo(40 * s, -44 * s);
  ctx.lineTo(40 * s, 44 * s);
  ctx.lineTo(0, 12 * s);
  ctx.closePath();
  ctx.fillStyle = '#c6ced6';
  ctx.fill();
  ctx.strokeStyle = '#7f8994';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#eef2f6';
  ctx.lineWidth = 3.5 * s;
  ctx.beginPath();
  ctx.moveTo(40 * s, -44 * s);
  ctx.lineTo(40 * s, 44 * s);
  ctx.stroke();
  ctx.restore();
}

function drawLog(t, s, cx, topY, flatY, axisY, bottomY, x0, x1, frontier, Rpx) {
  const X = (u) => cx + u * s;
  // the strip's visible depth follows the round of the log, fading to the ends
  const dBack = (u) => 96 * s * (0.22 + 0.78 * Math.sin((Math.PI * clamp((u + 400) / 800, 0, 1))));
  ctx.beginPath();
  ctx.moveTo(x0, topY);
  if (frontier > SPAN_L + 1) {
    ctx.lineTo(X(SPAN_L - 26), topY);
    ctx.lineTo(X(SPAN_L), flatY);
    ctx.lineTo(X(frontier), flatY);
    ctx.lineTo(X(frontier + 26), topY);
  }
  ctx.lineTo(x1, topY);
  ctx.quadraticCurveTo(x1 + 24 * s, axisY, x1, bottomY);
  ctx.lineTo(x0, bottomY);
  ctx.quadraticCurveTo(x0 - 24 * s, axisY, x0, topY);
  ctx.closePath();
  ctx.fillStyle = '#5d4530';
  ctx.fill();
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // bark ridges on the side
  ctx.strokeStyle = 'rgba(42, 30, 18, 0.45)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 12; i++) {
    const gx = x0 + 30 * s + srand(i * 2.7) * (x1 - x0 - 60 * s);
    const gy = topY + 14 * s + srand(i * 5.1) * (bottomY - topY - 34 * s);
    const gl = 26 * s + srand(i * 9.4) * 26 * s;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 4 * s, gy + gl / 2, gx + 1 * s, gy + gl);
    ctx.stroke();
  }
  // cut end faces: the log reads round here
  for (const e of [[x1, 1], [x0, -1]]) {
    ctx.beginPath();
    ctx.ellipse(e[0], axisY, 30 * s, Rpx, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6a4f36';
    ctx.fill();
    ctx.strokeStyle = '#3a2a1c';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(e[0], axisY, 21 * s, Rpx * 0.72, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#d9c393';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 66, 44, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(e[0], axisY, 9 * s, Rpx * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#a8895f';
    ctx.fill();
  }
  // the top strip: bark, scarfs and the hewn facets
  const skx = 26 * s;
  const quad = (ua, ub, ya, yb, fill) => {
    ctx.beginPath();
    ctx.moveTo(X(ua), ya);
    ctx.lineTo(X(ub), yb);
    ctx.lineTo(X(ub) + skx, yb - dBack(ub));
    ctx.lineTo(X(ua) + skx, ya - dBack(ua));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  if (frontier > SPAN_L + 1) {
    quad(-400, SPAN_L - 26, topY, topY, '#4e3a26');
    quad(SPAN_L - 26, SPAN_L, topY, flatY, '#d9c393');
    const zones = Math.max(1, Math.round((frontier - SPAN_L) / STEP_W));
    for (let k = 0; k < zones; k++) {
      const za = SPAN_L + k * STEP_W;
      const zb = Math.min(SPAN_L + (k + 1) * STEP_W, frontier);
      quad(za, zb, flatY, flatY, k % 2 ? '#e3cd99' : '#ecd9ae');
    }
    if (frontier < SPAN_R - 1) quad(frontier, frontier + 26, flatY, topY, '#f2e3b8');
    quad(frontier + 26, 400, topY, topY, '#4e3a26');
    ctx.strokeStyle = 'rgba(150, 120, 80, 0.6)';
    ctx.lineWidth = 2;
    for (let k = 1; k < zones; k++) {
      const zx = SPAN_L + k * STEP_W;
      ctx.beginPath();
      ctx.moveTo(X(zx) - 4 * s, flatY - 2 * s);
      ctx.lineTo(X(zx) + skx - 4 * s, flatY - dBack(zx) + 2 * s);
      ctx.stroke();
    }
    if (frontier < SPAN_R - 1) {
      ctx.strokeStyle = 'rgba(120, 92, 56, 0.7)';
      ctx.beginPath();
      ctx.moveTo(X(frontier), flatY);
      ctx.lineTo(X(frontier) + skx, flatY - dBack(frontier));
      ctx.stroke();
    }
    const keepA = ctx.globalAlpha;
    ctx.globalAlpha = keepA * 0.4;
    ctx.strokeStyle = '#fff3d2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(X(SPAN_L) + skx * 0.5, flatY - dBack(0) * 0.5);
    ctx.lineTo(X(frontier) + skx * 0.5, flatY - dBack(0) * 0.5);
    ctx.stroke();
    ctx.globalAlpha = keepA;
    ctx.strokeStyle = 'rgba(40, 28, 16, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const u = frontier + 38 + i * 11;
      if (u > 390) break;
      ctx.beginPath();
      ctx.moveTo(X(u), topY - 5 * s);
      ctx.lineTo(X(u) + skx, topY - dBack(u) + 7 * s);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const u = -394 + i * 13;
      if (u > SPAN_L - 40) break;
      ctx.beginPath();
      ctx.moveTo(X(u), topY - 5 * s);
      ctx.lineTo(X(u) + skx, topY - dBack(u) + 7 * s);
      ctx.stroke();
    }
  } else {
    quad(-400, 400, topY, topY, '#4e3a26');
    ctx.strokeStyle = 'rgba(40, 28, 16, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const u = -380 + i * 68;
      ctx.beginPath();
      ctx.moveTo(X(u), topY - 5 * s);
      ctx.lineTo(X(u) + skx, topY - dBack(u) + 7 * s);
      ctx.stroke();
    }
  }
  // score lines: a chopped mark across the bark, until a stroke hews it away
  SCORE_TIMES.forEach((st, i) => {
    if (t < st + 0.02) return;
    if (SCORE_X[i] < frontier - 1) return;
    const x = X(SCORE_X[i]);
    ctx.strokeStyle = '#2e2014';
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(x - 3 * s, topY + 4 * s);
    ctx.lineTo(x - 3 * s + skx, topY - dBack(SCORE_X[i]) + 6 * s);
    ctx.stroke();
    ctx.fillStyle = '#33241a';
    ctx.beginPath();
    ctx.moveTo(x - 7 * s, topY - 8 * s);
    ctx.lineTo(x + 7 * s, topY - 8 * s);
    ctx.lineTo(x, topY + 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9b28a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, topY - 5 * s);
    ctx.lineTo(x, topY + 4 * s);
    ctx.stroke();
  });
}

function drawWedge(x, y, rot, sc, s, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sc, sc);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(34 * s, -16 * s);
  ctx.lineTo(30 * s, 8 * s);
  ctx.closePath();
  ctx.fillStyle = '#e8d5a6';
  ctx.fill();
  ctx.strokeStyle = '#b09a68';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#5d4530';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(34 * s, -16 * s);
  ctx.stroke();
  ctx.restore();
}

function drawDebris(t, s, cx, flatY, groundY) {
  const h = (groundY - flatY) / s; // fall height in design units
  for (const j of JUNKS) {
    const age = t - j.t;
    if (age < 0) continue;
    const vx = 200 + 60 * srand(j.seed);
    const vy0 = 200 + 50 * srand(j.seed * 2.3);
    const g = 640;
    const tLand = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * h)) / g;
    if (age < tLand) {
      const x = cx + (j.x + vx * age) * s;
      const y = flatY + (-vy0 * age + 0.5 * g * age * age) * s;
      const rot = (0.8 + srand(j.seed * 5) * 3) * age * (srand(j.seed * 7) > 0.5 ? 1 : -1);
      drawWedge(x, y, rot, 1 + srand(j.seed * 3) * 0.45, s, 1);
      const vyNow = -vy0 + g * age;
      const n = Math.hypot(vx, vyNow) || 1;
      const ux = vx / n;
      const uy = vyNow / n;
      const keep = ctx.globalAlpha;
      ctx.globalAlpha = keep * 0.55;
      for (const o of [-9, 9]) {
        strokePts(
          [
            [x - ux * 26 * s - uy * o * s, y - uy * 26 * s + ux * o * s],
            [x - ux * 8 * s - uy * o * s, y - uy * 8 * s + ux * o * s],
          ],
          3 * s,
          '#d9c9a0'
        );
      }
      ctx.globalAlpha = keep;
    } else {
      const i = j.seed;
      const lx = cx + clamp(j.x + vx * tLand, -360, 340) * s + (srand(i * 11) - 0.5) * 30 * s;
      const tier = i % 3;
      const ly = groundY - 11 * s - tier * 10 * s;
      drawWedge(lx, ly, (srand(i * 13) - 0.5) * 2.4, 0.95 + srand(i * 3) * 0.5, s, 1);
    }
  }
  for (const c of CHIPS) {
    const age = t - c.t;
    if (age < 0) continue;
    const landU = clamp(c.x + 30 + 150 * srand(c.seed * 1.7), -360, 340);
    const f = clamp(age / 0.5, 0, 1);
    const rot = 0.4 + srand(c.seed) * 2.8;
    let x;
    let y;
    if (f < 1) {
      x = cx + (c.x + (landU - c.x) * f) * s;
      y = flatY + (groundY - flatY) * f * f - 90 * s * Math.sin(Math.PI * f);
    } else {
      x = cx + landU * s;
      y = groundY - 4 * s - (c.seed % 3) * 4 * s;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(f < 1 ? rot + f * 5 : rot);
    ctx.fillStyle = '#e2cf9c';
    ctx.fillRect(-8 * s, -1.5 * s, 16 * s, 3 * s);
    ctx.restore();
  }
}

function drawStrikes(t, s, cx, topY, flatY) {
  for (const st of STRIKES) {
    const age = t - st.t;
    if (age < 0 || age > 0.3) continue;
    const x = cx + st.x * s;
    const y = (st.top ? topY : flatY) - 2 * s;
    if (age < 0.14 && !st.light) {
      const keep = ctx.globalAlpha;
      ctx.globalAlpha = keep * (1 - age / 0.14) * 0.85;
      ctx.strokeStyle = '#f6ead0';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 5; i++) {
        const a = -0.4 - i * 0.5;
        const r0 = 8 * s;
        const r1 = r0 + (16 + srand(st.seed * 3 + i) * 14) * s;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
        ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.globalAlpha = keep;
    }
    if (age < 0.3) {
      const keep = ctx.globalAlpha;
      ctx.globalAlpha = keep * 0.35 * (1 - age / 0.3);
      ctx.fillStyle = '#d9c9a0';
      for (const o of [-14, 16]) {
        ctx.beginPath();
        ctx.arc(x + o * s, y - 6 * s, (6 + 26 * (age / 0.3)) * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = keep;
    }
  }
}

function draw(t, fade) {
  const s = S.s;
  const cx = S.cx;
  const axisY = S.cy + 70 * s;
  const Rpx = 128 * s;
  const topY = axisY - Rpx;
  const flatY = S.cy;
  const bottomY = axisY + Rpx;
  const groundY = S.cy + 224 * s;
  const x0 = cx - 400 * s;
  const x1 = cx + 400 * s;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#2f2218';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#261b12';
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.strokeStyle = '#4a3a28';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.03, groundY);
  ctx.lineTo(W * 0.98, groundY);
  ctx.stroke();
  ctx.globalAlpha = fade;
  // skids under the log
  ctx.fillStyle = '#3a2a1a';
  ctx.strokeStyle = '#241a10';
  ctx.lineWidth = 2;
  for (const sx of [-250, 250]) roundRect(cx + sx * s - 45 * s, bottomY - 2 * s, 90 * s, groundY - bottomY + 2 * s, 4 * s);
  const keepA = ctx.globalAlpha;
  ctx.globalAlpha = fade * 0.3;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 5 * s, 390 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = fade;
  const frontier = frontierAt(t);
  drawLog(t, s, cx, topY, flatY, axisY, bottomY, x0, x1, frontier, Rpx);
  drawDebris(t, s, cx, flatY, groundY);
  drawStrikes(t, s, cx, topY, flatY);
  const pose = axeState(t, s, cx, topY, flatY);
  if (pose.mode === 'swing' || pose.e < 1) {
    const guide = fade * 0.32 * (pose.mode === 'lean' ? 1 - pose.e : 1);
    if (guide > 0.01) {
      ctx.globalAlpha = guide;
      ctx.setLineDash([6 * s, 9 * s]);
      ctx.strokeStyle = '#cdbb92';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pose.px, pose.py, EDGE * s, A_STRUCK, A_UP);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = fade;
  }
  drawAxe(pose, s);
  ctx.globalAlpha = 1;
}

layout();
window.addEventListener('resize', layout);

let startOk = false;
let t0 = null;
document.fonts.ready.then(() => {
  startOk = true;
  layout();
});

function frame(now) {
  if (startOk && t0 === null) t0 = now;
  const t = t0 === null ? 0 : Math.max(0, (now - t0) / 1000);
  const tt = t % LOOP;
  const fade = tt > LOOP - FADE ? clamp(1 - (tt - (LOOP - FADE)) / FADE, 0, 1) : 1;
  draw(tt, fade);
  if (strokesEl) strokesEl.textContent = `${strokesAt(tt)}`;
  if (faceEl) faceEl.textContent = `${Math.round(faceAt(tt) * 100)}%`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
