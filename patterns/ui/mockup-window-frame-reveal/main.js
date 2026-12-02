/**
 * Mockup window frame reveal: an SVG blueprint outline draws the browser perimeter, title bar,
 * address bar, and internal wireframe grid via DrawSVGPlugin before the solid surface and live
 * workspace content materialize inside the frame.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_DRAW_DURATION = 1.65; // seconds for the outer browser frame to draw
const WIRE_DRAW_DURATION = 1.1; // seconds for inner chrome and layout wireframes to trace
const SURFACE_FADE_DURATION = 0.85; // seconds for the white window body to materialize
const CONTENT_STAGGER = 0.1; // seconds between dashboard widgets entering
const HOLD_SECONDS = 2.6; // seconds the completed mockup holds before replaying
// ---------------------------------------------------------------------------------------------

const outerStroke = document.querySelector('[data-draw-outer]');
const innerStrokes = [...document.querySelectorAll('[data-draw-inner]')];
const wireStrokes = [...document.querySelectorAll('[data-draw-wire]')];
const surface = document.querySelector('[data-surface]');
const lights = [...document.querySelectorAll('[data-light]')];
const addressItems = [...document.querySelectorAll('[data-address]')];
const navItems = [...document.querySelectorAll('[data-nav]')];
const banner = document.querySelector('[data-banner]');
const kpis = [...document.querySelectorAll('[data-kpi]')];
const panels = [...document.querySelectorAll('[data-panel]')];
const bars = [...document.querySelectorAll('[data-bar]')];
const feedItems = [...document.querySelectorAll('[data-feed]')];
const phaseLabel = document.querySelector('[data-phase-label]');
const replayBtn = document.querySelector('[data-replay]');

let master = null;

function setInitialState() {
  gsap.set(outerStroke, { drawSVG: '0% 6%', opacity: 1 });
  gsap.set(innerStrokes, { drawSVG: '0%', opacity: 1 });
  gsap.set(wireStrokes, { drawSVG: '0%', opacity: 0.9 });
  gsap.set(surface, { opacity: 0 });
  gsap.set(lights, { scale: 0, opacity: 0 });
  gsap.set(addressItems, { opacity: 0, y: 6 });
  gsap.set(navItems, { opacity: 0, x: -12 });
  gsap.set(banner, { clipPath: 'inset(0 100% 0 0 round 12px)', opacity: 0.4 });
  gsap.set(kpis, { opacity: 0, y: 16 });
  gsap.set(panels, { opacity: 0, y: 18 });
  gsap.set(bars, { scaleY: 0 });
  gsap.set(feedItems, { opacity: 0, x: 10 });
}

function playReveal() {
  if (master) master.kill();
  setInitialState();

  master = gsap.timeline({
    onComplete() {
      gsap.delayedCall(HOLD_SECONDS, playReveal);
    },
  });

  // Phase 1 (0.0s - 1.9s): outer browser perimeter and structural dividers draw as blueprint lines.
  master
    .call(() => {
      phaseLabel.textContent = '01 / Drawing window chrome';
    }, null, 0)
    .to(
      outerStroke,
      {
        drawSVG: '0% 100%',
        duration: FRAME_DRAW_DURATION,
        ease: 'power2.inOut',
      },
      0
    )
    .to(
      innerStrokes,
      {
        drawSVG: '0% 100%',
        duration: WIRE_DRAW_DURATION,
        stagger: 0.22,
        ease: 'power2.out',
      },
      0.55
    )
    .to(
      wireStrokes,
      {
        drawSVG: '0% 100%',
        duration: 0.95,
        stagger: 0.14,
        ease: 'power2.out',
      },
      1.15
    );

  // Phase 2 (1.85s - 3.3s): solid browser surface appears, traffic lights pop, banner wipes in.
  master
    .call(() => {
      phaseLabel.textContent = '02 / Surfacing layout';
    }, null, 1.85)
    .to(
      surface,
      {
        opacity: 1,
        duration: SURFACE_FADE_DURATION,
        ease: 'power2.out',
      },
      1.85
    )
    .to(
      lights,
      {
        scale: 1,
        opacity: 1,
        duration: 0.36,
        stagger: 0.08,
        ease: 'back.out(2.2)',
      },
      2.05
    )
    .to(
      addressItems,
      {
        opacity: 1,
        y: 0,
        duration: 0.45,
        stagger: 0.1,
        ease: 'power2.out',
      },
      2.18
    )
    .to(
      navItems,
      {
        opacity: 1,
        x: 0,
        duration: 0.45,
        stagger: 0.06,
        ease: 'power2.out',
      },
      2.35
    )
    .to(
      banner,
      {
        clipPath: 'inset(0 0% 0 0 round 12px)',
        opacity: 1,
        duration: 0.85,
        ease: 'power3.out',
      },
      2.45
    );

  // Phase 3 (3.1s - 4.9s): KPI metrics, chart bars, and activity rows populate; blueprint lines fade.
  master
    .call(() => {
      phaseLabel.textContent = '03 / Populating workspace';
    }, null, 3.1)
    .to(
      wireStrokes,
      {
        opacity: 0,
        duration: 0.65,
        ease: 'power2.out',
      },
      2.95
    )
    .to(
      [outerStroke, ...innerStrokes],
      {
        opacity: 0.18,
        duration: 0.8,
        ease: 'power2.out',
      },
      3.15
    )
    .to(
      kpis,
      {
        opacity: 1,
        y: 0,
        duration: 0.58,
        stagger: CONTENT_STAGGER,
        ease: 'power3.out',
      },
      3.15
    )
    .to(
      panels,
      {
        opacity: 1,
        y: 0,
        duration: 0.62,
        stagger: 0.14,
        ease: 'power3.out',
      },
      3.48
    )
    .to(
      bars,
      {
        scaleY: 1,
        duration: 0.72,
        stagger: 0.06,
        ease: 'power3.out',
      },
      3.72
    )
    .to(
      feedItems,
      {
        opacity: 1,
        x: 0,
        duration: 0.48,
        stagger: 0.1,
        ease: 'power2.out',
      },
      3.85
    )
    .call(() => {
      phaseLabel.textContent = '04 / Live workspace ready';
    }, null, 4.75);
}

replayBtn.addEventListener('click', () => {
  gsap.killTweensOf(playReveal);
  playReveal();
});

playReveal();
