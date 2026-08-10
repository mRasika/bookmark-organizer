/**
 * BOOKMARKIQ - CORE APPLICATION LOGIC
 * Features Dead Link Detector, Togglable Deduplication Modes & Auto-Categorization
 */

let allBookmarks = [];
let filteredBookmarks = [];
let currentPage = 1;
const ITEMS_PER_PAGE = 48;

let currentCategory = 'ALL';
let currentSubCategory = 'ALL';
let currentDomain = 'ALL';
let showOnlyDuplicates = false;
let showOnlyDead = false;
let currentSort = 'default';
let currentView = 'grid';
let isAdvancedDedupe = true;
let selectionMode = false;
let selectedIds = new Set();

// DOM Elements
const bookmarkGrid = document.getElementById('bookmarkGrid');
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const categoryList = document.getElementById('categoryList');
const domainList = document.getElementById('domainList');
const showingCount = document.getElementById('showingCount');
const activeFilterBadge = document.getElementById('activeFilterBadge');
const loadMoreBtn = document.getElementById('loadMoreBtn');
const dedupeBtn = document.getElementById('dedupeBtn');
const dupeBadgeCount = document.getElementById('dupeBadgeCount');
const dupeMetricCard = document.getElementById('dupeMetricCard');
const deadMetricCard = document.getElementById('deadMetricCard');
const scanDeadBtn = document.getElementById('scanDeadBtn');
const purgeDeadBtn = document.getElementById('purgeDeadBtn');
const deadBadgeCount = document.getElementById('deadBadgeCount');

// Scan Modal Elements
const scanModal = document.getElementById('scanModal');
const scanModalTitle = document.getElementById('scanModalTitle');
const scanModalSubtitle = document.getElementById('scanModalSubtitle');
const scanModalIcon = document.getElementById('scanModalIcon');
const scanPct = document.getElementById('scanPct');
const scanStatusText = document.getElementById('scanStatusText');
const scanProgressBar = document.getElementById('scanProgressBar');
const scanStatScanned = document.getElementById('scanStatScanned');
const scanStatAlive = document.getElementById('scanStatAlive');
const scanStatDead = document.getElementById('scanStatDead');
const scanStatSpeed = document.getElementById('scanStatSpeed');
const scanUrlTicker = document.getElementById('scanUrlTicker');
const scanCompleteMsg = document.getElementById('scanCompleteMsg');
const scanCompleteText = document.getElementById('scanCompleteText');
const cancelScanBtn = document.getElementById('cancelScanBtn');
const dismissScanBtn = document.getElementById('dismissScanBtn');
const exportBtn = document.getElementById('exportBtn');
const htmlFileInput = document.getElementById('htmlFileInput');
const sortSelect = document.getElementById('sortSelect');
const gridViewBtn = document.getElementById('gridViewBtn');
const listViewBtn = document.getElementById('listViewBtn');
const advancedDedupeToggle = document.getElementById('advancedDedupeToggle');
const modeBadgeText = document.getElementById('modeBadgeText');
const selectModeBtn = document.getElementById('selectModeBtn');
const selectionBar = document.getElementById('selectionBar');
const selectAllCheckbox = document.getElementById('selectAllCheckbox');
const selectionCountBadge = document.getElementById('selectionCountBadge');
const bulkDeleteBtn = document.getElementById('bulkDeleteBtn');
const bulkMoveBtn = document.getElementById('bulkMoveBtn');
const cancelSelectBtn = document.getElementById('cancelSelectBtn');

// Bulk Move Modal Elements
const moveModal = document.getElementById('moveModal');
const moveForm = document.getElementById('moveForm');
const moveModalSubtitle = document.getElementById('moveModalSubtitle');
const moveCategory = document.getElementById('moveCategory');
const moveFolder = document.getElementById('moveFolder');
const closeMoveModalBtn = document.getElementById('closeMoveModalBtn');
const cancelMoveModalBtn = document.getElementById('cancelMoveModalBtn');

// Review Modal Elements
const reviewModal = document.getElementById('reviewModal');
const reviewModalSubtitle = document.getElementById('reviewModalSubtitle');
const reviewListContainer = document.getElementById('reviewListContainer');
const reviewSelectAll = document.getElementById('reviewSelectAll');
const reviewSelectedCount = document.getElementById('reviewSelectedCount');
const reviewPurgeCount = document.getElementById('reviewPurgeCount');
const reviewSearchInput = document.getElementById('reviewSearchInput');
const keepAllBtn = document.getElementById('keepAllBtn');
const purgeSelectedBtn = document.getElementById('purgeSelectedBtn');

// Metric Elements
const metricTotal = document.getElementById('metricTotal');
const metricUnique = document.getElementById('metricUnique');
const metricDupes = document.getElementById('metricDupes');
const metricDead = document.getElementById('metricDead');
const metricCategories = document.getElementById('metricCategories');
const metricDomains = document.getElementById('metricDomains');

// Modal Elements
const editModal = document.getElementById('editModal');
const editForm = document.getElementById('editForm');
const editId = document.getElementById('editId');
const editTitle = document.getElementById('editTitle');
const editUrl = document.getElementById('editUrl');
const editCategory = document.getElementById('editCategory');
const editFolder = document.getElementById('editFolder');
const folderOptions = document.getElementById('folderOptions');
const closeModalBtn = document.getElementById('closeModalBtn');
const cancelModalBtn = document.getElementById('cancelModalBtn');

// ADVANCED URL NORMALIZATION ALGORITHM
function normalizeUrl(url) {
  if (!url) return '';
  try {
    const u = new URL(url.trim());
    let scheme = (u.protocol === 'http:' || u.protocol === 'https:') ? 'https:' : u.protocol.toLowerCase();
    let hostname = u.hostname.toLowerCase();
    if (hostname.startsWith('www.')) {
      hostname = hostname.slice(4);
    }
    
    let path = u.pathname;
    if (path.length > 1 && path.endsWith('/')) {
      path = path.slice(0, -1);
    }

    const trackingParams = new Set([
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
      'gclid', 'fbclid', 'ref', 'ref_src', 'ref_url', '_gl', 'fplc',
      'ocid', 'euid', 'uscid', 'authuser', 'dd_referrer', '_ga', '_gcl_au',
      'spm', 'feature', 'ncid', 'fb_action_ids', 'fb_action_types'
    ]);

    const params = new URLSearchParams(u.search);
    const cleanParams = new URLSearchParams();
    
    Array.from(params.keys()).sort().forEach(key => {
      if (!trackingParams.has(key.toLowerCase())) {
        cleanParams.append(key, params.get(key));
      }
    });

    const searchStr = cleanParams.toString() ? '?' + cleanParams.toString() : '';
    return `${scheme}//${hostname}${path}${searchStr}`;
  } catch (e) {
    return url.trim().toLowerCase().replace(/\/$/, '');
  }
}

// The fixed taxonomy the auto-classifier can produce. Kept as data (not just
// <option> markup) because import needs to recognise a category name it reads
// out of an <H3> level, and anything unrecognised becomes a custom category.
const BASE_CATEGORIES = [
  'Software & Dev',
  'SEO & Marketing',
  'Travel & Taxi Business',
  'E-Commerce & Hardware',
  'Social & Forums',
  'Crypto & Finance',
  'Education & Research',
  'Media & Entertainment',
  'Tools & Utilities',
  'General & Uncategorized'
];

// Marker in the comment line of our own exports (both app.js and
// organize_and_export.py write it) so re-import can trust the
// category > sub-category nesting instead of re-guessing with classifyUrl().
// Matched on the comment phrasing, not the bare product name, so a bookmark
// that merely mentions BookmarkIQ in its title can't trip it.
const EXPORT_MARKER = 'generated by BookmarkIQ';

// AUTOMATIC SMART CATEGORY CLASSIFIER
function classifyUrl(href, title, folder) {
  try {
    const domain = (new URL(href)).hostname.toLowerCase();
    const text = (href + " " + title + " " + folder).toLowerCase();
    
    if (['github', 'gitlab', 'stackoverflow', 'npm', 'pypi', 'developer.mozilla', 'codepen'].some(k => domain.includes(k))) {
      return 'Software & Dev';
    } else if (['ahrefs', 'semrush', 'mangools', 'search.google.com', 'ads.google', 'seoptimer', 'pagespeed', 'trafficthinktank', 'moz.com'].some(k => domain.includes(k))) {
      return 'SEO & Marketing';
    } else if (['blueskygalletaxis', 'ahangamatourstaxi', 'ahangamacabs', 'mirissacabs', 'tripadvisor', 'klook', 'wanderlog', 'getyourguide', 'trustpilot'].some(k => domain.includes(k))) {
      return 'Travel & Taxi Business';
    } else if (['alibaba', 'amazon', 'aliexpress', 'ebay', 'tronic.lk', 'nanotek.lk', 'stockpile.lk', 'skyraystore.lk'].some(k => domain.includes(k))) {
      return 'E-Commerce & Hardware';
    } else if (['elakiri', 'facebook', 'instagram', 'twitter', 'x.com', 'discord', 'reddit', 'trello'].some(k => domain.includes(k))) {
      return 'Social & Forums';
    } else if (['coinglass', 'binance', 'tradingview', 'blockchaincenter', 'coingecko', 'coinmarketcap', 'coinalyze', 'bitcoinsensus'].some(k => domain.includes(k))) {
      return 'Crypto & Finance';
    } else if (['coursera', 'udemy', 'zotero', 'thaksalawa', 'dilmahconservation', 'wikipedia', 'notebooklm'].some(k => domain.includes(k))) {
      return 'Education & Research';
    } else if (['youtube', 'vimeo', 'spotify', 'netflix', 'zedge'].some(k => domain.includes(k))) {
      return 'Media & Entertainment';
    } else if (['convertio', 'sitemap', 'csr', 'booking', 'plugin', 'speed', 'audit', 'tool', 'keyword', 'convert'].some(k => text.includes(k))) {
      return 'Tools & Utilities';
    } else {
      return 'General & Uncategorized';
    }
  } catch (err) {
    return 'General & Uncategorized';
  }
}

// EXTRACT THE FULL <H3> ANCESTOR CHAIN FOR A LINK, outermost first.
// Reading only the nearest <H3> (what this used to do) yields the
// sub-category and silently loses the category level above it, which is what
// made export -> re-import revert every manual re-filing.
function getFolderChainForLink(aElement) {
  const chain = [];
  let dl = aElement.closest('dl');

  while (dl) {
    chain.unshift(findHeadingForList(dl));
    dl = dl.parentElement ? dl.parentElement.closest('dl') : null;
  }

  return chain.filter(Boolean);
}

// The <H3> that labels a given <DL>. Netscape files are loose HTML, so the
// heading may be a preceding sibling, wrapped in a preceding <DT>, or (after
// the browser's parser reshuffles <DT><H3>x</H3><DL>) in an ancestor <DT>.
function findHeadingForList(dl) {
  let prev = dl.previousElementSibling;
  while (prev) {
    if (prev.tagName && prev.tagName.toLowerCase() === 'h3') {
      return prev.textContent.trim();
    }
    const nested = prev.querySelector ? prev.querySelector('h3') : null;
    if (nested) return nested.textContent.trim();
    prev = prev.previousElementSibling;
  }

  const holder = dl.parentElement ? dl.parentElement.closest('dt') : null;
  if (holder) {
    const h3 = holder.querySelector('h3');
    if (h3) return h3.textContent.trim();
  }

  return '';
}

// Split an <H3> chain into {category, folder}.
// Our own export nests root > category > sub-category, so when the file is one
// of ours the levels are read positionally and trusted verbatim — that is the
// only way a custom category can survive a round-trip, since classifyUrl()
// can never return a name outside BASE_CATEGORIES. For a raw browser export
// there is no category level, so fall back to matching a known name anywhere
// in the chain, and finally to the classifier.
function resolveCategoryAndFolder(chain, href, title, isOwnExport, knownCategories) {
  const levels = chain.slice();

  if (isOwnExport && levels.length > 1) {
    // Drop the "Organized Favorites" wrapper the export adds.
    levels.shift();
    const category = levels.shift() || 'General & Uncategorized';
    return { category, folder: levels.join(' / ') };
  }

  const matchIndex = levels.findIndex(name =>
    knownCategories.some(k => k.toLowerCase() === name.toLowerCase())
  );

  if (matchIndex !== -1) {
    const category = levels[matchIndex];
    return { category, folder: levels.slice(matchIndex + 1).join(' / ') };
  }

  const folder = levels.length ? levels[levels.length - 1] : 'Favorites Bar';
  return { category: classifyUrl(href, title, folder), folder };
}

// RE-COMPUTE DUPLICATES BASED ON CURRENT TOGGLE SETTING
function computeDuplicates() {
  const seen = new Set();
  
  allBookmarks.forEach(b => {
    b.normalized_url = b.normalized_url || normalizeUrl(b.url);
    const key = isAdvancedDedupe ? b.normalized_url : b.url;
    
    if (seen.has(key)) {
      b.is_duplicate = true;
    } else {
      seen.add(key);
      b.is_duplicate = false;
    }
  });
}

// INITIALIZATION
document.addEventListener('DOMContentLoaded', () => {
  // Custom categories first: the sidebar and metrics both read them, and
  // loadInitialData() renders as soon as its fetch resolves.
  loadCustomCategories();
  loadInitialData();
  setupEventListeners();
});

async function loadInitialData() {
  try {
    const res = await fetch('bookmarks_data.json');
    if (!res.ok) throw new Error('Data file not found');
    allBookmarks = await res.json();
    
    computeDuplicates();
    showToast('Loaded 1,832 bookmarks!');
    updateDashboard();
  } catch (err) {
    console.error('Failed to load JSON data:', err);
    showToast('Upload an HTML bookmark file to get started.', 'info');
  }
}

function updateDashboard() {
  computeDuplicates();
  calculateMetrics();
  renderSidebarCategories();
  renderSidebarDomains();
  applyFilters();
}

// METRICS & STATS
function calculateMetrics() {
  const total = allBookmarks.length;
  const dupes = allBookmarks.filter(b => b.is_duplicate).length;
  const deadCount = allBookmarks.filter(b => b.is_dead === true).length;
  const uniqueCount = total - dupes;
  // Counts the same set the sidebar lists: categories in use, plus custom
  // ones still sitting empty — otherwise creating a category leaves this card
  // stale until the first bookmark lands in it.
  const categorySet = new Set(allBookmarks.map(b => b.category).filter(Boolean));
  readCustomCategories().forEach(name => categorySet.add(name));
  const categories = categorySet.size;
  const domains = new Set(allBookmarks.map(b => b.domain)).size;

  metricTotal.textContent = total.toLocaleString();
  metricUnique.textContent = uniqueCount.toLocaleString();
  metricDupes.textContent = dupes.toLocaleString();
  dupeBadgeCount.textContent = dupes;
  metricCategories.textContent = categories;
  metricDomains.textContent = domains + '+';

  // Dead links metric
  metricDead.textContent = deadCount > 0 ? deadCount.toLocaleString() : '0';
  deadBadgeCount.textContent = deadCount;

  if (deadCount > 0) {
    purgeDeadBtn.style.display = 'inline-flex';
  } else {
    purgeDeadBtn.style.display = 'none';
  }

  if (isAdvancedDedupe) {
    modeBadgeText.textContent = `Advanced Mode (${dupes} Dupes)`;
  } else {
    modeBadgeText.textContent = `Exact Match Mode (${dupes} Dupes)`;
  }
}

// RENDER SIDEBAR CATEGORIES
function renderSidebarCategories() {
  const counts = { ALL: allBookmarks.length };
  // Seed custom categories at 0 so one the user just created is visible
  // before anything is filed into it. Only custom ones — seeding all 10 base
  // categories would add empty rows nobody asked for.
  readCustomCategories().forEach(name => { counts[name] = 0; });
  allBookmarks.forEach(b => {
    counts[b.category] = (counts[b.category] || 0) + 1;
  });

  const dupesCount = allBookmarks.filter(b => b.is_duplicate).length;
  const deadCount = allBookmarks.filter(b => b.is_dead === true).length;

  let html = `
    <li class="category-item ${currentCategory === 'ALL' && !showOnlyDuplicates && !showOnlyDead ? 'active' : ''}" data-cat="ALL">
      <span>All Bookmarks</span>
      <span class="count-chip">${counts.ALL}</span>
    </li>
  `;

  if (dupesCount > 0) {
    html += `
      <li class="category-item ${showOnlyDuplicates ? 'active' : ''}" data-cat="DUPES">
        <span>${isAdvancedDedupe ? 'Normalized Duplicates' : 'Exact Duplicates'}</span>
        <span class="count-chip" style="background: rgba(245,158,11,0.25); color: #fbbf24;">${dupesCount}</span>
      </li>
    `;
  }

  if (deadCount > 0) {
    html += `
      <li class="category-item ${showOnlyDead ? 'active' : ''}" data-cat="DEAD">
        <span>Dead / Offline URLs</span>
        <span class="count-chip" style="background: rgba(244,63,94,0.25); color: #fb7185;">${deadCount}</span>
      </li>
    `;
  }

  const categoryKeys = Object.keys(counts).filter(k => k !== 'ALL').sort();
  categoryKeys.forEach(cat => {
    const isActiveCat = currentCategory === cat && !showOnlyDuplicates && !showOnlyDead;

    html += `
      <li class="category-item ${isActiveCat ? 'active' : ''}" data-cat="${cat}">
        <span>${cat}</span>
        <span class="count-chip">${counts[cat]}</span>
      </li>
    `;

    // Only the active category reveals its sub-categories, so the sidebar
    // never renders a full tree (some categories have 400+ sub-categories).
    if (isActiveCat) {
      html += renderSubCategoryItems(cat, counts[cat]);
    }
  });

  categoryList.innerHTML = html;
}

// RENDER SUB-CATEGORY ITEMS (the `folder` field) for one category
function renderSubCategoryItems(cat, catTotal) {
  const subCounts = {};
  allBookmarks.forEach(b => {
    if (b.category !== cat || !b.folder) return;
    subCounts[b.folder] = (subCounts[b.folder] || 0) + 1;
  });

  // Sorted by count desc: with a long tail of single-bookmark folders,
  // alphabetical order would bury the ones that actually matter.
  const sorted = Object.entries(subCounts).sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) return '';

  let html = `<li class="subcategory-list-wrap"><ul class="subcategory-list">`;

  html += `
    <li class="subcategory-item ${currentSubCategory === 'ALL' ? 'active' : ''}" data-sub="ALL">
      <span>All in ${escapeHtml(cat)}</span>
      <span class="count-chip">${catTotal}</span>
    </li>
  `;

  sorted.forEach(([sub, count]) => {
    html += `
      <li class="subcategory-item ${currentSubCategory === sub ? 'active' : ''}" data-sub="${escapeHtml(sub)}" title="${escapeHtml(sub)}">
        <span>${escapeHtml(sub)}</span>
        <span class="count-chip">${count}</span>
      </li>
    `;
  });

  html += `</ul></li>`;
  return html;
}

// RENDER SIDEBAR TOP DOMAINS
function renderSidebarDomains() {
  const domainCounts = {};
  allBookmarks.forEach(b => {
    if (b.domain) {
      domainCounts[b.domain] = (domainCounts[b.domain] || 0) + 1;
    }
  });

  const sortedDomains = Object.entries(domainCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);

  let html = `
    <li class="domain-item ${currentDomain === 'ALL' ? 'active' : ''}" data-domain="ALL">
      <span>All Domains</span>
      <span class="count-chip">${allBookmarks.length}</span>
    </li>
  `;

  sortedDomains.forEach(([dom, count]) => {
    html += `
      <li class="domain-item ${currentDomain === dom ? 'active' : ''}" data-domain="${dom}">
        <span>${dom}</span>
        <span class="count-chip">${count}</span>
      </li>
    `;
  });

  domainList.innerHTML = html;
}

// FILTER & SORT ENGINE
function applyFilters() {
  const query = searchInput.value.toLowerCase().trim();

  filteredBookmarks = allBookmarks.filter(b => {
    const matchesSearch = !query || 
      b.title.toLowerCase().includes(query) || 
      b.url.toLowerCase().includes(query) || 
      b.domain.toLowerCase().includes(query) ||
      b.folder.toLowerCase().includes(query);

    if (showOnlyDuplicates && !b.is_duplicate) return false;
    if (showOnlyDead && !b.is_dead) return false;

    const matchesCategory = currentCategory === 'ALL' || b.category === currentCategory;
    const matchesSubCategory = currentSubCategory === 'ALL' || b.folder === currentSubCategory;
    const matchesDomain = currentDomain === 'ALL' || b.domain === currentDomain;

    return matchesSearch && matchesCategory && matchesSubCategory && matchesDomain;
  });

  if (currentSort === 'title-asc') {
    filteredBookmarks.sort((a, b) => a.title.localeCompare(b.title));
  } else if (currentSort === 'title-desc') {
    filteredBookmarks.sort((a, b) => b.title.localeCompare(a.title));
  } else if (currentSort === 'domain') {
    filteredBookmarks.sort((a, b) => a.domain.localeCompare(b.domain));
  } else if (currentSort === 'category') {
    filteredBookmarks.sort((a, b) => a.category.localeCompare(b.category));
  } else if (currentSort === 'subcategory') {
    filteredBookmarks.sort((a, b) => (a.folder || '').localeCompare(b.folder || ''));
  }

  currentPage = 1;
  renderBookmarkFeed();
  updateFilterBadges();
  if (selectionMode) updateSelectionBar();
}

function updateFilterBadges() {
  showingCount.innerHTML = `Showing <strong>${filteredBookmarks.length.toLocaleString()}</strong> bookmarks`;

  let activeFilters = [];
  if (showOnlyDuplicates) activeFilters.push(isAdvancedDedupe ? 'Normalized Duplicates' : 'Exact Duplicates');
  if (showOnlyDead) activeFilters.push('Dead / Offline URLs');
  if (currentCategory !== 'ALL') activeFilters.push(`Category: ${currentCategory}`);
  if (currentSubCategory !== 'ALL') activeFilters.push(`Sub-category: ${currentSubCategory}`);
  if (currentDomain !== 'ALL') activeFilters.push(`Domain: ${currentDomain}`);
  if (searchInput.value.trim()) activeFilters.push(`Search: "${searchInput.value.trim()}"`);

  if (activeFilters.length > 0) {
    activeFilterBadge.textContent = activeFilters.join(' • ');
    activeFilterBadge.style.display = 'inline-block';
  } else {
    activeFilterBadge.style.display = 'none';
  }
}

// RENDER BOOKMARK FEED
function renderBookmarkFeed() {
  if (filteredBookmarks.length === 0) {
    bookmarkGrid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 4rem 2rem;" class="glass">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="color: var(--text-dim); margin-bottom: 1rem;">
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <h3 style="font-size: 1.2rem; margin-bottom: 0.5rem;">No matching bookmarks found</h3>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Try broadening your search term or clearing category filters.</p>
      </div>
    `;
    loadMoreBtn.style.display = 'none';
    return;
  }

  const itemsToShow = filteredBookmarks.slice(0, currentPage * ITEMS_PER_PAGE);

  let html = itemsToShow.map(b => createBookmarkCard(b)).join('');
  bookmarkGrid.innerHTML = html;

  if (itemsToShow.length < filteredBookmarks.length) {
    loadMoreBtn.style.display = 'inline-block';
  } else {
    loadMoreBtn.style.display = 'none';
  }
}

function createBookmarkCard(b) {
  const faviconUrl = b.icon || `https://www.google.com/s2/favicons?domain=${b.domain}&sz=32`;
  
  let catClass = 'cat-general';
  if (b.category.includes('Software')) catClass = 'cat-software';
  else if (b.category.includes('SEO')) catClass = 'cat-seo';
  else if (b.category.includes('Travel')) catClass = 'cat-travel';
  else if (b.category.includes('Commerce')) catClass = 'cat-ecommerce';
  else if (b.category.includes('Social')) catClass = 'cat-social';
  else if (b.category.includes('Crypto')) catClass = 'cat-crypto';

  return `
    <div class="bookmark-card glass ${b.is_dead ? 'is-dead' : (b.is_duplicate ? 'is-dup' : '')}" data-id="${b.id}">
      <div class="card-header">
        ${selectionMode ? `<input type="checkbox" class="card-select-checkbox review-checkbox" data-id="${b.id}" ${selectedIds.has(b.id) ? 'checked' : ''}>` : ''}
        <div class="favicon-box">
          <img src="${faviconUrl}" alt="" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2394a3b8%22 stroke-width=%222%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22/></svg>'">
        </div>
        <div class="card-main">
          <a href="${escapeHtml(b.url)}" target="_blank" class="card-title" title="${escapeHtml(b.title)}">${escapeHtml(b.title)}</a>
          <span class="card-url">${escapeHtml(b.domain)}</span>
          <div class="card-tags">
            <span class="tag-badge ${catClass}">${escapeHtml(b.category)}</span>
            ${b.is_duplicate ? `<span class="tag-badge dup-warning">${isAdvancedDedupe ? 'Normalized Duplicate' : 'Exact Duplicate'}</span>` : ''}
            ${b.is_dead ? `<span class="tag-badge dead-warning">Dead / Offline</span>` : ''}
          </div>
        </div>
      </div>
      <div class="card-footer">
        <span class="folder-path" title="${escapeHtml(b.folder)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          ${escapeHtml((b.folder || '').length > 25 ? b.folder.substring(0, 22) + '...' : b.folder)}
        </span>
        <div class="card-actions">
          <button class="action-icon-btn copy-btn" data-url="${escapeHtml(b.url)}" title="Copy URL">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          </button>
          <button class="action-icon-btn edit-btn" data-id="${b.id}" title="Edit Bookmark">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="action-icon-btn delete-btn delete" data-id="${b.id}" title="Delete Bookmark">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
    </div>
  `;
}

// REMOVE DEAD LINKS
// ============================================================
// BULK SELECT & DELETE
// selectedIds is a Set of bookmark ids, kept independent of the
// DOM so it survives the innerHTML re-render renderBookmarkFeed()
// does on every filter/sort/page change.
// ============================================================
function enterSelectionMode() {
  selectionMode = true;
  selectModeBtn.classList.add('active');
  selectionBar.style.display = 'flex';
  renderBookmarkFeed();
  updateSelectionBar();
}

function exitSelectionMode() {
  selectionMode = false;
  selectedIds.clear();
  selectModeBtn.classList.remove('active');
  selectionBar.style.display = 'none';
  renderBookmarkFeed();
}

function updateSelectionBar() {
  const selectedCount = selectedIds.size;
  const total = filteredBookmarks.length;
  selectionCountBadge.textContent = `${selectedCount} selected`;
  bulkDeleteBtn.disabled = selectedCount === 0;
  bulkMoveBtn.disabled = selectedCount === 0;
  selectAllCheckbox.checked = total > 0 && selectedCount === total;
  selectAllCheckbox.indeterminate = selectedCount > 0 && selectedCount < total;
}

function bulkDeleteSelected() {
  const count = selectedIds.size;
  if (count === 0) return;

  if (confirm(`Delete ${count} selected bookmark${count > 1 ? 's' : ''}?`)) {
    allBookmarks = allBookmarks.filter(b => !selectedIds.has(b.id));
    selectedIds.clear();
    exitSelectionMode();
    updateDashboard();
    showToast(`Deleted ${count} bookmark${count > 1 ? 's' : ''}.`, 'success');
  }
}

// ============================================================
// BULK MOVE TO CATEGORY / SUB-CATEGORY
// Both fields are independently optional: either one left on
// '__keep__' is not written at all, so you can re-file
// sub-categories without touching categories and vice versa.
// The modal itself is the confirmation step — no extra confirm().
// ============================================================
function openMoveModal() {
  const count = selectedIds.size;
  if (count === 0) return;

  moveModalSubtitle.textContent =
    `Moving ${count} selected bookmark${count > 1 ? 's' : ''}. ` +
    `Leave a field on "Keep unchanged" to leave it as it is.`;

  refreshMoveFolderOptions();
  moveCategory.value = '__keep__';
  moveFolder.value = '__keep__';
  moveModal.style.display = 'flex';
}

function closeMoveModal() {
  moveModal.style.display = 'none';
}

// Rebuilt on every open, like refreshFolderOptions(), so sub-categories
// created since the last move show up.
function refreshMoveFolderOptions() {
  const names = [...new Set(allBookmarks.map(b => b.folder).filter(Boolean))].sort();
  const separator = '<option disabled>──────────</option>';

  moveFolder.innerHTML = `
    <option value="__keep__">— Keep unchanged —</option>
    ${separator}
    <option value="__clear__">(None — clear sub-category)</option>
    <option value="__add_new__">+ New sub-category…</option>
    ${names.length ? separator : ''}
    ${names.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('')}
  `;
}

function applyBulkMove(e) {
  e.preventDefault();

  const ids = new Set(selectedIds);
  if (ids.size === 0) return;

  const catChoice = moveCategory.value;
  const folderChoice = moveFolder.value;

  // '__add_new__' still sitting in the select means the prompt was cancelled.
  const changesCategory = catChoice !== '__keep__' && catChoice !== '__add_new__';
  const changesFolder = folderChoice !== '__keep__' && folderChoice !== '__add_new__';

  if (!changesCategory && !changesFolder) {
    showToast('Pick a category or sub-category to move to.', 'info');
    return;
  }

  const newFolder = folderChoice === '__clear__' ? '' : folderChoice;

  let moved = 0;
  allBookmarks.forEach(b => {
    if (!ids.has(b.id)) return;
    if (changesCategory) b.category = catChoice;
    if (changesFolder) b.folder = newFolder;
    moved++;
  });

  // A move can empty out the very category/sub-category being filtered on.
  // Its sidebar entry then disappears, leaving a stale filter that matches
  // nothing and no item to click back out of — so fall back to ALL.
  if (currentCategory !== 'ALL' && !allBookmarks.some(b => b.category === currentCategory)) {
    currentCategory = 'ALL';
    currentSubCategory = 'ALL';
  }
  // Scoped to the active category, matching the sidebar's scoped sub-list:
  // the folder may still exist elsewhere but no longer under this category.
  if (currentSubCategory !== 'ALL' && !allBookmarks.some(b =>
      b.folder === currentSubCategory &&
      (currentCategory === 'ALL' || b.category === currentCategory))) {
    currentSubCategory = 'ALL';
  }

  closeMoveModal();
  exitSelectionMode();
  updateDashboard();

  const parts = [];
  if (changesCategory) parts.push(`category "${catChoice}"`);
  if (changesFolder) parts.push(newFolder ? `sub-category "${newFolder}"` : 'no sub-category');
  showToast(`Moved ${moved} bookmark${moved > 1 ? 's' : ''} to ${parts.join(' / ')}.`, 'success');
}

// REMOVE DEAD LINKS
function purgeDeadBookmarks() {
  const deadCount = allBookmarks.filter(b => b.is_dead === true).length;
  if (deadCount === 0) {
    showToast('No dead URLs found to remove.', 'info');
    return;
  }

  if (confirm(`Remove ${deadCount} dead/offline URLs from your collection?`)) {
    allBookmarks = allBookmarks.filter(b => b.is_dead !== true);
    showOnlyDead = false;
    updateDashboard();
    showToast(`Successfully purged ${deadCount} dead URLs!`, 'success');
  }
}

// ============================================================
// IN-BROWSER DEAD LINK SCANNER
// Uses fetch() with AbortController timeouts in parallel batches
// ============================================================
let scanCancelToken = { cancelled: false };

async function checkSingleUrl(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // no-cors mode: if server responds at all (any status) fetch resolves with opaque response
    // Only genuine network failures / DNS failures throw
    await fetch(url, {
      method: 'HEAD',
      mode: 'no-cors',
      signal: controller.signal,
      cache: 'no-store',
      redirect: 'follow'
    });
    clearTimeout(timeoutId);
    return { isDead: false, reason: '' };
  } catch (err) {
    clearTimeout(timeoutId);

    if (err.name === 'AbortError') {
      // Request timed out — server may be slow or unreachable
      return { isDead: true, reason: 'Timeout' };
    }

    // TypeError from fetch usually means:
    // (a) genuine network failure / DNS error  OR
    // (b) browser blocked cross-origin from file:// context (CORS restriction)
    // We can't tell them apart perfectly, but we label based on the error message
    const msg = (err.message || '').toLowerCase();
    if (msg.includes('cors') || msg.includes('cross-origin') || msg.includes('blocked') || msg.includes('failed to fetch')) {
      return { isDead: true, reason: 'CORS Block' };
    }
    return { isDead: true, reason: 'Network Error' };
  }
}

async function triggerDeadLinkScan() {
  if (allBookmarks.length === 0) {
    showToast('No bookmarks loaded to scan.', 'warning');
    return;
  }

  // Reset state
  scanCancelToken = { cancelled: false };

  // Reset all is_dead flags and reasons before fresh scan
  allBookmarks.forEach(b => { b.is_dead = false; b.dead_reason = ''; });

  // Show modal
  scanModal.style.display = 'flex';
  scanCompleteMsg.classList.remove('show');
  dismissScanBtn.style.display = 'none';
  cancelScanBtn.style.display = 'inline-flex';
  scanModalIcon.classList.add('scan-pulse');
  scanModalTitle.textContent = 'Scanning for Dead URLs...';
  scanModalSubtitle.textContent = `Checking ${allBookmarks.length.toLocaleString()} bookmarks with live HTTP requests — please wait.`;
  scanProgressBar.style.width = '0%';
  scanPct.textContent = '0%';
  scanStatScanned.textContent = '0';
  scanStatAlive.textContent = '0';
  scanStatDead.textContent = '0';
  scanStatSpeed.textContent = '0/s';

  const total = allBookmarks.length;
  const BATCH = 15;         // concurrent requests per batch
  let scanned = 0;
  let aliveCount = 0;
  let deadCount = 0;
  const startTime = Date.now();

  for (let i = 0; i < total; i += BATCH) {
    if (scanCancelToken.cancelled) break;

    const batch = allBookmarks.slice(i, i + BATCH);

    const batchPromises = batch.map(async (bm) => {
      if (scanCancelToken.cancelled) return;

      // Update ticker with current URL
      scanUrlTicker.innerHTML = `<span>Checking:</span> ${bm.url.length > 70 ? bm.url.slice(0, 70) + '…' : bm.url}`;

      const result = await checkSingleUrl(bm.url);
      bm.is_dead = result.isDead;
      bm.dead_reason = result.reason || '';

      scanned++;
      if (result.isDead) deadCount++;
      else aliveCount++;

      // Update UI
      const pct = Math.round((scanned / total) * 100);
      const elapsed = (Date.now() - startTime) / 1000;
      const speed = elapsed > 0 ? Math.round(scanned / elapsed) : 0;

      scanProgressBar.style.width = pct + '%';
      scanPct.textContent = pct + '%';
      scanStatScanned.textContent = scanned.toLocaleString();
      scanStatAlive.textContent = aliveCount.toLocaleString();
      scanStatDead.textContent = deadCount.toLocaleString();
      scanStatSpeed.textContent = speed + '/s';
      scanStatusText.textContent = `${scanned.toLocaleString()} / ${total.toLocaleString()} URLs checked`;
    });

    await Promise.all(batchPromises);
  }

  // Scan complete (or cancelled)
  scanModalIcon.classList.remove('scan-pulse');
  cancelScanBtn.style.display = 'none';
  dismissScanBtn.style.display = 'inline-flex';
  scanProgressBar.style.width = '100%';
  scanPct.textContent = scanCancelToken.cancelled ? `${Math.round((scanned/total)*100)}%` : '100%';

  if (scanCancelToken.cancelled) {
    scanModalTitle.textContent = 'Scan Cancelled';
    scanModalSubtitle.textContent = `Partial results applied: ${scanned.toLocaleString()} of ${total.toLocaleString()} URLs checked.`;
    scanCompleteText.textContent = `${deadCount} dead links found so far (partial scan).`;
  } else {
    scanModalTitle.textContent = 'Scan Complete!';
    scanModalSubtitle.textContent = `All ${total.toLocaleString()} bookmarks have been checked.`;
    scanCompleteText.textContent = `${deadCount} dead / offline links found out of ${total.toLocaleString()} total.`;
  }

  scanCompleteMsg.classList.add('show');
  scanUrlTicker.innerHTML = `<span>Finished:</span> ${deadCount} dead URLs detected.`;

  // Apply results to dashboard (marks cards visually)
  updateDashboard();

  if (deadCount > 0) {
    showToast(`Scan done! ${deadCount} dead URLs found. Opening review...`, 'success');
    // Open review modal after short delay so user can see scan complete state
    setTimeout(() => {
      scanModal.style.display = 'none';
      openReviewModal();
    }, 1200);
  } else {
    showToast('All bookmarks are alive! No dead links detected.', 'success');
  }
}

// ============================================================
// DEAD URL REVIEW MODAL
// Lets users select exactly which detected dead URLs to purge
// ============================================================
let reviewDeadList = [];  // [{id, url, title, domain, reason}]

function openReviewModal() {
  // Build list of dead bookmarks with their scan reason
  reviewDeadList = allBookmarks
    .filter(b => b.is_dead === true)
    .map(b => ({
      id: b.id,
      url: b.url,
      title: b.title || b.url,
      domain: b.domain || '',
      reason: b.dead_reason || 'Network Error',
      selected: true  // default: all selected for purge
    }));

  if (reviewDeadList.length === 0) {
    showToast('No dead URLs to review.', 'info');
    return;
  }

  reviewModalSubtitle.textContent = `${reviewDeadList.length} dead URLs detected — uncheck any you want to keep.`;
  reviewSearchInput.value = '';
  reviewSelectAll.checked = true;

  renderReviewList('');
  reviewModal.style.display = 'flex';
  updateReviewFooter();
}

function renderReviewList(filter) {
  const query = filter.toLowerCase().trim();
  const visible = query
    ? reviewDeadList.filter(d => d.title.toLowerCase().includes(query) || d.url.toLowerCase().includes(query))
    : reviewDeadList;

  if (visible.length === 0) {
    reviewListContainer.innerHTML = `
      <div class="review-list-empty">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <span>No URLs match your filter.</span>
      </div>`;
    return;
  }

  const html = visible.map(item => {
    const faviconUrl = `https://www.google.com/s2/favicons?domain=${item.domain}&sz=24`;
    const reasonClass = item.reason === 'Timeout' ? 'timeout' : item.reason === 'CORS Block' ? 'cors' : 'network';
    return `
      <div class="review-url-row ${item.selected ? '' : 'is-kept'}" data-id="${item.id}">
        <input type="checkbox" class="review-checkbox" data-id="${item.id}" ${item.selected ? 'checked' : ''}>
        <img class="review-favicon" src="${faviconUrl}" alt=""
          onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2394a3b8%22 stroke-width=%222%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22/></svg>'">
        <div class="review-url-info">
          <div class="review-url-title">${escapeHtml(item.title)}</div>
          <div class="review-url-href">${escapeHtml(item.url)}</div>
        </div>
        <span class="review-reason-badge ${reasonClass}">${item.reason}</span>
        <button class="review-open-btn" data-url="${escapeHtml(item.url)}" title="Open URL in new tab">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
        </button>
      </div>`;
  }).join('');

  reviewListContainer.innerHTML = html;
}

function updateReviewFooter() {
  const selectedCount = reviewDeadList.filter(d => d.selected).length;
  const total = reviewDeadList.length;
  reviewSelectedCount.textContent = `${selectedCount} selected`;
  reviewPurgeCount.textContent = selectedCount;
  purgeSelectedBtn.disabled = selectedCount === 0;

  // Update select-all state
  reviewSelectAll.checked = selectedCount === total;
  reviewSelectAll.indeterminate = selectedCount > 0 && selectedCount < total;
}

// 1-CLICK DEDUPLICATION ENGINE
function removeDuplicates() {
  const seenKeys = new Set();
  const initialCount = allBookmarks.length;

  allBookmarks = allBookmarks.filter(b => {
    const key = isAdvancedDedupe ? (b.normalized_url || normalizeUrl(b.url)) : b.url;
    if (seenKeys.has(key)) {
      return false;
    }
    seenKeys.add(key);
    b.is_duplicate = false;
    return true;
  });

  const removedCount = initialCount - allBookmarks.length;
  showOnlyDuplicates = false;
  
  updateDashboard();
  const modeText = isAdvancedDedupe ? 'Advanced Normalized' : 'Exact Match';
  showToast(`Deduplication (${modeText}): Removed ${removedCount} duplicates!`, 'success');
}

// EXPORT TO NETSCAPE HTML FORMAT
function exportCleanHTML() {
  if (allBookmarks.length === 0) {
    showToast('No bookmarks to export.', 'warning');
    return;
  }

  // Two levels: category > sub-category. Without the inner level the folder
  // field is dropped, so an export/re-import round-trip loses it.
  const grouped = {};
  allBookmarks.forEach(b => {
    const cat = b.category || 'General & Uncategorized';
    const sub = b.folder || 'Uncategorized';
    if (!grouped[cat]) grouped[cat] = {};
    if (!grouped[cat][sub]) grouped[cat][sub] = [];
    grouped[cat][sub].push(b);
  });

  let htmlContent = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- Automatically generated by BookmarkIQ (${isAdvancedDedupe ? 'Advanced Normalized Mode' : 'Exact Match Mode'}). -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="${Math.floor(Date.now()/1000)}" PERSONAL_TOOLBAR_FOLDER="true">Organized Favorites</H3>
    <DL><p>
`;

  for (const [cat, subGroups] of Object.entries(grouped)) {
    htmlContent += `        <DT><H3>${escapeHtml(cat)}</H3>\n        <DL><p>\n`;
    for (const [sub, bookmarks] of Object.entries(subGroups)) {
      htmlContent += `            <DT><H3>${escapeHtml(sub)}</H3>\n            <DL><p>\n`;
      bookmarks.forEach(b => {
        const addDateAttr = b.add_date ? ` ADD_DATE="${b.add_date}"` : '';
        const iconAttr = b.icon ? ` ICON="${b.icon}"` : '';
        htmlContent += `                <DT><A HREF="${escapeHtml(b.url)}"${addDateAttr}${iconAttr}>${escapeHtml(b.title)}</A>\n`;
      });
      htmlContent += `            </DL><p>\n`;
    }
    htmlContent += `        </DL><p>\n`;
  }

  htmlContent += `    </DL><p>\n</DL><p>\n`;

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cleaned_favorites_${new Date().toISOString().slice(0,10)}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast('Cleaned HTML file downloaded! Ready to import into your browser.', 'success');
}

// FILE UPLOAD PARSER
function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(event) {
    const htmlText = event.target.result;
    parseUploadedHTML(htmlText);
  };
  reader.readAsText(file);
}

function parseUploadedHTML(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const links = doc.querySelectorAll('a');

  const newBookmarks = [];

  // One of our own exports carries the category level explicitly, so its
  // <H3> nesting is read positionally and trusted rather than re-classified.
  const isOwnExport = html.includes(EXPORT_MARKER);
  const knownCategories = allKnownCategories();
  const importedCategories = new Set();

  links.forEach((a, i) => {
    const href = a.getAttribute('href');
    if (!href || !href.startsWith('http')) return;

    const title = a.textContent.trim() || href;
    const domain = (new URL(href)).hostname.replace('www.', '');
    const norm = normalizeUrl(href);
    const chain = getFolderChainForLink(a);
    let { category, folder } = resolveCategoryAndFolder(
      chain, href, title, isOwnExport, knownCategories
    );

    // Export writes 'Uncategorized' for a bookmark with no sub-category;
    // strip it back out so round-tripping doesn't invent one. (A genuine
    // sub-category actually named 'Uncategorized' is lost here — acceptable
    // against every empty folder otherwise gaining a fake sidebar entry.)
    if (isOwnExport && folder === 'Uncategorized') folder = '';

    importedCategories.add(category);

    newBookmarks.push({
      id: i + 1,
      url: href,
      normalized_url: norm,
      title: title,
      domain: domain,
      folder: folder,
      category: category,
      icon: a.getAttribute('icon') || '',
      add_date: a.getAttribute('add_date') || '',
      is_duplicate: false,
      is_dead: false
    });
  });

  allBookmarks = newBookmarks;
  currentCategory = 'ALL';
  currentSubCategory = 'ALL';
  currentDomain = 'ALL';
  showOnlyDuplicates = false;
  showOnlyDead = false;

  // Any imported category outside the fixed taxonomy is one the user created
  // earlier. Register it so it reappears in the Edit/Move selects instead of
  // existing only on the bookmarks it came in on.
  const restored = [];
  importedCategories.forEach(name => {
    if (!name) return;
    if (knownCategories.some(k => k.toLowerCase() === name.toLowerCase())) return;
    registerCustomCategory(name);
    restored.push(name);
  });

  updateDashboard();

  const how = isOwnExport
    ? 'categories and sub-categories preserved'
    : 'Smart Auto-Categorization';
  let msg = `Imported ${newBookmarks.length} bookmarks — ${how}.`;
  if (restored.length) {
    msg += ` Restored ${restored.length} custom categor${restored.length > 1 ? 'ies' : 'y'}.`;
  }
  showToast(msg, 'success');
}

// EVENT LISTENERS SETUP
function setupEventListeners() {
  advancedDedupeToggle.addEventListener('change', e => {
    isAdvancedDedupe = e.target.checked;
    updateDashboard();
    const modeName = isAdvancedDedupe ? 'Advanced Normalized Mode' : 'Exact Match Mode';
    showToast(`Switched to ${modeName}`, 'info');
  });

  searchInput.addEventListener('input', () => {
    clearSearchBtn.style.display = searchInput.value ? 'block' : 'none';
    applyFilters();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    clearSearchBtn.style.display = 'none';
    applyFilters();
  });

  categoryList.addEventListener('click', e => {
    // Sub-category items are checked first: they live inside the same <ul>,
    // so a category click must not swallow them.
    const subItem = e.target.closest('.subcategory-item');
    if (subItem) {
      currentSubCategory = subItem.dataset.sub;
      renderSidebarCategories();
      applyFilters();
      return;
    }

    const item = e.target.closest('.category-item');
    if (!item) return;

    // Switching category always clears the sub-filter, otherwise a stale
    // folder name from the previous category would filter everything out.
    currentSubCategory = 'ALL';

    const cat = item.dataset.cat;
    if (cat === 'DUPES') {
      showOnlyDuplicates = true;
      showOnlyDead = false;
      currentCategory = 'ALL';
    } else if (cat === 'DEAD') {
      showOnlyDead = true;
      showOnlyDuplicates = false;
      currentCategory = 'ALL';
    } else {
      showOnlyDuplicates = false;
      showOnlyDead = false;
      currentCategory = cat;
    }
    renderSidebarCategories();
    applyFilters();
  });

  domainList.addEventListener('click', e => {
    const item = e.target.closest('.domain-item');
    if (!item) return;
    currentDomain = item.dataset.domain;
    renderSidebarDomains();
    applyFilters();
  });

  dupeMetricCard.addEventListener('click', () => {
    showOnlyDuplicates = true;
    showOnlyDead = false;
    currentCategory = 'ALL';
    currentSubCategory = 'ALL';
    renderSidebarCategories();
    applyFilters();
  });

  deadMetricCard.addEventListener('click', () => {
    showOnlyDead = true;
    showOnlyDuplicates = false;
    currentCategory = 'ALL';
    currentSubCategory = 'ALL';
    renderSidebarCategories();
    applyFilters();
  });

  scanDeadBtn.addEventListener('click', triggerDeadLinkScan);
  // Purge button opens review modal so user can select which to keep
  purgeDeadBtn.addEventListener('click', openReviewModal);

  // Scan Modal Controls
  cancelScanBtn.addEventListener('click', () => {
    scanCancelToken.cancelled = true;
    cancelScanBtn.textContent = 'Cancelling...';
    cancelScanBtn.style.opacity = '0.5';
    cancelScanBtn.style.pointerEvents = 'none';
  });

  dismissScanBtn.addEventListener('click', () => {
    scanModal.style.display = 'none';
  });

  // ---- Review Modal Event Delegation ----

  // Row checkbox click (and row click = toggle checkbox)
  reviewListContainer.addEventListener('click', e => {
    // Open URL button
    const openBtn = e.target.closest('.review-open-btn');
    if (openBtn) {
      window.open(openBtn.dataset.url, '_blank', 'noopener');
      return;
    }

    // Checkbox or row click toggles selection
    const row = e.target.closest('.review-url-row');
    if (!row) return;
    const id = parseInt(row.dataset.id);
    const item = reviewDeadList.find(d => d.id === id);
    if (!item) return;

    // If click was directly on the checkbox let it handle natively, then sync
    const cb = row.querySelector('.review-checkbox');
    if (e.target === cb) {
      item.selected = cb.checked;
    } else {
      // Row click: toggle
      item.selected = !item.selected;
      cb.checked = item.selected;
    }
    row.classList.toggle('is-kept', !item.selected);
    updateReviewFooter();
  });

  // Select-all checkbox
  reviewSelectAll.addEventListener('change', () => {
    const checked = reviewSelectAll.checked;
    reviewDeadList.forEach(d => { d.selected = checked; });
    renderReviewList(reviewSearchInput.value);
    updateReviewFooter();
  });

  // Search / filter
  reviewSearchInput.addEventListener('input', () => {
    renderReviewList(reviewSearchInput.value);
  });

  // Keep all & close
  keepAllBtn.addEventListener('click', () => {
    // Mark none as dead
    const ids = new Set(reviewDeadList.map(d => d.id));
    allBookmarks.forEach(b => { if (ids.has(b.id)) b.is_dead = false; });
    updateDashboard();
    reviewModal.style.display = 'none';
    showToast('All flagged URLs kept — nothing was removed.', 'info');
  });

  // Purge selected
  purgeSelectedBtn.addEventListener('click', () => {
    const toDelete = new Set(reviewDeadList.filter(d => d.selected).map(d => d.id));
    const toKeep = new Set(reviewDeadList.filter(d => !d.selected).map(d => d.id));
    const deleteCount = toDelete.size;
    const keepCount = toKeep.size;

    if (deleteCount === 0) {
      showToast('No URLs selected to purge.', 'info');
      return;
    }

    // Remove selected, un-flag kept ones
    allBookmarks = allBookmarks.filter(b => !toDelete.has(b.id));
    allBookmarks.forEach(b => { if (toKeep.has(b.id)) b.is_dead = false; });

    showOnlyDead = false;
    updateDashboard();
    reviewModal.style.display = 'none';

    const msg = keepCount > 0
      ? `Purged ${deleteCount} dead URLs. Kept ${keepCount} URLs you unchecked.`
      : `Purged all ${deleteCount} dead URLs!`;
    showToast(msg, 'success');
  });
  dedupeBtn.addEventListener('click', removeDuplicates);
  exportBtn.addEventListener('click', exportCleanHTML);
  htmlFileInput.addEventListener('change', handleFileUpload);
  sortSelect.addEventListener('change', e => {
    currentSort = e.target.value;
    applyFilters();
  });

  gridViewBtn.addEventListener('click', () => {
    currentView = 'grid';
    gridViewBtn.classList.add('active');
    listViewBtn.classList.remove('active');
    bookmarkGrid.classList.remove('list-mode');
  });

  listViewBtn.addEventListener('click', () => {
    currentView = 'list';
    listViewBtn.classList.add('active');
    gridViewBtn.classList.remove('active');
    bookmarkGrid.classList.add('list-mode');
  });

  loadMoreBtn.addEventListener('click', () => {
    currentPage++;
    renderBookmarkFeed();
  });

  bookmarkGrid.addEventListener('click', e => {
    const copyBtn = e.target.closest('.copy-btn');
    if (copyBtn) {
      navigator.clipboard.writeText(copyBtn.dataset.url);
      showToast('URL copied to clipboard!');
      return;
    }

    const editBtn = e.target.closest('.edit-btn');
    if (editBtn) {
      openEditModal(parseInt(editBtn.dataset.id));
      return;
    }

    const deleteBtn = e.target.closest('.delete-btn');
    if (deleteBtn) {
      deleteBookmark(parseInt(deleteBtn.dataset.id));
      return;
    }
  });

  bookmarkGrid.addEventListener('change', e => {
    const cb = e.target.closest('.card-select-checkbox');
    if (!cb) return;
    const id = parseInt(cb.dataset.id);
    if (cb.checked) selectedIds.add(id);
    else selectedIds.delete(id);
    updateSelectionBar();
  });

  // ---- Bulk selection controls ----
  selectModeBtn.addEventListener('click', () => {
    if (selectionMode) exitSelectionMode();
    else enterSelectionMode();
  });

  cancelSelectBtn.addEventListener('click', exitSelectionMode);

  selectAllCheckbox.addEventListener('change', () => {
    if (selectAllCheckbox.checked) {
      filteredBookmarks.forEach(b => selectedIds.add(b.id));
    } else {
      selectedIds.clear();
    }
    renderBookmarkFeed();
    updateSelectionBar();
  });

  bulkDeleteBtn.addEventListener('click', bulkDeleteSelected);

  // ---- Bulk move controls ----
  bulkMoveBtn.addEventListener('click', openMoveModal);
  closeMoveModalBtn.addEventListener('click', closeMoveModal);
  cancelMoveModalBtn.addEventListener('click', closeMoveModal);
  moveForm.addEventListener('submit', applyBulkMove);

  moveCategory.addEventListener('change', () => {
    if (moveCategory.value !== '__add_new__') return;
    const name = prompt('New category name:');
    if (!name || !name.trim()) {
      moveCategory.value = '__keep__';
      return;
    }
    addCustomCategory(name.trim(), moveCategory);
  });

  // Sub-categories are free text with no persistence, so a new one is just
  // an option added to this select — it becomes real once the move applies.
  moveFolder.addEventListener('change', () => {
    if (moveFolder.value !== '__add_new__') return;
    const name = prompt('New sub-category name:');
    if (!name || !name.trim()) {
      moveFolder.value = '__keep__';
      return;
    }

    const trimmed = name.trim();
    const existing = Array.from(moveFolder.options).find(
      opt => opt.value.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      moveFolder.value = existing.value;
      return;
    }

    const option = document.createElement('option');
    option.value = trimmed;
    option.textContent = trimmed;
    moveFolder.appendChild(option);
    moveFolder.value = trimmed;
  });

  closeModalBtn.addEventListener('click', closeEditModal);
  cancelModalBtn.addEventListener('click', closeEditModal);
  editForm.addEventListener('submit', saveBookmarkEdit);

  editCategory.addEventListener('change', () => {
    if (editCategory.value !== '__add_new__') return;
    const name = prompt('New category name:');
    if (!name || !name.trim()) {
      editCategory.value = '';
      return;
    }
    addCustomCategory(name.trim());
  });
}

// CUSTOM CATEGORIES (persisted in localStorage)
const CUSTOM_CATEGORIES_KEY = 'bookmarkiq_custom_categories';

// Both the Edit modal and the bulk Move modal offer the category list,
// so every helper here takes the target <select> and keeps the two in sync.
const CATEGORY_SELECTS = () => [editCategory, moveCategory];

function readCustomCategories() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_CATEGORIES_KEY));
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}

// The fixed taxonomy plus every custom name the user has created. Import uses
// this to tell a category <H3> apart from a sub-category one, and the sidebar
// uses it to keep an empty custom category visible.
function allKnownCategories() {
  const names = BASE_CATEGORIES.slice();
  readCustomCategories().forEach(name => {
    if (!names.some(k => k.toLowerCase() === name.toLowerCase())) names.push(name);
  });
  return names;
}

// Adds a category to both selects and to localStorage, without touching which
// option is currently picked — that is the caller's business.
function registerCustomCategory(name) {
  CATEGORY_SELECTS().forEach(sel => insertCategoryOption(name, sel));

  const names = readCustomCategories();
  if (!names.some(k => k.toLowerCase() === name.toLowerCase())) {
    names.push(name);
    localStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify(names));
  }
}

function loadCustomCategories() {
  readCustomCategories().forEach(name =>
    CATEGORY_SELECTS().forEach(sel => insertCategoryOption(name, sel))
  );
}

function findCategoryOption(name, select) {
  return Array.from(select.options).find(
    opt => opt.value.toLowerCase() === name.toLowerCase()
  );
}

function insertCategoryOption(name, select) {
  if (findCategoryOption(name, select)) return;

  const option = document.createElement('option');
  option.value = name;
  option.textContent = name;
  // Insert before the LAST separator so the new name lands just above
  // "+ Add New Category…" in both selects — the Move select has an extra
  // leading separator under "Keep unchanged", so the first one won't do.
  const separators = select.querySelectorAll('option[disabled]');
  select.insertBefore(option, separators[separators.length - 1]);
}

function addCustomCategory(name, select = editCategory) {
  const existing = findCategoryOption(name, select);
  if (existing) {
    select.value = existing.value;
    return;
  }

  registerCustomCategory(name);
  select.value = name;

  // Surface it in the sidebar right away, at count 0, so a category created
  // here is visible before any bookmark has been filed into it.
  renderSidebarCategories();
  calculateMetrics();

  showToast(`Category "${name}" added!`);
}

// MODAL EDIT FUNCTIONS
function openEditModal(id) {
  const bm = allBookmarks.find(b => b.id === id);
  if (!bm) return;

  editId.value = bm.id;
  editTitle.value = bm.title;
  editUrl.value = bm.url;
  editCategory.value = bm.category;
  editFolder.value = bm.folder;

  refreshFolderOptions();

  editModal.style.display = 'flex';
}

// Rebuilt on every open so sub-categories created since the last edit show up.
function refreshFolderOptions() {
  const names = [...new Set(allBookmarks.map(b => b.folder).filter(Boolean))].sort();
  folderOptions.innerHTML = names
    .map(name => `<option value="${escapeHtml(name)}"></option>`)
    .join('');
}

function closeEditModal() {
  editModal.style.display = 'none';
}

function saveBookmarkEdit(e) {
  e.preventDefault();
  const id = parseInt(editId.value);
  const bm = allBookmarks.find(b => b.id === id);
  if (bm) {
    bm.title = editTitle.value.trim();
    bm.url = editUrl.value.trim();
    bm.category = editCategory.value;
    bm.folder = editFolder.value.trim();
    bm.normalized_url = normalizeUrl(bm.url);
    bm.domain = (new URL(bm.url)).hostname.replace('www.', '');

    closeEditModal();
    updateDashboard();
    showToast('Bookmark updated!');
  }
}

function deleteBookmark(id) {
  if (confirm('Are you sure you want to delete this bookmark?')) {
    allBookmarks = allBookmarks.filter(b => b.id !== id);
    updateDashboard();
    showToast('Bookmark deleted.');
  }
}

// HELPERS & TOAST
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showToast(msg, type = 'info') {
  const toastContainer = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${type === 'success' ? '#34d399' : '#60a5fa'}" stroke-width="2"><path d="M22 11.08V12a10 10 10 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
    <span>${msg}</span>
  `;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
