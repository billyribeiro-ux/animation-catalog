/**
 * Scrolling code comment rail: syntax-highlighted technical commentary lines scroll
 * smoothly upward in a seamless infinite loop through a top/bottom gradient fade.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 16; // seconds for one complete pass through all comment lines
const COMMENTS = [
  ['01', '// ', '@scheduler', ' lock-free ring buffer · ', '0.4ms', ' p99 dispatch'],
  ['02', '// ', '@memory', ' arenas recycle frame slabs without GC pauses'],
  ['03', '// ', '@shader', ' precompiled WGSL pipeline · ', '14', ' uniform bindings'],
  ['04', '// ', '@network', ' delta snapshots compressed with zstd level ', '3'],
  ['05', '// ', '@cache', ' immutable content-addressed chunks · ', '99.4%', ' hit rate'],
  ['06', '// ', '@telemetry', ' structured spans sampled at ', '1/256', ' in production'],
  ['07', '// ', '@layout', ' subpixel-aligned text runs cached per glyph atlas'],
  ['08', '// ', '@worker', ' off-thread physics ticks synchronized to ', '120Hz'],
  ['09', '// ', '@storage', ' write-ahead log fsynced every ', '16ms', ' batch window'],
  ['10', '// ', '@security', ' capability tokens scoped per isolate and rotated hourly'],
];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');

function buildList() {
  const frag = document.createDocumentFragment();
  // Duplicate the list so translating yPercent from 0 to -50 loops seamlessly.
  for (let pass = 0; pass < 2; pass++) {
    for (const [ln, prefix, tag, body, num, tail] of COMMENTS) {
      const row = document.createElement('div');
      row.className = 'line';
      row.innerHTML =
        `<span class="ln">${ln}</span>` +
        `<span class="cm">${prefix}<span class="tag">${tag}</span>` +
        `<span class="sym">${body || ''}</span>` +
        (num ? `<span class="num">${num}</span>` : '') +
        (tail ? `<span class="sym">${tail}</span>` : '') +
        `</span>`;
      frag.appendChild(row);
    }
  }
  track.appendChild(frag);
}

buildList();

gsap.to(track, {
  yPercent: -50,
  duration: CYCLE_SECONDS,
  ease: 'none',
  repeat: -1,
});
