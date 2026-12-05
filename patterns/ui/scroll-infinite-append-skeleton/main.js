/**
 * Infinite append with skeleton rows. An intersection sentinel watches for the end of the
 * feed (with a root margin so loading starts before the bottom arrives); each batch is
 * appended as shimmering skeleton rows that crossfade into real posts a beat later. The
 * rows carry their final height from the first frame, so nothing above the fold shifts
 * and the scroll never hitches.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_ROWS = 9; // posts rendered on load
const BATCH_SIZE = 4; // rows appended per batch
const MAX_BATCHES = 5; // batches before the feed declares itself caught up
const SKELETON_MS = 950; // how long a skeleton row shimmers before its content arrives
const ROOT_MARGIN = '260px'; // start loading this far before the sentinel enters the viewport
// ---------------------------------------------------------------------------------------------

const POSTS = [
  { name: 'Mara Ellison', handle: '@maraell', hue: 262, time: '2h', tag: 'synthesis', title: 'The patch that finally clicked', body: 'Spent the morning patching the modular against a tape delay. One LFO, one filter, and suddenly the whole room moved.', likes: 148, replies: 23 },
  { name: 'Jonas Feld', handle: '@feldaudio', hue: 18, time: '3h', tag: 'tape', title: 'Crate find: 14 reels of unlabeled chamber music', body: 'The label on the box just says "rehearsals, winter". Digitising the first one tonight, hiss and all.', likes: 96, replies: 11 },
  { name: 'Priya Raman', handle: '@priyamixes', hue: 150, time: '5h', tag: 'mixdown', title: 'Why your reverb sounds cheap (it is the pre-delay)', body: 'Two years of sending everything to one plate taught me this: give the verb a pre-delay the size of the transient and it stops fighting the vocal.', likes: 312, replies: 47 },
  { name: 'Theo Marchetti', handle: '@theo.rms', hue: 200, time: '6h', tag: 'live', title: 'Set rec: basement show, 40 people, no PA', body: 'Played straight into the room. You could hear the acoustic guitar in the stairs. Best gig of the year.', likes: 74, replies: 9 },
  { name: 'Ada Solberg', handle: '@adasol', hue: 340, time: '8h', tag: 'field-recording', title: 'Harbour hydrophone dump, 6am', body: 'Forty minutes of ropes and gulls and one very confused ship horn. Free to use, credit not required.', likes: 187, replies: 26 },
  { name: 'Kofi Mensah', handle: '@kofibeats', hue: 45, time: '10h', tag: 'production', title: 'Bounced the whole beat to cassette and back', body: 'The hi-hats came back softer and the 808 came back meaner. Doing this to every drum bus from now on.', likes: 221, replies: 31 },
  { name: 'Lena Vogel', handle: '@lenavogel', hue: 262, time: '12h', tag: 'studio', title: 'We moved the desk. Everything sounds different.', body: 'Three degrees of rotation and the whole low end changed. Treat your room before you treat your chain.', likes: 143, replies: 19 },
  { name: 'Ruben Ortiz', handle: '@rubenortiz', hue: 96, time: '14h', tag: 'mastering', title: 'Clients keep asking for -14 LUFS masters', body: 'Streaming normalises anyway. Master for the song, deliver at whatever it wants to be, stop chasing numbers.', likes: 264, replies: 52 },
  { name: 'Ines Carvalho', handle: '@ines.c', hue: 18, time: '16h', tag: 'synthesis', title: 'FM tutorial: the 1:1.414 ratio trick', body: 'Stack two sine operators at that ratio and every note lands in the same overtone family. Instant cohesion.', likes: 176, replies: 21 },
  { name: 'Dana Kim', handle: '@danakim', hue: 200, time: '1d', tag: 'gear', title: 'The cheapest upgrade was a second monitor', body: 'Not for plugins — for the spectrum analyser I actually look at now. Mixing got 20% faster overnight.', likes: 88, replies: 14 },
  { name: 'Milo Andersen', handle: '@milosound', hue: 150, time: '1d', tag: 'songwriting', title: 'Write the bridge first', body: 'Choruses are easy when the bridge already went somewhere stranger. Three songs finished this month with this order.', likes: 132, replies: 17 },
  { name: 'Freya Nilsen', handle: '@freyan', hue: 340, time: '1d', tag: 'tape', title: 'Panelled the studio with bookshelves', body: 'Diffusion for the price of paperbacks. The high end stopped ringing and I own more novels now.', likes: 205, replies: 28 },
  { name: 'Otis Redfern', handle: '@otisred', hue: 45, time: '2d', tag: 'live', title: 'Foldback trick from a 1974 tour diary', body: 'The band mixed their own wedges from stage, one knob each. Tried it at rehearsal — arguments down, level up.', likes: 67, replies: 8 },
  { name: 'Yara Haddad', handle: '@yarah', hue: 262, time: '2d', tag: 'production', title: 'One-knob demo: tilt EQ on the drum bus', body: 'Dark side gives you 1978, bright side gives you 2021. Everything in between is a decade.', likes: 158, replies: 22 },
  { name: 'Nico Bellini', handle: '@nicob', hue: 96, time: '2d', tag: 'mixdown', title: 'Automate the room, not the vocal', body: 'Riding the reverb return under the lead instead of the fader keeps the consonants crisp and the phrases wet.', likes: 194, replies: 24 },
  { name: 'Sade Adeyemi', handle: '@sademakes', hue: 18, time: '3d', tag: 'gear', title: 'Re-capped the spring reverb tank', body: 'Twelve euros of capacitors and the drip came back. Before and after clips in the replies.', likes: 111, replies: 15 },
  { name: 'Elin Larsen', handle: '@elinl', hue: 200, time: '3d', tag: 'field-recording', title: 'Train platform, last service, 23:47', body: 'The announcement tone rings against the empty tiles for nine seconds. That is the whole track, eventually.', likes: 149, replies: 18 },
  { name: 'Marco Duarte', handle: '@marcoduarte', hue: 150, time: '3d', tag: 'mastering', title: 'Stop double-checking on three reference systems', body: 'Pick the one you know best. The car test is a vibe, not a measurement.', likes: 176, replies: 33 },
  { name: 'Tess OConnell', handle: '@tessoc', hue: 340, time: '4d', tag: 'songwriting', title: 'Lyric drafts are allowed to be bad', body: 'Kept every terrible first verse from the last year in one file. Three of them became good second verses.', likes: 228, replies: 29 },
  { name: 'Wren Halloway', handle: '@wrenh', hue: 45, time: '4d', tag: 'synthesis', title: 'Granular resampling as a writing tool', body: 'Freeze a chord, scatter it, and the texture writes the next section for you. Patch notes attached.', likes: 163, replies: 20 },
  { name: 'Ivo Petrov', handle: '@ivopetrov', hue: 96, time: '4d', tag: 'studio', title: 'Cable week: every run labelled, every patch noted', body: 'Two days of labelling, zero days of guessing since. The session starts when the coffee does.', likes: 82, replies: 10 },
  { name: 'Cleo Martin', handle: '@cleom', hue: 262, time: '5d', tag: 'live', title: 'House tech showed me the gain-staging pyramid', body: 'Preamp, then channel, then bus, then PA — check in that order and feedback stops being a mystery.', likes: 139, replies: 16 },
  { name: 'Sam Whitfield', handle: '@samwhit', hue: 18, time: '5d', tag: 'production', title: 'Sample-flipping etiquette thread', body: 'Cleared the sample, paid the writer, credited the original. The song got better because the pressure was gone.', likes: 246, replies: 41 },
  { name: 'Noor El-Amin', handle: '@noorel', hue: 200, time: '5d', tag: 'mixdown', title: 'Mix at conversation volume', body: 'If the balance only works loud, it only works in rooms you will never be released in.', likes: 301, replies: 38 },
  { name: 'Felix Braun', handle: '@felixbraun', hue: 150, time: '6d', tag: 'gear', title: 'Bought a looper, lost a habit', body: 'Overdubbing on hardware broke my perfectionism. Six takes, pick one, move on.', likes: 94, replies: 12 },
  { name: 'Alma Reyes', handle: '@almareyes', hue: 340, time: '6d', tag: 'tape', title: 'Dubbed the demo for the band on real cassettes', body: 'Nineteen minutes each side, hand-stamped labels. They practiced more in a week than the previous month.', likes: 173, replies: 21 },
  { name: 'Jude Ferris', handle: '@judeferris', hue: 45, time: '6d', tag: 'synthesis', title: 'The filter is an instrument', body: 'Recorded an hour of just opening and closing one low-pass on white noise. Chopped it into a percussion pack.', likes: 128, replies: 14 },
  { name: 'Rhea Kapoor', handle: '@rheak', hue: 96, time: '7d', tag: 'mixdown', title: 'Solo in place changed my groups', body: 'Hear the whole mix minus one bus, not the bus alone. The blend tells you what the solo hides.', likes: 189, replies: 23 },
  { name: 'Anton Sokolov', handle: '@antonsokolov', hue: 262, time: '7d', tag: 'studio', title: 'Acoustic panels are just sofas with discipline', body: 'Moved two couches to the corners, first reflections calmed down. Measure before you buy foam.', likes: 117, replies: 13 },
  { name: 'Nadia Farouk', handle: '@nadiaf', hue: 18, time: '7d', tag: 'songwriting', title: 'Finished song no. 50 this year', body: 'The rule was finish, not polish. Fifty sketches, ten keepers, two releases booked.', likes: 287, replies: 44 },
];

const feed = document.querySelector('[data-feed]');
const sentinel = document.querySelector('[data-sentinel]');
const sentinelLabel = document.querySelector('[data-sentinel-label]');

let cursor = 0;
let batch = 0;
let loading = false;
let done = false;
let timer = 0;

const initials = (name) => name.split(' ').map((word) => word[0]).slice(0, 2).join('');

function buildRow(post, withSkeleton) {
  const row = document.createElement('article');
  row.className = 'row';
  row.innerHTML = `
    <div class="real">
      <div class="avatar" style="--hue:${post.hue}">${initials(post.name)}</div>
      <div>
        <header><b>${post.name}</b><span>${post.handle}</span><span>·</span><span>${post.time} ago</span></header>
        <h2>${post.title}</h2>
        <p>${post.body}</p>
        <footer><span class="tag">${post.tag}</span><span>${post.likes} likes · ${post.replies} replies</span></footer>
      </div>
    </div>${withSkeleton
      ? `
    <div class="skel" aria-hidden="true">
      <div class="sk-avatar"></div>
      <div class="sk-lines">
        <div class="bar w45"></div>
        <div class="bar w90"></div>
        <div class="bar w65"></div>
        <div class="bar w35"></div>
      </div>
    </div>`
      : ''}`;
  if (withSkeleton) gsap.set(row.querySelector('.real'), { autoAlpha: 0, y: 10 });
  return row;
}

for (; cursor < INITIAL_ROWS; cursor++) feed.appendChild(buildRow(POSTS[cursor], false));

function finish() {
  done = true;
  io.disconnect();
  sentinel.classList.remove('is-loading');
  sentinel.classList.add('is-done');
  sentinelLabel.textContent = `You're all caught up — ${POSTS.length} posts today`;
}

function loadMore() {
  if (loading || done) return;
  loading = true;
  sentinel.classList.add('is-loading');
  sentinelLabel.textContent = 'Loading more posts';

  const rows = [];
  for (let i = 0; i < BATCH_SIZE && cursor < POSTS.length; i++, cursor++) {
    const row = buildRow(POSTS[cursor], true);
    feed.appendChild(row);
    rows.push(row);
  }
  gsap.from(rows, {
    y: 16,
    autoAlpha: 0,
    duration: 0.45,
    ease: 'power2.out',
    stagger: 0.06,
    clearProps: 'transform,opacity,visibility',
  });

  timer = window.setTimeout(() => {
    rows.forEach((row, i) => {
      const skel = row.querySelector('.skel');
      const real = row.querySelector('.real');
      gsap.to(skel, { autoAlpha: 0, duration: 0.3, delay: i * 0.09, onComplete: () => skel.remove() });
      gsap.to(real, { autoAlpha: 1, y: 0, duration: 0.45, delay: i * 0.09, ease: 'power2.out' });
    });
    batch += 1;
    loading = false;
    if (batch >= MAX_BATCHES || cursor >= POSTS.length) {
      finish();
    } else {
      sentinel.classList.remove('is-loading');
      sentinelLabel.textContent = 'Scroll for more';
      // A jump-scroll can already be past the threshold without a new intersection event.
      const top = sentinel.getBoundingClientRect().top;
      if (top < window.innerHeight + parseInt(ROOT_MARGIN, 10)) loadMore();
    }
  }, SKELETON_MS);
}

const io = new IntersectionObserver(
  (entries) => {
    if (entries.some((entry) => entry.isIntersecting)) loadMore();
  },
  { rootMargin: ROOT_MARGIN }
);
io.observe(sentinel);
