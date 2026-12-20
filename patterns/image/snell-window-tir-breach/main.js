/**
 * Snell's window, from deep water to breach.
 *
 * The sky above the surface is baked once into a "packed" disc: elevation is compressed
 * towards the rim, so the whole sky dome, sun and horizon ride inside a bright circle.
 * Outside that circle the water is in total internal reflection: shafts, marine snow and
 * a wobbling caustic rim. Scroll drives depth: the window swells from a small disc to past
 * the frame edges, then the surface breaks open along a waving meniscus with droplets and
 * spray. Every frame is drawn from scroll progress and a wall-clock ambient loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560;     // scroll track height in vh
const WINDOW_MIN = 0.21;  // window radius as a fraction of half-height when deep
const WINDOW_MID = 0.44;  // window radius at mid scroll
const WINDOW_MAX = 1.35;  // window radius just before the breach
const BREACH_START = 0.8; // scroll progress where the surface opens
const SNOW_COUNT = 130;
const BUBBLE_COUNT = 26;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthEl = document.querySelector('[data-depth]');
const windowEl = document.querySelector('[data-window]');
const mirrorEl = document.querySelector('[data-mirror]');
const stateEl = document.querySelector('[data-state]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

// --- Deterministic props ----------------------------------------------------------------------
let seed = 20260212;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const SNOW = [];
for (let i = 0; i < SNOW_COUNT; i++) {
  SNOW.push({ x: rnd(), y: rnd(), sp: 10 + rnd() * 26, s: 0.8 + rnd() * 1.6 });
}
const BUBBLES = [];
for (let i = 0; i < BUBBLE_COUNT; i++) {
  BUBBLES.push({ x: rnd(), y: rnd(), sp: 30 + rnd() * 46, r: 1.6 + rnd() * 3.2, wob: rnd() * Math.PI * 2 });
}
const DROPS = [];
for (let i = 0; i < 34; i++) {
  DROPS.push({ x: rnd(), dy: 10 + rnd() * 52, r: 1.2 + rnd() * 2.8, a: 0.3 + rnd() * 0.35 });
}

// --- Sky dome and its packed projection -------------------------------------------------------
const dome = document.createElement('canvas');
dome.width = 1024;
dome.height = 320;
const packed = document.createElement('canvas');
packed.width = 512;
packed.height = 512;
const noiseImg = new Image();
noiseImg.src = '/assets/noise.png';
let hasNoise = false;
noiseImg.onload = () => {
  hasNoise = true;
  buildDome();
  buildPacked();
};

function buildDome() {
  const d = dome.getContext('2d');
  const g = d.createLinearGradient(0, 0, 0, dome.height);
  g.addColorStop(0, '#f7ecd2');
  g.addColorStop(0.35, '#ecc887');
  g.addColorStop(0.7, '#cf9668');
  g.addColorStop(1, '#8e5540');
  d.fillStyle = g;
  d.fillRect(0, 0, dome.width, dome.height);
  if (hasNoise) {
    d.globalAlpha = 0.15;
    for (let i = 0; i < 7; i++) {
      const y = 16 + i * 40 + (i % 2) * 9;
      const hh = 15 + (i % 3) * 8;
      d.drawImage(noiseImg, 0, ((i * 61) % 400), 512, 40, -20, y, dome.width + 40, hh);
    }
    d.globalAlpha = 1;
  }
  // soft cloud puffs: distinct bright patches so the packed disc reads as sky, not rings
  const spots = [
    [180, 90, 120, 40, -0.2, 0.5], [420, 150, 150, 34, 0.15, 0.42], [700, 60, 110, 30, -0.1, 0.45],
    [880, 170, 140, 42, 0.3, 0.4], [300, 230, 130, 30, 0.2, 0.35], [560, 210, 100, 26, -0.3, 0.38],
    [950, 90, 90, 26, 0.1, 0.45], [80, 200, 110, 34, 0.25, 0.4],
  ];
  for (const [x, y, rw, rh, rot, a] of spots) {
    d.save();
    d.translate(x, y);
    d.rotate(rot);
    const pg = d.createRadialGradient(0, 0, 2, 0, 0, rw);
    pg.addColorStop(0, `rgba(252, 240, 214, ${a})`);
    pg.addColorStop(0.6, `rgba(250, 228, 190, ${a * 0.55})`);
    pg.addColorStop(1, 'rgba(250, 228, 190, 0)');
    d.fillStyle = pg;
    d.beginPath();
    d.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    d.fill();
    d.restore();
  }
  // a distant ridge along the horizon, so the compressed rim has structure
  d.fillStyle = 'rgba(92, 45, 35, 0.92)';
  d.beginPath();
  d.moveTo(0, dome.height);
  for (let x = 0; x <= dome.width; x += 16) {
    const y = dome.height - 18 - 13 * Math.sin(x * 0.011) - 8 * Math.sin(x * 0.031 + 1.7) - 5 * Math.sin(x * 0.007 + 4);
    d.lineTo(x, y);
  }
  d.lineTo(dome.width, dome.height);
  d.closePath();
  d.fill();
  // sun
  const sx = 646;
  const sy = 96;
  const sg = d.createRadialGradient(sx, sy, 4, sx, sy, 110);
  sg.addColorStop(0, 'rgba(255, 250, 235, 1)');
  sg.addColorStop(0.12, 'rgba(255, 226, 170, 0.95)');
  sg.addColorStop(0.35, 'rgba(244, 180, 110, 0.4)');
  sg.addColorStop(1, 'rgba(244, 180, 110, 0)');
  d.fillStyle = sg;
  d.fillRect(sx - 110, sy - 110, 220, 220);
  d.fillStyle = '#fff8ea';
  d.beginPath();
  d.arc(sx, sy, 13, 0, Math.PI * 2);
  d.fill();
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

function buildPacked() {
  const d = dome.getContext('2d');
  const p = packed.getContext('2d');
  const src = d.getImageData(0, 0, dome.width, dome.height).data;
  const out = p.createImageData(packed.width, packed.height);
  const sw = dome.width;
  const sh = dome.height;
  for (let y = 0; y < packed.height; y++) {
    for (let x = 0; x < packed.width; x++) {
      const i = (y * packed.width + x) * 4;
      const dx = (x - packed.width / 2 + 0.5) / (packed.width / 2);
      const dy = (y - packed.height / 2 + 0.5) / (packed.height / 2);
      const r = Math.hypot(dx, dy);
      if (r > 1) {
        out.data[i + 3] = 0;
        continue;
      }
      const az = Math.atan2(dy, dx);
      const el = 90 * (1 - Math.sqrt(r)); // zenith at the centre, horizon compressed at the rim
      const u = ((az + Math.PI) / (Math.PI * 2)) * (sw - 1);
      const v = (1 - el / 90) * (sh - 1);
      const x0 = Math.min(sw - 2, Math.max(0, Math.floor(u)));
      const y0 = Math.min(sh - 2, Math.max(0, Math.floor(v)));
      const fx = u - x0;
      const fy = v - y0;
      const a00 = (y0 * sw + x0) * 4;
      const a10 = a00 + 4;
      const a01 = a00 + sw * 4;
      const a11 = a01 + 4;
      for (let c = 0; c < 3; c++) {
        const top = src[a00 + c] * (1 - fx) + src[a10 + c] * fx;
        const bot = src[a01 + c] * (1 - fx) + src[a11 + c] * fx;
        let val = top * (1 - fy) + bot * fy;
        val += smooth(0.84, 1, r) * 60; // warm glow where the rim packs the horizon
        out.data[i + c] = Math.min(255, val);
      }
      out.data[i + 3] = 255;
    }
  }
  p.putImageData(out, 0, 0);
}
buildDome();
buildPacked();

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function draw(now) {
  const t = now / 1000;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const prog = Math.min(1, Math.max(0, window.scrollY / maxScroll));

  const halfH = H / 2;
  const cx = W * 0.5;
  const cyT = H * 0.36;
  const g1 = smooth(0, 1, Math.min(1, prog / 0.5));
  const g2 = smooth(0, 1, Math.min(1, Math.max(0, (prog - 0.5) / (BREACH_START - 0.5))));
  const winR = halfH * (WINDOW_MIN + (WINDOW_MID - WINDOW_MIN) * g1 + (WINDOW_MAX - WINDOW_MID) * g2);
  const breach = smooth(BREACH_START, 1, prog);
  const murk = 1 - Math.min(1, prog / 0.55);

  // water body
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, `rgb(${Math.round(mix(7, 14, 1 - murk))}, ${Math.round(mix(30, 66, 1 - murk))}, ${Math.round(mix(38, 82, 1 - murk))})`);
  bg.addColorStop(1, `rgb(${Math.round(mix(2, 6, 1 - murk))}, ${Math.round(mix(12, 43, 1 - murk))}, ${Math.round(mix(17, 54, 1 - murk))})`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // bright halo where the interface meets the mirror
  const halo = ctx.createRadialGradient(cx, cyT, winR * 0.9, cx, cyT, winR * 1.3);
  halo.addColorStop(0, 'rgba(255, 226, 170, 0.14)');
  halo.addColorStop(1, 'rgba(255, 226, 170, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(cx - winR * 1.4, cyT - winR * 1.4, winR * 2.8, winR * 2.8);

  // light shafts, only outside the window
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.arc(cx, cyT, winR + 2, 0, Math.PI * 2, true);
  ctx.clip();
  for (let i = 0; i < 7; i++) {
    const a0 = i * ((Math.PI * 2) / 7) + prog * 0.7 + Math.sin(t * 0.21 + i * 2.1) * 0.05;
    const spread = 0.09 + 0.04 * Math.sin(i * 3.3 + t * 0.3);
    const reach = halfH * 2.6;
    const gx = cx + Math.cos(a0) * winR;
    const gy = cyT + Math.sin(a0) * winR;
    const grad = ctx.createLinearGradient(gx, gy, cx + Math.cos(a0) * reach, cyT + Math.sin(a0) * reach);
    grad.addColorStop(0, 'rgba(190, 235, 228, 0.13)');
    grad.addColorStop(0.55, 'rgba(190, 235, 228, 0.05)');
    grad.addColorStop(1, 'rgba(190, 235, 228, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a0) * winR, cyT + Math.sin(a0) * winR);
    ctx.arc(cx, cyT, reach, a0 - spread, a0 + spread);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // marine snow, rim-lit
  for (let i = 0; i < SNOW.length; i++) {
    const flake = SNOW[i];
    const x = flake.x * W;
    const y = ((flake.y * H + t * flake.sp) % (H + 40)) - 20;
    const rimD = Math.abs(Math.hypot(x - cx, y - cyT) - winR);
    const lit = Math.max(0, 1 - rimD / (halfH * 0.9));
    ctx.fillStyle = `rgba(214, 238, 234, ${0.05 + lit * 0.3})`;
    const s = flake.s * (0.8 + lit);
    ctx.fillRect(x, y, s, s);
  }

  // bubbles on the way up
  if (prog > 0.5) {
    const ba = smooth(0.5, 0.75, prog);
    for (let i = 0; i < BUBBLES.length; i++) {
      const b = BUBBLES[i];
      const x = b.x * W + Math.sin(t * 1.3 + b.wob) * 7;
      const y = H - ((b.y * H + t * b.sp) % (H + 60));
      ctx.strokeStyle = `rgba(226, 244, 240, ${ba * 0.5})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // depth dims everything except the window itself
  ctx.fillStyle = `rgba(2, 16, 22, ${murk * 0.3})`;
  ctx.fillRect(0, 0, W, H);

  // the window: packed sky
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cyT, winR, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#0b3946';
  ctx.fillRect(cx - winR, cyT - winR, winR * 2, winR * 2);
  ctx.drawImage(packed, cx - winR, cyT - winR, winR * 2, winR * 2);
  const rg = ctx.createRadialGradient(cx, cyT, winR * 0.7, cx, cyT, winR);
  rg.addColorStop(0, 'rgba(255, 235, 190, 0)');
  rg.addColorStop(0.72, 'rgba(255, 228, 175, 0.1)');
  rg.addColorStop(1, 'rgba(255, 232, 185, 0.4)');
  ctx.fillStyle = rg;
  ctx.fillRect(cx - winR, cyT - winR, winR * 2, winR * 2);
  ctx.restore();

  // caustic rim, wobbling
  ctx.beginPath();
  const seg = 72;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const rr = winR + Math.sin(a * 9 + t * 1.5) * (1.5 + 4 * prog) + Math.sin(a * 5 - t * 0.9) * 2;
    const px = cx + Math.cos(a) * rr;
    const py = cyT + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 214, 150, 0.25)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 242, 208, 0.8)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // breach: the surface opens along a waving meniscus
  if (breach > 0) {
    const ymBase = H * mix(0.16, 0.62, breach);
    const menY = (x) =>
      ymBase + (Math.sin(x * 0.011 + t * 1.2) * 8 + Math.sin(x * 0.023 - t * 0.8) * 5) * breach;
    const skyH = (W * dome.height) / dome.width;

    // sky above the meniscus
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -4);
    for (let x = 0; x <= W + 24; x += 24) ctx.lineTo(x, menY(x));
    ctx.lineTo(W + 24, -4);
    ctx.closePath();
    ctx.clip();
    const domeTop = ymBase - 12 - skyH;
    ctx.drawImage(dome, 0, domeTop, W, skyH);
    // extra flare as the lens surfaces
    const fsx = 0.63 * W;
    const fsy = domeTop + 0.3 * skyH;
    const flare = ctx.createRadialGradient(fsx, fsy, 6, fsx, fsy, W * 0.5);
    flare.addColorStop(0, `rgba(255, 246, 220, ${0.5 * breach})`);
    flare.addColorStop(0.3, `rgba(255, 214, 150, ${0.22 * breach})`);
    flare.addColorStop(1, 'rgba(255, 214, 150, 0)');
    ctx.fillStyle = flare;
    ctx.fillRect(0, 0, W, ymBase + 60);
    ctx.fillStyle = `rgba(255, 250, 235, ${0.5 * breach})`;
    ctx.fillRect(fsx - W * 0.45, fsy - 1.2, W * 0.9, 2.4);
    // droplets riding the lens
    for (let i = 0; i < DROPS.length; i++) {
      const dr = DROPS[i];
      const x = dr.x * W;
      const y = menY(x) - dr.dy * breach;
      ctx.fillStyle = `rgba(240, 248, 246, ${dr.a * breach})`;
      ctx.beginPath();
      ctx.arc(x, y, dr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${dr.a * breach * 0.9})`;
      ctx.beginPath();
      ctx.arc(x - dr.r * 0.3, y - dr.r * 0.3, dr.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // wet water sheet below the meniscus
    const wet = ctx.createLinearGradient(0, ymBase, 0, H);
    wet.addColorStop(0, `rgba(3, 16, 20, ${0.15 * breach})`);
    wet.addColorStop(1, `rgba(2, 10, 14, ${0.66 * breach})`);
    ctx.fillStyle = wet;
    ctx.fillRect(0, ymBase - 20, W, H - ymBase + 20);

    // meniscus line and spray
    ctx.save();
    ctx.beginPath();
    for (let x = 0; x <= W + 24; x += 24) {
      const y = menY(x);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(236, 250, 248, ${0.28 * breach})`;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = `rgba(244, 252, 250, ${0.85 * breach})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // readouts, derived from the same progress as the drawing
  const depth = 42 * Math.pow(1 - prog, 1.2);
  const depthWord = `${depth.toFixed(1)} M`;
  if (depthEl.textContent !== depthWord) depthEl.textContent = depthWord;
  const share = Math.min(100, Math.round(((2 * winR) / H) * 100));
  const windowWord = breach > 0.4 ? 'OPEN' : `${share}% of frame`;
  if (windowEl.textContent !== windowWord) windowEl.textContent = windowWord;
  const mirrorWord = breach > 0.4 ? 'GONE' : winR < halfH * 0.32 ? 'BOLD' : 'THIN';
  if (mirrorEl.textContent !== mirrorWord) mirrorEl.textContent = mirrorWord;
  const stateWord = prog < 0.4 ? 'SUBMERGED' : breach > 0.05 ? 'BREACHING' : 'ASCENDING';
  if (stateEl.textContent !== stateWord) stateEl.textContent = stateWord;
}

function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
