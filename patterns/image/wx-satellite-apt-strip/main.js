/**
 * Weather-satellite APT strip. Scroll scrubs a recorded satellite pass: the visible and
 * thermal channels build line by line, with doppler tear and static over the leading
 * lines that decay as the signal locks, while telemetry wedges and ticks flicker down
 * the sidebars. Both channels are painted from the same seeded ground so A and B read
 * as one coastline.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START_SHARE = 0.28;   // share of the strip already received at scroll 0
const TEAR_LINES = 170;     // how many leading lines the doppler tear bends
const BAND = 4;             // source lines drawn per draw call
const SW = 440;             // channel source width
const SH = 560;             // channel source height = lines in one pass
const SEED = 99;            // ground shape seed, shared by both channels
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elLines = document.querySelector('[data-lines]');
const elDop = document.querySelector('[data-dop]');
const elElev = document.querySelector('[data-elev]');
const elFill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function makeRand(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function landPath(rand, cx, cy, base) {
  const p = new Path2D();
  const N = 84;
  const harm = [];
  for (let k = 0; k < 4; k++) {
    harm.push({ f: (k + 1) * (1.6 + rand() * 2.2), p: rand() * Math.PI * 2, a: (0.55 / (k + 1)) * (0.7 + rand() * 0.6) });
  }
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * Math.PI * 2;
    let m = 0;
    for (const w of harm) m += w.a * Math.sin(w.f * th + w.p);
    const rad = base * (0.62 + 0.3 * m);
    const x = cx + Math.cos(th) * rad * 1.1;
    const y = cy + Math.sin(th) * rad * 0.85;
    if (i === 0) p.moveTo(x, y);
    else p.lineTo(x, y);
  }
  p.closePath();
  return p;
}

function paintChannel(visible) {
  const c = document.createElement('canvas');
  c.width = SW;
  c.height = SH;
  const g = c.getContext('2d');
  const rand = makeRand(SEED);
  const land = landPath(rand, SW * 0.4, SH * 0.47, SW * 0.33);
  const isle1 = landPath(rand, SW * 0.16, SH * 0.14, SW * 0.11);
  const isle2 = landPath(rand, SW * 0.82, SH * 0.8, SW * 0.1);
  const sea = g.createLinearGradient(0, 0, 0, SH);
  if (visible) {
    sea.addColorStop(0, '#0d3a45');
    sea.addColorStop(1, '#092b36');
  } else {
    sea.addColorStop(0, '#081820');
    sea.addColorStop(1, '#050f15');
  }
  g.fillStyle = sea;
  g.fillRect(0, 0, SW, SH);
  g.fillStyle = visible ? '#7fb56f' : '#16323a';
  g.fill(land);
  g.fillStyle = visible ? '#8cbd77' : '#1a3a42';
  g.fill(isle1);
  g.fillStyle = visible ? '#6ea862' : '#132c33';
  g.fill(isle2);
  g.save();
  g.clip(land);
  for (let i = 0; i < 110; i++) {
    const x = rand() * SW;
    const y = rand() * SH;
    const r = 5 + rand() * 18;
    g.fillStyle = visible
      ? (i % 2 ? 'rgba(140, 195, 120, 0.35)' : 'rgba(96, 152, 88, 0.3)')
      : (i % 2 ? 'rgba(46, 92, 102, 0.4)' : 'rgba(20, 44, 52, 0.4)');
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.save();
  g.strokeStyle = visible ? 'rgba(226, 245, 200, 0.6)' : 'rgba(150, 190, 200, 0.22)';
  g.lineWidth = 2;
  if (visible) {
    g.shadowColor = 'rgba(220, 245, 190, 0.9)';
    g.shadowBlur = 7;
  }
  g.stroke(land);
  g.stroke(isle1);
  g.stroke(isle2);
  g.restore();
  for (let i = 0; i < 30; i++) {
    const x = rand() * SW;
    const y = rand() * SH;
    const r = 10 + rand() * 20;
    g.save();
    g.translate(x, y);
    g.rotate(-0.35 + rand() * 0.7);
    g.scale(2.6, 0.62);
    if (visible) g.fillStyle = i % 4 === 0 ? 'rgba(40, 62, 74, 0.28)' : `rgba(240, 248, 244, ${(0.1 + rand() * 0.3).toFixed(3)})`;
    else g.fillStyle = `rgba(235, 248, 244, ${(0.3 + rand() * 0.55).toFixed(3)})`;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const hx = SW * 0.76;
  const hy = SH * 0.2;
  for (let i = 0; i < 46; i++) {
    const tt = i * 0.21;
    const th = tt * 0.55 + 0.6;
    const rad = 3 + tt * 2.4;
    const x = hx + Math.cos(th) * rad * 1.5;
    const y = hy + Math.sin(th) * rad;
    g.fillStyle = visible
      ? `rgba(245, 250, 248, ${(0.28 + 0.2 * Math.sin(i)).toFixed(3)})`
      : `rgba(240, 250, 246, ${(0.4 + 0.25 * Math.sin(i)).toFixed(3)})`;
    g.beginPath();
    g.arc(x, y, 2 + tt * 1.8, 0, Math.PI * 2);
    g.fill();
  }
  for (let y = 0; y < SH; y += 3) {
    g.fillStyle = visible ? 'rgba(0, 0, 20, 0.05)' : 'rgba(0, 0, 0, 0.08)';
    g.fillRect(0, y, SW, 1);
  }
  return c;
}
const srcA = paintChannel(true);
const srcB = paintChannel(false);

const tearOff = new Float32Array(SH);
{
  const r = makeRand(7);
  for (let y = 0; y < SH; y++) tearOff[y] = (r() - 0.5) * 2;
}

const noiseTile = document.createElement('canvas');
noiseTile.width = 128;
noiseTile.height = 128;
{
  const g = noiseTile.getContext('2d');
  const im = g.createImageData(128, 128);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = Math.floor(200 * Math.random());
    im.data[i] = v;
    im.data[i + 1] = v + 6;
    im.data[i + 2] = v + 10;
    im.data[i + 3] = 34;
  }
  g.putImageData(im, 0, 0);
}

let W = 1;
let H = 1;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function stripLines(x0, cw, stripY, stripH, scale, linesQ, lines, dxScale, src, lock, now) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, stripY, cw, stripH);
  ctx.clip();
  const jit = () => Math.floor(Math.random() * 100);
  for (let y = 0; y < linesQ; y += BAND) {
    let tear = Math.max(0, 1 - y / TEAR_LINES);
    tear *= tear * lock;
    const dx = tear * (tearOff[y] * 24 + Math.sin(y * 0.15 + now * 1.9) * 10);
    const dh = BAND * scale + 0.5;
    ctx.drawImage(src, 0, y, SW, BAND, x0 + dx, stripY + y * scale, cw, dh);
    if (tear * 0.45 > 0.03) {
      ctx.globalAlpha = tear * 0.45;
      ctx.drawImage(noiseTile, jit(), jit(), 110, 70, x0 + dx, stripY + y * scale, cw, dh);
      ctx.globalAlpha = 1;
    }
  }
  const yb = stripY + lines * scale;
  const bh = stripH - lines * scale;
  if (bh > 1) {
    ctx.fillStyle = '#08121a';
    ctx.fillRect(x0, yb, cw, bh);
    ctx.globalAlpha = 0.32;
    ctx.drawImage(noiseTile, jit(), jit(), 128, 128, x0, yb, cw, bh);
    ctx.globalAlpha = 0.22;
    ctx.drawImage(noiseTile, jit(), jit(), 128, 128, x0 - 20, yb + 14, cw, bh);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function draw(p, now) {
  const lock = Math.max(0, 1 - p * 1.15);
  ctx.fillStyle = '#04070a';
  ctx.fillRect(0, 0, W, H);
  const unit = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  // Strip band starts below the copy panel's kicker line so the panel's top edge
  // never strikes the NOAA label; the channel labels live in the freed header band.
  const stripY = Math.round(H * 0.1);
  const stripH = Math.round(H * 0.8);
  const sideW = Math.round(24 * unit);
  const gap = Math.round(10 * unit);
  const stripX = Math.round(W * 0.03);
  const stripW = W - stripX * 2;
  const cw = (stripW - 3 * sideW - 4 * gap) / 2;
  const xA = stripX + sideW + gap;
  const xM = xA + cw + gap;
  const xB = xM + sideW + gap;
  const scale = stripH / SH;
  const lines = Math.min(SH, SH * (START_SHARE + (1 - START_SHARE) * p));
  const linesQ = Math.max(BAND, Math.floor(lines / BAND) * BAND);

  stripLines(xA, cw, stripY, stripH, scale, linesQ, lines, 1, srcA, lock, now);
  stripLines(xB, cw, stripY, stripH, scale, linesQ, lines, 0.75, srcB, lock, now);

  // The line currently being received.
  if (lines < SH - 0.5) {
    const yf = stripY + lines * scale;
    ctx.fillStyle = 'rgba(165, 242, 176, 0.2)';
    ctx.fillRect(stripX, yf - 9, stripW, 9);
    ctx.fillStyle = 'rgba(200, 255, 210, 0.9)';
    ctx.fillRect(stripX, yf, stripW, 2);
  }

  // Telemetry sidebars: an 8-zone wedge and flickering line ticks.
  const tel = (x) => {
    ctx.fillStyle = '#050b0e';
    ctx.fillRect(x, stripY, sideW, stripH);
    ctx.strokeStyle = 'rgba(120, 200, 140, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, stripY + 0.5, sideW - 1, stripH - 1);
    const stepH = stripH / 9;
    const val = Math.floor(((Math.sin(now * 0.9 + x * 0.31) + 1) / 2) * 7.999);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i === val ? 'rgba(116, 227, 135, 0.85)' : 'rgba(116, 227, 135, 0.16)';
      ctx.fillRect(x + 4, stripY + i * stepH + 3, sideW - 8, stepH - 6);
    }
    for (let ly = 0; ly < lines; ly += 6) {
      const a = 0.35 + 0.65 * Math.random();
      const tall = ly % 64 === 0;
      ctx.fillStyle = `rgba(90, 200, 110, ${(a * (tall ? 0.9 : 0.45)).toFixed(3)})`;
      ctx.fillRect(x + (tall ? 2 : 6), stripY + ly * scale, sideW - (tall ? 4 : 12), Math.max(1, (tall ? 3 : 1.5) * scale));
    }
  };
  tel(stripX);
  tel(xM);
  tel(xB + cw + gap);

  ctx.font = `600 ${Math.round(10 * unit)}px ${MONO}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#7fae8d';
  ctx.textAlign = 'right';
  ctx.fillText('A · VISIBLE 0.65µM', xA + cw - 6, stripY - 12);
  ctx.fillText('B · THERMAL 10.8µM', xB + cw - 6, stripY - 12);
  ctx.textAlign = 'left';

  elLines.textContent = `LINES ${String(Math.round(lines)).padStart(4, '0')} / 0560`;
  elDop.textContent = `DOPPLER −${(0.3 + (1 - p) * 2.9).toFixed(2)} KHZ`;
  elElev.textContent = `ELEV ${String(Math.round(6 + p * 44)).padStart(2, '0')}°`;
  elFill.style.transform = `scaleX(${p.toFixed(4)})`;
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

layout();
new ResizeObserver(layout).observe(stage);

function frame(nowMs) {
  draw(progress(), nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
