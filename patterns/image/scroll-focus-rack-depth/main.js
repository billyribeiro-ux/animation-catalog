/**
 * Scroll rack focus. The landscape is cut into five depth slices from its depth map
 * (dark = far); a focus plane racks from the foreground to the background as the page
 * scrolls, blurring each slice from a pre-blurred pyramid, while soft bokeh circles bloom
 * in the far field whenever it falls out of focus.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLOR_URL = '/assets/depth-color.jpg';
const DEPTH_URL = '/assets/depth-map.jpg';
const SLICES = 5; // depth planes
const MAX_BLUR = 40; // px of blur for the most defocused plane, full-res scale
const BLUR_LEVELS = [6, 14, 24, 40]; // pre-blurred pyramid, full-res equivalents
const FEATHER = 0.09; // depth width of the crossfade between neighbouring slices
const BOKEH_GAIN = 0.5;
const BOKEH_COUNT = 22;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const distEl = document.querySelector('[data-dist]');
const planeEl = document.querySelector('[data-plane]');
const bokehEl = document.querySelector('[data-bokeh]');
const markerEl = document.querySelector('[data-marker]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let sharp = [];
let blurPy = [];
let dCenters = [];
let spots = [];
let lastProgress = 0;
let ready = false;

const smooth01 = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
const sstep = (e0, e1, x) => smooth01((x - e0) / (e1 - e0));
const coverArgs = (img, w, h) => {
  const s = Math.max(w / img.width, h / img.height);
  return [(w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s];
};

function load(url) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = url;
  });
}

function build(colorImg, depthImg) {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const full = document.createElement('canvas');
  full.width = canvas.width;
  full.height = canvas.height;
  const fc = full.getContext('2d');
  fc.drawImage(colorImg, ...coverArgs(colorImg, full.width, full.height));

  const hw = Math.max(4, Math.round(full.width / 2));
  const hh = Math.max(4, Math.round(full.height / 2));
  const dOff = document.createElement('canvas');
  dOff.width = hw;
  dOff.height = hh;
  const dc = dOff.getContext('2d');
  dc.drawImage(depthImg, ...coverArgs(depthImg, hw, hh));
  const dd = dc.getImageData(0, 0, hw, hh).data;
  const dv = new Float32Array(hw * hh);
  for (let p = 0, i = 0; p < dv.length; p++, i += 4) {
    dv[p] = (0.2126 * dd[i] + 0.7152 * dd[i + 1] + 0.0722 * dd[i + 2]) / 255;
  }

  dCenters = [];
  const masks = [];
  for (let i = 0; i < SLICES; i++) {
    dCenters.push((i + 0.35) / SLICES);
    const lo = i === 0 ? -FEATHER : i / SLICES - FEATHER / 2;
    const hi = i === SLICES - 1 ? 1 + FEATHER : (i + 1) / SLICES + FEATHER / 2;
    const m = document.createElement('canvas');
    m.width = hw;
    m.height = hh;
    const mc = m.getContext('2d');
    const mi = mc.createImageData(hw, hh);
    const a = mi.data;
    for (let p = 0, j = 0; p < dv.length; p++, j += 4) {
      a[j] = 255;
      a[j + 1] = 255;
      a[j + 2] = 255;
      a[j + 3] = Math.round(255 * sstep(lo, lo + FEATHER, dv[p]) * (1 - sstep(hi - FEATHER, hi, dv[p])));
    }
    mc.putImageData(mi, 0, 0);
    masks.push(m);
  }

  sharp = [];
  for (let i = 0; i < SLICES; i++) {
    const c = document.createElement('canvas');
    c.width = full.width;
    c.height = full.height;
    const cc = c.getContext('2d');
    cc.drawImage(full, 0, 0);
    cc.globalCompositeOperation = 'destination-in';
    cc.drawImage(masks[i], 0, 0, c.width, c.height);
    sharp.push(c);
  }

  blurPy = BLUR_LEVELS.map(() => []);
  for (let li = 0; li < BLUR_LEVELS.length; li++) {
    const b = document.createElement('canvas');
    b.width = hw;
    b.height = hh;
    const bc = b.getContext('2d');
    bc.filter = `blur(${BLUR_LEVELS[li] / 2}px)`;
    bc.drawImage(full, 0, 0, hw, hh);
    bc.filter = 'none';
    for (let i = 0; i < SLICES; i++) {
      const c = document.createElement('canvas');
      c.width = hw;
      c.height = hh;
      const cc = c.getContext('2d');
      cc.drawImage(b, 0, 0);
      cc.globalCompositeOperation = 'destination-in';
      cc.drawImage(masks[i], 0, 0);
      blurPy[li].push(c);
    }
  }

  buildBokeh(colorImg, depthImg);
  ready = true;
  draw(lastProgress);
}

function buildBokeh(colorImg, depthImg) {
  const bw = 192;
  const bh = Math.max(8, Math.round((192 * H) / W));
  const sc = document.createElement('canvas');
  sc.width = bw;
  sc.height = bh;
  const scc = sc.getContext('2d');
  scc.drawImage(colorImg, ...coverArgs(colorImg, bw, bh));
  const sd = scc.getImageData(0, 0, bw, bh).data;
  const tc = document.createElement('canvas');
  tc.width = bw;
  tc.height = bh;
  const tcc = tc.getContext('2d');
  tcc.drawImage(depthImg, ...coverArgs(depthImg, bw, bh));
  const td = tcc.getImageData(0, 0, bw, bh).data;
  const cand = [];
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const p = (y * bw + x) * 4;
      const lum = (0.2126 * sd[p] + 0.7152 * sd[p + 1] + 0.0722 * sd[p + 2]) / 255;
      const d = (0.2126 * td[p] + 0.7152 * td[p + 1] + 0.0722 * td[p + 2]) / 255;
      if (d < 0.28 && lum > 0.55) {
        cand.push({ lum, x: (x + 0.5) / bw, y: (y + 0.5) / bh, col: [sd[p], sd[p + 1], sd[p + 2]] });
      }
    }
  }
  cand.sort((m, n) => n.lum - m.lum);
  const picked = [];
  for (const c of cand) {
    if (picked.length >= BOKEH_COUNT) break;
    if (picked.every((q) => Math.hypot((q.x - c.x) * (W / H), q.y - c.y) > 0.09)) picked.push(c);
  }
  while (picked.length < 6) {
    const k = picked.length;
    picked.push({ lum: 0.72, x: 0.1 + ((k * 0.17) % 0.8), y: 0.12 + ((k * 0.29) % 0.42), col: [255, 236, 200] });
  }
  spots = picked.map((c) => {
    const sprite = document.createElement('canvas');
    sprite.width = 96;
    sprite.height = 96;
    const sp = sprite.getContext('2d');
    const r = sp.createRadialGradient(48, 48, 0, 48, 48, 48);
    const mix = (v) => Math.round(v + (255 - v) * 0.4);
    r.addColorStop(0, `rgba(${mix(c.col[0])},${mix(c.col[1])},${mix(c.col[2])},0.95)`);
    r.addColorStop(0.6, `rgba(${mix(c.col[0])},${mix(c.col[1])},${mix(c.col[2])},0.35)`);
    r.addColorStop(1, 'rgba(255,255,255,0)');
    sp.fillStyle = r;
    sp.fillRect(0, 0, 96, 96);
    return {
      x: c.x,
      y: c.y,
      r: 0.016 + (c.lum - 0.5) * 0.06,
      a: 0.4 + 0.6 * Math.max(0, Math.min(1, (c.lum - 0.5) / 0.5)),
      sprite,
    };
  });
}

function draw(p) {
  lastProgress = p;
  if (!ready) return;
  const focus = 1 - p; // 1 = near plane
  for (let i = 0; i < SLICES; i++) {
    const need = MAX_BLUR * Math.pow(Math.abs(dCenters[i] - focus), 1.15);
    if (need <= 0.5) {
      ctx.drawImage(sharp[i], 0, 0, W, H);
      continue;
    }
    let li = 0;
    while (li < BLUR_LEVELS.length && need > BLUR_LEVELS[li]) li++;
    if (li === 0) {
      ctx.drawImage(sharp[i], 0, 0, W, H);
      ctx.globalAlpha = need / BLUR_LEVELS[0];
      ctx.drawImage(blurPy[0][i], 0, 0, W, H);
    } else {
      ctx.drawImage(blurPy[li - 1][i], 0, 0, W, H);
      if (li < BLUR_LEVELS.length) {
        const span = BLUR_LEVELS[li] - BLUR_LEVELS[li - 1];
        ctx.globalAlpha = Math.max(0, Math.min(1, (need - BLUR_LEVELS[li - 1]) / span));
        ctx.drawImage(blurPy[li][i], 0, 0, W, H);
      }
    }
    ctx.globalAlpha = 1;
  }
  const farNeed = MAX_BLUR * Math.pow(Math.abs(dCenters[0] - focus), 1.15);
  const bd = Math.max(0, Math.min(1, (farNeed - 8) / 16));
  if (bd > 0.01 && spots.length) {
    ctx.globalCompositeOperation = 'screen';
    for (const sp of spots) {
      const r = sp.r * Math.min(W, H);
      ctx.globalAlpha = bd * BOKEH_GAIN * sp.a;
      ctx.drawImage(sp.sprite, sp.x * W - r, sp.y * H - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  distEl.textContent = `${(1.2 + p * 22.8).toFixed(1)} m`;
  planeEl.textContent = p < 0.34 ? 'foreground plane sharp' : p < 0.67 ? 'mid ground plane sharp' : 'background plane sharp';
  bokehEl.textContent = `${String(Math.round(Math.min(99, farNeed))).padStart(2, '0')} px`;
  markerEl.style.left = `${(p * 100).toFixed(1)}%`;
}

Promise.all([load(COLOR_URL), load(DEPTH_URL)]).then(([colorImg, depthImg]) => {
  build(colorImg, depthImg);
});

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(async () => {
    const [colorImg, depthImg] = await Promise.all([load(COLOR_URL), load(DEPTH_URL)]);
    build(colorImg, depthImg);
  }, 200);
});
