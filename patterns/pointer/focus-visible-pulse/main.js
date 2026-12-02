/**
 * Focus-visible pulse on keyboard focus only.
 *
 * Tracks input modality (keyboard vs pointer) alongside :focus-visible so mouse clicks toggle
 * controls cleanly without visual noise, while keyboard navigation (Tab / Arrow keys, or the
 * Tab-step button) radiates two staggered concentric pulse rings around the focused module.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_DURATION = 1.6; // seconds for each concentric pulse wave
const PULSE_STAGGER = 0.52; // seconds between the primary and secondary rings
const PULSE_SCALE_X = 1.18; // horizontal expansion of the radiating ring
const PULSE_SCALE_Y = 1.32; // vertical expansion of the radiating ring
// ---------------------------------------------------------------------------------------------

const modules = [...document.querySelectorAll('[data-module]')];
const tabSim = document.querySelector('[data-tab-sim]');
const modalityEl = document.querySelector('[data-modality]');
const modalityText = document.querySelector('[data-modality-text]');

let modality = 'pointer';
let activeIndex = -1;
let pulseTimeline = null;

function stopPulse() {
  if (pulseTimeline) {
    pulseTimeline.kill();
    pulseTimeline = null;
  }
  modules.forEach((mod) => {
    mod.classList.remove('is-kb-focus');
    gsap.set(mod.querySelectorAll('.pulse-ring'), { opacity: 0, scaleX: 1, scaleY: 1 });
  });
}

function setModalityBadge(kind, label) {
  modalityEl.classList.toggle('is-keyboard', kind === 'keyboard');
  modalityEl.classList.toggle('is-pointer', kind === 'pointer');
  modalityText.textContent = label;
}

function startKeyboardPulse(mod) {
  stopPulse();
  mod.classList.add('is-kb-focus');
  setModalityBadge('keyboard', `Keyboard · :focus-visible (${mod.dataset.name})`);

  const ringA = mod.querySelector('[data-pulse-a]');
  const ringB = mod.querySelector('[data-pulse-b]');

  pulseTimeline = gsap.timeline({ repeat: -1 });
  pulseTimeline
    .fromTo(
      ringA,
      { opacity: 0.95, scaleX: 1, scaleY: 1 },
      { opacity: 0, scaleX: PULSE_SCALE_X, scaleY: PULSE_SCALE_Y, duration: PULSE_DURATION, ease: 'power2.out' },
      0,
    )
    .fromTo(
      ringB,
      { opacity: 0.85, scaleX: 1, scaleY: 1 },
      {
        opacity: 0,
        scaleX: PULSE_SCALE_X * 1.08,
        scaleY: PULSE_SCALE_Y * 1.14,
        duration: PULSE_DURATION,
        ease: 'power2.out',
        immediateRender: false,
      },
      PULSE_STAGGER,
    );
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'Tab' || event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    modality = 'keyboard';
  }
});

window.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('[data-tab-sim]')) {
    modality = 'pointer';
  }
});

modules.forEach((mod, index) => {
  mod.addEventListener('focus', () => {
    activeIndex = index;
    const isFocusVisible = modality === 'keyboard' || mod.matches(':focus-visible');
    if (isFocusVisible && modality === 'keyboard') {
      startKeyboardPulse(mod);
    } else {
      stopPulse();
      setModalityBadge('pointer', `Pointer focus · silent (${mod.dataset.name})`);
    }
  });

  mod.addEventListener('blur', () => {
    if (mod.classList.contains('is-kb-focus')) {
      stopPulse();
    }
  });

  mod.addEventListener('click', () => {
    const next = mod.getAttribute('aria-pressed') !== 'true';
    mod.setAttribute('aria-pressed', String(next));
    if (modality === 'pointer') {
      stopPulse();
      setModalityBadge('pointer', `Pointer click · ${mod.dataset.name} ${next ? 'ON' : 'OFF'}`);
    }
  });

  mod.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      modality = 'keyboard';
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const nextIdx = (index + step + modules.length) % modules.length;
      modules[nextIdx].focus();
    }
  });
});

// Tab keycap button steps keyboard-modality focus directly across the bus modules.
tabSim.addEventListener('click', () => {
  modality = 'keyboard';
  activeIndex = activeIndex < 0 ? 1 : (activeIndex + 1) % modules.length;
  modules[activeIndex].focus();
  startKeyboardPulse(modules[activeIndex]);
});
