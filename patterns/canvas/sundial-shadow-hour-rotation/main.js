/**
 * Sundial. A stone dial face with thirteen roman-numeral hour lines is engraved once into an
 * offscreen plate; every frame the gnomon's shadow — a soft-edged tapered quad — sweeps
 * around the center line, shortening toward noon and lengthening again toward dusk, while a
 * small solar-path diagram and a plaque readout tick along. The shadow always lands exactly
 * on the hour line of the current solar time. The whole day is a pure function of the loop
 * clock: dawn tint in, thirteen seconds of daylight sweep, dusk out, then sunrise again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DAWN = 0.6;    // seconds of dawn fade-in
const DAY = 13;      // seconds of daylight, 06:00 to 18:00
const DUSK = 1.2;    // seconds of dusk fade-out
const PLATE = { cx: 0.63, cy: 0.52, r: 0.335 }; // dial position/size as viewport fractions
const ROMAN = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII'];
const INKLINE = '#4d4531';
const SHADOW = '#2c2617';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const LOOP = DAWN + DAY + DUSK;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;

function roman(n) {
  n = Math.max(1, Math.floor(n));
  const tab = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [v, r] of tab) {
    while (n >= v) {
      s += r;
      n -= v;
    }
  }
  return s;
}

let W = 1;
let H = 1;
let U = 1;
let cx = 0;
let cy = 0;
let R = 10;
let plateC = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));

  cx = W * PLATE.cx;
  cy = H * PLATE.cy;
  R = Math.min(W, H) * PLATE.r;
  renderPlate();
}

// Engrave the dial face once: bezel, stone, hour lines, numerals, season arcs, gnomon.
function renderPlate() {
  const size = Math.ceil((R * 1.16 + 20) * 2);
  plateC = document.createElement('canvas');
  plateC.width = Math.round(size * DPR);
  plateC.height = Math.round(size * DPR);
  const p = plateC.getContext('2d');
  p.setTransform(DPR, 0, 0, DPR, 0, 0);
  const px = size / 2;
  const py = size / 2;

  // Drop shadow under the whole plate.
  p.save();
  p.shadowColor = 'rgba(60, 48, 24, 0.5)';
  p.shadowBlur = 26 * U;
  p.shadowOffsetY = 12 * U;
  p.fillStyle = '#cbbd9e';
  p.beginPath();
  p.arc(px, py, R * 1.13, 0, TAU);
  p.fill();
  p.restore();

  // Bezel ring with fine graduation marks.
  p.strokeStyle = '#b3a381';
  p.lineWidth = R * 0.075;
  p.beginPath();
  p.arc(px, py, R * 1.085, 0, TAU);
  p.stroke();
  p.strokeStyle = 'rgba(80, 70, 45, 0.55)';
  p.lineWidth = 1;
  p.beginPath();
  p.arc(px, py, R * 1.13, 0, TAU);
  p.stroke();
  p.beginPath();
  p.arc(px, py, R * 1.04, 0, TAU);
  p.stroke();
  p.strokeStyle = 'rgba(90, 80, 50, 0.5)';
  for (let d = 0; d < 180; d += 2) {
    const a = (d / 180) * Math.PI;
    const r0 = R * 1.055;
    const r1 = R * (d % 10 === 0 ? 1.105 : 1.085);
    p.beginPath();
    p.moveTo(px + Math.cos(a) * r0, py + Math.sin(a) * r0);
    p.lineTo(px + Math.cos(a) * r1, py + Math.sin(a) * r1);
    p.stroke();
  }

  // Stone disc.
  const stone = p.createRadialGradient(px - R * 0.25, py - R * 0.3, R * 0.15, px, py, R);
  stone.addColorStop(0, '#efe7d0');
  stone.addColorStop(0.75, '#e8dfc6');
  stone.addColorStop(1, '#d9ccab');
  p.fillStyle = stone;
  p.beginPath();
  p.arc(px, py, R, 0, TAU);
  p.fill();
  let seed = 5;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 260; i++) {
    p.fillStyle = `rgba(120, 105, 70, ${0.03 + rnd() * 0.06})`;
    p.beginPath();
    const ang = rnd() * TAU;
    const rr = Math.sqrt(rnd()) * R * 0.97;
    p.arc(px + Math.cos(ang) * rr, py + Math.sin(ang) * rr, 0.5 + rnd() * 1.8, 0, TAU);
    p.fill();
  }

  // Faint season arcs.
  p.setLineDash([3, 5]);
  p.strokeStyle = 'rgba(150, 135, 100, 0.5)';
  p.lineWidth = 1;
  for (const rf of [0.42, 0.58, 0.74]) {
    p.beginPath();
    p.arc(px, py, R * rf, 0, TAU);
    p.stroke();
  }
  p.setLineDash([]);

  // Hour lines, half-hour ticks, roman numerals engraved with a light offset.
  for (let h = 6; h <= 18; h++) {
    const rad = ((h - 12) * 15 * Math.PI) / 180 - Math.PI / 2;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    p.strokeStyle = INKLINE;
    p.lineWidth = 2.2 * U;
    p.beginPath();
    p.moveTo(px + cos * R * 0.2, py + sin * R * 0.2);
    p.lineTo(px + cos * R * 0.86, py + sin * R * 0.86);
    p.stroke();
    p.lineWidth = 1 * U;
    p.strokeStyle = 'rgba(90, 80, 50, 0.6)';
    for (const half of [-0.5, 0.5]) {
      const hr = ((h + half - 12) * 15 * Math.PI) / 180 - Math.PI / 2;
      p.beginPath();
      p.moveTo(px + Math.cos(hr) * R * 0.83, py + Math.sin(hr) * R * 0.83);
      p.lineTo(px + Math.cos(hr) * R * 0.87, py + Math.sin(hr) * R * 0.87);
      p.stroke();
    }
    p.save();
    p.translate(px, py);
    p.rotate(rad + Math.PI / 2);
    p.textAlign = 'center';
    p.textBaseline = 'middle';
    p.font = `600 ${Math.round(R * 0.105)}px "Lora Var"`;
    p.fillStyle = 'rgba(255, 250, 235, 0.7)';
    p.fillText(ROMAN[h - 6], 1.2, -R * 0.955 + 1.2);
    p.fillStyle = INKLINE;
    p.fillText(ROMAN[h - 6], 0, -R * 0.955);
    p.restore();
  }

  // Cardinal diamonds and the brass gnomon pointing north (up).
  p.fillStyle = INKLINE;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const mx = px + dx * R * 0.94;
    const my = py + dy * R * 0.94;
    p.save();
    p.translate(mx, my);
    p.rotate(Math.PI / 4);
    const s = 4.4 * U;
    p.fillRect(-s, -s, s * 2, s * 2);
    p.restore();
  }
  const gn = p.createLinearGradient(0, py, 0, py + R * 0.3);
  gn.addColorStop(0, '#dcb273');
  gn.addColorStop(1, '#8a6234');
  p.fillStyle = gn;
  p.beginPath();
  p.moveTo(px, py + 2 * U);
  p.lineTo(px - R * 0.034, py + R * 0.3);
  p.lineTo(px + R * 0.034, py + R * 0.3);
  p.closePath();
  p.fill();
  p.strokeStyle = 'rgba(70, 45, 15, 0.6)';
  p.lineWidth = 1.2;
  p.stroke();
  p.fillStyle = 'rgba(70, 45, 15, 0.35)';
  p.beginPath();
  p.ellipse(px, py + R * 0.315, R * 0.075, R * 0.02, 0, 0, TAU);
  p.fill();
  p.fillStyle = '#6b4f28';
  p.beginPath();
  p.arc(px, py, 5 * U, 0, TAU);
  p.fill();
}

function render(now) {
  const t = now / 1000;
  const loopT = t % LOOP;
  const d = clamp((loopT - DAWN) / DAY, 0, 1);
  const hour = 6 + 12 * d;
  const alt = Math.cos(((hour - 12) * Math.PI) / 12); // 1 at noon, 0 at the horizon
  const duskA = loopT > DAWN + DAY ? (loopT - DAWN - DAY) / DUSK : 0;
  const dawnA = loopT < DAWN ? 1 - loopT / DAWN : 0;
  const nightA = Math.max(duskA, dawnA);
  const dayA = 1 - nightA;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#f2ecdc';
  ctx.fillRect(0, 0, W, H);

  ctx.drawImage(plateC, cx - plateC.width / (2 * DPR), cy - plateC.height / (2 * DPR), plateC.width / DPR, plateC.height / DPR);

  // The shadow: penumbra + umbra sweeping the hour lines, clipped to the stone.
  if (d > 0 && d < 1) {
    const rad = ((hour - 12) * 15 * Math.PI) / 180 - Math.PI / 2;
    const dirX = Math.cos(rad);
    const dirY = Math.sin(rad);
    const perX = -dirY;
    const perY = dirX;
    const len = R * (0.36 + 0.74 * (1 - alt));
    const w0 = R * 0.052;
    const w1 = R * 0.02;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.clip();
    ctx.globalAlpha = dayA;
    for (const [width, alpha, blur] of [[2.1, 0.13, 14], [1, 0.42, 6]]) {
      ctx.save();
      ctx.shadowColor = 'rgba(44, 38, 23, 0.8)';
      ctx.shadowBlur = blur * U;
      ctx.globalAlpha = alpha * dayA;
      ctx.fillStyle = SHADOW;
      ctx.beginPath();
      const bx = cx + dirX * len * 0.04;
      const by = cy + dirY * len * 0.04;
      const tx = cx + dirX * len;
      const ty = cy + dirY * len;
      ctx.moveTo(bx + perX * w0 * width, by + perY * w0 * width);
      ctx.lineTo(tx + perX * w1 * width, ty + perY * w1 * width);
      ctx.lineTo(tx - perX * w1 * width, ty - perY * w1 * width);
      ctx.lineTo(bx - perX * w0 * width, by - perY * w0 * width);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Warm tint on the stone near the horizons.
    ctx.globalAlpha = 0.15 * Math.pow(1 - alt, 1.3) * dayA;
    ctx.fillStyle = 'rgb(255, 150, 60)';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fill();
    ctx.restore();

    // The hour being read gets its numeral bolded and a marker diamond.
    const hNear = clamp(Math.round(hour), 6, 18);
    const nrad = ((hNear - 12) * 15 * Math.PI) / 180 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(nrad + Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(R * 0.105)}px "Lora Var"`;
    ctx.fillStyle = '#241f12';
    ctx.fillText(ROMAN[hNear - 6], 0, -R * 0.955);
    ctx.translate(0, -R * 1.03);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#b3542e';
    const s = 3.6 * U;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  }

  // Plaque readout below the dial.
  const pw = 250 * U;
  const ph = 56 * U;
  const py2 = cy + R * 1.2;
  ctx.save();
  ctx.shadowColor = 'rgba(60, 48, 24, 0.4)';
  ctx.shadowBlur = 12 * U;
  ctx.shadowOffsetY = 4 * U;
  ctx.fillStyle = '#3a3125';
  ctx.beginPath();
  ctx.roundRect(cx - pw / 2, py2, pw, ph, 6 * U);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#584c38';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - pw / 2 + 5, py2 + 5, pw - 10, ph - 10);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#b9a97e';
  ctx.font = `600 ${Math.round(10 * U)}px "Inter Var"`;
  ctx.letterSpacing = `${(3 * U).toFixed(1)}px`;
  ctx.fillText('SOLAR TIME', cx, py2 + 21 * U);
  ctx.letterSpacing = '0px';
  const hh = Math.floor(hour);
  const mm = Math.floor((hour % 1) * 60);
  ctx.fillStyle = '#efe6cf';
  ctx.font = `600 ${Math.round(21 * U)}px "Lora Var"`;
  ctx.fillText(`${roman(hh)} : ${String(mm).padStart(2, '0')}`, cx, py2 + ph - 10 * U);

  // Solar-path diagram, bottom left: horizon, dashed arc, travelling sun.
  const bx = 44 * U;
  const by = H - 196 * U;
  const bw = 226 * U;
  const bh = 158 * U;
  const arcR = bw * 0.4;
  const arcH = bh * 0.62;
  const hy = by + bh - 34 * U;
  ctx.strokeStyle = 'rgba(90, 80, 50, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(bx, hy);
  ctx.lineTo(bx + bw, hy);
  ctx.stroke();
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = 'rgba(179, 84, 46, 0.55)';
  ctx.beginPath();
  ctx.moveTo(bx + arcR * 0.15, hy);
  ctx.quadraticCurveTo(bx + arcR, hy - arcH * 1.9, bx + bw - arcR * 0.15, hy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(90, 80, 50, 0.8)';
  ctx.font = `600 ${Math.round(9.5 * U)}px "Inter Var"`;
  ctx.textAlign = 'left';
  ctx.fillText('E', bx + arcR * 0.15 - 3, hy + 14 * U);
  ctx.textAlign = 'right';
  ctx.fillText('W', bx + bw - arcR * 0.15 + 3, hy + 14 * U);
  ctx.textAlign = 'center';
  ctx.letterSpacing = `${(2.5 * U).toFixed(1)}px`;
  ctx.fillStyle = '#8a7c58';
  ctx.fillText('SOLAR PATH', bx + bw / 2, by + 12 * U);
  ctx.letterSpacing = '0px';
  const af = (hour - 6) / 12;
  const sx = bx + arcR * 0.15 + (bw - arcR * 0.3) * af;
  const sy = hy - Math.sin(af * Math.PI) * arcH * 1.62 - 6 * U;
  ctx.globalAlpha = dayA;
  ctx.fillStyle = '#d9822b';
  ctx.beginPath();
  ctx.arc(sx, sy, 8 * U, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#d9822b';
  ctx.lineWidth = 1.4;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.4;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 11 * U, sy + Math.sin(a) * 11 * U);
    ctx.lineTo(sx + Math.cos(a) * 15 * U, sy + Math.sin(a) * 15 * U);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const altDeg = Math.round((Math.asin(Math.max(0, alt)) * 180) / Math.PI);
  ctx.fillStyle = '#5d5540';
  ctx.font = `500 ${Math.round(11 * U)}px "Inter Var"`;
  ctx.fillText(`ALTITUDE ${altDeg}°`, bx + bw / 2, hy + 30 * U);

  // Dusk/dawn washes over the whole scene.
  if (nightA > 0.01) {
    ctx.fillStyle = `rgba(25, 22, 38, ${0.45 * nightA})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (alt < 1 && d > 0 && d < 1) {
    ctx.fillStyle = `rgba(255, 148, 64, ${0.07 * (1 - alt) * dayA})`;
    ctx.fillRect(0, 0, W, H);
  }
}

async function init() {
  await Promise.all([
    document.fonts.load('700 60px "Lora Var"'),
    document.fonts.load('600 40px "Lora Var"'),
    document.fonts.load('600 16px "Inter Var"'),
    document.fonts.load('500 14px "Inter Var"'),
  ]);
  layout();
  render(performance.now());
  requestAnimationFrame(frame);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
init();
