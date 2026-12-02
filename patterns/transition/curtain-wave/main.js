/**
 * Wavy-edge curtain transition.
 *
 * A full-viewport SVG path sweeps upward with a dynamically generated sinusoidal wave along its
 * leading edge to cover the outgoing view, swaps the active view underneath, and exits upward
 * with a trailing wavy bottom edge accompanied by an offset accent wave ribbon.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_CYCLES = 2.5; // full wave crests spanning the viewport width
const WAVE_AMPLITUDE = 78; // vertical wave depth in 1000-unit SVG coordinates
const WAVE_SAMPLES = 36; // horizontal sample segments along the wavy contour
const RIBBON_OFFSET = 28; // vertical offset of the accent trailing ribbon
const COVER_DURATION = 0.46; // seconds for the wavy curtain to sweep closed
const REVEAL_DURATION = 0.72; // seconds for the wavy curtain to sweep open
const PHASE_TRAVEL = Math.PI * 2.4; // lateral wave phase shift during motion
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition-trigger]')];
const svg = document.querySelector('[data-wave-svg]');
const bodyPath = document.querySelector('[data-wave-body]');
const ribbonPath = document.querySelector('[data-wave-ribbon]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeIndex = 0;
let busy = false;

function buildWavePath(baseY, amplitude, phase, anchorBottom) {
  const step = 1000 / WAVE_SAMPLES;
  const freq = (Math.PI * 2 * WAVE_CYCLES) / 1000;
  let d = `M 0 ${anchorBottom ? 1000 : 0} L 0 ${(baseY + Math.sin(phase) * amplitude).toFixed(1)}`;
  for (let index = 1; index <= WAVE_SAMPLES; index++) {
    const x = index * step;
    const y = baseY + Math.sin(x * freq + phase) * amplitude;
    d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  d += ` L 1000 ${anchorBottom ? 1000 : 0} Z`;
  return d;
}

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
}

function runTransition() {
  if (busy) return;
  const nextIndex = (activeIndex + 1) % views.length;

  if (reduced) {
    swapView(nextIndex);
    return;
  }

  busy = true;
  const toLight = nextIndex === 1;
  bodyPath.setAttribute('fill', toLight ? '#14332d' : '#d8cbb8');
  ribbonPath.setAttribute('fill', toLight ? '#7ec4a8' : '#b95835');
  svg.style.visibility = 'visible';

  const nextContent = views[nextIndex].querySelectorAll('.copy, .artwork');
  const state = { cover: 0, reveal: 0 };
  const margin = WAVE_AMPLITUDE + RIBBON_OFFSET + 20;

  const renderCover = () => {
    const p = state.cover;
    const amp = WAVE_AMPLITUDE * (0.45 + 0.55 * Math.sin(p * Math.PI));
    const baseY = 1000 + margin - p * (1000 + margin * 2);
    const phase = p * PHASE_TRAVEL;
    bodyPath.setAttribute('d', buildWavePath(baseY, amp, phase, true));
    ribbonPath.setAttribute('d', buildWavePath(baseY - RIBBON_OFFSET, amp * 1.08, phase - 0.5, true));
  };

  const renderReveal = () => {
    const p = state.reveal;
    const amp = WAVE_AMPLITUDE * (0.55 + 0.45 * Math.sin(p * Math.PI));
    const baseY = 1000 + margin - p * (1000 + margin * 2);
    const phase = PHASE_TRAVEL + p * PHASE_TRAVEL * 1.15;
    bodyPath.setAttribute('d', buildWavePath(baseY, amp, phase, false));
    ribbonPath.setAttribute('d', buildWavePath(baseY + RIBBON_OFFSET, amp * 1.1, phase + 0.55, false));
  };

  renderCover();

  const tl = gsap.timeline({
    onComplete() {
      svg.style.visibility = 'hidden';
      bodyPath.setAttribute('d', '');
      ribbonPath.setAttribute('d', '');
      busy = false;
    },
  });

  tl.to(state, {
    cover: 1,
    duration: COVER_DURATION,
    ease: 'power2.inOut',
    onUpdate: renderCover,
  })
    .add(() => {
      swapView(nextIndex);
      gsap.fromTo(
        nextContent,
        { y: 22, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.48, stagger: 0.06, ease: 'power3.out' },
      );
    }, COVER_DURATION)
    .to(
      state,
      {
        reveal: 1,
        duration: REVEAL_DURATION,
        ease: 'power2.inOut',
        onUpdate: renderReveal,
      },
      COVER_DURATION + 0.02,
    );
}

triggers.forEach((button) => button.addEventListener('click', runTransition));
