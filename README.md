# Bookmark Organizer

A browser-based tool for cleaning up messy bookmark exports: dedupe, categorize, find dead links, search/filter, and export a clean bookmark file back out. Runs entirely in your browser — no account, no server, nothing you upload leaves your machine.

**Live app:** https://mRasika.github.io/bookmark-organizer/

## How to use it

1. Export your bookmarks from your browser as an HTML file:
   - **Chrome/Edge**: `chrome://bookmarks` (or `edge://favorites`) → ⋮ menu → Export bookmarks
   - **Firefox**: Bookmarks → Manage Bookmarks → Import and Backup → Export Bookmarks to HTML
2. Open the [live app](https://mRasika.github.io/bookmark-organizer/) and click **Import HTML**, then pick the file you just exported. Every bookmark is auto-sorted into a category on the way in.
3. Clean up and organize (see below).
4. Click **Export Clean HTML** to download the result, then import that file back into your browser.

### Cleaning up

- **Duplicates** — **Remove N Duplicates** strips them in one go. The **Advanced Normalized URL Matching** toggle decides what counts as a duplicate: on, it ignores `www.`, trailing slashes and tracking junk like `utm_*`, so `example.com/page` and `www.example.com/page/?utm_source=x` match; off, only byte-identical URLs do.
- **Dead links** — **Find Dead URLs** checks every bookmark, then **Purge N Dead Links** opens a review list so you can confirm before anything goes. Worth reviewing rather than trusting blindly: the check runs from your browser, so a site that blocks cross-origin requests can look dead when it isn't.
- **Search and filter** — search matches titles, URLs, domains and sub-category names. The sidebar filters by category or top domain, and picking a category reveals its sub-categories underneath.

### Organizing

- **One bookmark** — the pencil icon on any card edits its title, URL, category or sub-category. The category dropdown has **+ Add New Category…** for names of your own; the sub-category box autocompletes existing names, and typing a new one creates it.
- **Many at once** — **Select** turns on checkboxes. Tick the ones you want (or **Select All** for everything currently filtered), then **Move Selected** to re-file them. Category and sub-category are independent there — leave either on *Keep unchanged* to change only the other.

### What survives a reload

Only your custom **category names**. Everything else — which bookmarks you moved, edited or deleted — lives in the page and is gone on refresh, so **export before you close the tab**.

Your categories and sub-categories do survive the round-trip, though: re-importing a file this tool exported restores the structure instead of re-guessing it, so you can pick up where you left off. Files exported by other tools, or a fresh browser export, get auto-categorized as usual.

## Privacy

Everything happens in your browser tab. Your bookmarks are never sent to a server or stored anywhere outside your own machine — closing or refreshing the tab clears them, so export when you're done if you want to keep the result.
