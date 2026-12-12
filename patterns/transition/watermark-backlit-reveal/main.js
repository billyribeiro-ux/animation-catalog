/**
 * Watermark backlit reveal. The current page is a sheet of mouldmade paper. On click it
 * lifts against a backlight and turns translucent: the laid lines glow and the watermark
 * — the incoming view's mark — surfaces in the fibres like a ghost. Then the light
 * floods through, the sheet washes out entirely and the page it was hiding stands there.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_AT = 0.15;      // the sheet starts lifting against the lamp
const SHEER_AT = 0.48;     // the fibres go translucent
const GHOST_AT = 0.58;     // the watermark starts surfacing
const GHOST_S = 0.75;      // seconds the ghost takes to surface fully
const FLOOD_AT = 1.22;     // the light floods through
const FLOOD_S = 0.14;      // seconds to full flare
const WASH_S = 0.24;       // seconds for sheet and flare to wash away
const COPY_AT = 1.60;      // the revealed page's copy arrives
// ---------------------------------------------------------------------------------------------

const pass = gsap.timeline({ paused: true });

// The lift and the backlight.
pass.to('[data-view-a]', { scale: 1.045, y: -10, duration: 0.65, ease: 'power2.out' }, LIFT_AT);
pass.fromTo('[data-glow]',
  { autoAlpha: 0, scale: 0.72 },
  { autoAlpha: 1, scale: 1.12, duration: 0.65, ease: 'power2.out' }, LIFT_AT);

// The ink sinks: the old page's own copy fades as the light rises behind it.
pass.to('[data-view-a] .kicker, [data-view-a] h1, [data-view-a] .lede, [data-view-a] .art, [data-view-a] .btn',
  { autoAlpha: 0, y: -14, duration: 0.26, stagger: 0.045, ease: 'power2.in' }, 0.3);

// Translucent fibres and glowing laid lines.
pass.to('[data-view-a]', { opacity: 0.58, duration: 0.55, ease: 'power1.inOut' }, SHEER_AT);
pass.fromTo('[data-laid-glow]', { autoAlpha: 0 }, { autoAlpha: 0.6, duration: 0.5 }, 0.55);

// The watermark surfaces in the sheet like a ghost.
pass.fromTo('[data-mark]',
  { autoAlpha: 0, scale: 1.06 },
  { autoAlpha: 0.9, scale: 1, duration: GHOST_S, ease: 'power2.out' }, GHOST_AT);

// The light floods through and the sheet washes out.
pass.fromTo('[data-flare]', { autoAlpha: 0 }, { autoAlpha: 0.95, duration: FLOOD_S, ease: 'power1.in' }, FLOOD_AT);
pass.to('[data-flare]', { autoAlpha: 0, duration: WASH_S, ease: 'power1.out' }, FLOOD_AT + FLOOD_S);
pass.to('[data-view-a]', { autoAlpha: 0, duration: 0.28, ease: 'power1.in' }, FLOOD_AT + 0.05);
pass.to('[data-glow]', { autoAlpha: 0, duration: 0.28 }, FLOOD_AT + 0.08);

// The revealed page assembles once the sheet has washed away.
pass.fromTo('.view-b .rise',
  { autoAlpha: 0, y: 20 },
  { autoAlpha: 1, y: 0, duration: 0.24, stagger: 0.04, ease: 'power3.out' }, COPY_AT);

document.querySelector('.btn-next').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 0) pass.play(0);
});
document.querySelector('.btn-back').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 1) pass.reverse();
});

window.addEventListener('resize', () => {});
