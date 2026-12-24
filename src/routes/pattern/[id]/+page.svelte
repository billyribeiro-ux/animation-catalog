<!--
  Pattern Studio Inspector (`/pattern/[id]`)
  Dedicated deep-linkable route for inspecting any single motion pattern at its verified
  1280×720 stage geometry alongside its 3-frame storyboard, tunable knobs, and adjacent patterns.
-->
<script lang="ts">
  import { page } from "$app/state";
  import { catalogStore } from "#lib/state/catalog.svelte";

  let stageBoxEl = $state<HTMLDivElement | null>(null);
  let zoom = $state(0.75);
  let reloadKey = $state(0);

  const patternId = $derived(decodeURIComponent(page.params.id ?? ""));
  const pattern = $derived(catalogStore.findById(patternId));
  const neighbors = $derived(catalogStore.getNeighbors(patternId));

  $effect(() => {
    const box = stageBoxEl;
    if (!box) return;

    const updateZoom = () => {
      const rect = box.getBoundingClientRect();
      if (rect.width <= 0) return;
      zoom = Number(Math.min(1, rect.width / 1280).toFixed(4));
    };

    const observer = new ResizeObserver(updateZoom);
    observer.observe(box);
    updateZoom();

    return () => {
      observer.disconnect();
    };
  });
</script>

<svelte:head>
  <title>{pattern ? `${pattern.id} — Motion Catalog` : "Pattern Inspector — Motion Catalog"}</title>
</svelte:head>

<section class="inspector" aria-label="Pattern studio inspector">
  <div class="inspector-nav">
    <a href="/" class="back-link">← Back to Gallery</a>

    <div class="neighbor-links">
      {#if neighbors.prev}
        <a href={`/pattern/${encodeURIComponent(neighbors.prev.id)}`} class="neighbor-btn">
          ← {neighbors.prev.id}
        </a>
      {/if}
      {#if neighbors.next}
        <a href={`/pattern/${encodeURIComponent(neighbors.next.id)}`} class="neighbor-btn">
          {neighbors.next.id} →
        </a>
      {/if}
    </div>
  </div>

  {#if pattern}
    <div class="inspector-header">
      <div>
        <p class="category-label">{pattern.category} · {pattern.interaction}</p>
        <h1>{pattern.id}</h1>
        <p class="summary">{pattern.summary}</p>
      </div>

      <div class="header-actions">
        <button type="button" class="btn-secondary" onclick={() => (reloadKey += 1)}>
          Replay stage
        </button>
        <a href={pattern.path} target="_blank" rel="noopener noreferrer" class="btn-primary">
          Open standalone ↗
        </a>
      </div>
    </div>

    <div class="stage-frame" bind:this={stageBoxEl} style:--zoom={zoom}>
      {#key `${pattern.id}-${reloadKey}`}
        <iframe
          src={pattern.path}
          title={`Interactive stage for ${pattern.id}`}
          class="stage-iframe"
        ></iframe>
      {/key}
    </div>

    <div class="details-grid">
      <section class="detail-card" aria-label="Verified 3-frame storyboard">
        <h2>Verified Storyboard</h2>
        <div class="storyboard">
          {#each [0, 1, 2] as idx (idx)}
            <figure>
              <img
                src={`${pattern.path}preview-${idx}.jpg`}
                alt={`${pattern.id} frame ${idx + 1}`}
                loading="lazy"
              />
              <figcaption>Frame {idx + 1}</figcaption>
            </figure>
          {/each}
        </div>
      </section>

      <section class="detail-card" aria-label="Technical metadata and knobs">
        <h2>Specification</h2>
        <dl class="spec-list">
          <div>
            <dt>Libraries</dt>
            <dd>{pattern.libs.join(" · ")}</dd>
          </div>
          <div>
            <dt>Driver</dt>
            <dd>{pattern.interaction}</dd>
          </div>
          <div>
            <dt>Source path</dt>
            <dd><code>{pattern.path}</code></dd>
          </div>
        </dl>

        <div class="tag-list">
          {#each pattern.tags as tag (tag)}
            <span class="tag-pill">{tag}</span>
          {/each}
        </div>

        {#if pattern.knobs.length > 0}
          <h3>Tunable Knobs</h3>
          <ul class="knob-list">
            {#each pattern.knobs as knob (knob.name)}
              <li>
                <code>{knob.name}</code>
                <span>{knob.description}</span>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    </div>
  {:else if catalogStore.isLoading || !catalogStore.isHydrated}
    <div class="loading-box" role="status">
      Loading pattern <code>{patternId}</code> from catalog index…
    </div>
  {:else}
    <div class="loading-box" role="alert">
      <h2>Pattern not found</h2>
      <p>No verified pattern with id <code>{patternId}</code> exists in the catalog.</p>
      <a href="/" class="btn-primary">Return to Gallery</a>
    </div>
  {/if}
</section>

<style>
  .inspector {
    padding: 1.5rem var(--gutter) 2rem;
    display: grid;
    gap: 1.5rem;
    max-width: 1440px;
    margin: 0 auto;
  }

  .inspector-nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    font-size: var(--text-sm);
  }

  .back-link {
    color: var(--accent-signal);
    font-weight: 500;
  }

  .neighbor-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .neighbor-btn {
    padding: 0.35rem 0.7rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--line-hairline);
    background: var(--surface-elevated);
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    color: var(--ink-muted);
  }

  .inspector-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 1rem 2rem;
  }

  .category-label {
    margin: 0 0 0.35rem;
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--accent-signal);
  }

  h1 {
    margin: 0 0 0.5rem;
    font-family: var(--font-mono);
    font-size: clamp(1.15rem, 0.9rem + 1vw, 1.8rem);
    line-height: 1.2;
    word-break: break-word;
  }

  .summary {
    margin: 0;
    max-width: 72ch;
    color: var(--ink-secondary);
  }

  .header-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  .btn-primary,
  .btn-secondary {
    display: inline-flex;
    align-items: center;
    padding: 0.55rem 1rem;
    border-radius: var(--radius-md);
    font-size: var(--text-sm);
    font-weight: 600;
  }

  .btn-primary {
    background: var(--accent-signal);
    color: var(--accent-signal-ink);
  }

  .btn-secondary {
    border: 1px solid var(--line-strong);
    background: var(--surface-control);
    color: var(--ink-primary);
  }

  .stage-frame {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-lg);
    border: 1px solid var(--line-hairline);
    background: #000;
    overflow: hidden;
  }

  .stage-iframe {
    position: absolute;
    left: 0;
    top: 0;
    width: 1280px;
    height: 720px;
    border: 0;
    transform-origin: 0 0;
    transform: scale(var(--zoom, 1));
  }

  .details-grid {
    display: grid;
    gap: 1.25rem;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  }

  .detail-card {
    padding: 1.25rem;
    border-radius: var(--radius-lg);
    border: 1px solid var(--line-hairline);
    background: var(--surface-card);
    display: grid;
    gap: 1rem;
    align-content: start;
  }

  .detail-card h2,
  .detail-card h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1rem;
  }

  .storyboard {
    display: grid;
    gap: 0.75rem;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .storyboard figure {
    margin: 0;
    display: grid;
    gap: 0.35rem;
  }

  .storyboard img {
    width: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: var(--radius-sm);
    border: 1px solid var(--line-hairline);
  }

  .storyboard figcaption {
    font-family: var(--font-mono);
    font-size: 0.7rem;
    color: var(--ink-muted);
  }

  .spec-list {
    margin: 0;
    display: grid;
    gap: 0.65rem;
  }

  .spec-list dt {
    font-size: var(--text-xs);
    color: var(--ink-muted);
  }

  .spec-list dd {
    margin: 0.15rem 0 0;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
  }

  .tag-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .tag-pill {
    padding: 0.2rem 0.6rem;
    border-radius: var(--radius-pill);
    border: 1px solid var(--line-hairline);
    background: var(--surface-elevated);
    font-size: var(--text-xs);
    color: var(--ink-secondary);
  }

  .knob-list {
    margin: 0;
    padding-left: 1.1rem;
    display: grid;
    gap: 0.45rem;
    font-size: var(--text-sm);
    color: var(--ink-secondary);
  }

  .knob-list code {
    font-family: var(--font-mono);
    color: var(--accent-signal);
    margin-right: 0.4rem;
  }

  .loading-box {
    padding: 3rem 1.5rem;
    text-align: center;
    border: 1px solid var(--line-hairline);
    border-radius: var(--radius-lg);
    background: var(--surface-elevated);
  }

  @media (max-width: 640px) {
    .storyboard {
      grid-template-columns: 1fr;
    }
  }
</style>
