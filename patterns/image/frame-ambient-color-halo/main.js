/**
 * Ambient color halo. A blurred duplicate of the artwork sits behind the sleeve and breathes
 * on a GSAP clock: it scales and tilts slowly, swings its hue either side of the source
 * colours, and the sleeve rises and falls above it. The duplicate is the same photograph, so
 * the glow is always the picture's own light.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BREATHE_TIME = 3.2; // seconds for one scale breath of the halo
const BREATHE_FROM = 1.06; // halo scale at the tight end of the breath
const BREATHE_TO = 1.3; // halo scale at the wide end of the breath
const TILT_SWING = 4; // degrees the halo tilts across one breath
const HUE_TIME = 3; // seconds for one hue swing of the halo
const HUE_SWING = 45; // degrees of hue swing either side of the source colours
const HALO_BLUR = 60; // px of blur on the duplicate
const FLOAT_TIME = 7; // seconds for one rise and fall of the sleeve
const FLOAT_PX = 7; // how far the sleeve rises and falls
// ---------------------------------------------------------------------------------------------

const halo = document.querySelector('[data-halo]');
const sleeve = document.querySelector('[data-sleeve]');

const tint = `blur(${HALO_BLUR}px) saturate(1.45)`;
const glowLow = `${tint} brightness(1.12) hue-rotate(${-HUE_SWING}deg)`;
const glowHigh = `${tint} brightness(1.34) hue-rotate(${HUE_SWING}deg)`;

gsap.set(halo, { scale: BREATHE_FROM, filter: glowLow });

// The breath: scale and tilt on one clock, hue and brightness on their own slower clock.
gsap.to(halo, { scale: BREATHE_TO, rotation: TILT_SWING, duration: BREATHE_TIME, ease: 'sine.inOut', yoyo: true, repeat: -1 });
gsap.to(halo, { filter: glowHigh, duration: HUE_TIME, ease: 'sine.inOut', yoyo: true, repeat: -1 });

// The sleeve floats gently above its own light.
gsap.fromTo(sleeve, { y: -FLOAT_PX }, { y: FLOAT_PX, duration: FLOAT_TIME, ease: 'sine.inOut', yoyo: true, repeat: -1 });
