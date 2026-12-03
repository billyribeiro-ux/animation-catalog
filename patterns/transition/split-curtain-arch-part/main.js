/**
 * Split curtain arch part.
 *
 * Splits the outgoing view along its centerline into two curved arch-shaped curtains clipped
 * via smooth polygon curves, parting symmetrically to left and right with a gilded canvas arch
 * trim while the incoming full-bleed view rises gently behind them.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // seconds for the twin arch curtains to part from center
const ARCH_BELLY = 20; // peak inward curvature in viewport-width percent at the top arch crown
const SAMPLES = 32; // polygon vertices along each curved arch curtain edge
const REVEAL_SCALE = 1.05; // subtle starting zoom on the incoming scene behind the curtains
const EASE = 'power2.inOut';
const TRIM_COLORS = ['rgba(223, 180, 124, 0.92)', 'rgba(143, 71, 44, 0.85)'];
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const curtainLayer = document.querySelector('[data-curtains]');
const leftCurtain = document.querySelector('[data-left]');
const rightCurtain = document.querySelector('[data-right]');
const trimCanvas = document.querySelector('[data-trim]');
const ctx = trimCanvas.getContext('2d');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Part Arch Curtains', 'Return to Act I'];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let activeIndex = 0;
let timeline = null;

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  trimCanvas.width = Math.round(width * DPR);
  trimCanvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function setResting(index) {
  const other = 1 - index;
  gsap.set(views[index], { zIndex: 2, scale: 1, autoAlpha: 1 });
  gsap.set(views[other], { zIndex: 1, scale: 1, autoAlpha: 0 });
  curtainLayer.style.visibility = 'hidden';
  leftCurtain.innerHTML = '';
  rightCurtain.innerHTML = '';
  ctx.clearRect(0, 0, width, height);
  triggerLabel.textContent = LABELS[index];
  trigger.classList.toggle('is-light', index === 1);
}

function renderArchCurtains(progress, trimColor) {
  // Base opening travels from 0% (closed at center) to 64% (cleared past edges even with arch belly).
  const open = progress * 66;
  // Arch curvature swells into a classical Romanesque/theatre drape while parting.
  const swell = Math.sin(progress * Math.PI);
  const archOffset = (yNorm) => {
    // Top bows inward like a classic parted stage arch; lower half sweeps wider out to the wings.
    const drape = Math.pow(yNorm, 1.35);
    const crown = Math.sin(yNorm * Math.PI) * ARCH_BELLY * 0.55 * swell;
    return open * (0.45 + 0.85 * drape) - crown;
  };

  const leftPoly = ['0% 0%'];
  const rightPoly = ['100% 0%'];
  const leftLine = [];
  const rightLine = [];

  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const gap = Math.max(0, archOffset(t));
    const lx = Math.max(-5, Math.min(50, 50 - gap));
    const rx = Math.max(50, Math.min(105, 50 + gap));
    const yPct = t * 100;
    leftPoly.push(`${lx.toFixed(2)}% ${yPct.toFixed(2)}%`);
    rightPoly.push(`${rx.toFixed(2)}% ${yPct.toFixed(2)}%`);
    leftLine.push([(lx / 100) * width, t * height]);
    rightLine.push([(rx / 100) * width, t * height]);
  }
  leftPoly.push('0% 100%');
  rightPoly.push('100% 100%');

  leftCurtain.style.clipPath = `polygon(${leftPoly.join(', ')})`;
  rightCurtain.style.clipPath = `polygon(${rightPoly.join(', ')})`;

  ctx.clearRect(0, 0, width, height);
  if (swell > 0.02) {
    ctx.save();
    [leftLine, rightLine].forEach((pts) => {
      ctx.beginPath();
      pts.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = 10;
      ctx.globalAlpha = swell * 0.45;
      ctx.stroke();

      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = swell * 0.95;
      ctx.stroke();
    });
    ctx.restore();
  }
}

function partCurtains() {
  if (timeline && timeline.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];
  const trimColor = TRIM_COLORS[activeIndex];

  leftCurtain.innerHTML = '';
  rightCurtain.innerHTML = '';
  const leftClone = outgoing.cloneNode(true);
  const rightClone = outgoing.cloneNode(true);
  [leftClone, rightClone].forEach((clone) => {
    clone.removeAttribute('data-view');
    clone.style.opacity = '1';
    clone.style.visibility = 'visible';
  });
  leftCurtain.appendChild(leftClone);
  rightCurtain.appendChild(rightClone);

  curtainLayer.style.visibility = 'visible';
  renderArchCurtains(0, trimColor);

  gsap.set(outgoing, { zIndex: 1, autoAlpha: 0 });
  gsap.set(incoming, { zIndex: 2, scale: REVEAL_SCALE, autoAlpha: 1 });

  const state = { progress: 0 };
  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  timeline.to(
    state,
    {
      progress: 1,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        renderArchCurtains(state.progress, trimColor);
      },
    },
    0
  );
  timeline.to(
    incoming,
    { scale: 1, duration: DURATION, ease: 'power2.out' },
    0
  );

  triggerLabel.textContent = LABELS[nextIndex];
  trigger.classList.toggle('is-light', nextIndex === 1);
}

resize();
setResting(activeIndex);
window.addEventListener('resize', resize);
trigger.addEventListener('click', partCurtains);
