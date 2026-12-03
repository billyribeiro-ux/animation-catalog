/**
 * Scroll-hijacked smooth section warp.
 *
 * GSAP Observer intercepts wheel and touch input and tweens a continuous section index through
 * a CustomEase warp curve. Real-time proxy velocity drives vertical stretch, perspective tilt,
 * and z-axis pull across the full-viewport sections, settling back to exact 1:1 calm on arrival.
 */
import gsap from 'gsap';
import Observer from 'gsap/Observer';
import CustomEase from 'gsap/CustomEase';

gsap.registerPlugin(Observer, CustomEase);

// --- Tunables ---------------------------------------------------------------------------------
const WARP_DURATION = 1.05; // seconds for a section warp tween
const WARP_CURVE = 'M0,0 C0.12,0 0.24,0.03 0.34,0.18 0.44,0.34 0.48,0.82 0.62,0.94 0.74,1 0.86,1 1,1';
const STRETCH_STRENGTH = 0.22; // peak vertical stretch added at maximum warp speed
const DEPTH_PULL = 220; // px of z-axis recession at maximum warp speed
const WHEEL_TOLERANCE = 18; // minimum wheel delta to launch a warp
// ---------------------------------------------------------------------------------------------

const warpEase = CustomEase.create('sectionWarp', WARP_CURVE);
const root = document.documentElement;
const stations = [...document.querySelectorAll('[data-station]')];
const frames = stations.map((el) => el.querySelector('[data-frame]'));
const media = stations.map((el) => el.querySelector('[data-media]'));
const nodes = [...document.querySelectorAll('[data-node]')];
const readout = document.querySelector('[data-station-readout]');
const statusEl = document.querySelector('[data-warp-status]');
const curveDot = document.querySelector('[data-curve-dot]');

const warp = { pos: 0 };
let current = 0;
let prevPos = 0;
let activeTween = null;
let locked = false;
let ignoreScroll = false;

function updateHud(index, speed) {
  const tint = stations[index].dataset.tint;
  root.style.setProperty('--active-tint', tint);
  readout.textContent = `STATION ${String(index + 1).padStart(2, '0')} / ${String(stations.length).padStart(2, '0')}`;
  nodes.forEach((node, i) => node.classList.toggle('is-active', i === index));

  const stretch = 1 + speed * STRETCH_STRENGTH;
  statusEl.textContent = speed > 0.02 ? `WARP SURGE · ${stretch.toFixed(2)}×` : 'WARP IDLE · 1.00×';
  curveDot.setAttribute('fill', tint);
  const progress = index / (stations.length - 1);
  curveDot.setAttribute('cx', (2 + progress * 40).toFixed(1));
  curveDot.setAttribute('cy', (16 - progress * 14).toFixed(1));
}

function renderWarp(velocityOverride) {
  const rawVel = velocityOverride !== undefined ? velocityOverride : warp.pos - prevPos;
  prevPos = warp.pos;
  const speed = gsap.utils.clamp(0, 1, Math.abs(rawVel) * 14);
  const dirSign = rawVel >= 0 ? 1 : -1;

  const nearest = gsap.utils.clamp(0, stations.length - 1, Math.round(warp.pos));
  updateHud(nearest, speed);

  const scaleY = 1 + speed * STRETCH_STRENGTH;
  const scaleX = 1 - speed * STRETCH_STRENGTH * 0.42;
  const zOffset = -speed * DEPTH_PULL;
  const tiltX = -dirSign * speed * 8;

  stations.forEach((station, index) => {
    const offset = index - warp.pos;
    const dist = Math.abs(offset);
    const visible = dist < 1.35;
    const alpha = visible ? gsap.utils.clamp(0, 1, 1 - Math.max(0, dist - 0.15) * 0.9) : 0;

    gsap.set(station, {
      yPercent: offset * 100,
      autoAlpha: alpha,
      zIndex: dist < 0.5 ? 3 : 2,
    });

    if (visible) {
      gsap.set(frames[index], {
        scaleY,
        scaleX,
        z: zOffset,
        rotationX: tiltX,
      });
      gsap.set(media[index], {
        scale: 1.04 + speed * 0.14,
        yPercent: offset * -14,
      });
    }
  });
}

function syncScroll(index) {
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const targetY = (index / (stations.length - 1)) * maxScroll;
  ignoreScroll = true;
  window.scrollTo({ top: targetY, behavior: 'instant' });
  requestAnimationFrame(() => {
    ignoreScroll = false;
  });
}

function warpTo(targetIndex, syncWindow) {
  const target = gsap.utils.clamp(0, stations.length - 1, targetIndex);
  if (target === current && !activeTween) return;

  if (activeTween) activeTween.kill();
  current = target;
  locked = true;

  if (syncWindow) {
    syncScroll(target);
  }

  activeTween = gsap.to(warp, {
    pos: target,
    duration: WARP_DURATION,
    ease: warpEase,
    onUpdate: () => renderWarp(),
    onComplete: () => {
      activeTween = null;
      locked = false;
      renderWarp(0);
    },
  });
}

function step(dir) {
  if (locked) return;
  warpTo(current + dir, true);
}

renderWarp(0);

Observer.create({
  target: window,
  type: 'wheel,touch',
  preventDefault: true,
  tolerance: WHEEL_TOLERANCE,
  onWheel(self) {
    if (Math.abs(self.deltaY) < WHEEL_TOLERANCE) return;
    step(self.deltaY > 0 ? 1 : -1);
  },
  onUp(self) {
    if (self.event && self.event.type.startsWith('touch')) step(1);
  },
  onDown(self) {
    if (self.event && self.event.type.startsWith('touch')) step(-1);
  },
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === ' ') {
    event.preventDefault();
    step(1);
  } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
    event.preventDefault();
    step(-1);
  }
});

document.querySelector('[data-prev]').addEventListener('click', () => step(-1));
document.querySelector('[data-next]').addEventListener('click', () => step(1));
nodes.forEach((node, i) => node.addEventListener('click', () => warpTo(i, true)));

// Programmatic window.scrollTo and native scrollbar sync.
window.addEventListener('scroll', () => {
  if (ignoreScroll) return;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progress = gsap.utils.clamp(0, 1, window.scrollY / maxScroll);
  const target = Math.round(progress * (stations.length - 1));
  if (target !== current) {
    warpTo(target, false);
  }
});
