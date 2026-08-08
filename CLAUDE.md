# Bookmark Organizer

Personal tool for cleaning up a real browser bookmark export (~1,832 entries, mostly Sri Lankan taxi business / e-commerce / general sites). No git repo, no build tools, no tests, no package manager — plain files run directly.

## Structure

| File | Role |
|---|---|
| `index.html` | Single-page app UI (search, filters, metrics dashboard, bookmark grid, modals) |
| `app.js` | All client-side logic (~1,100 lines, no frameworks, global scope) |
| `style.css` | Styling (dark glassmorphism theme) |
| `bookmarks_data.json` | The data store — array of bookmark objects, loaded by `app.js` on page load |
| `favorites_8_8_26.html` | Raw input: original Netscape-format bookmark export from the browser |
| `cleaned_favorites.html` | Output: deduplicated/categorized Netscape bookmark file (for re-importing to a browser) |
| `parse_bookmarks.py` | CLI: raw HTML → `bookmarks_data.json` |
| `organize_and_export.py` | CLI: dedupe `bookmarks_data.json` → `cleaned_favorites.html` |
| `check_dead_links.py` | CLI: checks all URLs, writes `is_dead`/`status_code` back into `bookmarks_data.json` |

## Running it

- **Web app**: open `index.html` in a browser (works via `file://`, though dead-link scanning is less reliable there due to CORS — see below). **Note:** the initial `fetch('bookmarks_data.json')` in `loadInitialData()` also fails under `file://` in most browsers (blocked by same-origin/CORS restrictions on local-file fetches), not just dead-link scanning — the whole dashboard (metrics, sidebar, grid) then stays at its empty/placeholder state and a toast prompts to use "Import HTML" instead. Serve the folder over HTTP (e.g. `python -m http.server`) to test the JSON-load path.
- **Python scripts**: `python parse_bookmarks.py`, etc. Run with plain `python3`, stdlib only, no dependencies to install.
  - ⚠️ **Fix hardcoded paths before running.** All three scripts currently point to `d:\Projects\antigravity\Bookmark Organizer\...` instead of this folder. Update the path constants at the top of each script to this project's actual location first, or they'll fail to find the files (or write to the wrong place).

## Architecture notes

- **`bookmarks_data.json` is the database.** The Python scripts read/mutate/write it directly. The web app fetches it once into an in-memory `allBookmarks` array — there is no write-back from the browser. Edits/deletes made in the UI are lost on reload; the only way to persist browser-side changes is the "Export Clean HTML" button, which produces a new Netscape HTML file, not an updated JSON.
- **Logic is duplicated across JS and Python.** `normalizeUrl()`/`classifyUrl()` in `app.js` and the equivalent functions in `parse_bookmarks.py`/`organize_and_export.py` independently implement the same URL normalization (strip `www.`, trailing slash, tracking params like `utm_*`/`fbclid`/`gclid`, sort query params) and the same 10-category keyword classifier. **Any change to categories, keywords, or normalization rules must be made in both places.**
- **Dedup has two modes**: exact string match vs. normalized-URL match, toggleable in the UI.
- **Dead-link scanning is client-side and best-effort.** Uses `fetch()` with `no-cors` + `AbortController` timeouts, batched 15 at a time. From `file://`, CORS blocks can look like dead links (false positives) — the UI surfaces a review modal so the user can confirm before purging.
- **Categories are a fixed taxonomy** (10 categories, e.g. Software & Dev, SEO & Marketing, Travel & Taxi Business, E-Commerce & Hardware, Social & Forums, Crypto & Finance, Education & Research, Media & Entertainment, Tools & Utilities, General & Uncategorized) — hardcoded in both the JS classifier and the edit-modal `<select>` options, not user-configurable.
- **Bulk selection uses a Set, not DOM state.** `selectedIds` (a `Set` of bookmark `id`s) and `selectionMode` (bool) are global state in `app.js`, independent of the DOM. This matters because `renderBookmarkFeed()` fully replaces `bookmarkGrid.innerHTML` on every filter/sort/search/page change — any checkbox `checked` attribute living only in the DOM would be wiped. `createBookmarkCard()` reads `selectedIds.has(b.id)` to decide whether to render a card as checked, so selection survives across re-renders. Same pattern as `reviewDeadList`'s per-item `selected` flag in the dead-link review modal, just keyed as a Set of ids instead of a flag on each object.
- **Custom categories are the only thing persisted across reloads.** The Edit modal's category `<select>` has a "+ Add New Category…" option (`index.html`, `#editCategory`) that prompts for a name and calls `addCustomCategory()` in `app.js`, which appends it as a real `<option>` and saves the running list of custom names to `localStorage` under `bookmarkiq_custom_categories`; `loadCustomCategories()` re-injects them into the select on page load. This is additive to the fixed 10 categories and only affects manual assignment via the Edit modal — the auto-classifier (`classifyUrl()`) is untouched and still only assigns from the original 10. Note this doesn't contradict the "no write-back" rule above: only the category *names* persist, not which bookmarks use them — that assignment is lost on reload same as any other edit, since `bookmarks_data.json` itself is still never written to.

## When making changes

- Adding/renaming a category → update `classifyUrl()` in `app.js`, the equivalent Python classifier, and the `<select>` options in `index.html`'s edit modal.
- Changing normalization (e.g. new tracking params to strip) → update `normalizeUrl()` in both `app.js` and the Python scripts.
- If you want browser-side edits to persist, that requires adding a write path from `app.js` back to `bookmarks_data.json` (currently there is none — it's read-only from the browser).
