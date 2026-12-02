/**
 * Table pagination slide transition.
 *
 * Switching pages mounts the incoming rows in an adjacent off-screen layer inside a clipped
 * table viewport, then slides outgoing and incoming rows horizontally in opposite directions
 * with a subtle per-row cascade while the active page pill glides across the pager track.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 1.65; // seconds for the horizontal page glide
const ROW_STAGGER = 0.055; // seconds between consecutive rows during a slide
const SLIDE_EASE = 'power2.inOut'; // symmetric curve that keeps motion legible mid-flight
const EXIT_OPACITY = 0.22; // opacity reached by outgoing rows as they leave the viewport
// ---------------------------------------------------------------------------------------------

const PAGES = [
  [
    ['BM-101', 'MV Skagerrak', 'Nordic Line', 'Gothenburg', 'Rotterdam', 'Dec 04 · 06:30', '1,420 t', 'transit'],
    ['BM-102', 'MV Kattegat Star', 'Hanseatic Freight', 'Hamburg', 'Gdansk', 'Dec 04 · 11:15', '980 t', 'docked'],
    ['BM-103', 'MV Borealis', 'Fjord Marine', 'Oslo', 'Antwerp', 'Dec 05 · 04:00', '2,150 t', 'transit'],
    ['BM-104', 'MV Kalmar Bay', 'Vester Cargo', 'Malmo', 'Tallinn', 'Dec 05 · 09:40', '760 t', 'customs'],
    ['BM-105', 'MV Vistula Crest', 'Baltic Express', 'Gdansk', 'Helsinki', 'Dec 05 · 15:20', '1,640 t', 'transit'],
    ['BM-106', 'MV Bornholm', 'Nordic Line', 'Aarhus', 'Riga', 'Dec 06 · 08:10', '1,110 t', 'docked'],
    ['BM-107', 'MV Aland Dawn', 'Karelian Sea', 'Turku', 'Lubeck', 'Dec 06 · 14:45', '890 t', 'customs'],
  ],
  [
    ['BM-108', 'MV Severn Tide', 'Atlantic Bridge', 'Felixstowe', 'Rotterdam', 'Dec 07 · 07:00', '2,480 t', 'customs'],
    ['BM-109', 'MV Bremer Haven', 'Hanseatic Freight', 'Bremen', 'Klaipeda', 'Dec 07 · 12:30', '1,340 t', 'transit'],
    ['BM-110', 'MV Narvik Wind', 'Fjord Marine', 'Bergen', 'Immingham', 'Dec 07 · 19:00', '1,870 t', 'docked'],
    ['BM-111', 'MV Saimaa Link', 'Karelian Sea', 'Kotka', 'Hamburg', 'Dec 08 · 05:15', '1,020 t', 'transit'],
    ['BM-112', 'MV Scheldt Run', 'Vester Cargo', 'Antwerp', 'Stockholm', 'Dec 08 · 10:50', '2,290 t', 'customs'],
    ['BM-113', 'MV Kiel Canal', 'Baltic Express', 'Kiel', 'Tallinn', 'Dec 08 · 16:40', '940 t', 'docked'],
    ['BM-114', 'MV Gotland Arc', 'Nordic Line', 'Visby', 'Gdansk', 'Dec 09 · 08:25', '1,510 t', 'transit'],
  ],
  [
    ['BM-115', 'MV Oresund', 'Nordic Line', 'Copenhagen', 'Rotterdam', 'Dec 09 · 14:00', '1,790 t', 'docked'],
    ['BM-116', 'MV Curonian', 'Baltic Express', 'Klaipeda', 'Lubeck', 'Dec 10 · 06:10', '1,230 t', 'transit'],
    ['BM-117', 'MV Stavanger', 'Fjord Marine', 'Stavanger', 'Antwerp', 'Dec 10 · 11:45', '2,040 t', 'customs'],
    ['BM-118', 'MV Bothnia Ice', 'Karelian Sea', 'Oulu', 'Hamburg', 'Dec 10 · 17:30', '1,160 t', 'transit'],
    ['BM-119', 'MV Elbe Pride', 'Hanseatic Freight', 'Hamburg', 'Riga', 'Dec 11 · 08:00', '1,680 t', 'docked'],
    ['BM-120', 'MV Odense Gate', 'Vester Cargo', 'Odense', 'Helsinki', 'Dec 11 · 13:20', '870 t', 'transit'],
    ['BM-121', 'MV Daugava', 'Baltic Express', 'Riga', 'Gothenburg', 'Dec 12 · 07:50', '1,390 t', 'customs'],
  ],
  [
    ['BM-122', 'MV Zeebrugge', 'Atlantic Bridge', 'Zeebrugge', 'Oslo', 'Dec 12 · 15:15', '2,310 t', 'transit'],
    ['BM-123', 'MV Hanko Mist', 'Karelian Sea', 'Hanko', 'Bremen', 'Dec 13 · 06:40', '1,050 t', 'docked'],
    ['BM-124', 'MV Limfjord', 'Nordic Line', 'Aalborg', 'Gdansk', 'Dec 13 · 12:10', '930 t', 'customs'],
    ['BM-125', 'MV Tallinn Bay', 'Baltic Express', 'Tallinn', 'Rotterdam', 'Dec 13 · 18:30', '1,820 t', 'transit'],
    ['BM-126', 'MV Trondheim', 'Fjord Marine', 'Trondheim', 'Hamburg', 'Dec 14 · 09:00', '1,560 t', 'docked'],
    ['BM-127', 'MV Rostock Star', 'Hanseatic Freight', 'Rostock', 'Malmo', 'Dec 14 · 14:25', '1,190 t', 'transit'],
    ['BM-128', 'MV North Cape', 'Atlantic Bridge', 'Antwerp', 'Turku', 'Dec 15 · 07:45', '2,410 t', 'customs'],
  ],
];

const STATUS_TEXT = {
  transit: 'In Transit',
  customs: 'Customs Hold',
  docked: 'Berth Cleared',
};

const viewport = document.querySelector('[data-viewport]');
const rangeLabel = document.querySelector('[data-range]');
const pageMeta = document.querySelector('[data-page-meta]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');
const pageBtns = [...document.querySelectorAll('[data-page]')];
const pillSlider = document.querySelector('[data-pill-slider]');

let currentPage = 0;
let activeLayer = null;
let activeTimeline = null;

function buildPageLayer(pageIndex) {
  const layer = document.createElement('div');
  layer.className = 'page-layer';
  PAGES[pageIndex].forEach(([code, vessel, carrier, from, to, eta, weight, status]) => {
    const row = document.createElement('div');
    row.className = 'grid-cols row';
    row.innerHTML = `
      <div class="code">${code}</div>
      <div class="vessel"><strong>${vessel}</strong><span>${carrier}</span></div>
      <div class="route">${from}<b>→</b>${to}</div>
      <div class="eta">${eta}</div>
      <div class="weight">${weight}</div>
      <div class="status ${status}">${STATUS_TEXT[status]}</div>
    `;
    layer.appendChild(row);
  });
  return layer;
}

function updatePagerUI(pageIndex, animatePill = true) {
  const start = String(pageIndex * 7 + 1).padStart(2, '0');
  const end = String((pageIndex + 1) * 7).padStart(2, '0');
  rangeLabel.innerHTML = `Showing <strong>${start}–${end}</strong> of 28 consignments`;
  pageMeta.innerHTML = `Page <strong>${pageIndex + 1}</strong> of ${PAGES.length}`;
  prevBtn.disabled = pageIndex === 0;
  nextBtn.disabled = pageIndex === PAGES.length - 1;

  pageBtns.forEach((btn, idx) => btn.classList.toggle('is-active', idx === pageIndex));
  const x = pageIndex * 38;
  if (animatePill) {
    gsap.to(pillSlider, { x, duration: 0.55, ease: 'power3.out' });
  } else {
    gsap.set(pillSlider, { x });
  }
}

function goToPage(nextIndex) {
  if (nextIndex === currentPage || nextIndex < 0 || nextIndex >= PAGES.length) return;
  const dir = nextIndex > currentPage ? 1 : -1;

  if (activeTimeline) {
    activeTimeline.progress(1).kill();
  }

  const outgoing = activeLayer;
  const incoming = buildPageLayer(nextIndex);
  viewport.appendChild(incoming);

  const outRows = [...outgoing.children];
  const inRows = [...incoming.children];

  gsap.set(inRows, { xPercent: dir * 100, opacity: 0.35 });

  currentPage = nextIndex;
  activeLayer = incoming;
  updatePagerUI(nextIndex, true);

  activeTimeline = gsap.timeline({
    onComplete() {
      outgoing.remove();
      activeTimeline = null;
    },
  });

  activeTimeline.to(
    outRows,
    {
      xPercent: -dir * 100,
      opacity: EXIT_OPACITY,
      duration: SLIDE_DURATION,
      stagger: ROW_STAGGER,
      ease: SLIDE_EASE,
    },
    0,
  );

  activeTimeline.to(
    inRows,
    {
      xPercent: 0,
      opacity: 1,
      duration: SLIDE_DURATION,
      stagger: ROW_STAGGER,
      ease: SLIDE_EASE,
    },
    0.04,
  );
}

// Mount initial page cleanly.
activeLayer = buildPageLayer(0);
viewport.appendChild(activeLayer);
updatePagerUI(0, false);

prevBtn.addEventListener('click', () => goToPage(currentPage - 1));
nextBtn.addEventListener('click', () => goToPage(currentPage + 1));
pageBtns.forEach((btn) => {
  btn.addEventListener('click', () => goToPage(Number(btn.dataset.page)));
});
