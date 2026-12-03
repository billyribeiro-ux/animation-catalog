/**
 * Radial burst letter scatter: splits a centered two-line display wordmark into characters
 * once after fonts load, computes each glyph's outward radial unit vector from the composition
 * center, expands characters along those rays with live vector guides, and springs them cleanly
 * back into word alignment.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SEC = 4.2; // full seconds for align -> radial expand -> hold -> spring return
const SCATTER_RADIUS = 134; // maximum outward radial burst distance in pixels
const MAX_TILT_DEG = 14; // subtle angular rotation applied to characters at peak scatter
const WARMUP_SEC = 0.25; // starting clock offset
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const svg = document.querySelector('[data-svg]');
const raysGroup = document.querySelector('[data-rays]');
const ringInner = document.querySelector('[data-ring-inner]');
const ringOuter = document.querySelector('[data-ring-outer]');
const originDot = document.querySelector('[data-origin]');
const readoutEl = document.querySelector('[data-readout]');
const stateEl = document.querySelector('[data-state]');
const splitTargets = [...document.querySelectorAll('[data-split]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SVG_NS = 'http://www.w3.org/2000/svg';
const easeOut = gsap.parseEase('power2.out');
const easeSpring = gsap.parseEase('back.out(1.25)');

let startMs = performance.now();
let clockShift = WARMUP_SEC;
let items = [];
let origin = { x: 0, y: 0 };

function burstCurve(local) {
  if (local < 0.45) return 0;
  if (local < 1.85) return easeOut((local - 0.45) / 1.4);
  if (local < 2.4) return 1 + 0.03 * Math.sin(((local - 1.85) / 0.55) * Math.PI);
  if (local < 3.45) return Math.max(-0.035, 1 - easeSpring((local - 2.4) / 1.05));
  return 0;
}

document.fonts.ready.then(() => {
  const chars = [];
  splitTargets.forEach((line) => {
    const split = SplitText.create(line, { type: 'chars', charsClass: 'char' });
    chars.push(...split.chars);
  });

  // Create one radial guide line and endpoint marker per character.
  items = chars.map((el, index) => {
    const ray = document.createElementNS(SVG_NS, 'line');
    ray.setAttribute('stroke', 'rgba(232, 184, 109, 0.42)');
    ray.setAttribute('stroke-width', '1');
    const tip = document.createElementNS(SVG_NS, 'circle');
    tip.setAttribute('r', '2.5');
    tip.setAttribute('fill', '#e8b86d');
    raysGroup.appendChild(ray);
    raysGroup.appendChild(tip);
    return {
      el,
      ray,
      tip,
      baseX: 0,
      baseY: 0,
      ux: 0,
      uy: 0,
      thrust: SCATTER_RADIUS,
      tilt: (index % 2 === 0 ? 1 : -1) * MAX_TILT_DEG,
    };
  });

  function measure() {
    items.forEach((item) => {
      item.el.style.transform = 'none';
    });
    const stageRect = stage.getBoundingClientRect();
    origin.x = stageRect.width * 0.5;
    origin.y = stageRect.height * 0.5;

    svg.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
    ringInner.setAttribute('cx', origin.x.toFixed(1));
    ringInner.setAttribute('cy', origin.y.toFixed(1));
    ringOuter.setAttribute('cx', origin.x.toFixed(1));
    ringOuter.setAttribute('cy', origin.y.toFixed(1));
    originDot.setAttribute('cx', origin.x.toFixed(1));
    originDot.setAttribute('cy', origin.y.toFixed(1));

    items.forEach((item, index) => {
      const rect = item.el.getBoundingClientRect();
      const cx = rect.left - stageRect.left + rect.width * 0.5;
      const cy = rect.top - stageRect.top + rect.height * 0.5;
      const dx = cx - origin.x;
      const dy = cy - origin.y;
      const dist = Math.hypot(dx, dy) || 1;
      item.baseX = cx;
      item.baseY = cy;
      item.ux = dx / dist;
      item.uy = dy / dist;
      const radialBoost = 0.88 + 0.28 * ((index % 3) / 2);
      item.thrust = SCATTER_RADIUS * radialBoost;
      item.tilt = (dx >= 0 ? 1 : -1) * (6 + Math.abs(item.uy) * (MAX_TILT_DEG - 6));
    });
  }

  function render(nowSec) {
    const local = (nowSec + clockShift) % CYCLE_SEC;
    const expand = reduced ? 0.55 : burstCurve(local);
    const guideOpacity = Math.max(0, Math.min(1, expand * 1.15));

    ringInner.setAttribute('r', (76 + expand * 54).toFixed(1));
    ringOuter.setAttribute('r', (175 + expand * 105).toFixed(1));
    raysGroup.style.opacity = guideOpacity.toFixed(3);

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const tx = item.ux * item.thrust * expand;
      const ty = item.uy * item.thrust * expand;
      const rot = item.tilt * expand;
      const scale = 1 - 0.06 * Math.max(0, expand);

      item.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;

      const endX = item.baseX + tx;
      const endY = item.baseY + ty;
      item.ray.setAttribute('x1', origin.x.toFixed(1));
      item.ray.setAttribute('y1', origin.y.toFixed(1));
      item.ray.setAttribute('x2', endX.toFixed(1));
      item.ray.setAttribute('y2', endY.toFixed(1));
      item.tip.setAttribute('cx', endX.toFixed(1));
      item.tip.setAttribute('cy', endY.toFixed(1));
    }

    const radiusPx = Math.max(0, Math.round(SCATTER_RADIUS * expand));
    const phaseLabel = expand < 0.06 ? 'ALIGNED' : local < 2.45 ? 'EXPANDING' : 'SPRING RETURN';
    readoutEl.textContent = `RADIUS ${String(radiusPx).padStart(3, '0')} PX · ${phaseLabel}`;
    stateEl.textContent = `VECTOR BURST · ${phaseLabel}`;
  }

  measure();
  render(0);

  window.addEventListener('resize', () => {
    measure();
    render((performance.now() - startMs) / 1000);
  });

  stage.addEventListener('click', () => {
    startMs = performance.now();
    clockShift = 0.45;
  });

  if (!reduced) {
    gsap.ticker.add(() => {
      render((performance.now() - startMs) / 1000);
    });
  }
});
