/**
 * LED marquee border. Bulbs are laid out once around the frame's perimeter and a
 * requestAnimationFrame loop runs a comet chase with a per-bulb flicker; hovering ramps a
 * master intensity up and leaving ramps it down, so the border idles dark when unhovered.
 * Per-bulb style writes are quantized so a bulb is only touched when its level changes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EDGE = 12; // px inset of the bulb line from the frame edge
const SPACING = 21; // px between bulbs along the border
const SPEED = 15; // bulbs the chase advances per second
const COMET = 6; // lit bulbs in one comet
const BASE = 0.45; // share of full brightness every bulb sits at while hovered
const FLICKER_HZ = 2.2; // per-bulb flicker rate
const RAMP_IN = 0.45; // seconds to full brightness on hover
const RAMP_OUT = 0.9; // seconds back to dark on leave
const UNLIT = [47, 31, 16];
const LIT = [255, 178, 76];
// ---------------------------------------------------------------------------------------------

const rig = document.querySelector('[data-rig]');
const frame = document.querySelector('[data-frame]');
const layer = document.querySelector('[data-bulbs]');
let bulbs = [];
const levels = [];

function layout() {
  const w = frame.clientWidth;
  const h = frame.clientHeight;
  const nx = Math.max(2, Math.round((w - EDGE * 2) / SPACING));
  const ny = Math.max(2, Math.round((h - EDGE * 2) / SPACING));
  const pts = [];
  for (let i = 0; i < nx; i++) {
    const x = EDGE + ((i + 0.5) * (w - EDGE * 2)) / nx;
    pts.push([x, EDGE], [x, h - EDGE]);
  }
  for (let j = 0; j < ny; j++) {
    const y = EDGE + ((j + 0.5) * (h - EDGE * 2)) / ny;
    pts.push([EDGE, y], [w - EDGE, y]);
  }
  layer.textContent = '';
  levels.length = 0;
  bulbs = pts.map(([x, y]) => {
    const bulb = document.createElement('i');
    bulb.className = 'bulb';
    bulb.style.left = x + 'px';
    bulb.style.top = y + 'px';
    layer.appendChild(bulb);
    levels.push(-1);
    return bulb;
  });
}

const master = { v: 0 };

function tick(now) {
  const t = now / 1000;
  const n = bulbs.length;
  if (n) {
    const head = (((t * SPEED) % n) + n) % n;
    const flick = 0.72 + 0.28 * Math.sin(t * FLICKER_HZ * Math.PI * 2);
    for (let i = 0; i < n; i++) {
      const d = ((((i - head) % n) + n) % n);
      let comet = d < COMET ? 1 - d / COMET : 0;
      comet = comet * comet * flick;
      // Every bulb ignites to a base amber on hover; the comet rides brighter on top.
      const v = master.v * (BASE + (1 - BASE) * comet);
      const lvl = Math.round(v * 10);
      if (lvl !== levels[i]) {
        levels[i] = lvl;
        const e = lvl / 10;
        const r = Math.round(UNLIT[0] + (LIT[0] - UNLIT[0]) * e);
        const g = Math.round(UNLIT[1] + (LIT[1] - UNLIT[1]) * e);
        const b = Math.round(UNLIT[2] + (LIT[2] - UNLIT[2]) * e);
        bulbs[i].style.backgroundColor = 'rgb(' + r + ', ' + g + ', ' + b + ')';
        bulbs[i].style.boxShadow =
          e > 0.15 ? '0 0 ' + Math.round(4 + 9 * e) + 'px rgba(255, 178, 76, ' + (0.7 * e).toFixed(2) + ')' : 'none';
        bulbs[i].style.opacity = (0.55 + 0.45 * e).toFixed(2);
      }
    }
  }
  requestAnimationFrame(tick);
}

frame.addEventListener('pointerenter', () => {
  gsap.to(master, { v: 1, duration: RAMP_IN, ease: 'power2.out', overwrite: true });
  rig.classList.add('lit');
});
frame.addEventListener('pointerleave', () => {
  gsap.to(master, { v: 0, duration: RAMP_OUT, ease: 'power2.out', overwrite: true });
  rig.classList.remove('lit');
});

new ResizeObserver(layout).observe(frame);
layout();
requestAnimationFrame(tick);
