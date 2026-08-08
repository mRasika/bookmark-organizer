import re
import json
from urllib.parse import urlparse, parse_qsl, urlunparse, urlencode

def normalize_url(url):
    """
    Advanced URL Normalizer:
    1. Standardizes scheme (http/https -> https)
    2. Strips 'www.' prefix & port numbers
    3. Strips trailing slashes
    4. Removes tracking & campaign query parameters (utm_*, gclid, fbclid, ref, etc.)
    5. Strips fragment anchors (#...)
    6. Sorts remaining query parameters deterministically
    """
    if not url:
        return ""
    try:
        url = url.strip()
        parsed = urlparse(url)
        
        # 1. Scheme
        scheme = 'https' if parsed.scheme in ['http', 'https'] else parsed.scheme.lower()
        
        # 2. Hostname (lowercase, strip www.)
        netloc = parsed.netloc.lower()
        if netloc.startswith('www.'):
            netloc = netloc[4:]
        if ':' in netloc:
            parts = netloc.split(':')
            if (scheme == 'http' and parts[1] == '80') or (scheme == 'https' and parts[1] == '443'):
                netloc = parts[0]

        # 3. Path (strip trailing slash unless root)
        path = parsed.path
        if len(path) > 1 and path.endswith('/'):
            path = path.rstrip('/')
            
        # 4. Filter tracking & marketing query parameters
        tracking_params = {
            'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
            'gclid', 'fbclid', 'ref', 'ref_src', 'ref_url', '_gl', 'fplc',
            'ocid', 'euid', 'uscid', 'authuser', 'dd_referrer', '_ga', '_gcl_au',
            'spm', 'feature', 'ncid', 'fb_action_ids', 'fb_action_types'
        }
        
        query_pairs = parse_qsl(parsed.query, keep_blank_values=False)
        filtered_query = [(k, v) for k, v in query_pairs if k.lower() not in tracking_params]
        filtered_query.sort(key=lambda x: (x[0], x[1]))
        query_str = urlencode(filtered_query)

        # 5. Rebuild normalized URL (ignoring fragments for duplicate detection)
        normalized = urlunparse((scheme, netloc, path, parsed.params, query_str, ''))
        return normalized
    except Exception:
        return url.strip().lower().rstrip('/')

def classify_url(href, title, folder):
    domain = urlparse(href).netloc.lower()
    text = (href + " " + title + " " + folder).lower()
    
    if any(k in domain for k in ['github', 'gitlab', 'stackoverflow', 'npm', 'pypi', 'developer.mozilla', 'codepen']):
        return 'Software & Dev'
    elif any(k in domain for k in ['ahrefs', 'semrush', 'mangools', 'search.google.com', 'ads.google', 'seoptimer', 'pagespeed', 'trafficthinktank', 'moz.com']):
        return 'SEO & Marketing'
    elif any(k in domain for k in ['blueskygalletaxis', 'ahangamatourstaxi', 'ahangamacabs', 'mirissacabs', 'tripadvisor', 'klook', 'wanderlog', 'getyourguide', 'trustpilot']):
        return 'Travel & Taxi Business'
    elif any(k in domain for k in ['alibaba', 'amazon', 'aliexpress', 'ebay', 'tronic.lk', 'nanotek.lk', 'stockpile.lk', 'skyraystore.lk']):
        return 'E-Commerce & Hardware'
    elif any(k in domain for k in ['elakiri', 'facebook', 'instagram', 'twitter', 'x.com', 'discord', 'reddit', 'trello']):
        return 'Social & Forums'
    elif any(k in domain for k in ['coinglass', 'binance', 'tradingview', 'blockchaincenter', 'coingecko', 'coinmarketcap', 'coinalyze', 'bitcoinsensus']):
        return 'Crypto & Finance'
    elif any(k in domain for k in ['coursera', 'udemy', 'zotero', 'thaksalawa', 'dilmahconservation', 'wikipedia', 'notebooklm']):
        return 'Education & Research'
    elif any(k in domain for k in ['youtube', 'vimeo', 'spotify', 'netflix', 'zedge']):
        return 'Media & Entertainment'
    elif any(k in text for k in ['convertio', 'sitemap', 'csr', 'booking', 'plugin', 'speed', 'audit', 'tool', 'keyword', 'convert']):
        return 'Tools & Utilities'
    else:
        return 'General & Uncategorized'

def parse_netscape_bookmarks(filepath):
    with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
        lines = f.readlines()

    bookmarks = []
    seen_normalized_urls = set()

    h3_pattern = re.compile(r'<H3[^>]*>([^<]*)</H3>', re.IGNORECASE)
    a_pattern = re.compile(r'<A\s+HREF="([^"]+)"([^>]*)>([^<]*)</A>', re.IGNORECASE)
    icon_pattern = re.compile(r'ICON="([^"]+)"', re.IGNORECASE)
    date_pattern = re.compile(r'ADD_DATE="([^"]+)"', re.IGNORECASE)

    current_folder = 'Favorites Bar'
    
    for line in lines:
        h3_match = h3_pattern.search(line)
        if h3_match:
            current_folder = h3_match.group(1).strip() or 'Unsorted'
            
        a_match = a_pattern.search(line)
        if a_match:
            href = a_match.group(1).strip()
            attrs = a_match.group(2)
            title = a_match.group(3).strip() or href
            
            if not href.startswith(('http://', 'https://')):
                continue
                
            icon_match = icon_pattern.search(attrs)
            date_match = date_pattern.search(attrs)
            
            icon = icon_match.group(1) if icon_match else ''
            add_date = date_match.group(1) if date_match else ''
            
            domain = urlparse(href).netloc.lower().replace('www.', '')
            category = classify_url(href, title, current_folder)
            
            normalized_url = normalize_url(href)
            is_dup = normalized_url in seen_normalized_urls
            if not is_dup:
                seen_normalized_urls.add(normalized_url)
                
            bookmarks.append({
                'id': len(bookmarks) + 1,
                'url': href,
                'normalized_url': normalized_url,
                'title': title,
                'domain': domain,
                'folder': current_folder,
                'category': category,
                'icon': icon,
                'add_date': add_date,
                'is_duplicate': is_dup
            })

    return bookmarks

if __name__ == '__main__':
    html_path = r"d:\Projects\antigravity\Bookmark Organizer\favorites_8_8_26.html"
    bookmarks = parse_netscape_bookmarks(html_path)
    
    out_path = r"d:\Projects\antigravity\Bookmark Organizer\bookmarks_data.json"
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(bookmarks, f, indent=2, ensure_ascii=False)
        
    dupes = sum(1 for b in bookmarks if b['is_duplicate'])
    print(f"Parsed {len(bookmarks)} total bookmarks using Advanced Normalized Deduplication ({dupes} duplicates identified). Saved to '{out_path}'.")
