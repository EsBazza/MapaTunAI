"""
Downloads DPWH's public project list into a newline-delimited JSON file.

    python scripts/ingest/fetch.py --out data/ingest/dpwh.ndjson            # everything (~540 pages, about 2 hours)
    python scripts/ingest/fetch.py --out data/ingest/dpwh.ndjson --pages 2  # a quick test
    python scripts/ingest/fetch.py --out data/ingest/dpwh.ndjson --resume   # continue after an interruption

DPWH's API sits behind Cloudflare. Plain HTTP clients are challenged, so this
uses curl_cffi (Chrome's TLS fingerprint), keeps one cookie session, and waits
between pages. When Cloudflare still answers with a challenge page, it backs
off and starts a new session. It never sends more than one request at a time.

Writes, next to --out:
  <out>.progress.json  last page written (for --resume)
  <out>.meta.json      totals when the download is complete
Exits 1 if the download did not finish.
"""
import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone

from curl_cffi import requests

API = "https://api.transparency.dpwh.gov.ph/projects"
HEADERS = {
    "Accept": "application/json, text/plain, */*",
    "Origin": "https://transparency.dpwh.gov.ph",
    "Referer": "https://transparency.dpwh.gov.ph/",
}
BACKOFF_SECONDS = [15, 30, 60, 120, 240, 480]


def new_session():
    return requests.Session(impersonate="chrome120")


def get_page(session, page, limit, status):
    """Returns (data, session). data is None if every retry was challenged or failed."""
    url = f"{API}?page={page}&limit={limit}" + (f"&status={status}" if status else "")
    for attempt, wait in enumerate([0] + BACKOFF_SECONDS):
        if wait:
            print(f"  page {page}: retry {attempt} in {wait}s", flush=True)
            time.sleep(wait)
            if attempt >= 2:
                session = new_session()
        try:
            r = session.get(url, headers=HEADERS, timeout=60)
        except Exception as e:  # network errors: retry
            print(f"  page {page}: {e}", flush=True)
            continue
        if r.status_code == 200 and r.headers.get("content-type", "").startswith("application/json"):
            body = r.json()
            if isinstance(body.get("data"), dict) and isinstance(body["data"].get("data"), list):
                return body["data"], session
        kind = "challenge" if "Just a moment" in r.text[:2000] else f"HTTP {r.status_code}"
        print(f"  page {page}: {kind}", flush=True)
    return None, session


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--limit", type=int, default=500, help="rows per page (DPWH allows 500)")
    ap.add_argument("--delay", type=float, default=4.0, help="seconds between pages")
    ap.add_argument("--pages", type=int, default=0, help="stop after this many pages (0 = all)")
    ap.add_argument("--status", default="", help='only this DPWH status, e.g. "On-Going"')
    ap.add_argument("--resume", action="store_true")
    args = ap.parse_args()

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    progress_path = args.out + ".progress.json"
    meta_path = args.out + ".meta.json"

    start_page = 1
    if args.resume and os.path.exists(progress_path):
        with open(progress_path, encoding="utf-8") as f:
            start_page = json.load(f)["page"] + 1
        mode = "a"
        print(f"Resuming at page {start_page}", flush=True)
    else:
        mode = "w"
        for p in (progress_path, meta_path):
            if os.path.exists(p):
                os.remove(p)

    session = new_session()
    started = datetime.now(timezone.utc).isoformat()
    page = start_page
    total_pages = None
    total_count = None
    summary = None
    written = 0

    with open(args.out, mode, encoding="utf-8") as out:
        while True:
            data, session = get_page(session, page, args.limit, args.status)
            if data is None:
                print(f"Stopped at page {page}: DPWH kept refusing. Rerun with --resume.", flush=True)
                sys.exit(1)
            pag = data.get("pagination", {})
            total_pages = pag.get("totalPages", total_pages)
            total_count = pag.get("totalCount", total_count)
            summary = data.get("summary", summary)
            for item in data["data"]:
                out.write(json.dumps(item, ensure_ascii=False) + "\n")
            out.flush()
            written += len(data["data"])
            with open(progress_path, "w", encoding="utf-8") as f:
                json.dump({"page": page, "totalPages": total_pages}, f)
            print(f"page {page}/{total_pages}: {len(data['data'])} rows", flush=True)

            done_all = not pag.get("hasNext") or (total_pages and page >= total_pages)
            done_test = args.pages and page - start_page + 1 >= args.pages
            if done_all or done_test:
                break
            page += 1
            time.sleep(args.delay)

    complete = bool(done_all)
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "source": API,
                "startedAt": started,
                "finishedAt": datetime.now(timezone.utc).isoformat(),
                "complete": complete,
                "status": args.status or None,
                "totalCount": total_count,
                "totalPages": total_pages,
                "rowsThisRun": written,
                "summary": summary,
            },
            f,
            indent=2,
        )
    print(f"Wrote {written} rows. Complete: {complete}", flush=True)


if __name__ == "__main__":
    main()
