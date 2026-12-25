import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const digitalSheet = document.getElementById('sheet-digital');
const scanBar = document.getElementById('scan-bar');
const scanBadge = document.getElementById('scan-badge');

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function render(rawP) {
  const p = clamp01(rawP);

  // Seam reveals crisp modern re-set type below, leaving yellowed halftone above:
  // p=0 -> 100% yellowed sepia page, p=0.5 -> seam dead center, p=1 -> 100% crisp modern page
  const cutPct = (1 - p) * 100;
  digitalSheet.style.clipPath = `inset(${cutPct.toFixed(3)}% 0 0 0)`;

  scanBar.style.top = `${cutPct.toFixed(3)}%`;

  const pct = Math.round(p * 100);
  if (p <= 0.01) {
    scanBar.style.opacity = '0.45';
    scanBadge.textContent = 'ARCHIVE · READY 1200 DPI';
    scanBadge.style.borderColor = '#8c7a62';
  } else if (p >= 0.98) {
    scanBar.style.opacity = '0.9';
    scanBadge.textContent = 'VERIFIED · 100% DIGITAL';
    scanBadge.style.borderColor = '#2ea8ff';
  } else {
    scanBar.style.opacity = '1';
    scanBadge.textContent = `DIGITIZING ${String(pct).padStart(2, '0')}% · OCR LOCK`;
    scanBadge.style.borderColor = '#2ea8ff';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(1);
} else {
  render(0);
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}
