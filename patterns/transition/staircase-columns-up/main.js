/**
 * Staircase columns up.
 *
 * Eight vertical column slices of the incoming view rise sequentially from bottom to top in
 * crisp staircase order, each topped with a thin accent leading edge until the full scene locks in.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_COUNT = 8; // number of vertical staircase columns
const COLUMN_DURATION = 1.05; // seconds for a single column to rise from bottom to top
const STAGGER = 0.14; // seconds between successive columns in staircase order
const EASE = 'power3.inOut';
const CAP_COLORS = ['#e6b86a', '#c64b24']; // leading-edge accent bar color per incoming view
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const columnsLayer = document.querySelector('[data-columns]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Unveil Pavilion 02', 'Return to Pavilion 01'];
let activeIndex = 0;
let timeline = null;

function setResting(index) {
  const other = 1 - index;
  gsap.set(views[index], { zIndex: 2, autoAlpha: 1 });
  gsap.set(views[other], { zIndex: 1, autoAlpha: 0 });
  columnsLayer.style.visibility = 'hidden';
  columnsLayer.innerHTML = '';
  triggerLabel.textContent = LABELS[index];
  trigger.classList.toggle('is-light', index === 1);
}

function buildColumns(incomingEl, capColor) {
  const stageW = stage.clientWidth;
  const stageH = stage.clientHeight;
  columnsLayer.innerHTML = '';
  const slices = [];

  for (let i = 0; i < COLUMN_COUNT; i++) {
    const leftPx = (i / COLUMN_COUNT) * stageW;
    const widthPx = stageW / COLUMN_COUNT + 1;

    const slice = document.createElement('div');
    slice.className = 'col-slice';
    slice.style.left = `${leftPx}px`;
    slice.style.width = `${widthPx}px`;
    slice.style.clipPath = 'inset(100% 0% 0% 0%)';

    const inner = incomingEl.cloneNode(true);
    inner.removeAttribute('data-view');
    inner.classList.add('col-slice-inner');
    inner.style.position = 'absolute';
    inner.style.left = `${-leftPx}px`;
    inner.style.top = '0px';
    inner.style.width = `${stageW}px`;
    inner.style.height = `${stageH}px`;
    inner.style.opacity = '1';
    inner.style.visibility = 'visible';

    const cap = document.createElement('div');
    cap.className = 'col-cap';
    cap.style.background = capColor;
    cap.style.top = '0px';
    cap.style.transform = `translateY(${stageH}px)`;

    slice.appendChild(inner);
    slice.appendChild(cap);
    columnsLayer.appendChild(slice);
    slices.push({ slice, cap, stageH });
  }
  return slices;
}

function triggerStaircase() {
  if (timeline && timeline.isActive()) return;

  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];
  const capColor = CAP_COLORS[activeIndex];
  const slices = buildColumns(incoming, capColor);

  columnsLayer.style.visibility = 'visible';

  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  slices.forEach(({ slice, cap, stageH }, index) => {
    const state = { reveal: 100 };
    const startAt = index * STAGGER;
    timeline.to(
      state,
      {
        reveal: 0,
        duration: COLUMN_DURATION,
        ease: EASE,
        onUpdate() {
          slice.style.clipPath = `inset(${state.reveal.toFixed(2)}% 0% 0% 0%)`;
          cap.style.transform = `translateY(${((state.reveal / 100) * stageH).toFixed(1)}px)`;
        },
      },
      startAt
    );
  });

  triggerLabel.textContent = LABELS[nextIndex];
  trigger.classList.toggle('is-light', nextIndex === 1);
}

setResting(activeIndex);
trigger.addEventListener('click', triggerStaircase);
window.addEventListener('resize', () => {
  if (!timeline || !timeline.isActive()) setResting(activeIndex);
});
