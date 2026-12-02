/**
 * Sticky table header with progressive elevation shadow.
 *
 * A CSS sticky header pins at the top of the viewport while a ScrollTrigger watching the
 * ledger container ramps a CSS custom property (--stuck) from 0 to 1 over the first
 * SHADOW_RAMP_PX pixels of sticking, casting a layered drop shadow and top progress rail
 * over the scrolling rows beneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SHADOW_RAMP_PX = 140; // scroll distance in px over which the shadow reaches full depth
const SHADOW_STRENGTH = 1.0; // multiplier on the header shadow opacity (0 to 1.4)
const STUCK_THRESHOLD = 0.08; // progress fraction at which the header switches to pinned styling
const SCRUB = 0.25; // seconds the shadow and progress bar smooth behind scroll
// ---------------------------------------------------------------------------------------------

const ENTRIES = [
  ['MR-401', 'Alder Civic Library', 'Nordic Timber Framing Co.', 'Structural Glulam', 284500, 'Oct 02', 'settled'],
  ['MR-402', 'Harborfoot Pedestrian Span', 'Brampton Steelworks', 'Deck Fabrication', 412000, 'Oct 04', 'settled'],
  ['MR-403', 'St. Jude Courtyard Pavilion', 'Oakhaven Masonry', 'Limestone Cladding', 168900, 'Oct 06', 'settled'],
  ['MR-404', 'Mercer Street Commons', 'Solis Glazing Group', 'Triple Curtain Wall', 239400, 'Oct 08', 'settled'],
  ['MR-405', 'Kestrel Conservatory Annex', 'Vela Acoustic Lab', 'Baffle Ceilings', 94200, 'Oct 10', 'review'],
  ['MR-406', 'Alder Civic Library', 'Keller Mechanical', 'Geothermal Loop', 196800, 'Oct 12', 'settled'],
  ['MR-407', 'Riverbend Transit Canopy', 'Brampton Steelworks', 'Cantilever Trusses', 318000, 'Oct 15', 'settled'],
  ['MR-408', 'Cinder House Studios', 'Trowel & Lime Co.', 'Mineral Plaster', 78600, 'Oct 17', 'settled'],
  ['MR-409', 'North Pier Boathouse', 'Cedarline Millwork', 'Louvre Screens', 124300, 'Oct 19', 'settled'],
  ['MR-410', 'Mercer Street Commons', 'Hearthstone Terrazzo', 'Lobby Paving', 152000, 'Oct 21', 'review'],
  ['MR-411', 'St. Jude Courtyard Pavilion', 'Lumen Architectural', 'Cove Luminaires', 64800, 'Oct 23', 'settled'],
  ['MR-412', 'Westgate Reading Room', 'Nordic Timber Framing Co.', 'Acoustic Slats', 112500, 'Oct 25', 'settled'],
  ['MR-413', 'Harborfoot Pedestrian Span', 'Foundry Railings', 'Bronze Handrails', 143700, 'Oct 28', 'settled'],
  ['MR-414', 'Quarry Hill Amphitheater', 'Oakhaven Masonry', 'Tiered Seating', 276000, 'Oct 30', 'settled'],
  ['MR-415', 'Alder Civic Library', 'Solis Glazing Group', 'Clerestory Monitors', 208400, 'Nov 02', 'settled'],
  ['MR-416', 'Riverbend Transit Canopy', 'Keller Mechanical', 'Stormwater Cistern', 135900, 'Nov 05', 'scheduled'],
  ['MR-417', 'Cinder House Studios', 'Cedarline Millwork', 'Oak Stair Treads', 88200, 'Nov 07', 'settled'],
  ['MR-418', 'Kestrel Conservatory Annex', 'Lumen Architectural', 'Daylight Sensors', 53400, 'Nov 10', 'settled'],
  ['MR-419', 'North Pier Boathouse', 'Brampton Steelworks', 'Slipway Pilings', 294000, 'Nov 12', 'review'],
  ['MR-420', 'Quarry Hill Amphitheater', 'Vela Acoustic Lab', 'Stage Canopy', 187500, 'Nov 15', 'settled'],
  ['MR-421', 'Westgate Reading Room', 'Trowel & Lime Co.', 'Limewash Finish', 61200, 'Nov 18', 'settled'],
  ['MR-422', 'Mercer Street Commons', 'Foundry Railings', 'Atrium Balustrade', 119600, 'Nov 20', 'settled'],
  ['MR-423', 'Harborfoot Pedestrian Span', 'Lumen Architectural', 'Deck Wash Lights', 92400, 'Nov 22', 'scheduled'],
  ['MR-424', 'Alder Civic Library', 'Hearthstone Terrazzo', 'Reading Room Floor', 248000, 'Nov 25', 'settled'],
  ['MR-425', 'Riverbend Transit Canopy', 'Solis Glazing Group', 'Windbreak Panels', 164800, 'Nov 28', 'scheduled'],
  ['MR-426', 'St. Jude Courtyard Pavilion', 'Cedarline Millwork', 'Entry Doors', 70600, 'Nov 30', 'settled'],
];

const STATUS_LABEL = {
  settled: 'Settled',
  review: 'In Review',
  scheduled: 'Scheduled',
};

const formatUSD = (n) => '$' + n.toLocaleString('en-US');

const rowsRoot = document.querySelector('[data-rows]');
const ledger = document.querySelector('[data-ledger]');
const head = document.querySelector('[data-sticky-head]');
const headShadow = document.querySelector('[data-head-shadow]');
const progressBar = document.querySelector('[data-head-progress]');
const pinPill = document.querySelector('[data-pin-pill]');

const fragment = document.createDocumentFragment();
for (const [id, project, vendor, phase, amount, issued, status] of ENTRIES) {
  const row = document.createElement('div');
  row.className = 'table-grid ledger-row';
  row.setAttribute('role', 'row');
  row.innerHTML = `
    <div class="cell-id" role="cell">${id}</div>
    <div class="cell-project" role="cell"><strong>${project}</strong><span>${vendor}</span></div>
    <div class="cell-phase" role="cell">${phase}</div>
    <div class="cell-num" role="cell">${formatUSD(amount)}</div>
    <div class="cell-date" role="cell">${issued}</div>
    <div class="badge ${status}" role="cell">${STATUS_LABEL[status]}</div>
  `;
  fragment.appendChild(row);
}
rowsRoot.appendChild(fragment);

// Ramp shadow opacity smoothly over the first SHADOW_RAMP_PX after the header pins at top.
const state = { stuck: 0 };

function applyStickyVisuals() {
  const opacity = Math.min(1, state.stuck * SHADOW_STRENGTH);
  gsap.set([headShadow, progressBar], { opacity });
  const pinned = state.stuck >= STUCK_THRESHOLD;
  head.classList.toggle('is-stuck', pinned);
  pinPill.textContent = pinned ? 'Pinned' : 'Flush';
}

gsap.to(state, {
  stuck: 1,
  ease: 'power2.out',
  onUpdate: applyStickyVisuals,
  scrollTrigger: {
    trigger: ledger,
    start: 'top top',
    end: () => `+=${SHADOW_RAMP_PX}`,
    scrub: SCRUB,
  },
});

// Reading progress rail across the top edge of the stuck header.
gsap.to(progressBar, {
  scaleX: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: ledger,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
