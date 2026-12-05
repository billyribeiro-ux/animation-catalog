/**
 * Skeleton shimmer card: sleek dark dashboard cards cycle smoothly between a diagonal metallic
 * shimmer skeleton state and populated live metrics with an animated sparkline draw and count-up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHIMMER_SPEED = 0.6; // seconds for the sheen to cross the blocks in one direction
const SKELETON_HOLD = 2.65; // seconds spent showing the shimmering skeleton state
const CARD_STAGGER = 0.85; // seconds between the primary card and feed card hydrating
const LIVE_HOLD = 2.5; // seconds spent displaying populated live metrics before recycling
const REVEAL_STAGGER = 0.07; // seconds between staggered metric cells rising in
// ---------------------------------------------------------------------------------------------

const sheens = [...document.querySelectorAll('[data-sheen]')];
const skeletons = [...document.querySelectorAll('[data-skeleton]')];
const liveLayers = [...document.querySelectorAll('[data-live]')];
const primaryItems = [...liveLayers[0].querySelectorAll('[data-item]')];
const feedItems = [...liveLayers[1].querySelectorAll('[data-item]')];
const cycleBars = [...document.querySelectorAll('[data-cycle-bar]')];
const phaseEl = document.querySelector('[data-phase]');
const dotEl = document.querySelector('[data-dot]');
const counterEl = document.querySelector('[data-counter]');
const spark = document.querySelector('[data-spark]');
const area = document.querySelector('[data-area]');
const reloadBtn = document.querySelector('[data-reload]');

const sparkLength = spark.getTotalLength();
gsap.set(spark, { strokeDasharray: sparkLength, strokeDashoffset: sparkLength });
gsap.set(area, { opacity: 0 });
gsap.set(liveLayers, { opacity: 0 });
gsap.set(skeletons, { opacity: 1 });

// Continuous diagonal metallic shimmer across all skeleton placeholders. The band yoyos
// inside a narrow travel so its bright core stays on the blocks at every phase of the loop.
gsap.fromTo(
  sheens,
  { xPercent: -18 },
  { xPercent: 18, duration: SHIMMER_SPEED, ease: 'sine.inOut', yoyo: true, repeat: -1 }
);

const revenue = { value: 218400 };
const feedAt = SKELETON_HOLD + CARD_STAGGER;
const resetAt = feedAt + 0.85 + LIVE_HOLD;
const totalCycle = resetAt + 0.6;

function formatUSD(amount) {
  return '$' + Math.round(amount).toLocaleString('en-US');
}

const cycle = gsap.timeline({ repeat: -1 });

// Phase 1: Full shimmering skeleton window with continuous cycle progress rail.
cycle
  .add(() => {
    phaseEl.textContent = 'Syncing ledger…';
    dotEl.style.background = '#38bdf8';
  }, 0)
  .fromTo(
    cycleBars,
    { scaleX: 0 },
    { scaleX: 1, duration: totalCycle, ease: 'none', immediateRender: false },
    0
  )
  // Phase 2A: Hydrate the primary revenue card first while the feed card keeps shimmering.
  .add(() => {
    phaseEl.textContent = 'Hydrating live metrics…';
    dotEl.style.background = '#38bdf8';
  }, SKELETON_HOLD)
  .to(skeletons[0], { opacity: 0, duration: 0.45, ease: 'power2.out' }, SKELETON_HOLD)
  .to(liveLayers[0], { opacity: 1, duration: 0.48, ease: 'power2.out' }, SKELETON_HOLD + 0.08)
  .fromTo(
    primaryItems,
    { y: 14, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.52, stagger: REVEAL_STAGGER, ease: 'power3.out', immediateRender: false },
    SKELETON_HOLD + 0.12
  )
  .fromTo(
    spark,
    { strokeDashoffset: sparkLength },
    { strokeDashoffset: 0, duration: 0.9, ease: 'power2.out', immediateRender: false },
    SKELETON_HOLD + 0.12
  )
  .fromTo(
    area,
    { opacity: 0 },
    { opacity: 1, duration: 0.65, ease: 'power2.out', immediateRender: false },
    SKELETON_HOLD + 0.35
  )
  .fromTo(
    revenue,
    { value: 218400 },
    {
      value: 284920,
      duration: 0.9,
      ease: 'power3.out',
      immediateRender: false,
      onUpdate: () => {
        counterEl.textContent = formatUSD(revenue.value);
      },
    },
    SKELETON_HOLD + 0.08
  )
  // Phase 2B: Hydrate the settlements feed card so intermediate captures show both states side by side.
  .add(() => {
    phaseEl.textContent = 'Live · 1,842 accounts';
    dotEl.style.background = '#34d399';
  }, feedAt)
  .to(skeletons[1], { opacity: 0, duration: 0.45, ease: 'power2.out' }, feedAt)
  .to(liveLayers[1], { opacity: 1, duration: 0.48, ease: 'power2.out' }, feedAt + 0.08)
  .fromTo(
    feedItems,
    { y: 14, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.52, stagger: REVEAL_STAGGER, ease: 'power3.out', immediateRender: false },
    feedAt + 0.1
  )
  // Phase 3: Crossfade cleanly back to the metallic shimmer skeleton.
  .to(liveLayers, { opacity: 0, duration: 0.42, ease: 'power2.in' }, resetAt)
  .to(skeletons, { opacity: 1, duration: 0.48, ease: 'power2.out' }, resetAt + 0.1);

reloadBtn.addEventListener('click', () => {
  cycle.restart();
});
