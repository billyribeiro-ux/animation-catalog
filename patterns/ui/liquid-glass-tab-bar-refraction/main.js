/**
 * Liquid-glass tab bar.
 *
 * A fixed capsule at the foot holds a live clone of the feed column, aligned to
 * the real column and pushed through an SVG displacement lens: the map pulls
 * samples toward the centre (magnification) and hard inward at the edges (glass
 * thickness), so posts visibly bend as they pass. A light blob springs to the
 * tab that owns the current stretch of feed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAGNIFY = 1.16;   // centre magnification of the lens
const EDGE_BEND = 88;   // px of inward pull at the capsule edge, the glass-thickness look
const LENS_SCALE = 300; // feDisplacementMap scale the map levels are built against
const STOP_FRACTIONS = [0, 0.46, 0.9]; // scroll fractions framed by Home / Search / Profile
const TAB_SWITCH = [0.23, 0.68];       // feed progress where the active tab changes
const BLOB_DURATION = 0.7;             // seconds for the blob to spring to the new tab
// ---------------------------------------------------------------------------------------------

const feed = document.querySelector('[data-feed]');
const lens = document.querySelector('[data-lens]');
const cloneHost = document.querySelector('[data-clone]');
const blob = document.querySelector('[data-blob]');
const tabs = [...document.querySelectorAll('[data-tab]')];
const feImage = document.getElementById('lensMap');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let baseX = 0;
let baseY = 0;
let range = 1;
let active = -1;

const byte = (v) => Math.max(0, Math.min(255, Math.round(v)));

// The displacement map: R carries the horizontal sample offset, G the vertical one, both
// encoded as 128 + offset * 255 / LENS_SCALE. Magnify samples toward the centre, the edge
// band samples hard inward so the content bends like thick glass.
function buildMap(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w * DPR));
  c.height = Math.max(2, Math.round(h * DPR));
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(c.width, c.height);
  const data = img.data;
  const invM = 1 / MAGNIFY - 1;
  const cx = (c.width - 1) / 2;
  const cy = (c.height - 1) / 2;
  const zone = 0.34;
  let i = 0;
  for (let y = 0; y < c.height; y++) {
    const ey = Math.min(y, c.height - 1 - y) / (c.height / 2);
    const bendY = Math.pow(Math.max(0, 1 - ey / zone), 2.2) * EDGE_BEND * 0.34;
    const sy = y < cy ? 1 : -1;
    for (let x = 0; x < c.width; x++, i += 4) {
      const ex = Math.min(x, c.width - 1 - x) / (c.width / 2);
      const bendX = Math.pow(Math.max(0, 1 - ex / zone), 2.2) * EDGE_BEND;
      const sx = x < cx ? 1 : -1;
      const offX = ((x - cx) / DPR) * invM + sx * bendX;
      const offY = ((y - cy) / DPR) * invM + sy * bendY;
      data[i] = byte(128 + (offX * 255) / LENS_SCALE);
      data[i + 1] = byte(128 + (offY * 255) / LENS_SCALE);
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

function applyMap() {
  const w = Math.max(2, lens.clientWidth);
  const h = Math.max(2, lens.clientHeight);
  feImage.setAttribute('x', '0');
  feImage.setAttribute('y', '0');
  feImage.setAttribute('width', String(w));
  feImage.setAttribute('height', String(h));
  feImage.setAttribute('href', buildMap(w, h));
}

// A copy of the feed lives inside the capsule and is translated against the scroll each
// frame, so the lens always shows exactly what the real feed has under it.
const clone = feed.cloneNode(true);
clone.removeAttribute('data-feed');
clone.setAttribute('aria-hidden', 'true');
cloneHost.appendChild(clone);

function layout() {
  const f = feed.getBoundingClientRect();
  const l = lens.getBoundingClientRect();
  baseX = f.left - l.left;
  baseY = f.top + window.scrollY - l.top;
  clone.style.width = `${feed.offsetWidth}px`;
  range = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  applyMap();
}

function setActive(index, instant = false) {
  active = index;
  tabs.forEach((tab, i) => tab.classList.toggle('active', i === index));
  const left = `${((index * 2 + 1) * 100) / 6}%`;
  if (instant) gsap.set(blob, { left });
  else gsap.to(blob, { left, duration: BLOB_DURATION, ease: 'back.out(1.4)' });
}

function frame() {
  clone.style.transform = `translate(${baseX}px, ${baseY - window.scrollY}px)`;
  const progress = Math.min(1, window.scrollY / range);
  const index = progress < TAB_SWITCH[0] ? 0 : progress < TAB_SWITCH[1] ? 1 : 2;
  if (index !== active) setActive(index);
  requestAnimationFrame(frame);
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => {
    window.scrollTo({ top: STOP_FRACTIONS[index] * range, behavior: 'smooth' });
  });
});

window.addEventListener('resize', layout);
layout();
setActive(0, true);
requestAnimationFrame(frame);
