/**
 * Scanline band displacement: five complementary clip-path layers isolate the text above,
 * inside and below a sweeping horizontal scanline beam so the inner slices shear laterally
 * without ghosting as the band travels down the headline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAND_HEIGHT_PCT = 21; // height of the displacing scanline band as % of headline block
const DISPLACEMENT_PX = 40; // peak horizontal shift at the center of the scanline band
const SWEEP_DURATION = 2.6; // seconds for one full top-to-bottom scanline sweep
const SKEW_DEG = -8; // shear angle applied to the core displaced sliver
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const base = stage.querySelector('.signal-base');
const beam = document.querySelector('[data-beam]');
const beamTag = document.querySelector('[data-tag]');
const posOut = document.querySelector('[data-pos]');
const shiftOut = document.querySelector('[data-shift]');

function makeLayer(extraClass = '') {
  const clone = base.cloneNode(true);
  clone.classList.remove('signal-base');
  clone.classList.add('signal-layer');
  if (extraClass) clone.classList.add(extraClass);
  clone.setAttribute('aria-hidden', 'true');
  stage.insertBefore(clone, beam);
  return clone;
}

const aboveLayer = makeLayer();
const upperEdgeLayer = makeLayer('layer-edge');
const coreLayer = makeLayer('layer-core');
const lowerEdgeLayer = makeLayer('layer-edge');
const belowLayer = makeLayer();

const clampPct = (v) => Math.max(0, Math.min(100, v));

function setBandClip(el, yStart, yEnd) {
  const top = clampPct(yStart);
  const bottom = clampPct(100 - yEnd);
  el.style.clipPath = `inset(${top.toFixed(2)}% 0 ${bottom.toFixed(2)}% 0)`;
}

function render(seconds) {
  // Continuous top-to-bottom sweep across the full typography block.
  const u = ((seconds + 0.2) % SWEEP_DURATION) / SWEEP_DURATION;
  const bandTop = -4 + u * (104 - BAND_HEIGHT_PCT);
  const bandBottom = bandTop + BAND_HEIGHT_PCT;

  const y0 = clampPct(bandTop);
  const yA = clampPct(bandTop + BAND_HEIGHT_PCT * 0.28);
  const yB = clampPct(bandTop + BAND_HEIGHT_PCT * 0.72);
  const y1 = clampPct(bandBottom);

  // Subtle horizontal ripple modulates the core shift as it crosses each line.
  const ripple = 0.82 + 0.18 * Math.sin(seconds * 19);
  const coreShift = DISPLACEMENT_PX * ripple;
  const upperShift = coreShift * 0.52;
  const lowerShift = -coreShift * 0.42;

  setBandClip(aboveLayer, 0, y0);
  setBandClip(upperEdgeLayer, y0, yA);
  setBandClip(coreLayer, yA, yB);
  setBandClip(lowerEdgeLayer, yB, y1);
  setBandClip(belowLayer, y1, 100);

  gsap.set(upperEdgeLayer, { x: upperShift, skewX: SKEW_DEG * 0.45 });
  gsap.set(coreLayer, { x: coreShift, skewX: SKEW_DEG });
  gsap.set(lowerEdgeLayer, { x: lowerShift, skewX: -SKEW_DEG * 0.4 });

  beam.style.top = `${y0.toFixed(2)}%`;
  beam.style.height = `${Math.max(2, y1 - y0).toFixed(2)}%`;

  const pctText = `${String(Math.round(u * 100)).padStart(3, '0')}%`;
  beamTag.textContent = `SCAN Y: ${pctText}`;
  posOut.textContent = pctText;
  shiftOut.textContent = `+${Math.round(coreShift)}PX`;
}

render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
