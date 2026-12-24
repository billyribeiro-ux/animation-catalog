<!--
  Main Motion Catalog Gallery Route (`/`)
  Renders the editorial category telemetry strip, responsive pattern grid, and top/bottom
  pagination with GPU-composited GSAP stagger entrances.
-->
<script lang="ts">
  import { page } from "$app/state";
  import PaginationBar from "#lib/components/PaginationBar.svelte";
  import PatternCard from "#lib/components/PatternCard.svelte";
  import { motion } from "#lib/motion/choreography.svelte";
  import { catalogStore } from "#lib/state/catalog.svelte";

  let heroEl = $state<HTMLElement | null>(null);

  const progressPct = $derived(
    Math.round((100 * catalogStore.seed.progress.done) / catalogStore.seed.progress.total),
  );

  // Sync optional `?category=<name>` query parameter from `/progress` deep links.
  $effect(() => {
    const paramCat = page.url.searchParams.get("category");
    if (paramCat && catalogStore.category !== paramCat) {
      catalogStore.setCategory(paramCat);
    }
  });

  $effect(() => {
    const el = heroEl;
    if (!el) return;
    return motion.revealStagger(el, "[data-reveal]", 0.04);
  });
</script>

<svelte:head>
  <title>
    Motion Catalog — {catalogStore.seed.totalVerified.toLocaleString("en-US")} Verified Patterns
  </title>
  <meta
    name="description"
    content="Self-contained, Chromium-verified web motion patterns across scroll, WebGL, typography, image, transitions, 2D canvas, pointer physics, and UI."
  />
</svelte:head>

<section class="hero-strip" bind:this={heroEl} aria-label="Catalog overview">
  <div class="hero-copy" data-reveal>
    <p class="eyebrow">
      Chromium-Verified Motion Reference · {progressPct}% of
      {catalogStore.seed.progress.total.toLocaleString("en-US")}
      backlog complete
    </p>
    <h1>Crafted Motion, Verified Frame by Frame.</h1>
  </div>

  <div class="category-strip" role="group" aria-label="Filter by category" data-reveal>
    <button
      type="button"
      class={["cat-pill", { active: catalogStore.category === "" }]}
      aria-pressed={catalogStore.category === ""}
      onclick={() => catalogStore.setCategory("")}
    >
      <span>all</span>
      <strong>{catalogStore.seed.totalVerified.toLocaleString("en-US")}</strong>
    </button>
    {#each catalogStore.seed.progress.categories as cat (cat.name)}
      <button
        type="button"
        class={[
          "cat-pill",
          {
            active: catalogStore.category === cat.name,
            current: cat.name === catalogStore.seed.progress.current,
          },
        ]}
        aria-pressed={catalogStore.category === cat.name}
        onclick={() => catalogStore.setCategory(catalogStore.category === cat.name ? "" : cat.name)}
      >
        <span>{cat.name}</span>
        <strong>{cat.done}/{cat.total}</strong>
      </button>
    {/each}
  </div>
</section>

{#if catalogStore.loadError}
  <div class="error-banner" role="alert">
    Could not load full catalog index ({catalogStore.loadError}). Showing initial verified seed.
  </div>
{/if}

<PaginationBar label="Pagination top" />

<section class="grid-section" aria-label="Verified motion patterns">
  {#if catalogStore.pageItems.length > 0}
    <div class="card-grid">
      {#each catalogStore.pageItems as pattern (pattern.id)}
        <PatternCard {pattern} />
      {/each}
    </div>
  {:else}
    <div class="empty-state">
      <h2>No patterns match the current filters.</h2>
      <p>Try clearing your search query or resetting active facets.</p>
      <button type="button" class="empty-reset" onclick={() => catalogStore.resetFilters()}>
        Reset all filters
      </button>
    </div>
  {/if}
</section>

<PaginationBar label="Pagination bottom" />

<style>
  .hero-strip {
    padding: 1.4rem var(--gutter) 1rem;
    border-bottom: 1px solid var(--line-hairline);
    display: grid;
    gap: 1rem;
  }

  .eyebrow {
    margin: 0 0 0.35rem;
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    letter-spacing: 0.04em;
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .hero-copy h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--text-hero);
    font-weight: 700;
    line-height: 1.05;
    letter-spacing: -0.03em;
    color: var(--ink-primary);
  }

  .category-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .cat-pill {
    display: inline-flex;
    align-items: baseline;
    gap: 0.45rem;
    padding: 0.36rem 0.72rem;
    border-radius: var(--radius-pill);
    border: 1px solid var(--line-hairline);
    background: var(--surface-elevated);
    color: var(--ink-muted);
    font-size: var(--text-xs);
    font-variant-numeric: tabular-nums;
    transition:
      color var(--dur-fast) var(--ease-editorial),
      border-color var(--dur-fast) var(--ease-editorial),
      background-color var(--dur-fast) var(--ease-editorial);
  }

  .cat-pill strong {
    font-family: var(--font-mono);
    font-weight: 500;
    color: var(--ink-secondary);
  }

  .cat-pill.current:not(.active) {
    border-color: oklch(0.74 0.165 44 / 0.45);
  }

  .cat-pill.active {
    background: var(--accent-signal);
    border-color: var(--accent-signal);
    color: var(--accent-signal-ink);
    font-weight: 600;
  }

  .cat-pill.active strong {
    color: var(--accent-signal-ink);
  }

  @media (hover: hover) and (pointer: fine) {
    .cat-pill:not(.active):hover {
      color: var(--ink-primary);
      border-color: var(--line-strong);
    }
  }

  .error-banner {
    margin: 1rem var(--gutter) 0;
    padding: 0.75rem 1rem;
    border-radius: var(--radius-md);
    border: 1px solid oklch(0.78 0.12 62 / 0.45);
    background: var(--status-warn-bg);
    color: var(--status-warn);
    font-size: var(--text-sm);
  }

  .grid-section {
    padding: 0.25rem var(--gutter) 1rem;
  }

  .card-grid {
    display: grid;
    gap: 1.25rem;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  }

  .empty-state {
    padding: 4rem 1.5rem;
    text-align: center;
    border: 1px dashed var(--line-hairline);
    border-radius: var(--radius-lg);
    background: var(--surface-elevated);
  }

  .empty-state h2 {
    margin: 0 0 0.4rem;
    font-family: var(--font-display);
    font-size: var(--text-title);
  }

  .empty-state p {
    margin: 0 0 1.25rem;
    color: var(--ink-muted);
    font-size: var(--text-sm);
  }

  .empty-reset {
    padding: 0.55rem 1.1rem;
    border-radius: var(--radius-md);
    background: var(--accent-signal);
    color: var(--accent-signal-ink);
    font-weight: 600;
    font-size: var(--text-sm);
  }
</style>
