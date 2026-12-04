/**
 * Aspect crop switch. Aspect pills morph the photo frame between 16:9, 4:5 and 1:1: the
 * frame's width and height tween between presets while the image briefly leans in and
 * settles, so the crop visibly recomposes instead of snapping. A meta line under the frame
 * announces the active format.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_W = 940; // 16:9 frame width at full size
const PRESETS = {
  '16:9': { w: 940, h: 529, note: '16 : 9 — 1920 × 1080 — cinematic plate' },
  '4:5': { w: 423, h: 529, note: '4 : 5 — 1080 × 1350 — portrait print' },
  '1:1': { w: 529, h: 529, note: '1 : 1 — 1440 × 1440 — square social' },
};
const MORPH_DURATION = 2.3; // seconds for the frame to reach its new shape
const MORPH_EASE = 'power3.inOut';
const LEAN_IN = 1.12; // the image leans in mid-morph before settling
const DRIFT_SCALE = 1.06; // slow ambient zoom that never stops
const DRIFT_DURATION = 10;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const frame = document.querySelector('[data-frame]');
const imgwrap = document.querySelector('[data-imgwrap]');
const img = document.querySelector('[data-img]');
const meta = document.querySelector('[data-meta]');
const pills = [...document.querySelectorAll('.pill')];

let active = pills[0];
let morphing = false;

// Shrink the presets if the viewport is too small for the full-size frame.
function fit() {
  return Math.min(1, (stage.clientWidth - 96) / BASE_W, (stage.clientHeight - 96) / PRESETS['16:9'].h);
}
function sized(preset) {
  const k = fit();
  return { w: preset.w * k, h: preset.h * k };
}

gsap.set(frame, { width: sized(PRESETS['16:9']).w, height: sized(PRESETS['16:9']).h });
// Ambient drift lives on the image, morphs live on the wrapper, so the two never fight.
gsap.to(img, { scale: DRIFT_SCALE, duration: DRIFT_DURATION, yoyo: true, repeat: -1, ease: 'sine.inOut' });

window.addEventListener('resize', () => {
  if (morphing) return;
  const size = sized(PRESETS[active.dataset.aspect]);
  gsap.set(frame, { width: size.w, height: size.h });
});

pills.forEach((pill) => {
  pill.addEventListener('click', () => {
    if (morphing || pill === active) return;
    morphing = true;
    active.classList.remove('active');
    pill.classList.add('active');
    active = pill;
    const preset = PRESETS[pill.dataset.aspect];
    const size = sized(preset);

    gsap
      .timeline({ onComplete: () => (morphing = false) })
      .to(imgwrap, { scale: LEAN_IN, duration: MORPH_DURATION * 0.45, ease: 'power2.in' }, 0)
      .to(frame, { width: size.w, height: size.h, duration: MORPH_DURATION, ease: MORPH_EASE }, 0)
      .to(imgwrap, { scale: 1, duration: MORPH_DURATION * 0.5, ease: 'power3.out' }, MORPH_DURATION * 0.45)
      .to(meta, { autoAlpha: 0, y: 8, duration: 0.3, ease: 'power2.in' }, MORPH_DURATION * 0.32)
      .add(() => {
        meta.textContent = preset.note;
      }, MORPH_DURATION * 0.45)
      .to(meta, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, MORPH_DURATION * 0.5);
  });
});
