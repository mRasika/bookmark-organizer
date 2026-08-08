"""
BOOKMARKIQ - PARALLEL DEAD LINK SCANNER
Scans bookmarks_data.json in parallel using HTTP HEAD/GET requests with timeout.
Marks 'is_dead': True/False and 'status_code': int/str.
"""

import json
import concurrent.futures
import urllib.request
import urllib.error
import time

def check_single_url(bm, timeout=4):
    url = bm['url']
    status = 'OK'
    status_code = 200
    is_dead = False

    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'}
    )
    
    try:
        # First try fast HEAD request
        req.get_method = lambda: 'HEAD'
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status_code = resp.getcode()
            if status_code >= 400:
                is_dead = True
    except urllib.error.HTTPError as e:
        status_code = e.code
        # Try GET fallback for servers blocking HEAD
        if e.code in [403, 405]:
            try:
                req.get_method = lambda: 'GET'
                with urllib.request.urlopen(req, timeout=timeout) as resp2:
                    status_code = resp2.getcode()
                    is_dead = status_code >= 400
            except Exception:
                is_dead = True
        else:
            is_dead = True
    except Exception as e:
        status_code = 'Error / Offline'
        is_dead = True

    bm['is_dead'] = is_dead
    bm['status_code'] = status_code
    return bm

def scan_all_bookmarks():
    json_path = r"d:\Projects\antigravity\Bookmark Organizer\bookmarks_data.json"
    with open(json_path, 'r', encoding='utf-8') as f:
        bookmarks = json.load(f)

    print(f"Starting Dead Link Scan across {len(bookmarks)} bookmarks...")
    start_time = time.time()

    dead_count = 0
    updated_bookmarks = []

    # Use ThreadPoolExecutor for fast parallel scanning (50 workers)
    with concurrent.futures.ThreadPoolExecutor(max_workers=40) as executor:
        futures = [executor.submit(check_single_url, bm) for bm in bookmarks]
        
        for i, future in enumerate(concurrent.futures.as_completed(futures), 1):
            res = future.result()
            updated_bookmarks.append(res)
            if res['is_dead']:
                dead_count += 1
            
            if i % 100 == 0 or i == len(bookmarks):
                print(f"Scanned {i}/{len(bookmarks)} URLs | Dead Links Found: {dead_count}")

    # Re-sort by original id
    updated_bookmarks.sort(key=lambda x: x['id'])

    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(updated_bookmarks, f, indent=2, ensure_ascii=False)

    elapsed = round(time.time() - start_time, 2)
    print(f"\n==================================================")
    print(f"      DEAD LINK SCAN COMPLETED IN {elapsed}s       ")
    print(f"==================================================")
    print(f"  • Total Bookmarks Tested : {len(updated_bookmarks)}")
    print(f"  • Dead / Offline Links   : {dead_count}")
    print(f"  • Active Healthy Links   : {len(updated_bookmarks) - dead_count}")
    print(f"==================================================")

if __name__ == '__main__':
    scan_all_bookmarks()
