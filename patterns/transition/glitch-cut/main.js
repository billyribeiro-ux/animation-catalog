/**
 * Glitch cut view transition.
 *
 * Clones the outgoing and incoming views into horizontal clipped bands and drives them through
 * stepped lateral tears, skew bursts, chromatic contrast jolts and scanline artifact bars so the
 * two scenes visibly interleave before snapping into clean alignment.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.32; // total seconds for the glitch cut
const SLICE_COUNT = 7; // horizontal tear bands across the viewport
const MAX_SHIFT = 128; // max px horizontal displacement at peak glitch
const BURST_STEPS = 14; // discrete stepped frames across the glitch sequence
const BAR_COUNT = 9; // colored digital tear bars flashed during the cut
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const stage = document.querySelector('[data-stage]');
const button = document.querySelector('[data-switch]');
const label = document.querySelector('[data-label]');
const labels = ['Cut To Signal 02', 'Cut To Signal 01'];
const BAR_COLORS = ['#d9ff3f', '#ff2a6d', '#38f2ff', '#ffffff'];

let active = 0;
let busy = false;

gsap.set(views[0], { autoAlpha: 1, zIndex: 2 });
gsap.set(views[1], { autoAlpha: 0, zIndex: 1 });

// Deterministic pseudo-random generator so each glitch burst looks crisp and intentional.
function makeRng(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function buildBand(sourceView, topPct, bottomPct) {
  const band = document.createElement('div');
  band.className = 'glitch-slice';
  band.style.clipPath = `inset(${topPct}% 0 ${100 - bottomPct}% 0)`;
  const clone = sourceView.cloneNode(true);
  clone.style.opacity = '1';
  clone.style.visibility = 'visible';
  clone.removeAttribute('aria-hidden');
  band.appendChild(clone);
  return band;
}

function glitchCut(next) {
  if (busy || next === active) return;
  busy = true;

  const outgoing = views[active];
  const incoming = views[next];
  const rand = makeRng(next === 1 ? 419 : 733);

  stage.innerHTML = '';
  const sliceData = [];
  let cursor = 0;
  for (let i = 0; i < SLICE_COUNT; i++) {
    const remaining = 100 - cursor;
    const height =
      i === SLICE_COUNT - 1
        ? remaining
        : Math.max(7, Math.min(remaining - (SLICE_COUNT - 1 - i) * 6, (100 / SLICE_COUNT) * (0.7 + rand() * 0.65)));
    const top = cursor;
    const bottom = cursor + height;
    cursor = bottom;

    const band = buildBand(outgoing, top, bottom);
    stage.appendChild(band);
    sliceData.push({
      band,
      swapped: false,
      swapAt: 0.24 + (i % 2 === 0 ? 0.1 : 0.32) + rand() * 0.24,
      dir: i % 2 === 0 ? 1 : -1,
    });
  }

  const bars = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    const bar = document.createElement('div');
    bar.className = 'glitch-bar';
    bar.style.top = `${Math.round(8 + rand() * 82)}%`;
    bar.style.height = `${Math.round(4 + rand() * 22)}px`;
    bar.style.background = BAR_COLORS[i % BAR_COLORS.length];
    bar.style.opacity = '0';
    stage.appendChild(bar);
    bars.push(bar);
  }

  gsap.set(stage, { autoAlpha: 1 });
  gsap.set(outgoing, { autoAlpha: 0 });
  gsap.set(incoming, { autoAlpha: 0 });
  label.textContent = labels[next];

  const stepDur = DURATION / BURST_STEPS;
  const tl = gsap.timeline({
    onComplete() {
      gsap.set(incoming, { autoAlpha: 1, zIndex: 2 });
      incoming.removeAttribute('aria-hidden');
      outgoing.setAttribute('aria-hidden', 'true');
      gsap.set(outgoing, { autoAlpha: 0, zIndex: 1 });
      gsap.set(stage, { autoAlpha: 0 });
      stage.innerHTML = '';
      active = next;
      busy = false;
    },
  });

  for (let s = 0; s < BURST_STEPS; s++) {
    const t = s * stepDur;
    const progress = s / (BURST_STEPS - 1);
    // Flat-topped burst envelope so peak disruption spans the whole mid-transition window.
    const intensity = Math.min(1, Math.sin(progress * Math.PI) * 1.45);
    const settling = s === BURST_STEPS - 1;

    tl.call(
      () => {
        sliceData.forEach((slice) => {
          if (!slice.swapped && (settling || progress >= slice.swapAt)) {
            slice.swapped = true;
            const clone = incoming.cloneNode(true);
            clone.style.opacity = '1';
            clone.style.visibility = 'visible';
            clone.removeAttribute('aria-hidden');
            slice.band.replaceChildren(clone);
          }

          const shift = settling ? 0 : slice.dir * (30 + rand() * MAX_SHIFT) * intensity * (rand() < 0.25 ? -1 : 1);
          const skew = settling ? 0 : slice.dir * intensity * (3 + rand() * 9);
          gsap.set(slice.band, {
            x: shift,
            skewX: skew,
            scaleX: settling ? 1 : 1 + intensity * 0.04,
          });
        });

        bars.forEach((bar) => {
          const show = !settling && intensity > 0.25 && rand() < 0.78;
          gsap.set(bar, {
            opacity: show ? 0.5 + rand() * 0.45 : 0,
            top: `${Math.round(5 + rand() * 88)}%`,
            height: `${Math.round(4 + rand() * 26)}px`,
            x: `${Math.round((rand() - 0.5) * 28)}%`,
            scaleX: 0.3 + rand() * 0.9,
          });
        });
      },
      null,
      t,
    );
  }
  tl.to(stage, { opacity: 1, duration: stepDur }, DURATION - stepDur);
}

button.addEventListener('click', () => glitchCut(1 - active));
