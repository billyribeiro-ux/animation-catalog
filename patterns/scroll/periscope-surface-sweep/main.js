/**
 * Periscope surface sweep — the whole viewport is the lens.
 *
 * Scroll raises the scope out of a grey swell (spray beads fade as the carriage runs dry),
 * then runs a bearing sweep that carries the crosshair across a passing merchant, then folds
 * the scope down until only churned wake remains. Sea, ship, haze and instruments are a pure
 * function of scroll progress plus a small ambient clock for the swell.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;                                                    // scroll range, viewport heights
const ELEV_KEYS = [[0, 0], [0.3, 1], [0.64, 1]];                          // scope rise 0..1
const FOLD_KEYS = [[0.66, 0], [0.9, 1]];                                  // fold-down 0..1
const BEARING_KEYS = [[0, -38], [0.34, -38], [0.5, 0], [0.64, 12], [1, 12]];
const SHIP_BEARING = 0;                                                  // where the merchant sits
const PX_PER_DEG = 21;                                                   // horizon pan, px per degree @1280
const SHIP_LENGTH = 0.24;                                                // ship length / viewport height
const WAVE_ROWS = 22;
const DROPLETS = 46;
const HAZE_ALPHA = 0.5;
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const caps = [...document.querySelectorAll('[data-cap]')];
document.querySelector('[data-track]').style.height = TRACK_VH + 'vh';

let W = 1, H = 1, unit = 1, pxDeg = 21;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.max(0.72, Math.min(1.4, W / 1280));
  pxDeg = PX_PER_DEG * unit;
}
layout();
window.addEventListener('resize', layout);

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };

function evalKeys(keys, p) {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [a, va] = keys[i];
    const [b, vb] = keys[i + 1];
    if (p <= b) return va + (vb - va) * ((p - a) / (b - a));
  }
  return keys[keys.length - 1][1];
}

// 0 before a, ramp up to b, hold to c, ramp down to d
function win(p, a, b, c, d) {
  if (p <= a || p >= d) return 0;
  if (p < b) return (p - a) / (b - a);
  if (p <= c) return 1;
  return 1 - (p - c) / (d - c);
}

let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const drops = [];
for (let i = 0; i < DROPLETS; i++) drops.push({ x: rnd(), y: rnd(), r: 3 + rnd() * 11, streak: rnd() < 0.24 });
const wakeSpecks = [];
for (let i = 0; i < 150; i++) wakeSpecks.push({ u: rnd(), o: rnd() * 2 - 1, l: 0.4 + rnd(), a: 0.3 + rnd() * 0.7 });

const mix = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)));
const css = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const SKY_TOP = [148, 159, 146], SKY_HOR = [203, 210, 194];
const SEA_HOR = [101, 117, 107], SEA_MID = [57, 71, 63], SEA_LOW = [25, 35, 31], NIGHT = [11, 18, 16];

function drawShip(x, y, s, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#141c18';
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.055);
  ctx.lineTo(s * 0.36, -s * 0.055);
  ctx.lineTo(s * 0.5, -s * 0.012);
  ctx.lineTo(s * 0.47, 0);
  ctx.lineTo(-s * 0.46, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-s * 0.16, -s * 0.15, s * 0.26, s * 0.1);
  ctx.fillRect(-s * 0.06, -s * 0.24, s * 0.08, s * 0.09);
  ctx.fillRect(-s * 0.42, -s * 0.1, s * 0.13, s * 0.045);
  ctx.strokeStyle = '#141c18';
  ctx.lineWidth = Math.max(1, s * 0.012);
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, -s * 0.055); ctx.lineTo(-s * 0.3, -s * 0.3);
  ctx.moveTo(s * 0.18, -s * 0.055); ctx.lineTo(s * 0.18, -s * 0.22);
  ctx.stroke();
  ctx.fillStyle = 'rgba(226, 234, 222, 0.7)';
  ctx.beginPath();
  ctx.moveTo(s * 0.5, -s * 0.01); ctx.lineTo(s * 0.64, s * 0.012); ctx.lineTo(s * 0.5, s * 0.022);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(222, 233, 219, 0.3)';
  ctx.fillRect(-s * 1.7, s * 0.004, s * 1.2, s * 0.016);
  ctx.fillStyle = 'rgba(18, 26, 22, 0.35)';
  ctx.fillRect(-s * 0.42, s * 0.006, s * 0.84, s * 0.05);
  ctx.restore();
}

function plate(text, x, y, size, alpha) {
  ctx.font = `500 ${Math.round(size * unit)}px ${MONO}`;
  const w = ctx.measureText(text).width;
  const left = ctx.textAlign === 'right' ? x - w : ctx.textAlign === 'center' ? x - w / 2 : x;
  ctx.fillStyle = `rgba(9, 15, 13, ${0.55 * alpha})`;
  ctx.fillRect(left - 6, y - size - 4, w + 12, size + 10);
  ctx.fillStyle = `rgba(223, 232, 218, ${alpha})`;
  ctx.fillText(text, x, y);
}

function draw(p, t) {
  const e = evalKeys(ELEV_KEYS, p);
  const f = evalKeys(FOLD_KEYS, p);
  const bearing = evalKeys(BEARING_KEYS, p);
  const horizon = H * lerp(0.2, 0.46, e) - f * H * 1.1 + Math.sin(t * 0.7) * 3 * (1 - e);
  const dim = f * 0.45;

  ctx.clearRect(0, 0, W, H);

  if (horizon > 0) {
    const g = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
    g.addColorStop(0, css(mix(SKY_TOP, NIGHT, dim), 1));
    g.addColorStop(1, css(mix(SKY_HOR, NIGHT, dim), 1));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, horizon);
    const hz = ctx.createLinearGradient(0, horizon - H * 0.22, 0, horizon);
    hz.addColorStop(0, 'rgba(214, 221, 205, 0)');
    hz.addColorStop(1, `rgba(214, 221, 205, ${HAZE_ALPHA * 0.55 * (1 - f * 0.7)})`);
    ctx.fillStyle = hz;
    ctx.fillRect(0, horizon - H * 0.22, W, H * 0.22);
  }

  const seaTop = Math.max(horizon, 0);
  const g2 = ctx.createLinearGradient(0, horizon, 0, H);
  g2.addColorStop(0, css(mix(SEA_HOR, NIGHT, dim), 1));
  g2.addColorStop(0.45, css(mix(SEA_MID, NIGHT, dim), 1));
  g2.addColorStop(1, css(mix(SEA_LOW, NIGHT, dim), 1));
  ctx.fillStyle = g2;
  ctx.fillRect(0, seaTop, W, H - seaTop);

  for (let i = 0; i < WAVE_ROWS; i++) {
    const yF = i / (WAVE_ROWS - 1);
    const y = horizon + (H - horizon + 60) * Math.pow(yF, 1.55);
    if (y < -40 || y > H + 40) continue;
    const amp = (3 + 46 * yF * yF) * (1.1 - e * 0.45) * (1 + 2.2 * f);
    const spd = 0.5 + yF * 1.6;
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let x = -12; x <= W + 12; x += 14) {
        const yy = y + Math.sin(x * 0.012 / unit + t * spd + i * 2.13) * amp * (pass ? 0.4 : -0.4)
          + Math.sin(x * 0.027 - t * spd * 0.63 + i) * amp * 0.35;
        if (x <= -12) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.strokeStyle = pass
        ? `rgba(14, 22, 19, ${0.04 + 0.3 * yF})`
        : `rgba(196, 208, 190, ${(0.03 + 0.22 * yF) * (1 - f * 0.4)})`;
      ctx.lineWidth = 1 + 2.4 * yF * yF;
      ctx.stroke();
    }
  }

  if (horizon > -60) {
    const offDeg = SHIP_BEARING - bearing;
    const sx = W / 2 + offDeg * pxDeg;
    if (sx > -W * 0.7 && sx < W * 1.7) drawShip(sx, horizon + 1, H * SHIP_LENGTH, clamp01(1 - f * 1.6));
  }

  const wa = smooth((p - 0.68) / 0.2);
  if (wa > 0.01) {
    const apexX = W * 0.5 + Math.sin(bearing * Math.PI / 180) * W * 0.5;
    const apexY = -H * 0.3;
    ctx.fillStyle = `rgba(222, 233, 219, ${0.08 * wa})`;
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(W * 0.5 - W * 0.34, H + 40);
    ctx.lineTo(W * 0.5 + W * 0.34, H + 40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(226, 236, 224, ${0.32 * wa})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(apexX, apexY); ctx.lineTo(W * 0.5 - W * 0.3, H + 40);
    ctx.moveTo(apexX, apexY); ctx.lineTo(W * 0.5 + W * 0.3, H + 40);
    ctx.stroke();
    for (const s of wakeSpecks) {
      const spread = Math.pow(s.u, 0.85);
      const lx = lerp(apexX, W * 0.5 - W * 0.3, spread);
      const rx = lerp(apexX, W * 0.5 + W * 0.3, spread);
      const xx = lerp(lx, rx, (s.o + 1) / 2);
      const yy = apexY + (H + 80 - apexY) * Math.pow(s.u, 1.15);
      const jx = Math.sin(t * 2 + s.u * 40) * 5;
      ctx.strokeStyle = `rgba(222, 233, 219, ${s.a * 0.72 * (1 - s.u * 0.55) * wa})`;
      ctx.lineWidth = 1.4 + s.l * 2;
      ctx.beginPath();
      ctx.moveTo(xx + jx, yy);
      ctx.lineTo(xx + jx + s.l * 15, yy + 3);
      ctx.stroke();
    }
  }

  const dAlpha = 1 - smooth((p - 0.05) / 0.24);
  if (dAlpha > 0.01) {
    for (const d of drops) {
      const x = d.x * W, y = d.y * H, r = d.r * unit;
      ctx.globalAlpha = dAlpha;
      ctx.fillStyle = 'rgba(14, 22, 19, 0.28)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(226, 236, 224, 0.4)';
      ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.32, 0, Math.PI * 2); ctx.fill();
      if (d.streak) {
        ctx.fillStyle = 'rgba(20, 30, 26, 0.2)';
        ctx.fillRect(x - 1, y, 2, r * 1.8);
        ctx.beginPath(); ctx.arc(x, y + r * 1.8, r * 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // instruments: dark under-stroke then light stroke so they read on sky and sea alike
  const cx = W / 2, cy = H * 0.375;
  const line = (x1, y1, x2, y2) => {
    for (const [style, lw] of [['rgba(8, 14, 12, 0.85)', 3.2], ['rgba(232, 240, 228, 0.9)', 1.2]]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  };
  const ty = 76 * unit;
  ctx.fillStyle = 'rgba(9, 15, 13, 0.42)';
  ctx.fillRect(0, 0, W, ty + 16 * unit);
  ctx.beginPath(); ctx.moveTo(0, ty); ctx.lineTo(W, ty);
  ctx.strokeStyle = 'rgba(223, 232, 218, 0.5)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.textAlign = 'center';
  const start = Math.ceil((bearing - 32) / 4) * 4;
  for (let deg = start; deg <= bearing + 32; deg += 4) {
    const x = cx + (deg - bearing) * pxDeg * 0.9;
    const d2 = ((deg % 360) + 360) % 360;
    const major = d2 % 10 === 0;
    line(x, ty, x, ty + (major ? 13 : 7) * unit);
    if (major) {
      ctx.font = `500 ${Math.round(11 * unit)}px ${MONO}`;
      ctx.fillStyle = 'rgba(8, 14, 12, 0.85)';
      ctx.fillText(String(d2).padStart(3, '0'), x + 1, ty - 7 * unit);
      ctx.fillStyle = 'rgba(232, 240, 228, 0.9)';
      ctx.fillText(String(d2).padStart(3, '0'), x, ty - 8 * unit);
    }
  }
  ctx.fillStyle = 'rgba(232, 240, 228, 0.95)';
  ctx.beginPath();
  ctx.moveTo(cx, ty + 3); ctx.lineTo(cx - 6 * unit, ty - 7 * unit); ctx.lineTo(cx + 6 * unit, ty - 7 * unit);
  ctx.closePath(); ctx.fill();

  const gap = 30 * unit, arm = 175 * unit;
  line(cx, cy - arm, cx, cy - gap);
  line(cx, cy + gap, cx, cy + arm);
  line(cx - arm, cy, cx - gap, cy);
  line(cx + gap, cy, cx + arm, cy);
  for (let k = 1; k <= 5; k++) line(cx - 6 * unit, cy + gap + k * 26 * unit, cx + 6 * unit, cy + gap + k * 26 * unit);

  plate(`BRG ${String(Math.round(((bearing % 360) + 360) % 360)).padStart(3, '0')}`, cx + 14 * unit, ty + 26 * unit, 12, 0.9);
  ctx.textAlign = 'left';
  plate(`ELEV ${(e * 9 - 2).toFixed(1)}\u00B0`, 24 * unit, H * 0.35, 12, 0.85);
  ctx.textAlign = 'right';
  plate(`MAG 6\u00D7 \u00B7 CAM 01 \u00B7 SEA 3`, W - 24 * unit, H * 0.5, 12, 0.7);
  plate(`04:12 \u00B7 ASP 6\u00D7`, W - 24 * unit, H - 26 * unit, 11, 0.6);
  ctx.textAlign = 'left';

  const offDeg = SHIP_BEARING - bearing;
  if (Math.abs(offDeg) < 14 && horizon > 0 && f < 0.3) {
    const s = H * SHIP_LENGTH;
    const bx = cx + offDeg * pxDeg;
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = 'rgba(232, 240, 228, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx - s * 0.66, horizon - s * 0.44, s * 1.32, s * 0.56);
    ctx.setLineDash([]);
    const range = Math.round(2100 + Math.abs(offDeg) * 95);
    ctx.textAlign = 'center';
    plate(`MASTER \u00B7 ${range} YD \u00B7 AOB 095`, bx, horizon - s * 0.44 - 14, 12, 0.95);
    ctx.textAlign = 'left';
  }

  const vg = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.38, cx, cy, Math.max(W, H) * 0.78);
  vg.addColorStop(0, 'rgba(6, 11, 9, 0)');
  vg.addColorStop(1, 'rgba(6, 11, 9, 0.62)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  const tg = ctx.createLinearGradient(0, 0, 0, H * 0.18);
  tg.addColorStop(0, 'rgba(6, 11, 9, 0.5)');
  tg.addColorStop(1, 'rgba(6, 11, 9, 0)');
  ctx.fillStyle = tg;
  ctx.fillRect(0, 0, W, H * 0.18);
  const bg = ctx.createLinearGradient(0, H * 0.85, 0, H);
  bg.addColorStop(0, 'rgba(6, 11, 9, 0)');
  bg.addColorStop(1, 'rgba(6, 11, 9, 0.45)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, H * 0.85, W, H * 0.15);
}

const CAP_WINDOWS = [[-1, -0.5, 0.26, 0.34], [0.42, 0.48, 0.56, 0.63], [0.74, 0.8, 2, 3]];
function updateCaps(p) {
  caps.forEach((el, i) => {
    const o = win(p, ...CAP_WINDOWS[i]);
    el.style.opacity = o.toFixed(3);
    el.style.transform = `translateY(${((1 - o) * 16).toFixed(1)}px)`;
    el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
  });
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp01(window.scrollY / max) : 0;
}

function frame(nowMs) {
  const p = progress();
  draw(p, nowMs / 1000);
  updateCaps(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
