/**
 * Folded Map Uncrease.
 *
 * A 2x2 folio grid shares one unified 800x520 cartographic SVG sliced into four viewBox
 * quadrants. Unfolding happens in two physically exact, zero-gap stages on scroll: first
 * the horizontal pocket crease opens flat, then the hinged left cover panels swing open
 * across the vertical center crease to lay out the complete vector route diagram.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the fold motion lags behind scroll
const FOLD_X_DEG = 42; // starting horizontal pocket crease angle per half
const FOLD_Y_DEG = 179; // starting closed cover angle on the left quadrants
const RIG_TILT_X = 18; // starting perspective pitch on the map rig
const RIG_TILT_Y = -20; // starting perspective yaw on the map rig
const ROUTE_LENGTH = 940; // approximate length of the primary traverse path in SVG units
const TOTAL_KM = 18.6; // full route length displayed in telemetry
// ---------------------------------------------------------------------------------------------

const MAP_SVG_CONTENT = `
  <rect x="0" y="0" width="800" height="520" fill="#f6f2e8" />
  <rect x="18" y="18" width="764" height="484" fill="none" stroke="#223028" stroke-width="1.4" opacity="0.7" />
  <rect x="24" y="24" width="752" height="472" fill="none" stroke="#223028" stroke-width="0.6" opacity="0.35" />

  <!-- Subtle cartographic grid -->
  <g stroke="#2a3d33" stroke-width="0.6" opacity="0.16">
    <line x1="160" y1="24" x2="160" y2="496" />
    <line x1="280" y1="24" x2="280" y2="496" />
    <line x1="400" y1="24" x2="400" y2="496" />
    <line x1="520" y1="24" x2="520" y2="496" />
    <line x1="640" y1="24" x2="640" y2="496" />
    <line x1="24" y1="140" x2="776" y2="140" />
    <line x1="24" y1="260" x2="776" y2="260" />
    <line x1="24" y1="380" x2="776" y2="380" />
  </g>

  <!-- Elevation bands & contour rings -->
  <g fill="none" stroke="#365c4c" stroke-linecap="round">
    <path d="M55,395 C140,340 190,220 295,180 C410,136 520,175 610,120 C675,80 735,96 768,128" stroke-width="1" opacity="0.24" />
    <path d="M40,445 C145,405 225,295 340,248 C458,200 562,235 660,185 C715,156 752,172 774,195" stroke-width="1" opacity="0.28" />
    <path d="M110,485 C215,435 280,350 402,310 C518,272 622,302 768,265" stroke-width="1" opacity="0.22" />
    <ellipse cx="220" cy="146" rx="92" ry="52" transform="rotate(-14 220 146)" stroke-width="0.9" opacity="0.26" />
    <ellipse cx="220" cy="146" rx="54" ry="28" transform="rotate(-14 220 146)" stroke-width="0.9" opacity="0.34" />
    <ellipse cx="592" cy="348" rx="110" ry="62" transform="rotate(11 592 348)" stroke-width="0.9" opacity="0.25" />
    <ellipse cx="592" cy="348" rx="64" ry="34" transform="rotate(11 592 348)" stroke-width="0.9" opacity="0.34" />
    <ellipse cx="476" cy="112" rx="70" ry="38" transform="rotate(-8 476 112)" stroke-width="0.85" opacity="0.24" />
  </g>

  <!-- River valley -->
  <path d="M24,208 C112,235 168,318 258,348 C342,376 435,342 508,395 C566,438 625,468 728,496"
    fill="none" stroke="#8fb3ad" stroke-width="12" stroke-linecap="round" opacity="0.38" />
  <path d="M24,208 C112,235 168,318 258,348 C342,376 435,342 508,395 C566,438 625,468 728,496"
    fill="none" stroke="#4f7f78" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />

  <!-- Secondary dashed ridge trail -->
  <path d="M108,390 C175,305 245,258 352,216 C432,184 532,165 654,118"
    fill="none" stroke="#2c493d" stroke-width="1.4" stroke-dasharray="5 5" opacity="0.55" />

  <!-- Primary vector route base & animated draw -->
  <path d="M84,418 C132,372 162,276 232,240 C306,202 356,288 430,262 C508,234 522,138 602,146 C666,152 678,256 724,220"
    fill="none" stroke="#c84b2a" stroke-width="3.6" stroke-linecap="round" opacity="0.18" />
  <path data-route-stroke
    d="M84,418 C132,372 162,276 232,240 C306,202 356,288 430,262 C508,234 522,138 602,146 C666,152 678,256 724,220"
    fill="none" stroke="#c84b2a" stroke-width="3.6" stroke-linecap="round" />

  <!-- Waypoints & labels -->
  <g font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" fill="#1b241e">
    <circle cx="84" cy="418" r="6" fill="#f6f2e8" stroke="#c84b2a" stroke-width="2.5" />
    <text x="98" y="422" font-weight="700">01 BASE CAMP · 1420M</text>

    <circle cx="232" cy="240" r="5.5" fill="#f6f2e8" stroke="#c84b2a" stroke-width="2.5" />
    <text x="150" y="222" font-weight="700">02 NORTH COL · 2180M</text>

    <circle cx="430" cy="262" r="5.5" fill="#f6f2e8" stroke="#c84b2a" stroke-width="2.5" />
    <text x="442" y="280" font-weight="700">03 SADDLE HUT · 2640M</text>

    <circle cx="602" cy="146" r="5.5" fill="#f6f2e8" stroke="#c84b2a" stroke-width="2.5" />
    <text x="540" y="128" font-weight="700">04 GRANITE SPUR · 3010M</text>

    <circle cx="724" cy="220" r="7" fill="#c84b2a" />
    <circle cx="724" cy="220" r="3" fill="#f6f2e8" />
    <text x="616" y="248" font-weight="700" fill="#b84426">05 SUMMIT PASS · 3290M</text>
  </g>

  <!-- Map title block & compass rose -->
  <g font-family="ui-monospace, SFMono-Regular, Menlo, monospace" fill="#2b3830">
    <text x="40" y="50" font-size="11" font-weight="700" letter-spacing="2">SECTOR IV // VALE NORD</text>
    <text x="40" y="66" font-size="9" opacity="0.7">46°32'N  07°58'E  DATUM WGS84</text>

    <g transform="translate(724, 72)">
      <circle cx="0" cy="0" r="20" fill="none" stroke="#2b3830" stroke-width="0.9" opacity="0.55" />
      <polygon points="0,-16 4,0 0,-3 -4,0" fill="#c84b2a" />
      <polygon points="0,16 4,0 0,3 -4,0" fill="#2b3830" opacity="0.5" />
      <text x="-3.5" y="-23" font-size="9" font-weight="700">N</text>
    </g>

    <!-- Bottom-right scale legend -->
    <g transform="translate(558, 466)">
      <rect x="0" y="0" width="44" height="5" fill="#223028" />
      <rect x="44" y="0" width="44" height="5" fill="none" stroke="#223028" stroke-width="1" />
      <rect x="88" y="0" width="44" height="5" fill="#223028" />
      <rect x="132" y="0" width="44" height="5" fill="none" stroke="#223028" stroke-width="1" />
      <text x="0" y="-6" font-size="8.5" opacity="0.75">0</text>
      <text x="82" y="-6" font-size="8.5" opacity="0.75">2 KM</text>
      <text x="158" y="-6" font-size="8.5" opacity="0.75">4 KM</text>
    </g>
  </g>
`;

document.querySelectorAll('[data-map-slice]').forEach((svg) => {
  svg.innerHTML = MAP_SVG_CONTENT;
});

const rig = document.querySelector('[data-rig]');
const shadow = document.querySelector('[data-shadow]');
const halfTop = document.querySelector('[data-half-top]');
const halfBottom = document.querySelector('[data-half-bottom]');
const quadTL = document.querySelector('[data-quad="tl"]');
const quadTR = document.querySelector('[data-quad="tr"]');
const quadBL = document.querySelector('[data-quad="bl"]');
const quadBR = document.querySelector('[data-quad="br"]');
const shades = document.querySelectorAll('[data-shade]');
const creases = document.querySelectorAll('[data-crease]');
const routes = document.querySelectorAll('[data-route-stroke]');
const angleReadout = document.querySelector('[data-angle]');
const distReadout = document.querySelector('[data-dist]');
const barFill = document.querySelector('[data-bar]');

routes.forEach((path) => {
  path.setAttribute('stroke-dasharray', String(ROUTE_LENGTH));
  path.setAttribute('stroke-dashoffset', String(ROUTE_LENGTH * 0.85));
});

// Explicit initial folded pocket-map pose before constructing the scrubbed timeline.
gsap.set(rig, { xPercent: -22, rotateX: RIG_TILT_X, rotateY: RIG_TILT_Y, rotateZ: -4, scale: 0.9 });
gsap.set(shadow, { xPercent: -4, y: 26, scaleX: 0.54, scaleY: 0.82, opacity: 0.78 });
gsap.set(halfTop, { rotateX: -FOLD_X_DEG });
gsap.set(halfBottom, { rotateX: FOLD_X_DEG });
gsap.set([quadTL, quadBL], { rotateY: FOLD_Y_DEG, z: 2 });
gsap.set([quadTR, quadBR], { rotateY: 0 });
gsap.set(shades, { opacity: 1 });
gsap.set(creases, { opacity: 1 });

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

// Stage 1 (0 -> 0.24): Horizontal pocket fold flattens to 0° while left panels remain closed (sin 180° = 0 -> zero gap).
timeline
  .to(halfTop, { rotateX: 0, duration: 0.24, ease: 'power2.out' }, 0)
  .to(halfBottom, { rotateX: 0, duration: 0.24, ease: 'power2.out' }, 0)
  // Stage 2 (0.24 -> 1.0): Vertical cover flaps swing smoothly open from 179° -> 0° into full 2x2 folio.
  .to([quadTL, quadBL], { rotateY: 0, z: 0, duration: 0.76, ease: 'power3.out' }, 0.24)
  // Right panels counter-flex subtly at mid-open then settle flat, giving realistic V-book volume.
  .to([quadTR, quadBR], { rotateY: -22, duration: 0.26, ease: 'power2.out' }, 0.24)
  .to([quadTR, quadBR], { rotateY: 0, duration: 0.5, ease: 'power2.inOut' }, 0.5)
  // Center the rig and flatten perspective across the full track.
  .to(rig, { xPercent: 0, rotateX: 0, rotateY: 0, rotateZ: 0, scale: 1, duration: 1, ease: 'power2.out' }, 0)
  .to(shadow, { xPercent: 0, y: 14, scaleX: 0.99, scaleY: 0.99, opacity: 0.42, duration: 1, ease: 'power2.out' }, 0)
  .to(shades, { opacity: 0, duration: 0.72, ease: 'power1.out' }, 0.28)
  .to(creases, { opacity: 0.14, duration: 0.72, ease: 'power1.out' }, 0.28)
  .to(
    state,
    {
      progress: 1,
      duration: 1,
      ease: 'none',
      onUpdate() {
        const p = state.progress;
        const openPhase = Math.max(0, (p - 0.24) / 0.76);
        const curDeg = FOLD_Y_DEG * Math.pow(1 - openPhase, 3);
        const km = 4.2 + (TOTAL_KM - 4.2) * p;
        angleReadout.textContent = `${curDeg.toFixed(0)}°`;
        distReadout.textContent = `${km.toFixed(1).padStart(4, '0')} km`;
        gsap.set(barFill, { scaleX: p });
        const offset = ROUTE_LENGTH * (0.85 * (1 - openPhase));
        routes.forEach((path) => path.setAttribute('stroke-dashoffset', offset.toFixed(1)));
      },
    },
    0,
  );
