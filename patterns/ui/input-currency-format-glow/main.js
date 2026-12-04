/**
 * Currency input with a live prefix and a valid-entry pulse. Digits are grouped with commas
 * as they type, the $ prefix lifts and lights once an amount exists, and every valid entry
 * fires a soft glow pulse across the field while the locked-rate conversion re-prices below.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RATE = 0.9147; // USD to EUR rate used by the conversion readout
const PULSE_DURATION = 1.35; // seconds the valid-entry glow takes to decay
const MAX_DECIMALS = 2; // decimal places allowed while typing
const PREFIX_LIFT = 1.07; // scale the $ prefix lifts to when the field is active
const PREFIX_ACTIVE = '#8fa2ff';
const PREFIX_IDLE = '#4c5378';
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('[data-amount-input]');
const prefix = document.querySelector('[data-prefix]');
const pulse = document.querySelector('[data-pulse]');
const euro = document.querySelector('[data-euro]');

function formatDraft(raw) {
  let cleaned = raw.replace(/[^0-9.]/g, '');
  const dot = cleaned.indexOf('.');
  if (dot !== -1) cleaned = cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '');
  const [intPart, decPart] = cleaned.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (dot === -1) return grouped;
  return `${grouped}.${(decPart ?? '').slice(0, MAX_DECIMALS)}`;
}

const asNumber = (formatted) => parseFloat(formatted.replace(/,/g, '')) || 0;

input.addEventListener('input', () => {
  const formatted = formatDraft(input.value);
  if (formatted !== input.value) input.value = formatted;

  const value = asNumber(formatted);
  const active = value > 0;
  gsap.to(prefix, {
    color: active ? PREFIX_ACTIVE : PREFIX_IDLE,
    scale: active ? PREFIX_LIFT : 1,
    duration: 0.45,
    ease: 'power2.out',
    overwrite: 'auto',
  });

  if (value >= 1) {
    gsap.fromTo(pulse, { opacity: 0.55, scale: 0.985 }, { opacity: 0, scale: 1.012, duration: PULSE_DURATION, ease: 'power2.out', overwrite: true });
  }

  euro.textContent = `€${(value * RATE).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  gsap.fromTo(euro, { opacity: 0.45 }, { opacity: 1, duration: 0.35, ease: 'power1.out', overwrite: 'auto' });
});
