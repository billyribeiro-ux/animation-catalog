<!--
  CatalogHeader — Sticky editorial control surface for the Motion Catalog.
  Supports instant search (`/` keyboard shortcut), category/library/interaction facets,
  a scrollable popular tag rail, and an overlay drawer for all 2,000+ tags.
-->
<script lang="ts">
  import { page } from "$app/state";
  import { catalogStore } from "#lib/state/catalog.svelte";

  const POPULAR_COUNT = 16;

  let tagPanelOpen = $state(false);
  let tagFilterQuery = $state("");
  let searchInputEl = $state<HTMLInputElement | null>(null);
  let tagBarEl = $state<HTMLDivElement | null>(null);

  const popularTags = $derived(catalogStore.seed.tags.slice(0, POPULAR_COUNT));

  const railTags = $derived.by(() => {
    const active = catalogStore.tag;
    const names = popularTags.map((t) => t.name);
    if (active && !names.includes(active)) {
      return [active, ...names];
    }
    return names;
  });

  const filteredPanelTags = $derived.by(() => {
    const q = tagFilterQuery.trim().toLowerCase();
    if (!q) return catalogStore.seed.tags;
    return catalogStore.seed.tags.filter((t) => t.name.toLowerCase().includes(q));
  });

  const isGalleryRoute = $derived(page.url.pathname === "/");

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape" && tagPanelOpen) {
      tagPanelOpen = false;
      return;
    }
    if (
      event.key === "/" &&
      isGalleryRoute &&
      searchInputEl &&
      document.activeElement !== searchInputEl &&
      !(document.activeElement instanceof HTMLInputElement) &&
      !(document.activeElement instanceof HTMLTextAreaElement)
    ) {
      event.preventDefault();
      searchInputEl.focus();
    }
  }

  function handleWindowClick(event: MouseEvent): void {
    if (!tagPanelOpen || !tagBarEl) return;
    if (event.target instanceof Node && !tagBarEl.contains(event.target)) {
      tagPanelOpen = false;
    }
  }

  function selectTag(name: string): void {
    catalogStore.toggleTag(name);
    tagPanelOpen = false;
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} onclick={handleWindowClick} />

<header class="site-header">
  <div class="header-top">
    <div class="brand-group">
      <a href="/" class="brand" aria-label="Motion Catalog home">
        <span class="brand-mark" aria-hidden="true"></span>
        <span class="brand-title">Motion Catalog</span>
      </a>
      <span class="verified-pill" aria-live="polite">
        {#if isGalleryRoute}
          <strong>{catalogStore.filtered.length.toLocaleString("en-US")}</strong>
          <span>/ {catalogStore.seed.totalVerified.toLocaleString("en-US")} verified</span>
        {:else}
          <strong>{catalogStore.seed.totalVerified.toLocaleString("en-US")}</strong>
          <span>verified</span>
        {/if}
      </span>
    </div>

    <nav class="primary-nav" aria-label="Primary navigation">
      <a href="/" class="nav-link" aria-current={page.url.pathname === "/" ? "page" : undefined}>
        Gallery
      </a>
      <a
        href="/progress"
        class="nav-link"
        aria-current={page.url.pathname === "/progress" ? "page" : undefined}
      >
        Progress
      </a>
    </nav>
  </div>

  {#if isGalleryRoute}
    <div class="filter-bar" role="search" aria-label="Filter motion patterns">
      <label class="search-field">
        <span class="sr-only">Search patterns by name, effect, library, or tag</span>
        <input
          bind:this={searchInputEl}
          type="search"
          value={catalogStore.query}
          oninput={(e) => catalogStore.setQuery(e.currentTarget.value)}
          placeholder="Search 4,880 patterns by name, effect, or tag…"
          autocomplete="off"
        />
        <kbd class="shortcut" aria-hidden="true">/</kbd>
      </label>

      <label class="select-wrap">
        <span class="sr-only">Filter by category</span>
        <select
          value={catalogStore.category}
          onchange={(e) => catalogStore.setCategory(e.currentTarget.value)}
        >
          <option value="">All categories</option>
          {#each catalogStore.seed.progress.categories as cat (cat.name)}
            <option value={cat.name}>{cat.name} ({cat.done.toLocaleString("en-US")})</option>
          {/each}
        </select>
      </label>

      <label class="select-wrap">
        <span class="sr-only">Filter by library</span>
        <select
          value={catalogStore.lib}
          onchange={(e) => catalogStore.setLib(e.currentTarget.value)}
        >
          <option value="">All libraries</option>
          {#each catalogStore.seed.libraries as lib (lib.name)}
            <option value={lib.name}>{lib.name} ({lib.count.toLocaleString("en-US")})</option>
          {/each}
        </select>
      </label>

      <label class="select-wrap">
        <span class="sr-only">Filter by interaction driver</span>
        <select
          value={catalogStore.interaction}
          onchange={(e) => catalogStore.setInteraction(e.currentTarget.value)}
        >
          <option value="">All drivers</option>
          {#each catalogStore.seed.interactions as driver (driver.name)}
            <option value={driver.name}>
              {driver.name} ({driver.count.toLocaleString("en-US")})
            </option>
          {/each}
        </select>
      </label>

      {#if catalogStore.activeFilterCount > 0}
        <button type="button" class="reset-btn" onclick={() => catalogStore.resetFilters()}>
          Reset ({catalogStore.activeFilterCount})
        </button>
      {/if}
    </div>

    <div class="tagbar" bind:this={tagBarEl}>
      <span class="tagbar-label">Tags</span>
      <div class="tag-rail" role="group" aria-label="Popular tags">
        {#each railTags as tagName (tagName)}
          <button
            type="button"
            class={["chip", { active: catalogStore.tag === tagName }]}
            aria-pressed={catalogStore.tag === tagName}
            onclick={() => selectTag(tagName)}
          >
            {tagName}
          </button>
        {/each}
      </div>

      <button
        type="button"
        class="tags-more"
        aria-expanded={tagPanelOpen}
        aria-controls="all-tags-panel"
        onclick={() => (tagPanelOpen = !tagPanelOpen)}
      >
        All {catalogStore.seed.tags.length.toLocaleString("en-US")} tags
        <span class={["caret", { open: tagPanelOpen }]} aria-hidden="true">▾</span>
      </button>

      {#if tagPanelOpen}
        <div id="all-tags-panel" class="tag-panel" role="region" aria-label="All catalog tags">
          <div class="tag-panel-head">
            <input
              type="search"
              class="tag-panel-search"
              value={tagFilterQuery}
              oninput={(e) => (tagFilterQuery = e.currentTarget.value)}
              placeholder="Filter tags…"
              aria-label="Filter tags"
            />
            <span class="tag-panel-count">
              {filteredPanelTags.length.toLocaleString("en-US")} tags
            </span>
          </div>
          <div class="tag-panel-list">
            {#each filteredPanelTags.slice(0, 240) as item (item.name)}
              <button
                type="button"
                class={["chip", { active: catalogStore.tag === item.name }]}
                aria-pressed={catalogStore.tag === item.name}
                onclick={() => selectTag(item.name)}
              >
                {item.name}
                <span class="chip-count">{item.count}</span>
              </button>
            {/each}
          </div>
        </div>
      {/if}
    </div>
  {/if}
</header>

<style>
  .site-header {
    position: sticky;
    top: 0;
    z-index: 20;
    padding: 0.9rem var(--gutter) 0.85rem;
    background: var(--surface-overlay);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--line-hairline);
  }

  .header-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem 1.25rem;
  }

  .brand-group {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    min-width: 0;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 1.05rem;
    letter-spacing: -0.02em;
    color: var(--ink-primary);
  }

  .brand-mark {
    width: 10px;
    height: 10px;
    border-radius: 2px;
    background: var(--accent-signal);
    box-shadow: 0 0 16px oklch(0.74 0.165 44 / 0.55);
  }

  .verified-pill {
    display: inline-flex;
    align-items: baseline;
    gap: 0.3rem;
    padding: 0.2rem 0.65rem;
    border-radius: var(--radius-pill);
    border: 1px solid var(--line-hairline);
    background: var(--surface-elevated);
    font-size: var(--text-xs);
    font-variant-numeric: tabular-nums;
    color: var(--ink-muted);
    white-space: nowrap;
  }

  .verified-pill strong {
    color: var(--ink-primary);
    font-weight: 600;
  }

  .primary-nav {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }

  .nav-link {
    padding: 0.4rem 0.8rem;
    border-radius: var(--radius-pill);
    font-size: var(--text-sm);
    font-weight: 500;
    color: var(--ink-muted);
    transition:
      color var(--dur-fast) var(--ease-editorial),
      background-color var(--dur-fast) var(--ease-editorial);
  }

  .nav-link[aria-current="page"] {
    color: var(--ink-primary);
    background: var(--surface-control);
  }

  @media (hover: hover) and (pointer: fine) {
    .nav-link:hover {
      color: var(--ink-primary);
    }
  }

  .filter-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.55rem;
    margin-top: 0.75rem;
  }

  .search-field {
    position: relative;
    flex: 1 1 240px;
    min-width: 0;
  }

  .search-field input {
    width: 100%;
    padding: 0.55rem 2.2rem 0.55rem 0.85rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--line-hairline);
    background: var(--surface-control);
    color: var(--ink-primary);
    font-size: var(--text-sm);
    transition: border-color var(--dur-fast) var(--ease-editorial);
  }

  .search-field input::placeholder {
    color: var(--ink-muted);
  }

  .search-field input:focus {
    border-color: var(--accent-signal);
    outline: none;
  }

  .shortcut {
    position: absolute;
    right: 0.65rem;
    top: 50%;
    transform: translateY(-50%);
    padding: 0.1rem 0.38rem;
    border-radius: 4px;
    border: 1px solid var(--line-hairline);
    background: var(--surface-elevated);
    font-family: var(--font-mono);
    font-size: 0.7rem;
    color: var(--ink-muted);
    pointer-events: none;
  }

  .select-wrap select {
    padding: 0.55rem 0.75rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--line-hairline);
    background: var(--surface-control);
    color: var(--ink-primary);
    font-size: var(--text-sm);
    max-width: 100%;
  }

  .reset-btn {
    padding: 0.55rem 0.85rem;
    border-radius: var(--radius-md);
    border: 1px solid oklch(0.74 0.165 44 / 0.45);
    background: var(--accent-signal-soft);
    color: var(--accent-signal);
    font-size: var(--text-sm);
    font-weight: 500;
    white-space: nowrap;
  }

  .tagbar {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.65rem;
    margin-top: 0.65rem;
  }

  .tagbar-label {
    flex: none;
    font-size: 0.6875rem;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  .tag-rail {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    gap: 0.38rem;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 2px 0;
  }

  .tag-rail::-webkit-scrollbar {
    display: none;
  }

  .chip,
  .tags-more {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.28rem 0.68rem;
    border-radius: var(--radius-pill);
    border: 1px solid var(--line-hairline);
    background: var(--surface-elevated);
    color: var(--ink-muted);
    font-size: var(--text-xs);
    white-space: nowrap;
    transition:
      color var(--dur-fast) var(--ease-editorial),
      border-color var(--dur-fast) var(--ease-editorial),
      background-color var(--dur-fast) var(--ease-editorial);
  }

  .chip.active {
    background: var(--accent-signal);
    border-color: var(--accent-signal);
    color: var(--accent-signal-ink);
    font-weight: 600;
  }

  .chip-count {
    opacity: 0.68;
    font-variant-numeric: tabular-nums;
  }

  .caret {
    display: inline-block;
    transition: transform var(--dur-fast) var(--ease-editorial);
  }

  .caret.open {
    transform: rotate(180deg);
  }

  @media (hover: hover) and (pointer: fine) {
    .chip:not(.active):hover,
    .tags-more:hover {
      color: var(--ink-primary);
      border-color: var(--line-strong);
    }
  }

  .tag-panel {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% + 0.5rem);
    z-index: 30;
    display: grid;
    gap: 0.75rem;
    max-height: min(52vh, 420px);
    padding: 0.9rem;
    border-radius: var(--radius-lg);
    border: 1px solid var(--line-strong);
    background: var(--surface-elevated);
    box-shadow: 0 24px 48px -18px oklch(0 0 0 / 0.85);
  }

  .tag-panel-head {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .tag-panel-search {
    flex: 1 1 auto;
    padding: 0.45rem 0.75rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--line-hairline);
    background: var(--surface-control);
    color: var(--ink-primary);
    font-size: var(--text-sm);
  }

  .tag-panel-count {
    font-size: var(--text-xs);
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .tag-panel-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    overflow-y: auto;
    max-height: 320px;
    align-content: flex-start;
  }

  @media (max-width: 720px) {
    .site-header {
      position: static;
    }

    .shortcut {
      display: none;
    }

    .select-wrap {
      flex: 1 1 calc(50% - 0.3rem);
    }

    .select-wrap select {
      width: 100%;
    }
  }
</style>
