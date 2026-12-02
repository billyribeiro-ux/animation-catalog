/**
 * Tabs with panels sliding in 3D depth.
 *
 * Inside a perspective stage, the outgoing panel tilts and recedes back along the Z axis as it
 * clears laterally, while the incoming panel rises forward out of depth from the opposite side
 * into sharp focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEPTH_DURATION = 1.85; // seconds for the full 3D depth handoff between panels
const DEPTH_Z = -380; // pixels panels plunge backward into perspective space
const TILT_Y = 20; // degrees of Y-axis rotation as panels enter and exit depth
const LATERAL_PCT = 26; // horizontal percentage travel while moving in Z depth
const BACK_SCALE = 0.78; // scale factor when recessed in the back plane
// ---------------------------------------------------------------------------------------------

const tablist = document.querySelector('[data-tablist]');
const pill = document.querySelector('[data-pill]');
const tabs = [...document.querySelectorAll('[data-tab]')];
const panels = [...document.querySelectorAll('[data-panel]')];

let activeIndex = 0;
let activeTimeline = null;

function measurePill(index) {
  const listRect = tablist.getBoundingClientRect();
  const tabRect = tabs[index].getBoundingClientRect();
  return { x: tabRect.left - listRect.left, width: tabRect.width };
}

function initLayout() {
  const { x, width } = measurePill(activeIndex);
  gsap.set(pill, { x, width });
  panels.forEach((panel, idx) => {
    const isNow = idx === activeIndex;
    gsap.set(panel, {
      autoAlpha: isNow ? 1 : 0,
      xPercent: 0,
      z: isNow ? 0 : DEPTH_Z,
      rotateY: 0,
      scale: isNow ? 1 : BACK_SCALE,
      zIndex: isNow ? 3 : 1,
    });
  });
}

function switchTab(nextIndex) {
  if (nextIndex === activeIndex) return;
  if (activeTimeline) activeTimeline.kill();

  const prevIndex = activeIndex;
  const dir = nextIndex > prevIndex ? 1 : -1;
  activeIndex = nextIndex;

  tabs.forEach((tab, idx) => {
    const isNow = idx === nextIndex;
    tab.classList.toggle('is-active', isNow);
    tab.setAttribute('aria-selected', String(isNow));
  });
  panels.forEach((panel, idx) => {
    panel.classList.toggle('is-active', idx === nextIndex);
  });

  const outgoing = panels[prevIndex];
  const incoming = panels[nextIndex];
  const pillTarget = measurePill(nextIndex);

  // Position incoming panel deep in the Z stack on the opposite side before rising forward
  gsap.set(outgoing, { zIndex: 2 });
  gsap.set(incoming, {
    zIndex: 4,
    autoAlpha: 0,
    xPercent: dir * LATERAL_PCT,
    z: DEPTH_Z,
    rotateY: -dir * TILT_Y,
    scale: BACK_SCALE,
  });

  const tl = gsap.timeline();

  tl.to(pill, {
    x: pillTarget.x,
    width: pillTarget.width,
    duration: DEPTH_DURATION * 0.6,
    ease: 'power3.inOut',
  }, 0);

  // Outgoing recedes into depth and banks away
  tl.to(outgoing, {
    xPercent: -dir * LATERAL_PCT,
    z: DEPTH_Z,
    rotateY: dir * TILT_Y,
    scale: BACK_SCALE,
    autoAlpha: 0,
    duration: DEPTH_DURATION * 0.78,
    ease: 'power2.inOut',
  }, 0);

  // Incoming rises forward out of depth into the front focal plane
  tl.to(incoming, {
    autoAlpha: 1,
    duration: DEPTH_DURATION * 0.45,
    ease: 'power2.out',
  }, DEPTH_DURATION * 0.14);

  tl.to(incoming, {
    xPercent: 0,
    z: 0,
    rotateY: 0,
    scale: 1,
    duration: DEPTH_DURATION * 0.86,
    ease: 'power3.out',
  }, DEPTH_DURATION * 0.14);

  activeTimeline = tl;
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => switchTab(index));
});

window.addEventListener('resize', () => {
  const { x, width } = measurePill(activeIndex);
  gsap.set(pill, { x, width });
});

initLayout();
