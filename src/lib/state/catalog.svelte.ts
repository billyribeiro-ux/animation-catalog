/**
 * Reactive Catalog Store (Svelte 5 Runes).
 *
 * Performance Note:
 * The 4,880-entry pattern catalog is stored in `$state.raw` so Svelte does not wrap every
 * nested object/array in a deep Proxy. Filtering runs in a single linear pass over pre-built
 * lowercase search strings and completes in < 2 ms on desktop and mobile.
 */
import seedJson from "#lib/data/seed.json";
import type { CatalogSeed, PatternEntry } from "#lib/types/catalog";

const SEED = seedJson as CatalogSeed;
export const PAGE_SIZE = 36;

interface IndexedPattern {
  readonly entry: PatternEntry;
  readonly searchBlob: string;
}

function indexEntries(entries: readonly PatternEntry[]): IndexedPattern[] {
  return entries.map((entry) => ({
    entry,
    searchBlob:
      `${entry.id} ${entry.summary} ${entry.tags.join(" ")} ${entry.libs.join(" ")}`.toLowerCase(),
  }));
}

class CatalogStore {
  readonly seed: CatalogSeed = SEED;
  readonly fullSizeOnly: ReadonlySet<string> = new Set(SEED.fullSizeOnly);
  readonly phoneFull: ReadonlySet<string> = new Set(SEED.phoneFull);

  // Raw reactive array — replaced once when full `/catalog.json` finishes loading.
  #indexed = $state.raw<IndexedPattern[]>(indexEntries(SEED.initialPatterns));
  #hydrated = $state(false);
  #loading = $state(false);
  #loadError = $state<string | null>(null);

  // Filter state
  query = $state("");
  category = $state("");
  lib = $state("");
  interaction = $state("");
  tag = $state("");
  page = $state(1);

  // Active inline preview cards (bounded set so Chromium stays well below iframe limits).
  #playingIds = $state<string[]>([]);

  // Active full-size `<dialog>` stage viewer pattern
  viewerPattern = $state<PatternEntry | null>(null);

  readonly isHydrated = $derived(this.#hydrated);
  readonly isLoading = $derived(this.#loading);
  readonly loadError = $derived(this.#loadError);

  readonly allPatterns = $derived.by(() => this.#indexed.map((item) => item.entry));

  readonly filtered = $derived.by<PatternEntry[]>(() => {
    const q = this.query.trim().toLowerCase();
    const cat = this.category;
    const lib = this.lib;
    const inter = this.interaction;
    const tag = this.tag;

    const out: PatternEntry[] = [];
    for (const item of this.#indexed) {
      const p = item.entry;
      if (cat && p.category !== cat) continue;
      if (lib && !p.libs.includes(lib)) continue;
      if (inter && p.interaction !== inter) continue;
      if (tag && !p.tags.includes(tag)) continue;
      if (q && !item.searchBlob.includes(q)) continue;
      out.push(p);
    }
    return out;
  });

  readonly totalPages = $derived(Math.max(1, Math.ceil(this.filtered.length / PAGE_SIZE)));

  readonly currentPage = $derived(Math.min(Math.max(1, this.page), this.totalPages));

  readonly pageItems = $derived.by<PatternEntry[]>(() => {
    const start = (this.currentPage - 1) * PAGE_SIZE;
    return this.filtered.slice(start, start + PAGE_SIZE);
  });

  readonly pageRangeStart = $derived(
    this.filtered.length === 0 ? 0 : (this.currentPage - 1) * PAGE_SIZE + 1,
  );

  readonly pageRangeEnd = $derived(Math.min(this.currentPage * PAGE_SIZE, this.filtered.length));

  readonly activeFilterCount = $derived(
    (this.query.trim() ? 1 : 0) +
      (this.category ? 1 : 0) +
      (this.lib ? 1 : 0) +
      (this.interaction ? 1 : 0) +
      (this.tag ? 1 : 0),
  );

  /**
   * Hydrates the full verified catalog from `/catalog.json` once on the client.
   */
  async hydrate(fetchFn: typeof fetch = fetch): Promise<void> {
    if (this.#hydrated || this.#loading) return;
    this.#loading = true;
    this.#loadError = null;
    try {
      const response = await fetchFn("/catalog.json");
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} while loading catalog.json`);
      }
      const raw = (await response.json()) as PatternEntry[];
      const verified = raw.filter((item) => item.verified === true);
      this.#indexed = indexEntries(verified);
      this.#hydrated = true;
    } catch (err) {
      this.#loadError = err instanceof Error ? err.message : "Failed to load catalog";
    } finally {
      this.#loading = false;
    }
  }

  findById(id: string): PatternEntry | undefined {
    return this.#indexed.find((item) => item.entry.id === id)?.entry;
  }

  getNeighbors(id: string): { prev: PatternEntry | null; next: PatternEntry | null } {
    const list = this.#indexed;
    const idx = list.findIndex((item) => item.entry.id === id);
    if (idx === -1) return { prev: null, next: null };
    return {
      prev: idx > 0 ? (list[idx - 1]?.entry ?? null) : null,
      next: idx + 1 < list.length ? (list[idx + 1]?.entry ?? null) : null,
    };
  }

  setQuery(value: string): void {
    this.query = value;
    this.page = 1;
    this.stopAllInline();
  }

  setCategory(value: string): void {
    this.category = value;
    this.page = 1;
    this.stopAllInline();
  }

  setLib(value: string): void {
    this.lib = value;
    this.page = 1;
    this.stopAllInline();
  }

  setInteraction(value: string): void {
    this.interaction = value;
    this.page = 1;
    this.stopAllInline();
  }

  toggleTag(value: string): void {
    this.tag = this.tag === value ? "" : value;
    this.page = 1;
    this.stopAllInline();
  }

  resetFilters(): void {
    this.query = "";
    this.category = "";
    this.lib = "";
    this.interaction = "";
    this.tag = "";
    this.page = 1;
    this.stopAllInline();
  }

  setPage(nextPage: number): void {
    const clamped = Math.min(Math.max(1, nextPage), this.totalPages);
    if (clamped === this.page) return;
    this.page = clamped;
    this.stopAllInline();
  }

  isPlayingInline(id: string): boolean {
    return this.#playingIds.includes(id);
  }

  toggleInline(id: string): void {
    if (this.#playingIds.includes(id)) {
      this.#playingIds = this.#playingIds.filter((item) => item !== id);
    } else {
      // Keep at most 4 simultaneous live iframes active to preserve 60-120fps GPU headroom.
      const trimmed = this.#playingIds.slice(-3);
      this.#playingIds = [...trimmed, id];
    }
  }

  stopAllInline(): void {
    if (this.#playingIds.length > 0) {
      this.#playingIds = [];
    }
  }

  openViewer(pattern: PatternEntry): void {
    this.stopAllInline();
    this.viewerPattern = pattern;
  }

  closeViewer(): void {
    this.viewerPattern = null;
  }
}

export const catalogStore = new CatalogStore();
