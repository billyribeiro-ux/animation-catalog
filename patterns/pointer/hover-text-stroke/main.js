/**
 * Hover text stroke: hovering a chapter heading fades its solid ink fill back while an SVG
 * stroke dashoffset progressively traces a vermilion outline around every glyph perimeter,
 * accompanied by a drafting rule and a pointer-steered charcoal echo contour.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DASH_LEN = 640; // SVG user units covering the longest single-glyph perimeter
const DRAW_DURATION = 1.65; // seconds for the vermilion outline to trace all the way around
const ECHO_DURATION = 1.95; // seconds for the secondary charcoal contour to finish
const ECHO_SHIFT = 14; // px offset range of the charcoal echo contour steered by pointer
const HOLLOW_OPACITY = 0.06; // remaining fill opacity once the outline takes over
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const items = [...document.querySelectorAll('.stroke-item')];

document.fonts.ready.then(() => {
  items.forEach((item) => {
    const fill = item.querySelector('.word-fill');
    const stroke = item.querySelector('.word-stroke');
    const echo = item.querySelector('.word-echo');
    const rule = item.querySelector('.word-rule');
    const ruleLen = Math.hypot(
      Number(rule.getAttribute('x2')) - Number(rule.getAttribute('x1')),
      Number(rule.getAttribute('y2')) - Number(rule.getAttribute('y1'))
    );

    gsap.set(stroke, { strokeDasharray: DASH_LEN, strokeDashoffset: DASH_LEN, opacity: 0 });
    gsap.set(echo, { strokeDasharray: DASH_LEN, strokeDashoffset: DASH_LEN, opacity: 0, x: 0, y: 0 });
    gsap.set(rule, { strokeDasharray: ruleLen, strokeDashoffset: ruleLen, opacity: 0 });

    const drawTl = gsap.timeline({ paused: true });
    drawTl
      .to(fill, { fillOpacity: HOLLOW_OPACITY, duration: DRAW_DURATION * 0.65, ease: 'power2.out' }, 0)
      .to(stroke, { opacity: 1, duration: 0.08 }, 0)
      .to(stroke, { strokeDashoffset: 0, duration: reduced ? 0.2 : DRAW_DURATION, ease: 'power1.inOut' }, 0)
      .to(echo, { opacity: 0.72, duration: 0.12 }, 0.16)
      .to(echo, { strokeDashoffset: 0, duration: reduced ? 0.2 : ECHO_DURATION, ease: 'power1.inOut' }, 0.16)
      .to(rule, { opacity: 1, duration: 0.08 }, 0)
      .to(rule, { strokeDashoffset: 0, duration: reduced ? 0.2 : DRAW_DURATION * 0.9, ease: 'power2.inOut' }, 0);

    function steerEcho(event) {
      if (reduced) return;
      const rect = item.getBoundingClientRect();
      const nx = gsap.utils.clamp(0, 1, (event.clientX - rect.left) / Math.max(1, rect.width));
      const ny = gsap.utils.clamp(0, 1, (event.clientY - rect.top) / Math.max(1, rect.height));
      const ox = 4 + (0.5 - nx) * ECHO_SHIFT * 2;
      const oy = 3 + (0.5 - ny) * ECHO_SHIFT * 1.4;
      gsap.to(echo, { x: ox, y: oy, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
    }

    item.addEventListener('pointerenter', (event) => {
      drawTl.timeScale(1).play();
      steerEcho(event);
    });

    item.addEventListener('pointermove', steerEcho);

    item.addEventListener('pointerleave', () => {
      drawTl.timeScale(1.8).reverse();
      gsap.to(echo, { x: 0, y: 0, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
    });
  });
});
