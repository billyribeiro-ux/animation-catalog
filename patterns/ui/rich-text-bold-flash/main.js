/**
 * Rich text bold flash: toggling bold sweeps a warm highlight flash over the selected phrase
 * while its variable font weight transitions smoothly from regular to bold, then settles back
 * into a calm document surface.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_WEIGHT = 400; // unformatted prose font weight
const BOLD_WEIGHT = 800; // emphasized variable font weight
const FLASH_IN = 0.55; // seconds for the luminous highlight flash to peak
const FLASH_HOLD = 0.35; // seconds the flash holds near peak before receding
const FLASH_OUT = 1.05; // seconds for the flash glow to fade into resting bold text
const FLASH_COLOR = 'rgba(245, 158, 11, 0.52)'; // peak amber highlight fill
const REST_SELECTED = 'rgba(217, 119, 6, 0.13)'; // resting selection wash
const REST_BOLD = 'rgba(217, 119, 6, 0.08)'; // subtle settled tint after bolding
// ---------------------------------------------------------------------------------------------

const boldBtn = document.querySelector('[data-bold-btn]');
const btnRing = document.querySelector('[data-btn-ring]');
const flashWrap = document.querySelector('[data-flash-wrap]');
const flashText = document.querySelector('[data-flash-text]');
const flashPill = document.querySelector('[data-flash-pill]');
const pillLabel = document.querySelector('[data-pill-label]');
const weightNum = document.querySelector('[data-weight-num]');
const weightTag = document.querySelector('[data-weight-tag]');
const weightFill = document.querySelector('[data-weight-fill]');
const statusCopy = document.querySelector('[data-status-copy]');

let isBold = false;
let activeTl = null;
const state = { weight: BASE_WEIGHT };

function syncWeight() {
  const rounded = Math.round(state.weight);
  flashText.style.fontWeight = String(rounded);
  weightNum.textContent = String(rounded);
  const pct = ((rounded - 100) / 800) * 100;
  weightFill.style.width = `${Math.max(12, Math.min(100, pct))}%`;
}

function toggleBold() {
  isBold = !isBold;
  if (activeTl) activeTl.kill();

  boldBtn.classList.toggle('is-active', isBold);
  boldBtn.setAttribute('aria-pressed', String(isBold));
  weightTag.classList.toggle('is-bold', isBold);
  weightTag.textContent = isBold ? 'ExtraBold' : 'Regular';
  pillLabel.textContent = isBold ? `Bold · ${BOLD_WEIGHT}` : `Regular · ${BASE_WEIGHT}`;
  statusCopy.innerHTML = isBold
    ? '<strong>Bold applied.</strong> Highlight flash confirms the weight jump from 400 to 800.'
    : '<strong>Bold cleared.</strong> Weight returned smoothly to 400 Regular.';

  const targetWeight = isBold ? BOLD_WEIGHT : BASE_WEIGHT;
  const peakBg = isBold ? FLASH_COLOR : 'rgba(25, 23, 19, 0.18)';
  const restBg = isBold ? REST_BOLD : REST_SELECTED;
  const peakShadow = isBold
    ? '0 0 0 6px rgba(245, 158, 11, 0.24), 0 6px 22px rgba(217, 119, 6, 0.28)'
    : '0 0 0 4px rgba(25, 23, 19, 0.1)';

  activeTl = gsap.timeline();

  // Tactile toolbar button pulse and halo ring.
  activeTl
    .fromTo(
      boldBtn,
      { scale: 0.93 },
      { scale: 1, duration: 0.45, ease: 'back.out(2.2)' },
      0
    )
    .fromTo(
      btnRing,
      { opacity: 0.9, scale: 0.95 },
      { opacity: 0, scale: 1.32, duration: 0.8, ease: 'power2.out' },
      0
    );

  // Flash highlight sweep across the selected text and variable font weight ramp.
  activeTl
    .to(
      state,
      {
        weight: targetWeight,
        duration: FLASH_IN + 0.35,
        ease: 'power2.inOut',
        onUpdate: syncWeight,
      },
      0
    )
    .to(
      flashWrap,
      {
        backgroundColor: peakBg,
        boxShadow: peakShadow,
        duration: FLASH_IN,
        ease: 'power2.out',
      },
      0
    )
    .to(
      flashText,
      {
        color: isBold ? '#9a3412' : '#36322a',
        letterSpacing: isBold ? '-0.015em' : '0em',
        duration: FLASH_IN,
        ease: 'power2.out',
      },
      0
    )
    .to(
      weightFill,
      {
        backgroundColor: isBold ? '#d97706' : '#191713',
        duration: FLASH_IN,
      },
      0
    )
    .to(
      flashPill,
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.4,
        ease: 'power3.out',
      },
      0.08
    );

  // Recede the luminous flash into crisp, settled bold ink.
  const fadeAt = FLASH_IN + FLASH_HOLD;
  activeTl
    .to(
      flashWrap,
      {
        backgroundColor: restBg,
        boxShadow: '0 0 0 0px rgba(245, 158, 11, 0)',
        duration: FLASH_OUT,
        ease: 'power2.inOut',
      },
      fadeAt
    )
    .to(
      flashText,
      {
        color: '#14120e',
        duration: FLASH_OUT,
        ease: 'power2.out',
      },
      fadeAt
    )
    .to(
      flashPill,
      {
        opacity: 0,
        y: -5,
        scale: 0.96,
        duration: 0.55,
        ease: 'power2.in',
      },
      fadeAt + 0.35
    );
}

boldBtn.addEventListener('click', toggleBold);
window.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
    event.preventDefault();
    toggleBold();
  }
});

syncWeight();
