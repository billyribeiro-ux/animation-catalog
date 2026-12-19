// Controlled demolition. The scene is a pure function of scroll progress, so the gate's
// three stops land on three settled states: armed tower, mid-collapse, cleared site.

// --- Tunables ---------------------------------------------------------------------------------
const FLOORS = 12; // floors the tower stands with at scroll 0
const CHARGE_FLOORS = [1, 4, 7, 10]; // floor boundaries carrying charge markers
const COLLAPSE_START = 0.07; // scroll progress of the first fold
const COLLAPSE_END = 0.93; // scroll progress where the last floor lands
const RUBBLE_PACK = 0.18; // mound height per folded floor, in floor heights
const TOWER_W = 150; // tower width in px at the 1280x720 reference
const TOWER_H = 0.7; // tower height as a share of frame height
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipA = document.querySelector('[data-chip-a]');
const chipB = document.querySelector('[data-chip-b]');
const fill = document.querySelector('[data-fill]');

let W = 1;
let H = 1;
let unit = 1;
function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.min(1.3, Math.max(0.7, Math.min(W / 1280, H / 720)));
}
resize();
window.addEventListener('resize', resize);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
let seed = 9;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const SKYLINE = Array.from({ length: 30 }, (_, i) => ({
  x: i / 30 + rnd() * 0.02,
  w: 0.018 + rnd() * 0.03,
  h: 0.05 + rnd() * 0.1,
}));
const HOUSES = [];
for (let i = 0; i < 9; i++) HOUSES.push({ x: 0.03 + i * 0.052 + rnd() * 0.01, w: 0.04 + rnd() * 0.014, h: 0.06 + rnd() * 0.06 });
for (let i = 0; i < 5; i++) HOUSES.push({ x: 0.745 + i * 0.05 + rnd() * 0.01, w: 0.038 + rnd() * 0.012, h: 0.055 + rnd() * 0.055 });
const CLODS = Array.from({ length: 10 }, () => ({ u: rnd(), v: rnd(), r: 2.5 + rnd() * 3.5 }));
const REBAR = Array.from({ length: 6 }, () => ({ u: rnd(), v: rnd(), a: -0.9 + rnd() * 1.4, len: 12 + rnd() * 14 }));
const CHUNKS = Array.from({ length: 6 }, () => ({ u: rnd(), lift: 0.5 + rnd() * 1.6, s: 5 + rnd() * 6, drift: (rnd() - 0.5) * 90 }));
const DEBRIS = Array.from({ length: 12 }, () => ({ u: rnd(), s: 3 + rnd() * 5 }));

const lit = (a, b) => {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s) > 0.42;
};

function draw(p) {
  const groundY = H * 0.8;
  const horizonY = H * 0.66;
  const cx = W * 0.66;
  const TW = TOWER_W * unit;
  const FH = (H * TOWER_H) / FLOORS;

  const f = clamp((p - COLLAPSE_START) / (COLLAPSE_END - COLLAPSE_START), 0, 1);
  const fdRaw = f * FLOORS;
  const fd = f >= 1 ? FLOORS : Math.floor(fdRaw);
  const frac = f >= 1 ? 0 : fdRaw - fd;
  const moundH = fd * FH * RUBBLE_PACK + frac * FH * 0.22;
  const standing = FLOORS - fd;

  // sky and street
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#f4e9d4');
  sky.addColorStop(1, '#ecd8b6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, groundY);
  ctx.fillStyle = '#3a342b';
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = '#524b3d';
  ctx.fillRect(0, groundY, W, 3);

  // low sun
  ctx.fillStyle = 'rgba(248, 208, 148, 0.5)';
  ctx.beginPath();
  ctx.arc(W * 0.8, H * 0.36, 62 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(250, 228, 186, 0.55)';
  ctx.beginPath();
  ctx.arc(W * 0.8, H * 0.36, 42 * unit, 0, Math.PI * 2);
  ctx.fill();

  // distant skyline on the horizon
  ctx.fillStyle = 'rgba(196, 176, 146, 0.9)';
  for (const b of SKYLINE) ctx.fillRect(b.x * W, horizonY - b.h * H, b.w * W, b.h * H);

  // siren beam crossing the sky (behind the tower)
  const sPos = p * 1.6 - 0.3;
  if (sPos > -0.2 && sPos < 1.2) {
    ctx.save();
    ctx.translate(sPos * W * 1.1 - W * 0.2, H * (0.17 + sPos * 0.08));
    ctx.rotate(0.14);
    const g = ctx.createLinearGradient(-180 * unit, 0, 180 * unit, 0);
    g.addColorStop(0, 'rgba(255, 170, 60, 0)');
    g.addColorStop(0.5, 'rgba(255, 170, 60, 0.3)');
    g.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-180 * unit, -15 * unit, 360 * unit, 30 * unit);
    const g2 = ctx.createLinearGradient(-150 * unit, 0, 150 * unit, 0);
    g2.addColorStop(0, 'rgba(255, 205, 110, 0)');
    g2.addColorStop(0.5, 'rgba(255, 205, 110, 0.85)');
    g2.addColorStop(1, 'rgba(255, 205, 110, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(-150 * unit, -3 * unit, 300 * unit, 6 * unit);
    ctx.fillStyle = 'rgba(229, 72, 77, 0.4)';
    ctx.fillRect(-140 * unit, 9 * unit, 280 * unit, 3 * unit);
    ctx.restore();
  }

  // neighbourhood rows left and right of the site
  for (const hs of HOUSES) {
    const hx = hs.x * W;
    const hw = hs.w * W;
    const hh = hs.h * H;
    ctx.fillStyle = '#514a3f';
    ctx.fillRect(hx, groundY - hh, hw, hh);
    ctx.fillStyle = '#453e33';
    ctx.fillRect(hx, groundY - hh, hw * 0.22, hh);
    const rows = Math.max(2, Math.round(hh / (26 * unit)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 3; c++) {
        if (!lit(hs.x * 100 + c, r)) continue;
        ctx.fillStyle = 'rgba(255, 184, 92, 0.85)';
        ctx.fillRect(hx + hw * (0.14 + c * 0.3), groundY - hh * 0.86 + (r * hh * 0.72) / rows, hw * 0.16, hh * 0.5 / rows);
      }
    }
  }

  // lampposts flanking the site
  for (const lx of [0.575, 0.775]) {
    const px = lx * W;
    ctx.strokeStyle = '#3a342c';
    ctx.lineWidth = 3 * unit;
    ctx.beginPath();
    ctx.moveTo(px, groundY);
    ctx.lineTo(px, groundY - 84 * unit);
    ctx.lineTo(px + 14 * unit, groundY - 84 * unit);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 196, 120, 0.95)';
    ctx.beginPath();
    ctx.arc(px + 16 * unit, groundY - 82 * unit, 4 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 196, 120, 0.16)';
    ctx.beginPath();
    ctx.arc(px + 16 * unit, groundY - 80 * unit, 22 * unit, 0, Math.PI * 2);
    ctx.fill();
  }

  // the standing part of the tower
  if (standing > 0) {
    const baseY = groundY - moundH;
    const bodyH = standing * FH - (frac > 0 ? FH * 0.3 * frac : 0);
    const topY = baseY - bodyH;
    ctx.fillStyle = '#6e675b';
    ctx.fillRect(cx - TW / 2, topY, TW, bodyH);
    ctx.fillStyle = '#5d564a';
    ctx.fillRect(cx - TW / 2, topY, TW * 0.16, bodyH);
    ctx.fillStyle = 'rgba(40, 36, 30, 0.25)';
    for (let i = 1; i < standing; i++) ctx.fillRect(cx - TW / 2, baseY - i * FH, TW, 1.5);
    for (let r = 0; r < standing; r++) {
      for (let c = 0; c < 4; c++) {
        const isLit = lit(c * 7 + (r + fd) * 13, 3);
        ctx.fillStyle = isLit ? 'rgba(255, 180, 84, 0.92)' : 'rgba(43, 39, 33, 0.9)';
        ctx.fillRect(cx - TW / 2 + TW * (0.12 + c * 0.2), baseY - (r + 1) * FH + FH * 0.3, TW * 0.13, FH * 0.4);
      }
    }
    // penthouse, antenna and beacon ride the top of the standing stack
    ctx.fillStyle = '#5d564a';
    ctx.fillRect(cx - TW * 0.18, topY - 24 * unit, TW * 0.36, 24 * unit);
    ctx.strokeStyle = '#4a443a';
    ctx.lineWidth = 2.5 * unit;
    ctx.beginPath();
    ctx.moveTo(cx + TW * 0.26, topY);
    ctx.lineTo(cx + TW * 0.26, topY - 46 * unit);
    ctx.stroke();
    const beacon = 0.45 + 0.55 * Math.abs(Math.sin(p * 90));
    ctx.fillStyle = `rgba(229, 72, 77, ${beacon})`;
    ctx.beginPath();
    ctx.arc(cx + TW * 0.26, topY - 48 * unit, 3.5 * unit, 0, Math.PI * 2);
    ctx.fill();
    // charge markers on floor boundaries still above the rubble
    for (let i = 0; i < CHARGE_FLOORS.length; i++) {
      const fl = CHARGE_FLOORS[i];
      if (fl <= fd) continue;
      const y = baseY - (fl - fd) * FH;
      const blink = 0.55 + 0.45 * Math.sin(p * 60 + i * 2.4);
      for (const side of [-1, 1]) {
        const mx = cx + side * (TW / 2 + 5 * unit);
        ctx.fillStyle = `rgba(213, 64, 68, ${blink})`;
        ctx.beginPath();
        ctx.arc(mx, y, 4 * unit, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(213, 64, 68, 0.55)';
        ctx.lineWidth = 1.5 * unit;
        ctx.beginPath();
        ctx.arc(mx, y, 8.5 * unit, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(213, 64, 68, 0.22)';
        ctx.beginPath();
        ctx.arc(mx, y, 14 * unit, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // chunks caught mid-fall between the standing stack and the mound
  if (f > 0.02 && f < 0.985) {
    ctx.fillStyle = '#7a7263';
    for (const ch of CHUNKS) {
      const y = groundY - moundH + 4 - FH * ch.lift * (1 - frac);
      const x = cx + (ch.u - 0.5) * TW * 1.4 + ch.drift * unit * frac;
      ctx.fillRect(x, y, ch.s * unit, ch.s * unit);
    }
  }

  // rubble mound
  if (fd > 0) {
    const mw = TW * (1.45 + fd * 0.05);
    ctx.fillStyle = '#6a6156';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 2, mw / 2, Math.max(6, moundH), 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#585044';
    ctx.beginPath();
    ctx.ellipse(cx - mw * 0.16, groundY + 2, mw * 0.3, Math.max(4, moundH * 0.72), 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + mw * 0.2, groundY + 2, mw * 0.26, Math.max(4, moundH * 0.6), 0, Math.PI, Math.PI * 2);
    ctx.fill();
    for (const cl of CLODS) {
      ctx.fillStyle = '#463f33';
      ctx.beginPath();
      ctx.arc(cx + (cl.u - 0.5) * mw * 0.85, groundY - cl.v * moundH * 0.9, cl.r * unit, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#332d25';
    ctx.lineWidth = 2;
    for (const rb of REBAR) {
      const rx = cx + (rb.u - 0.5) * mw * 0.8;
      const ry = groundY - rb.v * moundH;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(rb.a) * rb.len * unit, ry - Math.abs(Math.sin(rb.a)) * rb.len * unit - 6);
      ctx.stroke();
    }
  }

  // scattered debris out on the street late in the collapse
  if (fd > 6) {
    const mw = TW * (1.45 + fd * 0.05);
    ctx.fillStyle = '#655d50';
    for (const d of DEBRIS) {
      const x = cx + (d.u - 0.5) * W * 0.34;
      if (Math.abs(x - cx) < mw * 0.5) continue;
      ctx.fillRect(x, groundY + 8 + d.u * 20, d.s * unit, d.s * 0.7 * unit);
    }
  }

  // dust rolling out over the neighbourhood
  if (f > 0.02) {
    const aAll = f < 0.88 ? 1 : lerp(1, 0.62, (f - 0.88) / 0.12);
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const r = (20 + f * (70 + i * 16)) * unit;
        const x = cx + dir * (TW * 0.5 + f * (90 + i * 34) * unit);
        const y = groundY - moundH * 0.55 - f * (26 + i * 10) * unit;
        ctx.fillStyle = `rgba(178, 158, 130, ${0.42 * aAll})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(148, 127, 99, ${0.8 * aAll})`;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = `rgba(178, 158, 130, ${0.3 * aAll})`;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 2, (TW * 0.9 + f * 340 * unit) / 2, 16 * unit, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // readouts follow the drawing
  const chipAText = f <= 0 ? '8 / 8 ARMED' : '8 / 8 FIRED';
  const chipBText = fd >= FLOORS ? '12 / 12 · SITE CLEAR' : `${String(fd).padStart(2, '0')} / 12`;
  if (chipA.textContent !== chipAText) chipA.textContent = chipAText;
  if (chipB.textContent !== chipBText) chipB.textContent = chipBText;
  if (fill) fill.style.transform = `scaleX(${p})`;
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
}
function frame() {
  draw(progress());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
